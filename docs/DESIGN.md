# Design decisions

On 15 December 2026 Cem selected Night Exposure with Fine lines, lighter custom lettering and smaller Newsreader. This is the baseline for further work.

The sky should be a complete still. A brush gathers star trails into points. Linger and a few fine connections appear between the stars. A fast pass leaves the reading area steady. Keep touch scrolling, reduced motion and a static fallback. Reserve the landscape for the homepage.

The name is drawn in cream and vermilion. Keep the contrast between geometric capitals and a serif introduction. Newsreader uses different optical sizes for headings and body text. At default settings, the name is capped at 324px on narrow layouts and 432px on desktop. Body type runs from 17px to 20px. Check both sides of the 710px layout change.

## Working method

Preserve the accepted version in Git. Choose one question about a reader’s experience. Hold the words, surrounding page and viewport steady. Take the disputed element away. If the cut loses something valuable, restore just enough to recover it.

The constellation study is the example. Removing the chart markings let the stars stand out, but obscured the figures. Delaying the fine lines let someone find the pattern before it was confirmed. This is why the timing matters.

Check stillness, tentative interaction and rapid movement. Also follow a shared link directly into a piece. Technical checks can find defects. Reader responses and editorial choices decide what stays.

## Line and colour

Cem selected this style for stories and book illustrations. Start with the [five line drawings](../src/assets/book-art/) whose filenames end in `-line.svg`. The older `-a` and `-b` pairs are an archive of subject ideas. The [naming quiz](../public/curiosities/names/art/) is a reference for economical contours. Keep the quiz drawings neutral so the art never gives away the answer.

1. Read the work through the end. Choose one subject or relationship a reader will recognise. For a review, draw from the world of the book. Let the prose carry the experience of reading it. For fiction, leave the outcome open.
2. Draw an original SVG on a 640 × 400 canvas. Let one long curve or diagonal lead the eye. Use as many paths as the drawing needs. Avoid publisher jackets and generated images.
3. Draw warm ivory contours (`#ffe8be`) over the page navy (`#090f1a`). Give vermilion (`#ff5c32`) the focal point and blue (`#315889`) the supporting shape. Leave room for the eye to complete an edge. Test the line alone, then restore the colour and check where attention goes first.
4. Start with a 3.1-unit stroke and round caps and joins. Check at 640, 240 and 100 pixels. The [CSS](../src/styles/illustration.css) strengthens small drawings. If a feature disappears, compare a weight change with a simpler drawing. Keep the surrounding text fixed.
5. Give the SVG a title and a concise image description. Set the entry’s optional `artwork` field to the filename without `.svg`. A short piece can stand on its own.

### Decisions worth carrying forward

| Work | Why the drawing looks this way |
| --- | --- |
| [Sight and Touch](../src/assets/book-art/sight-and-touch-line.svg) | A fingerprint conveyed touch but left Edward alone. The line from his earpiece becomes Sydney’s blue profile. Two warm faces meet across it, holding both conversations in one still. |
| [The Wheel of Time](../src/assets/book-art/the-wheel-of-time-line.svg) | The serpent passes in front of the spokes. Removing a competing blue slash made the crossing readable. |
| [Dragonlance](../src/assets/book-art/dragonlance-line.svg) | The long neck leads to the eye. The three moons place the dragon in Krynn. |
| [Atlas Shrugged](../src/assets/book-art/atlas-shrugged-line.svg) | The rails and windows converge. Cutting most of the bridge supports gives the train the strongest diagonal. |
| [Powder Mage](../src/assets/book-art/powder-mage-line.svg) | Removing the strap cleared the jaw. A sweep of powder continues the gesture of the plume. |
| [Orbit](../public/favicon.svg) | A crescent C and a vermilion disc connect the name to the night sky. Preserve the gap between them on light and dark tabs at 16 and 32 pixels. |

For new work, add one sentence recording the intended first impression, a cut or alternative, and why the final choice survived. Group related series under one note. Keep draft material and unpublished details in local notes.

## Library and navigation

Cem liked the grouped shelf without a separately maintained featured row, wanted a text index and asked to keep Shelf and Passages as visible display options. Spread and Wall are retired. Keep one collection, one filter state and the reader’s place across all three views. Favourites come first. A small collection shares one grid so a verdict with one book doesn’t take up an entire row.

The current implementation uses Orbit as the home link and groups the section links together. Removing the library heading left the controls floating without a title. The italic Newsreader heading now shares the controls’ row on wide screens. The grouped buttons distinguish changes of view from links to other pages. These layout details are proposals for Cem to judge. Check the four-book and large collections, including a return from a passage, before revisiting them.
