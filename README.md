# Document and Slide Design Skills

[日本語](README.ja.md)

Turn notes, briefs, or reference material into standalone HTML documents and presentations. Both skills include Apple-inspired templates with a swappable accent-color gradient.

![Preview of the A4 project status report and two 16:9 slides showing a cover and a bar chart](assets/template-previews.png)

| Skill | What it creates |
| --- | --- |
| [`document-design`](https://github.com/hyugaaaaaa/document-slide-design-skills/tree/main/document-design) | A4 reports, guides, and reference documents. The layout adapts to narrow screens and prints one designed page per A4 sheet. |
| [`slide-design`](https://github.com/hyugaaaaaa/document-slide-design-skills/tree/main/slide-design) | 16:9 HTML presentations with slide navigation, layout scaling for smaller screens, and one printed page per slide. |

## Install

Clone or download the [repository](https://github.com/hyugaaaaaa/document-slide-design-skills) and run the commands for your agent from the repository root. Copy both folders to keep the instructions, templates, and supporting scripts together.

### Codex

```sh
mkdir -p ~/.agents/skills
cp -R document-design slide-design ~/.agents/skills/
```

Invoke `$document-design` for a document or `$slide-design` for a presentation.

### Claude Code

```sh
mkdir -p ~/.claude/skills
cp -R document-design slide-design ~/.claude/skills/
```

Invoke `/document-design` or `/slide-design`. Specify your preferred output language in the prompt.

### Claude on the web

Enable **Create and edit files** in Claude's settings. Make a separate ZIP for each skill. Each ZIP should contain the matching skill folder at its top level, with `SKILL.md`, the HTML template, and the scripts inside it.

Run these commands from the root of a Git clone.

```sh
git archive --format=zip --output=document-design.zip HEAD document-design
git archive --format=zip --output=slide-design.zip HEAD slide-design
```

Upload each ZIP in **Plugins → Add → Upload plugin** and enable the skill. If your sidebar shows **Customize**, use **Customize → Skills → ＋ → Create skill → Upload a skill**. Start a chat and ask for the skill by name. See [Claude's custom skill installation guide](https://support.claude.com/en/articles/12512180-use-skills-in-claude).

The web skills create downloadable HTML. Run the macOS image OCR and same-Wi-Fi phone preview on a local computer when those checks are needed.

## Review the output

- **Layout check.** `check-layout.mjs` renders the HTML at desktop and mobile widths and with print CSS. It reports clipping, footer collisions, and unintended overlaps between text and graphics by page or slide.
- **Text inside graphics.** The checker uses OCR to flag possible collisions in images and checks recorded text drawing positions in 2D canvases. Pass `--review-dir` to save rendered PNGs and a `review.json` report. Review flagged regions visually.
- **Phone preview.** `preview-on-phone.mjs` serves the chosen HTML at a temporary URL you can open on a phone on the same Wi-Fi network.

The layout checker requires Node.js, Playwright, and Chrome or Chromium. Image OCR uses Apple Vision and Swift on macOS. Each skill's `SKILL.md` includes the commands for running the checks and preview.

## Example prompts

- Use `document-design` to turn these notes into an English A4 guide. Use a navy accent and include a comparison table.
- Use `slide-design` to turn this brief into an English presentation. Use one key point per slide and flag any uncertain claims.
