// The ten rolls, as listed on Wolt in December 2026.
// To change a price, a name or the look of a roll, edit it here. Every page uses this file.

export type Lang = 'sk' | 'en';
export type Topping = {
  shape: 'crumb' | 'flake' | 'seed' | 'berry' | 'heart' | 'shard';
  colors: string[];
  count: number;
  size: number;
  /** how far from the centre the topping spreads, 0 to 1 */
  spread?: number;
};

export type Flavour = {
  id: string;
  price: number;
  popular?: boolean;
  winter?: boolean;
  name: Record<Lang, string>;
  text: Record<Lang, string>;
  /** background of the page while this roll is on show, and the text colour on it */
  paper: string;
  ink: string;
  look: {
    cream?: string;
    glaze?: { color: string; reach: number; drip: number; gloss?: number };
    drizzle?: { color: string };
    toppings?: Topping[];
  };
};

const WHITE = '#fffaf0';

export const flavours: Flavour[] = [
  {
    id: 'cream-dream',
    price: 2.9,
    popular: true,
    name: { sk: 'Cream dream', en: 'Cream dream' },
    text: {
      sk: 'Náš biely krém a nič viac. Klasika, ktorou je dobré začať.',
      en: 'Our white cream and nothing else. The classic, and a good place to start.',
    },
    paper: '#c95f22',
    ink: '#fff7ea',
    look: { cream: WHITE },
  },
  {
    id: 'karamel',
    price: 3.2,
    name: { sk: 'Karamel', en: 'Caramel' },
    text: {
      sk: 'Biely krém zaliaty hustým karamelom, ktorý steká až na papier.',
      en: 'White cream under thick caramel that runs all the way down to the paper.',
    },
    paper: '#8fc0bd',
    ink: '#17201f',
    look: { cream: WHITE, glaze: { color: '#8f4a10', reach: 1.0, drip: 0.5 } },
  },
  {
    id: 'slany-karamel',
    price: 3.2,
    name: { sk: 'Slaný karamel', en: 'Salted caramel' },
    text: {
      sk: 'Karamel so soľou. Keď sme v roku 2021 otvorili, predávala sa práve táto najviac.',
      en: 'Caramel with salt. When we opened in 2021, this was the one that sold the most.',
    },
    paper: '#f4cf6b',
    ink: '#2a1a08',
    look: {
      cream: WHITE,
      glaze: { color: '#7f3606', reach: 1.02, drip: 0.46 },
      toppings: [{ shape: 'shard', colors: ['#ffffff', '#fdf6ea'], count: 46, size: 0.03, spread: 0.7 }],
    },
  },
  {
    id: 'cokolada',
    price: 3.2,
    name: { sk: 'Čokoláda', en: 'Chocolate' },
    text: {
      sk: 'Tmavá čokoládová poleva na bielom kréme.',
      en: 'Dark chocolate glaze over white cream.',
    },
    paper: '#f0b8a2',
    ink: '#2b120a',
    look: { cream: WHITE, glaze: { color: '#2c110a', reach: 0.98, drip: 0.56, gloss: 1 } },
  },
  {
    id: 'coko-karamel',
    price: 3.2,
    name: { sk: 'Čoko-karamel', en: 'Choco-caramel' },
    text: {
      sk: 'Pre tých, čo sa nevedia rozhodnúť. Dostanete oboje.',
      en: 'For anyone who cannot decide. You get both.',
    },
    paper: '#f3dcae',
    ink: '#2b1608',
    look: {
      cream: WHITE,
      glaze: { color: '#8f4a10', reach: 1.0, drip: 0.44 },
      drizzle: { color: '#2c110a' },
    },
  },
  {
    id: 'karamel-arasidove-maslo',
    price: 3.2,
    name: { sk: 'Karamel a arašidové maslo', en: 'Caramel and peanut butter' },
    text: {
      sk: 'Karamel zmiešaný s arašidovým maslom na bielom kréme.',
      en: 'Caramel mixed with peanut butter on white cream.',
    },
    paper: '#5d8f86',
    ink: '#fffaf0',
    look: {
      cream: WHITE,
      glaze: { color: '#a5692f', reach: 1.0, drip: 0.4, gloss: 0.35 },
    },
  },
  {
    id: 'biela-cokolada-ovocie',
    price: 3.2,
    popular: true,
    name: { sk: 'Biela čokoláda a ovocie', en: 'White chocolate and fruit' },
    text: {
      sk: 'Biela čokoláda a červené ovocie, ktoré sladkosť pekne skrotí.',
      en: 'White chocolate and red fruit that keeps the sweetness in check.',
    },
    paper: '#f2a9b4',
    ink: '#3b0a18',
    look: {
      cream: '#fffaf0',
      glaze: { color: '#f6e4bd', reach: 1.08, drip: 0.48, gloss: 0.6 },
      toppings: [
        { shape: 'berry', colors: ['#b3122f'], count: 5, size: 0.2, spread: 0.42 },
        { shape: 'crumb', colors: ['#b3122f', '#d32a45', '#8f0d25'], count: 150, size: 0.042, spread: 0.8 },
      ],
    },
  },
  {
    id: 'pistacie-biela-cokolada',
    price: 3.5,
    popular: true,
    name: { sk: 'Pistácie s bielou čokoládou', en: 'Pistachio with white chocolate' },
    text: {
      sk: 'Hustá pistáciová poleva na bielom kréme. Sladká, oriešková a poriadne zelená.',
      en: 'Thick pistachio glaze on white cream. Sweet, nutty and properly green.',
    },
    paper: '#2f5140',
    ink: '#f6f5e2',
    look: {
      cream: '#fffaf0',
      glaze: { color: '#7c7a35', reach: 0.98, drip: 0.6, gloss: 0.7 },
      toppings: [{ shape: 'crumb', colors: ['#8fa03c', '#b9bf62', '#6f7f2c'], count: 80, size: 0.06, spread: 0.6 }],
    },
  },
  {
    id: 'cokolada-slivka-pernik',
    price: 3.5,
    winter: true,
    name: { sk: 'Čokoláda, slivkový lekvár a perník', en: 'Chocolate, plum jam and gingerbread' },
    text: {
      sk: 'Čokoláda so slivkovým lekvárom a perníkovým korením. Zima v jednej rolke.',
      en: 'Chocolate with plum jam and gingerbread spice. Winter in one roll.',
    },
    paper: '#c3a2cf',
    ink: '#260f2e',
    look: {
      cream: WHITE,
      glaze: { color: '#2a0f0c', reach: 1.06, drip: 0.58, gloss: 1 },
      toppings: [{ shape: 'crumb', colors: ['#9c5a26', '#b87434', '#7d431a'], count: 70, size: 0.042, spread: 0.6 }],
    },
  },
  {
    id: 'biela-cokolada-mak',
    price: 3.5,
    winter: true,
    name: { sk: 'Biela čokoláda s makom', en: 'White chocolate with poppy seed' },
    text: {
      sk: 'Chuť makovníka v tvare osieho hniezda.',
      en: 'The taste of Slovak poppy seed cake in the shape of a cinnamon roll.',
    },
    paper: '#86a3d0',
    ink: '#0f1a30',
    look: {
      cream: '#fffaf0',
      glaze: { color: '#faf2e2', reach: 1.04, drip: 0.55, gloss: 0.7 },
      toppings: [{ shape: 'seed', colors: ['#23242e', '#3a3b4a', '#14141b'], count: 420, size: 0.015, spread: 1 }],
    },
  },
];

export const flavourById = (id: string) => flavours.find((f) => f.id === id)!;
export const FIRST_FLAVOUR = 'pistacie-biela-cokolada';
