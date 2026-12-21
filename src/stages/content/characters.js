// The voices the stages' speech engine can speak with (src/stage/voices.js, src/stage/speech.js). The stages
// themselves have no characters: the game's own voice asks. The list comes from the stages' earlier life,
// and the speech engine still picks a voice from it.
//
// Pure data: no DOM, no storage.
//
//   name     how the game says it ('the bear')
//   height   how tall the character stands, in drawing units (the dino is 232); the order below is by height
//   nature   for whoever writes their lines
//   likes    the same
//   voice    pitch and rate on top of the one device voice (src/stage/voices.js)
//
export const PIKO = 'piko';

export const CHARACTERS = {
  piko: {
    name: 'Piko',
    height: 200,
    nature: 'calm, curious, lives in the treehouse',
    likes: 'riddles at night',
    voice: { pitch: 1.0, rate: 0.85 },
  },
  polarbear: {
    name: 'the polar bear',
    height: 260,
    nature: 'cheerful, generous, never cold, sells ice cream from the van',
    likes: 'ice cream, of course',
    voice: { pitch: 0.4, rate: 0.95 },
  },
  bear: {
    name: 'the bear',
    height: 250,
    nature: 'easy-going, good-natured, always hungry',
    likes: 'honey biscuits',
    voice: { pitch: 0.5, rate: 0.7 },
  },
  kangaroo: {
    name: 'the kangaroo',
    height: 235,
    nature: 'bouncy, generous, always has something in the pouch',
    likes: 'jumping',
    voice: { pitch: 0.85, rate: 1.3 },
  },
  dino: {
    name: 'the dino',
    height: 232,
    nature: 'stormy, cheerful, wants to try everything at once',
    likes: 'sliding',
    voice: { pitch: 1.25, rate: 1.0 },
  },
  unicorn: {
    name: 'the unicorn',
    height: 225,
    nature: 'dreamy, kind, loves colours',
    likes: 'rainbows',
    voice: { pitch: 1.65, rate: 1.35 },
  },
  fox: {
    name: 'the fox',
    height: 215,
    nature: 'curious, full of ideas, looks closely',
    likes: 'riddles',
    voice: { pitch: 0.75, rate: 1.05 },
  },
  hare: {
    name: 'the hare',
    height: 200,
    nature: 'quick, impatient, talks fast',
    likes: 'carrots',
    voice: { pitch: 1.8, rate: 1.15 },
  },
  cat: {
    name: 'the cat',
    height: 185,
    nature: 'calm, independent, watches first',
    likes: 'the sun',
    voice: { pitch: 1.25, rate: 0.7 },
  },
  squirrel: {
    name: 'the squirrel',
    height: 170,
    nature: 'busy, collects everything, forgets where it is',
    likes: 'nuts',
    voice: { pitch: 1.4, rate: 1.3 },
  },
  hedgehog: {
    name: 'the hedgehog',
    height: 156,
    nature: 'thoughtful, exact, likes things tidy',
    likes: 'apples',
    voice: { pitch: 1.5, rate: 0.8 },
  },
  penguin: {
    name: 'the penguin',
    height: 150,
    nature: 'polite, careful, waddles slowly',
    likes: 'fish and cold water',
    voice: { pitch: 1.5, rate: 1.0 },
  },
  frog: {
    name: 'the frog',
    height: 140,
    nature: 'cheerful, carefree, loves water',
    likes: 'the pond',
    voice: { pitch: 0.6, rate: 1.25 },
  },
  mouse: {
    name: 'the mouse',
    height: 125,
    nature: 'small and brave, asks again',
    likes: 'cheese',
    voice: { pitch: 2.0, rate: 0.95 },
  },
  smiley: {
    name: 'Smiley',
    height: 110,
    nature: 'laughs a lot, always in a good mood, wears black sunglasses',
    likes: 'jokes',
    voice: { pitch: 0.75, rate: 0.8 },
  },
};

// Who the child can pick: everybody but Piko, tallest first.
export const PICKABLE = Object.keys(CHARACTERS).filter((c) => c !== PIKO);
