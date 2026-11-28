import museum from './museum.config.mjs';

export default {
  title: 'Theme Gallery',
  collection: museum.collection,
  ignore: museum.ignore,
  label: museum.label,
  catchAll: museum.catchAll,
  outDir: '~/.cache/gewolbetour/museum-gallery',
  layout: { perRoom: 12 },
  wings: [
    {
      name: 'Cats', theme: 'cat', tags: { any: ['subject/cat'] },
      wallText: 'Cats make themselves at home in paintings from parlours, gardens, and places stranger still.',
    },
    { name: 'Ottoman', theme: 'ottoman', tags: { any: ['topic/ottoman-history', 'subject/ottoman-dress', 'subject/mosque', 'subject/horse'] }, wallText: 'The Ottoman world as its own painters and its visitors saw it: tiled rooms, courtyards at prayer, the city on the water.' },
    { name: 'Fantasy', theme: 'fantasy', tags: { any: ['subject/fantasy', 'subject/wizard', 'subject/dragon', 'subject/fairy', 'subject/armour', 'subject/king', 'subject/sword', 'subject/weapon', 'subject/mythology'] }, wallText: 'Sorcerers, dragons, fairies and knights: pictures of worlds that never were, painted as if they had been seen.' },
    { name: 'Love', theme: 'love', tags: { any: ['topic/courtship', 'subject/lovers', 'subject/kiss', 'subject/embrace', 'subject/couple', 'mood/tenderness', 'mood/romance'] }, wallText: 'Courtship, devotion, partings and reunions: love as painters understood it before it was given a colour.' },
    { name: 'Futurist', theme: 'futurist', tags: { any: ['mood/industry', 'subject/steam-trains', 'subject/city', 'subject/propellers', 'subject/railway', 'subject/space'] }, wallText: 'Speed, flight and the machine, broken into force lines by the painters who thought the future had already arrived.' },
    {
      name: 'Modern', theme: 'modern',
      wallText: 'Painting after 1900, when colour and form stopped describing the world and began to stand for themselves.',
      tags: { all: ['subject/interior'], any: ['subject/figure', 'subject/group', 'subject/table', 'subject/window', 'subject/studio', 'subject/abstract-painting', 'mood/intimacy', 'mood/quiet'] },
    },
    { name: 'Heavens', theme: 'almagest', tags: { any: ['subject/manuscript', 'subject/moon', 'subject/stars', 'subject/zodiac', 'subject/seven-planets', 'subject/personified-planets', 'subject/sun', 'subject/space'] }, wallText: 'The sky as it has been drawn: spheres and houses, the phases of the moon, the planets given faces.' },
    { name: 'Dusk', theme: 'piazza', tags: { any: ['mood/mystery', 'mood/strangeness', 'mood/stillness'] }, wallText: 'Empty squares, long shadows and things that should not be there. Nothing moves, and something is about to.' },
    { name: 'Snow', theme: 'winter', tags: { any: ['subject/snow', 'subject/winter', 'subject/mountain'] }, wallText: 'Snow changes how a landscape holds light. Here it quiets forests and mountains and shows the paths of those who cross them.' },
  ],
  themes: Object.fromEntries(
    ['cat', 'ottoman', 'fantasy', 'love', 'futurist', 'modern', 'almagest', 'piazza', 'winter', 'salon']
      .map((theme) => [theme, `./themes/${theme}.js`]),
  ),
};
