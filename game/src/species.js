// species.js — the lake's cast of characters and the tackle shop.
//
// Every fish knows where it lives (depth zone), how often it shows up,
// how heavy it runs, what the market pays per kilo, and how hard it
// fights on the line. Junk is in here too: some days you catch a boot.

export const ZONES = [
  { key: 'shallows', label: 'Shallows', minX: 350, maxX: 540 },
  { key: 'midwater', label: 'Midwater', minX: 540, maxX: 760 },
  { key: 'deep', label: 'The Deep', minX: 760, maxX: 980 },
];

export function zoneForX(x) {
  for (const zone of ZONES) {
    if (x >= zone.minX && x < zone.maxX) return zone;
  }
  return ZONES[ZONES.length - 1];
}

// fight: 1 (a shrug) to 5 (hold on). rarity drives the weighted roll;
// lure upgrades multiply the weight of rare rows.
export const SPECIES = [
  {
    id: 'sunperch', name: 'Sunperch', zones: ['shallows', 'midwater'],
    weight: 30, kg: [0.2, 0.9], coinsPerKg: 20, fight: 1,
    blurb: 'Golden stripes, honest weight.',
  },
  {
    id: 'reedtrout', name: 'Reed Trout', zones: ['shallows', 'midwater'],
    weight: 22, kg: [0.5, 1.7], coinsPerKg: 28, fight: 2,
    blurb: 'Speckled and quick off the mark.',
  },
  {
    id: 'mirrorcarp', name: 'Mirror Carp', zones: ['midwater'],
    weight: 16, kg: [1.0, 3.4], coinsPerKg: 30, fight: 2,
    blurb: 'Big scales, bigger patience.',
  },
  {
    id: 'catfish', name: 'Whisker Catfish', zones: ['midwater', 'deep'],
    weight: 13, kg: [1.6, 4.8], coinsPerKg: 34, fight: 3,
    blurb: 'All whiskers and stubbornness.',
  },
  {
    id: 'pike', name: 'Ember Pike', zones: ['midwater', 'deep'],
    weight: 9, kg: [1.2, 3.9], coinsPerKg: 44, fight: 4,
    blurb: 'Runs like it owes you money.',
  },
  {
    id: 'koi', name: 'Koi of Embers', zones: ['deep'],
    weight: 4.5, kg: [0.8, 2.5], coinsPerKg: 95, fight: 3, rare: true,
    blurb: 'A coal that learned to swim.',
  },
  {
    id: 'mooneel', name: 'Moon Eel', zones: ['deep'],
    weight: 3.5, kg: [0.6, 1.9], coinsPerKg: 115, fight: 4, rare: true,
    blurb: 'Silver, slippery, half a rumour.',
  },
  {
    id: 'arowana', name: 'Gilded Arowana', zones: ['deep'],
    weight: 1.2, kg: [2.0, 5.2], coinsPerKg: 230, fight: 5, rare: true,
    blurb: 'The lake keeps one gold secret.',
  },
  {
    id: 'boot', name: 'Old Boot', zones: ['shallows', 'midwater', 'deep'],
    weight: 5, kg: [0.4, 0.4], coinsPerKg: 3, fight: 1, junk: true,
    blurb: 'Size nine. Left foot. Again.',
  },
  {
    id: 'can', name: 'Tin Can', zones: ['shallows', 'midwater'],
    weight: 4, kg: [0.1, 0.1], coinsPerKg: 10, fight: 1, junk: true,
    blurb: 'Recycling pays a coin.',
  },
];

// Roll which fish is nosing at the bobber. lureLevel lifts rare rows,
// baitLevel cuts the junk.
export function rollSpecies(rng, zoneKey, lureLevel, baitLevel) {
  const rows = SPECIES
    .filter((s) => s.zones.includes(zoneKey))
    .map((s) => {
      let weight = s.weight;
      if (s.rare) weight *= 1 + lureLevel * 0.9;
      if (s.junk) weight *= Math.max(0.25, 1 - baitLevel * 0.3);
      return { species: s, weight };
    });
  return rng.weighted(rows).species;
}

export function rollWeightKg(rng, species) {
  const [lo, hi] = species.kg;
  // Skew small: most fish are modest, the odd one is a story.
  const t = Math.pow(rng.next(), 1.6);
  return Math.round((lo + (hi - lo) * t) * 10) / 10;
}

export function valueCoins(species, kg, perfectHook) {
  const base = Math.max(1, Math.round(kg * species.coinsPerKg));
  return perfectHook ? Math.round(base * 1.5) : base;
}

// The tackle shop. Three levels each; prices in coins.
export const UPGRADES = [
  {
    id: 'rod', name: 'Longer Rod',
    blurb: 'Cast farther into the deep, reel in faster.',
    prices: [60, 140, 280],
  },
  {
    id: 'line', name: 'Braided Line',
    blurb: 'The line forgives more time in the red.',
    prices: [50, 120, 240],
  },
  {
    id: 'lure', name: 'Ember Lure',
    blurb: 'Rare fish notice you sooner.',
    prices: [70, 160, 320],
  },
  {
    id: 'bait', name: 'Honey Bait',
    blurb: 'Wider bite window, less junk.',
    prices: [45, 110, 220],
  },
];
