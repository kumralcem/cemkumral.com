// gewolbeTour deployment for the paintings collection, served at /curiosities/museum/.
//
//   gewolbetour dev     --config curiosities/museum/museum.config.mjs
//   gewolbetour publish --config curiosities/museum/museum.config.mjs
//
// The collection is read, never written. Wings come from tags already in the
// notes; only the tombstone fields and headings listed under `label` are published.
export default {
  title: 'Paintings',
  collection: '~/Paintings',
  // Source notes record where an image was found; they are not works.
  ignore: ['.obsidian', '.trash', 'Source.md', 'Source — *.md'],

  wings: [
    { name: 'Cats', tags: { any: ['subject/cat'] }, theme: 'paper' },
    { name: 'Horses', tags: { any: ['subject/horse'] }, theme: 'salon' },
    { name: 'Sea and Water', tags: { any: ['subject/sea', 'subject/water'] }, theme: 'daylight' },
    { name: 'Snow', tags: { any: ['subject/snow'] } },
    { name: 'Prints and Illustrations', tags: { any: ['art/print', 'art/illustration'] } },
    { name: 'Women', tags: { any: ['subject/woman', 'subject/women'] }, theme: 'salon' },
    { name: 'Men', tags: { any: ['subject/man'] }, theme: 'sublime' },
    { name: 'Interiors', tags: { any: ['subject/interior'] }, theme: 'daylight' },
    { name: 'Trees and Forests', tags: { any: ['subject/tree', 'subject/forest'] }, theme: 'sublime' },
    { name: 'Night', tags: { any: ['subject/night'] }, theme: 'nocturne' },
    { name: 'Dogs', tags: { any: ['subject/dog'] }, theme: 'paper' },
  ],
  catchAll: 'The Collection',

  themes: {
    daylight: './themes/daylight.js',
    salon: './themes/salon.js',
    paper: './themes/paper.js',
    nocturne: './themes/nocturne.js',
    sublime: './themes/sublime.js',
  },

  label: {
    tombstone: [
      { field: 'creator', from: ['creator', 'attributed_creator'] },
      { field: 'title', from: ['title'] },
      { field: 'date', from: ['date_created', 'attributed_date'] },
      { field: 'medium', label: 'Medium', from: ['medium', 'attributed_medium'] },
      { field: 'dimensions', label: 'Size', from: ['dimensions'] },
      { field: 'collection', label: 'Collection', from: ['collection'] },
      { field: 'accession_number', label: 'Accession number', from: ['accession_number'] },
    ],
    // Provenance, media credits, attribution reviews and research logs stay private.
    text: ['Visual description'],
  },

  // Generated content and app, kept out of this repository.
  outDir: '~/.cache/gewolbetour/museum',

  // Not set yet: the site's hosting is undecided. An rsync destination for
  // /curiosities/museum/ goes here, e.g. 'me@host:/var/www/cemkumral.com/curiosities/museum'.
  // publish: '',
};
