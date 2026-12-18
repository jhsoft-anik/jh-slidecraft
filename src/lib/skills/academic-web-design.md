# Academic Web Design (16:9 Projector Stage)

Source: distilled for JH SlideCraft from the studio master instruction for
interactive 16:9 academic web presentations (AI Studio export), the
`anthropics/skills` pptx skill ("Design Ideas", colour palettes, QA), and
the `anthropics/skills` theme-factory palettes. Adapted to this app's
slide model: fixed 1280×720 stage, editable shapes/icons/charts/tables.

## Projector readability first

- **Bold, dark, crisp text.** Body copy stays near-black on white/light
  surfaces (`#020617`–`#0F172A`); headings are bolder and larger. Faded or
  low-contrast grey body text is a defect, not a style.
- **Contrast floor:** body and caption text ≥ 4.5:1 against its background;
  only large display text (≥24px) may sit at 3:1.
- **One hue per part.** Give each topic/part a single accent (royal blue
  `#1D4ED8` for Part 1, emerald `#059669` for Part 2 in the reference
  design) and keep supporting tones quieter. Colour-code sections, never
  rainbow-code bullets.
- **Numbers in mono.** IDs, figures, units and code use a monospace face
  with tabular numerals so digits align and never split across lines.
- Prefer light content surfaces for unknown venues; use the bold accent
  for the cover and section moments only.

## Slide composition (16:9)

- **Institutional header rhythm:** a compact top line (course/brand +
  context) followed by whitespace — not a decorative stripe. Titles sit
  at the same position on every content slide.
- **12-column split when it helps:** text left (about 5/12), visual right
  (about 7/12) for explained concepts; two balanced columns for
  comparisons; a tight grid for indexes and rosters.
- **Every content slide carries a visual element** — icon, chart, table,
  diagram shape or image. Title-plus-bullets alone is not a slide.
- **Cards, not bars:** separate blocks with white surfaces, subtle borders
  and soft tints. Do not add edge stripes, side rails or accent lines
  under titles.
- **One message per slide**, at least 30% whitespace, 0.5" minimum margins.
  Cut words before shrinking type.

## Typography

- Slide title 36–44pt bold · section header 20–24pt bold · body 14–16pt ·
  captions 10–12pt muted. Titles must visibly outrank body.
- Pair one heading face with one body face per deck; mono only for
  numbers, IDs and code.
- Left-align body and lists; centre only covers and section titles.
- Bengali/bilingual body needs ~15% more line height than Latin.

## Colour systems worth stealing (adapt, don't copy blindly)

| System | Dominant | Supporting | Sharp accent |
| --- | --- | --- | --- |
| Academic Pro | Royal blue `1D4ED8` | Ice `DBEAFE`, slate `475569` | Emerald `059669` (Part 2) |
| Midnight Executive | Navy `1E2761` | Ice blue `CADCFC` | White |
| Teal Trust | Teal `028090` | Seafoam `00A896` | Mint `02C39A` |
| Coral Energy | Coral `F96167` | Gold `F9E795` | Midnight `2F3C7E` |
| Forest & Moss | Forest `2C5F2D` | Moss `97BC62` | Cream `F5F5F5` |

Pick palettes that belong to the topic: if the colours would work
unchanged in a different deck, they are not specific enough.

## Deck flow for group/academic talks

1. Cover: institution/course header, bold title, subtitle, topic chips.
2. Index/agenda: clickable order with presenter/section assignments when
   the deck is a group production; otherwise a plain agenda.
3. Speaker intro (group decks): who presents what comes next.
4. Content: definition → mechanism → evidence/example, one idea each.
5. Closing: recap + a prominent questions banner.

## QA before shipping

- Render every slide and look at the images fresh: overflow first, then
  overlaps, <0.3" gaps, uneven whitespace, low-contrast text/icons.
- Titles at identical heights across same-type slides; chart labels
  styled identically on every chart.
- No leftover placeholder text; numbers keep their unit on the same line.
