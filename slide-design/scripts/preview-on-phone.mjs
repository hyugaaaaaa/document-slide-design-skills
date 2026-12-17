import { randomBytes } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { networkInterfaces } from 'node:os';
import { extname, resolve } from 'node:path';

const [file, host, ...extra] = process.argv.slice(2);
const localIPv4 = Object.values(networkInterfaces()).flat()
  .filter(entry => entry.family === 'IPv4').map(entry => entry.address);
if (!file || !host || extra.length || !localIPv4.includes(host) || !['.html', '.htm'].includes(extname(file).toLowerCase())) {
  console.error('使い方  node preview-on-phone.mjs <単一HTMLファイル> <MacのWi-FiのIPv4アドレス>');
  console.error('指定できるローカルIPv4  ' + localIPv4.join(', '));
  process.exit(2);
}

try {
  const html = await readFile(resolve(file));
  // Only the chosen, self-contained HTML is accessible at this session URL.
  const route = '/review-' + randomBytes(6).toString('hex') + '.html';
  const server = createServer((request, response) => {
    if (request.url !== route || !['GET', 'HEAD'].includes(request.method)) {
      response.writeHead(404).end();
      return;
    }
    response.writeHead(200, {
      'Content-Type': 'text/html; charset=utf-8',
      'Content-Length': html.length,
      'Cache-Control': 'no-store',
    });
    response.end(request.method === 'HEAD' ? undefined : html);
  });
  server.on('error', error => {
    console.error('実機プレビューを開始できませんでした。 ' + error.message);
    process.exitCode = 2;
  });
  server.listen(0, host, () => {
    console.log(`実機のブラウザで開く  http://${host}:${server.address().port}${route}`);
    console.log('確認が済んだら Ctrl+C で終了します。');
  });
} catch (error) {
  console.error('実機プレビューを開始できませんでした。 ' + error.message);
  process.exitCode = 2;
}
