# Document and Slide Design Skills

[English](README.md)

CodexでHTMLの資料と発表用スライドを作るための2つのスキルです。同梱テンプレートの差し色を変えて使えます。

![A4の進捗報告書と16:9の発表スライドの作例。表紙と棒グラフのスライドを掲載](assets/template-previews.png)

| スキル | できること |
| --- | --- |
| [document-design](document-design/SKILL.md) | A4の解説書やレポートを作成。スマホ表示では画面幅に合わせて段組みを調整 |
| [slide-design](slide-design/SKILL.md) | 16:9の発表用スライドを作成。スマホでのスライド送りと全枚の印刷に対応 |

## Codexに追加する

リポジトリを取得し、リポジトリのルートで実行します。

```sh
mkdir -p ~/.agents/skills
cp -R document-design slide-design ~/.agents/skills/
```

- 資料を作るときは `$document-design` を指定します。
- スライドを作るときは `$slide-design` を指定します。

## 出力前に確認する

- `check-layout.mjs` はデスクトップ、スマホ幅、印刷用のレイアウトで、はみ出しや文字・図の重なりを調べます。Node.js、Playwright、ChromeまたはChromiumを使います。
- `--review-dir` を指定すると、画像やcanvasの確認用PNGと、ページ番号や検出結果を対応づけた `review.json` を保存します。画像内の文字の検査にはmacOSのVisionとSwiftを使います。
- `preview-on-phone.mjs` は、指定したHTMLを同じWi-Fi上のスマホで開くための一時URLを表示します。

実行方法と、検出後にページを分けて修正する手順は、各スキルの `SKILL.md` にあります。
