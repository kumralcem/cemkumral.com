# Who’s in a name?

Full-page quiz for Curiosities at `/curiosities/names/`. The 58 questions are a draft selection for Cem’s review. Each question presents two origin stories in large panels: side by side on desktop, stacked on narrow screens. The quiz opens with ten questions. Players can choose all 58 in the toolbar.

The rule is whether the item’s name comes from a real person. An indirect connection through a nickname, title or branded ingredient counts. A descriptive name, a place name or a reference to a fictional name or show counts as another origin. A person inventing something or coining a word is not enough. In particular, Python refers to the comedy show, while robot comes from a word for labour. Its decoy, Pieter Pijton, plays on the Dutch ij often being written as y.

## Content and difficulty

`src/data/names-quiz.json` is the question bank. `selected: true` marks the examples supplied by Cem, including ordinary chocolate cake. The other entries are suggestions. Every entry includes a context to distinguish different uses of the same name, an answer explanation and a source link. Change wording, sources, difficulty and presentation order there without touching the interface. The array itself is the order: move a whole question object to move it in the quiz. There is no runtime sorting or question shuffling.

### Editing the two options

The file is plain JSON, formatted with one field per line for manual editing. Each question has:

- `personOrigin`: a `title` (such as “Henry Shrapnel”) and a short `description` of the proposed person-based origin.
- `otherOrigin`: a `title` and `description` of the proposed alternative origin.
- `isEponym`: `true` if `personOrigin` is correct, `false` if `otherOrigin` is correct. Panel positions are shuffled, so this does not mean left/right or top/bottom.
- `explanation`: the factual answer revealed after choosing or skipping, independent of the option wording.
- `sourceTitle` and `sourceUrl`: the supporting source for the true origin.
- `difficulty`: an editorial label from 1 to 5, not a sorting instruction.
- `shortRound`: `true` to include the question in the 10-question version. Mark ten entries; they retain their JSON array order. If fewer are marked, the quiz fills the remaining places from the start of the array.
- `note`: an optional caveat shown with the answer.
- `image` (inside each origin): the file name of its drawing in `public/curiosities/names/art/`.

### Drawings

Every origin has a continuous single-line drawing: a head-and-shoulders portrait for each person (real or invented), and an object or small scene for each other origin. Decoys are drawn with the same care and framing as the true origins, so the picture never gives the answer away. Each file is a 240 × 240 SVG with thin round strokes and no fills, text, styles or scripts; the page uses it as a CSS mask, so it takes the theme colour and turns the accent colour on hover and on the correct answer. To replace one, keep the same root element, or point `image` at a new file. The tests check that every referenced drawing exists, that the files are plain stroke SVGs, and that there are no unreferenced files.

Exactly one option is true. The other story is an authored fictional decoy, not another researched theory. For example, shrapnel contrasts Henry Shrapnel with an invented French cutting-injury origin. The interface identifies the decoy on reveal, and invented names or translations must not be carried into factual explanations or treated as source-backed claims. Keep the two descriptions similar in length and specificity. Add or remove whole question objects using normal JSON syntax; do not leave trailing commas.

Each question has a difficulty from 1 (familiar) to 5 (less obvious). These are provisional editorial judgments, not audience research. Bluetooth and quisling are in the first tier, following Cem’s preference. Familiarity will vary by audience, so a later pass can move questions between levels without changing the quiz code. Reordering the array controls the actual progression; changing a difficulty label alone does not move a question.

A full run follows the JSON array exactly. The short round follows the same order for entries marked `shortRound: true`. A retry preserves the order in which the missed questions appeared. Only the two answer panels change sides at random. Snowflake, Arizona is immediately followed by Show Low, Arizona in both round lengths; keep them adjacent when editing. The snow-crystal, Origami and Tsunami questions have been removed. Pasteurization remains, with a purification-based decoy rather than the earlier pasture story.

## Research notes

Sources were checked on 11 November 2026. Most everyday word origins use the Online Etymology Dictionary. Bluetooth, Velcro and Python use their organisations’ own accounts. Snowflake uses Arizona Commerce Authority’s town profile; PageRank uses Stanford teaching materials. The cake explanation distinguishes Samuel German’s chocolate from the later cake recipe.

Some attractive stories deserve restraint. The sandwich’s gambling story and the reason behind silhouette’s association with the finance minister are qualified. The Black Forest cake answer avoids choosing between competing regional naming stories. Guillotin is not credited as inventor. A-logging is retained as requested, with an explicit note that the etymology is documented in community sources; stronger sourcing and final inclusion remain open for editorial review. The person option names Anthony LoGatto and connects him to the alias A-Log, without repeating personal allegations about him. The spelling and alias are also documented in the [Logan Awards juror biography](https://www.loganawards.com/archive/2012-winners/2012-jurors/). Show Low’s source, added on 12 November, is the city’s own history page; its card-game account is presented as a local story.

The additions checked on 28 November 2026 are Pilates (Joseph Pilates), eddy currents (a water-flow analogy; the separate name Foucault currents is an eponym), Bolivia (Simón Bolívar), Burma (the Bamar people) and mewing (the Mew surname). Bolivia’s plant story and mewing’s imageboard catgirl story are authored decoys. Burma follows Bolivia immediately, contrasting a country named for an individual with one whose name refers to a people. Belize was omitted because its proposed etymologies are disputed. These additions leave the existing ten short-round flags unchanged.

The December 2026 review added Platonic (Plato, via Ficino’s amor platonicus), jeans (Genoa), Dobermann then Rottweiler (a person, then a town), Ferris wheel, limousine (the Limousin region), the Tony Awards (Antoinette Perry) then the Emmy Awards (Immy, a camera-tube nickname), sideburns (Ambrose Burnside), coach (Kocs, Hungary), salmonella (Daniel Salmon) and derrick (Thomas Derrick, a hangman). It removed telescope, sponge cake, laser, volt, magnolia, pumpkin and crayon as weaker or overlapping, and moved Black Forest cake to follow German chocolate cake. Etymonline blocks automated fetches from the VPS, so those new Etymonline links were not re-read on the day; the Tony Awards page was.

## Review and implementation

In the private draft, expand “Review all 58 questions (spoilers)” on the results screen to inspect the full bank in JSON array order, including both stories and which one is a decoy. This review control is omitted from a public build. The whole site remains subject to the existing publication checklist.

The full bank currently has 58 scored questions.

The bank and sampling/scoring logic are separate from the browser controller and page styles. There is no timer, storage, account, analytics or backend. Answering locks the choices; advancing is explicit. Skipping reveals the explanation and includes that question in the retry. Results include an expandable review of every question in the round. Buttons use native keyboard behavior, with 1/2 shortcuts for the two visible options; these shortcuts do not run inside form inputs. Question and result headings receive focus on navigation, and feedback uses a live region.

Design check: the two choices occupy the main available area equally. On narrow screens they stack, and longer content may scroll vertically rather than being clipped. This follows the reflow principle in [W3C’s guidance](https://www.w3.org/WAI/WCAG22/Understanding/reflow.html); it is not a claim of a full accessibility audit or user study.

Checks: `node --test scripts/names-quiz.test.mjs`, `npm run check` and `npm run build`.
