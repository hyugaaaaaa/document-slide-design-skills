import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { access, mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { homedir, tmpdir } from 'node:os';
import { basename, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { promisify } from 'node:util';
import { observeCanvasText } from './canvas-text.mjs';

const exec = promisify(execFile);
const ocrScript = fileURLToPath(new URL('./raster-overlap.swift', import.meta.url));

const views = [
  { id: 'desktop', name: 'デスクトップ', width: 1440, height: 960, media: 'screen' },
  { id: 'mobile', name: 'スマホ', width: 390, height: 844, media: 'screen' },
  { id: 'print', name: '印刷', width: 1440, height: 960, media: 'print' },
];

async function openBrowser() {
  const bundled = join(homedir(), '.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/index.mjs');
  const { chromium } = await import('playwright').catch(() => import(pathToFileURL(bundled).href));
  return chromium.launch({ channel: 'chrome' }).catch(() => chromium.launch());
}

function inspectPages() {
  const selector = document.querySelector('.slide') ? '.slide' : '.page';
  const units = [...document.querySelectorAll(selector)];
  const label = selector === '.slide' ? '枚目' : 'ページ';
  const tolerance = 2;
  const shortText = element => (element.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 52);
  const describe = element => {
    const text = shortText(element);
    return text ? `「${text}」` : element.tagName.toLowerCase();
  };

  function textBlock(element, unit) {
    while (element !== unit) {
      const { display, position } = getComputedStyle(element);
      if (!['inline', 'contents'].includes(display) || position !== 'static') return element;
      element = element.parentElement;
    }
    return unit;
  }

  function figureName(element) {
    const label = element.getAttribute('aria-label') || element.getAttribute('alt') ||
      shortText(element.closest('figure')?.querySelector('figcaption') ?? element);
    if (label) return `図「${label}」`;
    return element.matches('.bar .track') ? 'グラフのバー' : `図（${element.localName}）`;
  }

  function collisions(boxes, tolerance) {
    const pairs = new Map();
    boxes.sort((left, right) => left.rect.top - right.rect.top);
    for (const [index, a] of boxes.entries()) {
      for (let next = index + 1; next < boxes.length; next++) {
        const b = boxes[next];
        if (b.rect.top >= a.rect.bottom - tolerance) break;
        if (a.owner === b.owner || (a.overlay && a.overlay === b.overlay) || (a.figure && b.figure)) continue;
        const width = Math.min(a.rect.right, b.rect.right) - Math.max(a.rect.left, b.rect.left);
        const height = Math.min(a.rect.bottom, b.rect.bottom) - b.rect.top;
        if (width <= tolerance || height <= tolerance) continue;

        const figure = a.figure ? a : b.figure ? b : null;
        const text = a.figure ? b : a;
        // An SVG is also the canvas for its own labels. Test those against
        // other labels and individually marked SVG artwork, not its viewport.
        if (figure?.owner.localName === 'svg' && figure.owner.contains(text.owner)) continue;
        const first = figure ?? a;
        const second = figure ? text : b;
        const key = `${Math.min(a.id, b.id)}:${Math.max(a.id, b.id)}`;
        if (!pairs.has(key)) {
          const kind = figure ? '図と文字が重なり' : '文字同士が重なり';
          pairs.set(key, `${kind} ${first.name} ↔ ${second.name}`);
        }
      }
    }
    return [...pairs.values()];
  }

  const findings = units.flatMap((unit, index) => {
    const title = unit.querySelector('h1, h2');
    const description = `${index + 1}${label}${title ? '「' + shortText(title) + '」' : ''}`;
    const bounds = unit.getBoundingClientRect();
    if (!bounds.width || !bounds.height) return [{ description, issues: ['検査できる寸法がありません'] }];

    const footer = unit.querySelector('.foot, footer');
    const foot = footer?.getBoundingClientRect();
    const issues = new Map();
    const boxes = [];
    const ownerIds = new Map();
    const figureSelector = 'img, svg, canvas, video, .bar .track, [data-layout-figure]';
    function addCollisionBox(rect, owner, element, figure = false) {
      if (!rect.width || !rect.height || footer?.contains(element)) return;
      if (!element.checkVisibility({ opacityProperty: true, visibilityProperty: true })) return;
      if (!ownerIds.has(owner)) ownerIds.set(owner, ownerIds.size);
      boxes.push({
        rect, owner, id: ownerIds.get(owner), figure,
        name: figure ? figureName(owner) : describe(owner),
        overlay: element.closest('[data-layout-overlay]'),
      });
    }
    function checkBox(box, element) {
      if (!box.width || !box.height) return;
      if (box.left < bounds.left - tolerance || box.right > bounds.right + tolerance ||
          box.top < bounds.top - tolerance || box.bottom > bounds.bottom + tolerance) {
        if (!issues.has('はみ出し')) issues.set('はみ出し', describe(element));
      }
      if (foot?.height && !footer.contains(element) && box.right > foot.left && box.left < foot.right &&
          box.bottom > foot.top + tolerance && !issues.has('フッターに重なり')) {
        issues.set('フッターに重なり', describe(element));
      }
    }

    for (const element of unit.querySelectorAll('*')) {
      if (element !== footer && element.contains(footer)) continue;
      checkBox(element.getBoundingClientRect(), element);
    }
    // Slides hidden by navigation still need to be checked before printing.
    const originalStyle = unit.getAttribute('style');
    const hidden = getComputedStyle(unit).visibility === 'hidden';
    if (hidden) unit.style.setProperty('visibility', 'visible', 'important');
    try {
      for (const element of unit.querySelectorAll(figureSelector)) {
        const marked = element.closest('[data-layout-figure]');
        if (!marked || marked === element) addCollisionBox(element.getBoundingClientRect(), element, element, true);
      }
      for (const element of unit.querySelectorAll('svg text')) {
        addCollisionBox(element.getBoundingClientRect(), element, element);
      }

      // Measure rendered text fragments without the surrounding block padding.
      const walker = document.createTreeWalker(unit, NodeFilter.SHOW_TEXT);
      const range = document.createRange();
      for (let text = walker.nextNode(); text; text = walker.nextNode()) {
        const start = text.data.search(/\S/);
        if (start < 0) continue;
        const element = text.parentElement;
        range.setStart(text, start);
        range.setEnd(text, text.data.trimEnd().length);
        for (const box of range.getClientRects()) {
          checkBox(box, element);
          if (!element.closest('svg text')) addCollisionBox(box, textBlock(element, unit), element);
        }
      }
    } finally {
      if (hidden && originalStyle === null) unit.removeAttribute('style');
      else if (hidden) unit.setAttribute('style', originalStyle);
    }
    if (!issues.has('はみ出し') && (unit.scrollWidth > unit.clientWidth + tolerance ||
        unit.scrollHeight > unit.clientHeight + tolerance)) {
      issues.set('はみ出し', 'ページ全体');
    }
    const reports = [...issues].map(([kind, element]) => `${kind} ${element}`);
    reports.push(...collisions(boxes, Math.max(1, tolerance * bounds.width / unit.offsetWidth)));
    return reports.length ? [{ description, issues: reports }] : [];
  });
  return { checked: units.length, findings };
}

async function captureRaster(page, view, directory) {
  const isDeck = await page.locator('.slide').count() > 0;
  const units = await page.locator(isDeck ? '.slide' : '.page').all();
  const records = [];
  for (const [index, unit] of units.entries()) {
    const assets = await unit.locator('img, canvas, [data-layout-raster]').all();
    if (!assets.length) continue;
    if (isDeck && view.media === 'screen') {
      await unit.evaluate(active => {
        for (const slide of document.querySelectorAll('.slide')) slide.classList.toggle('active', slide === active);
      });
    }
    const title = await unit.evaluate(element =>
      element.querySelector('h1,h2')?.textContent.trim().replace(/\s+/g, ' ') ?? '');
    for (const [assetIndex, asset] of assets.entries()) {
      const details = await asset.evaluate(element => ({
        visible: element.checkVisibility({ opacityProperty: true, visibilityProperty: true }),
        nested: Boolean(element.parentElement.closest('[data-layout-raster]')),
        kind: element.localName,
        label: element.getAttribute('alt') || element.getAttribute('aria-label') || '',
      }));
      if (!details.visible || details.nested) continue;
      const record = { view: view.name, page: index + 1, unit: isDeck ? '枚目' : 'ページ', title, element: details.kind, label: details.label };
      const number = String(index + 1).padStart(2, '0');
      const filename = `${view.id}-${number}-${assetIndex + 1}.png`;
      try {
        await asset.scrollIntoViewIfNeeded({ timeout: 5000 });
        await asset.evaluate(async element => {
          if (!(element instanceof HTMLImageElement)) return;
          let timer;
          try {
            await Promise.race([
              element.decode(),
              new Promise((_, reject) => {
                timer = setTimeout(() => reject(new Error('画像の読み込み待ちがタイムアウトしました')), 5000);
              }),
            ]);
          } finally {
            clearTimeout(timer);
          }
        });
        const png = await asset.screenshot({ path: join(directory, filename), animations: 'disabled', timeout: 5000 });
        record.file = filename;
        record.digest = createHash('sha256').update(png).digest('hex');
        record.canvasFindings = await asset.evaluate(element => {
          const canvases = element.matches('canvas') ? [element] : [...element.querySelectorAll('canvas')];
          return canvases.flatMap(canvas => globalThis.layoutCheckCanvasText?.(canvas) ?? []);
        });
      } catch (error) {
        record.error = error.message.split('\n')[0];
      }
      records.push(record);
    }
  }
  return records;
}

async function scanRasters(raster, directory) {
  const byImage = new Map();
  for (const record of raster) {
    if (!record.digest) continue;
    const copies = byImage.get(record.digest) ?? [];
    copies.push(record);
    byImage.set(record.digest, copies);
  }
  const groups = [...byImage.values()];
  if (!groups.length) return;
  try {
    const { stdout } = await exec('swift', [ocrScript, ...groups.map(group => join(directory, group[0].file))],
      { timeout: 120000, maxBuffer: 2 * 1024 * 1024 });
    const scans = JSON.parse(stdout);
    if (scans.length !== groups.length) throw new Error('OCR結果の件数が一致しません');
    for (const [index, group] of groups.entries()) {
      for (const record of group) {
        record.ocrFindings = scans[index].findings;
        if (scans[index].error) record.ocrError = scans[index].error;
      }
    }
  } catch (error) {
    for (const record of groups.flat()) {
      record.ocrError = process.platform === 'darwin' ? error.message.split('\n')[0] : '画像OCRにはmacOSのVisionが必要です';
    }
  }
}

function reportRaster(record) {
  const location = `${record.view}｜${record.page}${record.unit}「${record.title}」｜${record.label || record.element}`;
  if (record.error) console.error(`${location}｜描画確認用画像を取得できませんでした。 ${record.error}`);
  if (record.ocrError) console.error(`${location}｜画像OCRを完了できませんでした。 ${record.ocrError}`);
  for (const finding of record.canvasFindings ?? []) {
    console.error(`${location}｜canvasの文字が重なり「${finding.left}」 ↔ 「${finding.right}」`);
  }
  for (const finding of record.ocrFindings ?? []) {
    console.error(`${location}｜画像OCRで文字の重なり候補「${finding.left}」 ↔ 「${finding.right}」`);
  }
  return Boolean(record.error || record.ocrError || record.canvasFindings?.length || record.ocrFindings?.length);
}

async function check(file, reviewRoot) {
  await access(file);
  const browser = await openBrowser();
  let directory;
  try {
    if (reviewRoot) {
      await mkdir(reviewRoot, { recursive: true });
    }
    directory = await mkdtemp(join(reviewRoot || tmpdir(), 'layout-review-'));
    const page = await browser.newPage({ deviceScaleFactor: 2 });
    await page.addInitScript(observeCanvasText);
    const raster = [];
    let failed = false;
    for (const view of views) {
      const { name, width, height, media } = view;
      await page.setViewportSize({ width, height });
      await page.emulateMedia({ media, reducedMotion: 'reduce' });
      await page.goto(pathToFileURL(file).href, { waitUntil: 'load', timeout: 15000 });
      await page.waitForFunction(() => document.fonts.status === 'loaded', null, { timeout: 10000 });
      const { checked, findings } = await page.evaluate(inspectPages);
      if (!checked) throw new Error('HTMLに .page または .slide が見つかりません。');
      if (!findings.length) console.log(`${name}｜${checked}件の要素配置を確認。はみ出し・重なりなし`);
      for (const { description, issues } of findings) {
        console.error(`${name}｜${description}｜${issues.join(' ／ ')}`);
      }
      failed ||= findings.length > 0;
      raster.push(...await captureRaster(page, view, directory));
    }
    await scanRasters(raster, directory);
    for (const record of raster) {
      const hasIssue = reportRaster(record);
      failed ||= hasIssue;
      delete record.digest;
    }
    if (reviewRoot) {
      const manifest = join(directory, 'review.json');
      await writeFile(manifest, JSON.stringify({ html: basename(file), raster }, null, 2) + '\n');
      const captures = raster.filter(record => record.file).length;
      console.log(`目視確認用の描画画像 ${captures}件｜${manifest}`);
    }
    return failed ? 1 : 0;
  } finally {
    await browser.close();
    if (directory && !reviewRoot) await rm(directory, { recursive: true, force: true });
  }
}

const [file, option, reviewRoot, ...extra] = process.argv.slice(2);
if (!file || (option !== undefined && (option !== '--review-dir' || !reviewRoot)) || extra.length) {
  console.error('使い方  node check-layout.mjs <HTMLファイル> [--review-dir <作業ディレクトリ>]');
  process.exitCode = 2;
} else {
  try {
    process.exitCode = await check(resolve(file), reviewRoot && resolve(reviewRoot));
  } catch (error) {
    console.error(`レイアウト検査を実行できませんでした。 ${error.message}`);
    process.exitCode = 2;
  }
}
