# Content Analysis & Data

Source: distilled from `anthropics/skills` (skills/pptx), `mblode/agent-skills`
(presentation-creator) and `proyecto26/slides-ai-plugin` (slide-design).

## Analyse before you build

Run this analysis over the source material BEFORE outlining. Output stays
internal — it drives the outline, it is not slide copy.

1. **Extract the three messages** the audience must still remember a week
   later. Every slide serves at least one of them, or it is cut.
2. **Classify each source block**: claim, evidence, example, definition,
   number, instruction. Claims and evidence become slides; examples move to
   speaker notes when the slide is already full.
3. **Find the numbers.** Genuine numeric trends/comparisons (2+ labelled
   values that are actual numbers) become charts. Qualitative prose never
   becomes a chart.
4. **Find the comparisons.** A structured 2–4 column comparison becomes a
   table. Sentences never do; 5+ columns never do.
5. **Find the sequences.** 3–4 ordered steps become an arrow flow. A
   3–4 level hierarchy of short labels becomes a pyramid. Anything needing
   more than four words per item is not a diagram — it is content.
6. **Find the gaps.** If the source asserts without evidence, the deck must
   say so; do not invent statistics to fill a chart.

## Layout selection table

| The content is… | Use |
| --- | --- |
| One headline idea with supporting proof | `content` |
| 2+ real labelled numbers showing a trend | `chart` |
| A 2–4 column structured comparison | `table` |
| 3–4 ordered steps, each ≤ 4 words | `arrow_flow` |
| A 3–4 level hierarchy, each tier ≤ 4 words | `pyramid` |
| Actual code or a technical listing | `code` |
| A topic opener, no body yet | `title` |
| A topic break | `section` |
| A summary with next steps | `conclusion` |

When two layouts both fit, choose the one that communicates the idea faster.

## Data honesty

- Charts only carry real numbers from the source. Never fabricate a trend to
  fill a visual slot.
- Keep chart labels consistent across the deck: same colour, font and size
  for axis and data labels on every chart; vary only when a label sits on a
  dark bar or a second axis demands it.
- Tables: header row first, 2–4 columns, at most 10 rows; trim columns
  before trimming meaning.
- Numbers keep their unit next to the figure — never split a value across
  two lines.

## Bilingual decks (বাংলা + English)

- One language per slide body. Mixed-script paragraphs in a diagram tier or
  arrow step are always wrong — Bengali script is wider and will overflow a
  4-word label.
- Keep product names, brand names and code in their original script.
- Bengali body text needs roughly 15% more line height than Latin; do not
  crowd it.
