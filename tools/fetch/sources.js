// Everything that is fetched, and from where. Checksums are the ones npm publishes for these versions.
const npm = (name, version, integrity) => ({ url: `https://registry.npmjs.org/${name}/-/${name.split('/').at(-1)}-${version}.tgz`, integrity, max: 30e6 });

// Project Gutenberg asks scripts to stay off its main site, so this uses the project's own mirror, slowly.
const gutenberg = (id) => {
  const folder = `https://gutenberg.pglaf.org/${[...String(id)].slice(0, -1).join('/')}/${id}`;
  return { urls: [`${folder}/${id}-0.txt`, `${folder}/${id}.txt`], max: 8e6 };
};

export const HOSTS = ['registry.npmjs.org', 'gutenberg.pglaf.org', 'collectionapi.metmuseum.org', 'images2.metmuseum.org'];

export const PDF_READER = npm('pdfjs-dist', '6.5.438', 'sha512-vg8Pw1x+AFKy4AMDvhuWl5cOYV8d698UoEANoFFhc79hqXDnZQqnOXoxw3HG907WHOg1JYOvLhP756boddFxpA==');

export const FONTS = [
  { family: 'Fredoka', file: 'fredoka', weights: '300 700', ...npm('@fontsource-variable/fredoka', '6.0.0', 'sha512-QZaWCyfSs/bl+kb+txg5sSknBKN5kvmN/HOI4qBuzEBt+dLiaZa8pcNzpk6UB1KMCADozGAEHWBFidGniuFmIA==') },
  { family: 'Nunito', file: 'nunito', weights: '200 1000', ...npm('@fontsource-variable/nunito', '6.0.1', 'sha512-F6mASrzArPyGJWAeMdOsan5cLml6bpAsDKNBCK8MwHkbB9B1f4xfJRLDh4DRL1QDTxSU1tplFIFa3bYIpcvYpg==') },
  { family: 'Caveat', file: 'caveat', weights: '400 700', ...npm('@fontsource-variable/caveat', '6.0.1', 'sha512-QwFAezobA9u7BXYjWMWWfd70dfps/wLBGBNwKa78x7meT/b/vdyzOkFZ9zKz0E3WxNrGK7Zu5arvpwb8aGERvg==') },
];

export const BIBLE = { verses: 31102, ...gutenberg(10) };

// chapters is how many the printed book has. A text that does not match is not installed.
export const BOOKS = [
  ['persuasion', 105, 24], ['the-age-of-innocence', 541, 34, { stop: 'A Note on the Text' }], ['the-secret-garden', 113, 27], ['the-enchanted-april', 16389, 22],
  ['anne-of-green-gables', 45, 38], ['jane-eyre', 1260, 38], ['treasure-island', 120, 34, { fixes: [['XXVII\nNarrative', 'XVII\nNarrative']] }], ['little-women', 514, 47],
  ['the-wind-in-the-willows', 289, 12], ['pride-and-prejudice', 1342, 61, { fixes: [['Chapter I.]', ']\n\nCHAPTER I.\n\n']], stop: 'CHISWICK PRESS' }], ['a-little-princess', 146, 19], ['a-christmas-carol', 46, 5],
].map(([id, number, chapters, cleaning]) => ({ id, chapters, cleaning, ...gutenberg(number) }));

// The museum lists its pictures under the first address, which now sends every visitor on to the second.
export const pictureUrl = (url) => encodeURI(decodeURI(url)).replace(/^https:\/\/images\.metmuseum\.org\//, 'https://images2.metmuseum.org/');

// Open Access pictures of The Metropolitan Museum of Art. The museum must still say they are public domain.
export const PAINTINGS = [
  [436535, 'Wheat Field with Cypresses'], [436524, 'Sunflowers'], [437658, 'Study for "A Sunday on La Grande Jatte"'],
  [45434, 'Under the Wave off Kanagawa'], [11145, 'The Veteran in a New Field'], [435882, 'Still Life with Apples and a Pot of Primroses'],
].map(([id, title]) => ({ id, title, url: `https://collectionapi.metmuseum.org/public/collection/v1/objects/${id}`, max: 1e6 }));
export const PICTURE_MAX = 6e6;
