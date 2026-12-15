# Cem Kumral

A static Astro site for short fiction, articles, books and small browser games. The homepage illustration is drawn in code. The name is original lettering and the text uses Newsreader.

## Development

Use Node 24 and npm. From the project root run

```sh
npm ci
npm run dev
```

The development server listens on 127.0.0.1 port 4321. For the built site, run `npm run build` and then `npm run preview` on port 4338. Both default to a local draft with marked samples. Never put private manuscripts, credentials or mailing lists in this public repository.

## Publishing

- Add Markdown files to `src/content/stories`, `src/content/articles` and `src/content/library`. The [schema](src/content.config.ts) defines the fields. Set a title, description and publication date. Book reviews need an author. Stories, articles and reviews can set `artwork` to an SVG filename without the extension in `src/assets/book-art`, for example `the-wheel-of-time-line`.
- Entries default to drafts. Set `draft: false` on finished work. Layout samples carry `placeholder: true` and are excluded from release builds and the RSS feed. The sample book wall and its opinions are also preview-only.
- The homepage uses the newest writing and a short list of other work. In the absence of real writing, the development build shows a sample opening. The follow page offers RSS. The optional newsletter form needs a configured `PUBLIC_BUTTONDOWN_USERNAME`.
- `npm run build:personal` builds the personal site without drafts, samples or company pages. `npm run build:public` includes the company and checks the launch checklist first. Both write to `dist/`. Neither command deploys anything.

## Artwork

[Design decisions](docs/DESIGN.md) cover the illustration process, palette and reference drawings. Add a short note there when a new piece establishes a reusable choice. The [sky](src/sky/) uses local star data and the two foreground sizes in `public/assets/prints/`. Run `node scripts/prints.mjs` after changing the still or terrain. Then rebuild. The [asset script](scripts/assets.mjs) assembles the canvas program, fonts and generated covers for each build. It also runs before development. Restart development after changing those inputs.

## Checks

Run `npm run check` and `npm test`. With a default preview running, `node scripts/site.test.mjs` checks the sky, typography, navigation, library and games. The browser test and print generator use Playwright Core with Chromium. Set `PLAYWRIGHT_PATH` to an external installation of playwright-core if needed. The test accepts an alternate `PORT`.

See the [quiz guide](docs/NAMES-QUIZ.md) for the question bank and answer logic.

## Library

Library entries can include `genre`, `verdict`, `published` (publication year), `read` (year read) and `passages` (a list of short excerpts from the review). Years are integers. When passages are omitted the description doubles as the preview. Add an illustration with the existing `artwork` field. Shelf, Passages and Index all use these same entries. The default development library uses sample records only when there are no reviews. Release builds exclude sample records.
