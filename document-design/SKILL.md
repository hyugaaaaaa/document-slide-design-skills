---
name: document-design
description: Creates HTML documents and reports (A4, three pages by default) using an Apple-style design system with headings that state a takeaway, large KPI figures, tables, and a single accent-color gradient. Use for reports, reference guides, and other documents meant to be read. Use slide-design for presentations.
---

# document-design

Create HTML documents for reading. Use slide-design for presentation slides.

## Required rules

1. **Start from the bundled [template-apple.html](template-apple.html).** Keep its responsive layout and print CSS when replacing the body text, tables, or pages.
2. **Use all four `.grad` declarations below for gradient text on screen.**
3. **Write headings that state a takeaway.** Include source lines and explicitly mark content as “Estimated” or “Needs verification” where applicable.
4. **Add pages when the content needs more room.** Use three pages as the default and avoid squeezing dense content into two.
5. **Run the available verification checks before delivery.** Fix any issues found and state which checks were unavailable.

## Workflow

1. Match the page count to the content. The default is three pages. Use the first for the cover (title, lead, metadata, and table of contents), the second for the main table and KPIs, and the third for issue callouts and supporting details.
   - Add body pages for additional sections or tables. Two pages are adequate for shorter material.
   - Keep the content complete and avoid padding it to reach a fixed page count.
2. Choose an accent from the table below. Vermilion is the default.
3. Copy the template and replace the text. Check that all required CSS is present.
4. Use the gradient in two required places. Set the large KPI figure to `class="num grad"` and wrap the cover title or an emphasized phrase in `<span class="grad">`.
5. Follow the type sizes and spacing below. Match the table of contents and page numbers to the actual document structure.
6. Complete the verification checklist before delivering the file.

## Required CSS

Copy this block as written, with all declarations intact.

```css
:root{
  --accent:#E8441C;
  --accent-dark:#B32E0E;
  --accent-bright:#FF7A4D;
}
.grad{
  background:linear-gradient(90deg,var(--accent-dark),var(--accent-bright));
  -webkit-background-clip:text;
  background-clip:text;
  color:transparent;
}
```

## Accent palette

To change the accent, update only the three variables in `:root`.

| Requested color | --accent | --accent-dark | --accent-bright |
|---|---|---|---|
| Vermilion (default) | #E8441C | #B32E0E | #FF7A4D |
| Navy blue | #1B4F9C | #123A75 | #4D94E0 |
| Deep green | #0E7A5F | #0A5C47 | #1FC79B |
| Gold | #B8860B | #8A6508 | #EFC94C |
| Teal | #0E7C86 | #0A5C64 | #22C9C4 |

For a custom color, set `--accent` to the requested color and adjust its lightness by −25% for `--accent-dark` and +25% for `--accent-bright`. Start the gradient with the darker shade of the accent and keep black (`#000` or `#1d1d1f`) out of the gradient start.

## Design

Use the Apple-style design by default. Change the style when requested explicitly.

Use a white background, large headings, a centered cover, gray secondary text (`#6e6e73`), and rounded cards. Use one accent with a monochrome palette. Reserve the accent for gradients, kickers, section numbers, and emphasized words.

- If a logo is requested, embed it as Base64 and place it at the left of the header. Size it at 72px on the cover and 34px on other pages.
- Include the document title and page number in the footer. Use the `01 / 03` format.
- On phones, keep body text at 18px and adjust columns and line breaks to fit the viewport. Print in A4 portrait with one printed page per `.page`. Render gradient text in the dark accent color when printing.

## Type sizes and spacing

Use these values for the 1000px-wide A4 layout. The reference check on December 8, 2026 used a print body-text equivalent of 10–12pt and guidance from Japan’s Digital Agency.

- Document title 44–48px, H1 35px, H2 28px, H3 22px
- Lead 20px with 1.75 line height. Body 18px with 1.8 line height, `.02em` letter spacing, and 30–40 characters per line
- Table text 15.5px with `16px 18px` cell padding. Captions 14px, source lines 13.5px, footers 14px
- KPI figures 48px, KPI labels 14.5px, table of contents 17px, callouts 19px
- 30px below headings and 56px between sections

## Common pitfalls

- If the gradient disappears, check all four `.grad` declarations, especially `color:transparent` and `-webkit-background-clip:text`.
- Copy the template and replace the text in place to preserve its layout.
- To preview multiple versions, embed them in one file and switch between them with buttons. Avoid iframes, which can appear blank in the in-app preview. Carry over only `font-family` from each version’s body styles to prevent layout shifts.

## Pre-delivery layout check

After preparing the candidate HTML, run the bundled [check-layout.mjs](scripts/check-layout.mjs) when the required tools are available.

```sh
node "<skill-directory>/scripts/check-layout.mjs" "<candidate-html>" --review-dir "<review-directory>"
```

The script uses Chromium to render desktop, phone-width, and print layouts. It reports page overflow, footer overlap, and collisions between text blocks or between figures and text. Each report identifies the page number, heading, and affected elements. Collision reports identify both elements. Exit code `1` indicates a layout issue, potential overlap in text drawn into an image or canvas, or a failure to capture a render or run OCR. Exit code `2` indicates an execution error. The script requires Node.js, Playwright (including the version bundled with Codex), and either Chrome or Playwright’s Chromium. Automated image checks require macOS and Swift. If automation is unavailable, use any available browser to review desktop, phone-width, and print layouts. If the environment has no browser, review the HTML and CSS for layout and print rules. In the handoff, list which rendered checks remain pending.

The checker automatically measures the bounds of images, SVGs, canvases, and template charts. Add `data-layout-figure` to CSS-drawn figures or individual SVG shapes that need their own collision checks. For a label intentionally placed over a figure, wrap just that figure and label in an element with `data-layout-overlay`. The checker still looks for collisions outside that group, page overflow, and footer overlap.

On flagged pages, keep the font sizes and line height and move a section or table to the next page. When splitting a table, repeat the column headings and keep the source traceable. Update the table of contents, links, and page numbers, then rerun the check on the revised HTML.

## Check text in graphics and review on a phone

1. The layout checker uses macOS Vision OCR for images and checks where text is drawn in 2D canvases. For images, it reads the original rendering and versions separated by text color, then reports potentially overlapping text regions with their page numbers. It can check canvas text drawn in the same color by comparing drawing positions. Mark elements such as CSS background images with `data-layout-raster`. Use `review.json` and the corresponding PNGs to review flagged areas and text inside figures. Inspect the PNGs for text that is hard for OCR to separate, such as same-color or low-resolution text, and for text pasted into a canvas as an image. Fix layout issues while preserving type sizes. Split crowded figures across pages when needed, then rerun the check.
2. Open the same candidate HTML on a physical phone. Use an existing device preview or run the command below and open the displayed URL from a device on the same Wi-Fi network. Run the preview on a computer reachable from the phone. In a hosted session such as Claude on the web, download the HTML and use a local computer for the Wi-Fi preview. Stop the preview with Ctrl+C when finished.

```sh
node "<skill-directory>/scripts/preview-on-phone.mjs" "<candidate-html>" "<Wi-Fi IPv4 address>"
```

3. At normal zoom in portrait orientation, read the body text, the densest table, and numbers and legends in figures. Check navigation from the table of contents and vertical scrolling. Check landscape orientation when needed. Record the device model, browser, orientation, and pages reviewed. If a physical phone is unavailable, check at phone width and report the status of physical-device verification separately.

## Verification checklist

Complete each available check. Record any browser, OCR, or physical-phone checks that remain pending.

- [ ] The screen styles for `.grad` include all four CSS declarations.
- [ ] The gradient class is present on the KPI and on the cover title or an emphasized phrase.
- [ ] The gradient starts with a dark shade of the accent color.
- [ ] Headings state takeaways, source lines are present, and the table of contents and page numbers match the structure.
- [ ] Body text is 18px with 1.8 line height, and body text and tables fit narrow screens without horizontal overflow.
- [ ] Every page of the final candidate has been checked for overflow, footer overlap, and unintended collisions between text blocks or between figures and text.
- [ ] Image OCR and canvas results have been reviewed against the rendered PNGs. Text inside figures is free of overlap and clipping, and the physical-phone check results are recorded.
- [ ] A4 print preview shows every page in order, including the table of contents and footers, with no extra blank pages.

## Deliverable

- Deliver one standalone `.html` file as a download or with a file link the user can open. In Claude on the web, attach the HTML file to the response. Mention the accent color and any pending checks.
- If essential information is missing, identify what is needed and ask for it.
