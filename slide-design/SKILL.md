---
name: slide-design
description: Creates HTML presentation slides (1280×720) using an Apple-style design system with titles that state a takeaway, one piece of visual evidence per slide, and a single accent-color gradient. Use for presentations and slide decks. Use document-design for reports and other documents meant to be read.
---

# slide-design

Create HTML slides. Use document-design for documents meant to be read.

## Required rules

1. **Start from the bundled [template-apple.html](template-apple.html).** Keep the scaling to fit the viewport width and height inside `#viewer`, the navigation buttons, and the print CSS when replacing the content or changing the slide count.
2. **Use all four `.grad` declarations below for gradient text on screen.**
3. **Write each slide title as a complete sentence that states a takeaway.** The titles alone should tell the story.
4. **Use one piece of visual evidence per slide.** Remove elements unrelated to the takeaway.
5. **Run the available verification checks before delivery.** Fix any issues found and state which checks were unavailable.

## Workflow

1. Match the slide count to the content. The default is six slides. Use a cover, a statement slide with the conclusion as one large sentence, a three-column key-points slide, a two-card comparison highlighting the recommended option, a data slide with a chart and one large figure, and a three-line summary with a next action.
   - Add key-points, comparison, or data slides for additional takeaways. Keep one takeaway per slide. For shorter material, combine the key points and comparison and use four or five slides.
   - Keep the content complete and avoid padding it to reach a fixed slide count.
2. Choose an accent from the table below. Vermilion is the default.
3. Copy the template and replace the text. Check that all required CSS is present.
4. Wrap the key phrase of the statement in `<span class="grad">`. Use `class="num grad"` for the large KPI figure and `class="fill bar-hot"` for the highlighted chart bar.
5. Follow the type sizes below. If the content does not fit, move a takeaway to the next slide.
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
.bar-hot{background:linear-gradient(180deg,var(--accent-bright),var(--accent));}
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

Use a white background, large bold type, centered cover and statement slides, gray secondary text (`#6e6e73`), a pill-shaped next-action bar, and light gray cards (`#f5f5f7` with 24px corner radius). Use one accent with a monochrome palette. Reserve the accent for gradients, kickers, badges, and check marks. Place decorative elements only in unoccupied space.

- If a logo is requested, embed it as Base64 and place it at the left of the header. Size it at 84px on the cover and 34px on other slides.
- On phones, preserve the 16:9 aspect ratio and put the navigation buttons below the slide area. Print all slides on individual 16:9 landscape pages. Render gradient text in the dark accent color when printing.

## Type sizes and spacing

Use these values for the 1280×720 layout. The reference check on December 8, 2026 used Microsoft’s guidance to avoid sizes below 18pt and the DISCAS audiovisual standard.

- Cover title 64px, slide title 48px, statement 64px, lead 28px
- Body text and bullets 32px, second-level bullets 27px, card text 25px, card headings 30px
- Line height 1.8 for body text, 1.7 for leads, 1.65 for key-point cards, and 1.7 for comparison-card bullets
- Figure and chart labels 23px, data labels 24px bold, source lines 20px, footers 17px
- KPI figures 112px for a single figure or 72px side by side, with 23px labels. Use 36px body text for large rooms or screen sharing.

## Common pitfalls

- If the gradient disappears, check all four `.grad` declarations, especially `color:transparent` and `-webkit-background-clip:text`.
- Copy the template and replace the text in place to preserve its layout.
- To preview multiple versions, embed them in one file and switch between them with buttons. Avoid iframes, which can appear blank in the in-app preview. Carry over only `font-family` from each version’s body styles so centering and `100vh` rules do not shift the layout.

## Pre-delivery layout check

After preparing the candidate HTML, run the bundled [check-layout.mjs](scripts/check-layout.mjs) when the required tools are available.

```sh
node "<skill-directory>/scripts/check-layout.mjs" "<candidate-html>" --review-dir "<review-directory>"
```

The script uses Chromium to render desktop, phone-width, and print layouts. It checks every slide, including slides hidden in the viewer. It reports slide overflow, footer overlap, and collisions between text blocks or between figures and labels. Each report identifies the slide number, heading, and affected elements. Collision reports identify both elements. Exit code `1` indicates a layout issue, potential overlap in text drawn into an image or canvas, or a failure to capture a render or run OCR. Exit code `2` indicates an execution error. The script requires Node.js, Playwright (including the version bundled with Codex), and either Chrome or Playwright’s Chromium. Automated image checks require macOS and Swift. If automation is unavailable, use any available browser to review desktop, phone-width, and print layouts. If the environment has no browser, review the HTML and CSS for layout and print rules. In the handoff, list which rendered checks remain pending.

The checker automatically measures the bounds of images, SVGs, canvases, and template charts. Add `data-layout-figure` to CSS-drawn figures or individual SVG shapes that need their own collision checks. For a label intentionally placed over a figure, wrap just that figure and label in an element with `data-layout-overlay`. The checker still looks for collisions outside that group, slide overflow, and footer overlap.

On flagged slides, keep the font sizes and line height and split the content into slides with one takeaway each. Add the relevant sources to the new slides, update the slide numbers and total count, then rerun the check on the revised HTML.

## Check text in graphics and review on a phone

1. The layout checker uses macOS Vision OCR for images and checks where text is drawn in 2D canvases. For images, it reads the original rendering and versions separated by text color, then reports potentially overlapping text regions with their slide numbers. It can check canvas text drawn in the same color by comparing drawing positions. Mark elements such as CSS background images with `data-layout-raster`. Use `review.json` and the corresponding PNGs to review flagged areas and text inside figures. Inspect the PNGs for text that is hard for OCR to separate, such as same-color or low-resolution text, and for text pasted into a canvas as an image. Fix layout issues while preserving type sizes. Split crowded figures across slides when needed, then rerun the check.
2. Open the same candidate HTML on a physical phone. Use an existing device preview or run the command below and open the displayed URL from a device on the same Wi-Fi network. Run the preview on a computer reachable from the phone. In a hosted session such as Claude on the web, download the HTML and use a local computer for the Wi-Fi preview. Stop the preview with Ctrl+C when finished.

```sh
node "<skill-directory>/scripts/preview-on-phone.mjs" "<candidate-html>" "<Wi-Fi IPv4 address>"
```

3. At normal zoom in portrait and landscape, read the body text, figure numbers, and legends on the densest slide. Try navigating to the previous and next slides. Record the device model, browser, orientations, and slides reviewed. If a physical phone is unavailable, check at phone width and report the status of physical-device verification separately.

## Verification checklist

Complete each available check. Record any browser, OCR, or physical-phone checks that remain pending.

- [ ] The screen styles for `.grad` include all four CSS declarations.
- [ ] The gradient class is present on the statement and KPI, and one chart bar uses `.bar-hot`.
- [ ] The gradient starts with a dark shade of the accent color.
- [ ] Every slide title states a takeaway.
- [ ] Body text uses 32px and card text uses 25px as the standard sizes, and source lines are present.
- [ ] The entire slide fits at phone width, and the navigation buttons advance the deck.
- [ ] Every slide of the final candidate has been checked for overflow, footer overlap, and unintended collisions between text blocks or between figures and labels.
- [ ] Image OCR and canvas results have been reviewed against the rendered PNGs. Text inside figures is free of overlap and clipping, and the physical-phone check results are recorded.
- [ ] Print preview shows every slide in order regardless of which slide is active, with no overflow or overlap.

## Deliverable

- Deliver one standalone `.html` file as a download or with a file link the user can open. In Claude on the web, attach the HTML file to the response. Mention the accent color and any pending checks.
- If essential information is missing, identify what is needed and ask for it.
