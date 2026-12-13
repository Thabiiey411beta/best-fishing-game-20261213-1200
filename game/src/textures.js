// textures.js — every entity in the game is painted exactly once, here,
// into a PixiJS texture (Graphics baked via generateTexture). After load
// the game only moves, tints, anchors and tweens Sprites: no character,
// building or terrain is ever drawn with per-frame primitive shapes.

const PALETTE = {
  skyTop: 0x2b2350, skyMid: 0x6b3a63, skyLow: 0xc65d3b, skyHorizon: 0xf2a65a,
  sun: 0xffd98a, sunCore: 0xfff3d6,
  mountainFar: 0x4a3566, mountainNear: 0x33254d, pine: 0x201636,
  waterTop: 0x2e7d8c, waterMid: 0x1a4f63, waterDeep: 0x0c2638,
  wood: 0x7a5233, woodDark: 0x54371f, woodLight: 0x96683f,
  coat: 0x31556b, coatDark: 0x24404f, scarf: 0xe4572e, hat: 0x8a5a33,
  skin: 0xe8b08a, boot: 0x2e2a33, cat: 0x35303e,
  gold: 0xf6c453, goldDark: 0xc98f2d,
  panel: 0x1d1830, panelEdge: 0xffd98a,
};

function lerpColor(a, b, t) {
  const ar = (a >> 16) & 255, ag = (a >> 8) & 255, ab = a & 255;
  const br = (b >> 16) & 255, bg = (b >> 8) & 255, bb = b & 255;
  const r = Math.round(ar + (br - ar) * t);
  const g = Math.round(ag + (bg - ag) * t);
  const bl = Math.round(ab + (bb - ab) * t);
  return (r << 16) | (g << 8) | bl;
}

// Vertical multi-stop gradient baked as fine bands.
function gradientBands(g, width, height, stops) {
  const bands = 48;
  for (let i = 0; i < bands; i++) {
    const t = i / (bands - 1);
    let color = stops[stops.length - 1][1];
    for (let s = 0; s < stops.length - 1; s++) {
      const [t0, c0] = stops[s];
      const [t1, c1] = stops[s + 1];
      if (t >= t0 && t <= t1) {
        color = lerpColor(c0, c1, (t - t0) / (t1 - t0));
        break;
      }
    }
    g.beginFill(color);
    g.drawRect(0, (height / bands) * i, width, height / bands + 1);
    g.endFill();
  }
}

function bake(renderer, width, height, draw, resolution = 2) {
  const g = new PIXI.Graphics();
  draw(g);
  const texture = renderer.generateTexture(g, {
    resolution,
    region: new PIXI.Rectangle(0, 0, width, height),
  });
  g.destroy();
  return texture;
}

// One fish, painted side-on facing right in a 132x64 box. Shape and
// markings vary per species; the sprite is scaled by the fish's weight.
function drawFish(g, spec) {
  const { body, belly, fin, mark } = spec.colors;
  const cx = 72, cy = 32;
  const len = spec.long ? 56 : 44;      // half-length of the body
  const tall = spec.tall || 17;         // half-height of the body

  if (spec.id === 'mooneel') {
    // A silver ribbon: overlapping discs along a sine wave.
    for (let i = 0; i <= 14; i++) {
      const t = i / 14;
      const x = 16 + t * 100;
      const y = cy + Math.sin(t * Math.PI * 2.2) * 9;
      const r = 4 + Math.sin(t * Math.PI) * 6.5;
      g.beginFill(lerpColor(body, belly, t * 0.6));
      g.drawCircle(x, y, r);
      g.endFill();
    }
    g.beginFill(fin, 0.85);
    g.moveTo(14, cy - 4); g.lineTo(2, cy - 12); g.lineTo(6, cy + 2); g.lineTo(2, cy + 13); g.lineTo(14, cy + 5);
    g.closePath(); g.endFill();
  } else if (spec.id === 'boot') {
    g.beginFill(0x5a4230);
    g.moveTo(48, 6); g.lineTo(78, 6); g.lineTo(78, 34);
    g.quadraticCurveTo(104, 38, 112, 48);
    g.lineTo(112, 56); g.lineTo(48, 56);
    g.closePath(); g.endFill();
    g.beginFill(0x3d2b1e);
    g.drawRect(44, 52, 72, 7);
    g.endFill();
    g.beginFill(0x2e6f7e, 0.55);
    g.drawEllipse(84, 44, 22, 7);
    g.endFill();
    g.lineStyle(3, 0x8a6a45);
    g.moveTo(52, 14); g.lineTo(74, 14);
    g.moveTo(52, 22); g.lineTo(74, 22);
    return;
  } else if (spec.id === 'can') {
    g.beginFill(0xb9c2c9);
    g.drawRoundedRect(48, 12, 38, 42, 5);
    g.endFill();
    g.beginFill(0xe4572e);
    g.drawRect(48, 26, 38, 14);
    g.endFill();
    g.beginFill(0x8d979f);
    g.drawEllipse(67, 13, 19, 5);
    g.endFill();
    g.beginFill(0x6e787f);
    g.drawEllipse(67, 13, 9, 2.6);
    g.endFill();
    return;
  } else {
    // Tail fin fan.
    g.beginFill(fin, 0.92);
    g.moveTo(cx - len + 6, cy);
    g.lineTo(cx - len - 20, cy - tall - 4);
    g.quadraticCurveTo(cx - len - 12, cy, cx - len - 20, cy + tall + 4);
    g.closePath(); g.endFill();
    // Dorsal fin.
    g.beginFill(fin, 0.85);
    g.moveTo(cx - 16, cy - tall + 4);
    g.quadraticCurveTo(cx + 2, cy - tall - 13, cx + 18, cy - tall + 5);
    g.quadraticCurveTo(cx, cy - tall + 1, cx - 16, cy - tall + 4);
    g.closePath(); g.endFill();
    // Body.
    g.beginFill(body);
    g.moveTo(cx + len, cy);
    g.quadraticCurveTo(cx + len * 0.45, cy - tall, cx - len * 0.35, cy - tall * 0.82);
    g.quadraticCurveTo(cx - len, cy - tall * 0.4, cx - len, cy);
    g.quadraticCurveTo(cx - len, cy + tall * 0.4, cx - len * 0.35, cy + tall * 0.82);
    g.quadraticCurveTo(cx + len * 0.45, cy + tall, cx + len, cy);
    g.closePath(); g.endFill();
    // Belly light.
    g.beginFill(belly, 0.75);
    g.moveTo(cx + len * 0.92, cy + tall * 0.28);
    g.quadraticCurveTo(cx + len * 0.3, cy + tall * 0.95, cx - len * 0.4, cy + tall * 0.7);
    g.quadraticCurveTo(cx + len * 0.2, cy + tall * 0.45, cx + len * 0.92, cy + tall * 0.28);
    g.closePath(); g.endFill();
    // Markings.
    if (spec.markings === 'stripes') {
      g.beginFill(mark, 0.8);
      for (let i = 0; i < 4; i++) {
        const x = cx - 24 + i * 15;
        g.moveTo(x, cy - tall + 3);
        g.quadraticCurveTo(x + 7, cy, x, cy + tall - 3);
        g.lineTo(x + 6, cy + tall - 5);
        g.quadraticCurveTo(x + 12, cy, x + 6, cy - tall + 5);
        g.closePath();
      }
      g.endFill();
    } else if (spec.markings === 'speckles') {
      g.beginFill(mark, 0.85);
      const spots = [[-30, -6], [-16, 4], [-4, -9], [8, 2], [20, -5], [-22, 9], [2, 10], [30, 6], [-38, 2]];
      for (const [dx, dy] of spots) g.drawCircle(cx + dx, cy + dy, 2.4);
      g.endFill();
    } else if (spec.markings === 'scales') {
      g.lineStyle(2, mark, 0.55);
      for (let row = -1; row <= 1; row++) {
        for (let i = 0; i < 5; i++) {
          g.arc(cx - 26 + i * 14, cy + row * 10, 8, Math.PI * 0.15, Math.PI * 0.85);
        }
      }
    } else if (spec.markings === 'patches') {
      g.beginFill(mark, 0.9);
      g.drawEllipse(cx - 18, cy - 6, 17, 10);
      g.drawEllipse(cx + 16, cy + 5, 14, 9);
      g.drawEllipse(cx + 34, cy - 8, 9, 6);
      g.endFill();
    } else if (spec.markings === 'whiskers') {
      g.lineStyle(2.4, mark, 0.95);
      g.moveTo(cx + len - 4, cy + 3);
      g.quadraticCurveTo(cx + len + 14, cy + 8, cx + len + 20, cy + 16);
      g.moveTo(cx + len - 4, cy - 2);
      g.quadraticCurveTo(cx + len + 15, cy - 4, cx + len + 21, cy - 11);
    }
    // Pectoral fin.
    g.lineStyle(0);
    g.beginFill(fin, 0.9);
    g.moveTo(cx + 12, cy + 5);
    g.quadraticCurveTo(cx + 2, cy + tall + 4, cx - 8, cy + tall - 2);
    g.quadraticCurveTo(cx + 2, cy + 8, cx + 12, cy + 5);
    g.closePath(); g.endFill();
    // Gill curve.
    g.lineStyle(2.2, mark, 0.5);
    g.arc(cx + len * 0.52, cy, tall * 0.78, -Math.PI * 0.42, Math.PI * 0.42);
  }
  // Eye.
  g.lineStyle(0);
  const eyeX = spec.id === 'mooneel' ? 110 : cx + len * 0.68;
  const eyeY = spec.id === 'mooneel' ? cy - 4 : cy - tall * 0.28;
  g.beginFill(0xffffff);
  g.drawCircle(eyeX, eyeY, 4.4);
  g.endFill();
  g.beginFill(0x1c1626);
  g.drawCircle(eyeX + 1.2, eyeY, 2.5);
  g.endFill();
  g.beginFill(0xffffff);
  g.drawCircle(eyeX + 2, eyeY - 1.4, 1.1);
  g.endFill();
}

const FISH_ART = {
  sunperch: { markings: 'stripes', tall: 19, colors: { body: 0xf0a13c, belly: 0xffd98a, fin: 0xd96f2e, mark: 0x9c4a1e } },
  reedtrout: { markings: 'speckles', colors: { body: 0x7fae7a, belly: 0xd8e6c3, fin: 0x4f7d55, mark: 0x2f4a33 } },
  mirrorcarp: { markings: 'scales', tall: 20, colors: { body: 0xc98a4b, belly: 0xf0d3a0, fin: 0xa96a33, mark: 0x8a5527 } },
  catfish: { markings: 'whiskers', tall: 18, colors: { body: 0x5d6b7a, belly: 0xaebac4, fin: 0x424e5c, mark: 0xd8dee3 } },
  pike: { markings: 'speckles', long: true, tall: 13, colors: { body: 0x4e7d5a, belly: 0xcfe0b8, fin: 0xd96f2e, mark: 0xe8f0d0 } },
  koi: { markings: 'patches', colors: { body: 0xf3ead8, belly: 0xffffff, fin: 0xe4572e, mark: 0xd64524 } },
  mooneel: { colors: { body: 0x9fb6cc, belly: 0xe6eef7, fin: 0x6d87a3, mark: 0xffffff } },
  arowana: { markings: 'scales', long: true, tall: 16, colors: { body: 0xf6c453, belly: 0xffe9a8, fin: 0xd64524, mark: 0xc98f2d } },
  boot: { colors: {} },
  can: { colors: {} },
};

export function bakeTextures(renderer) {
  const T = {};

  T.sky = bake(renderer, 1280, 176, (g) => {
    gradientBands(g, 1280, 176, [
      [0, PALETTE.skyTop], [0.45, PALETTE.skyMid],
      [0.78, PALETTE.skyLow], [1, PALETTE.skyHorizon],
    ]);
    // Early stars up top.
    g.beginFill(0xffffff, 0.8);
    const stars = [[90, 22], [240, 44], [420, 18], [610, 36], [880, 20], [1080, 40], [1210, 24], [330, 66], [990, 62], [150, 78]];
    for (const [x, y] of stars) g.drawCircle(x, y, 1.4);
    g.endFill();
  }, 1);

  T.water = bake(renderer, 1280, 312, (g) => {
    gradientBands(g, 1280, 312, [
      [0, PALETTE.waterTop], [0.35, PALETTE.waterMid], [1, PALETTE.waterDeep],
    ]);
    // Soft depth shadows drifting in the bake.
    g.beginFill(0x08202f, 0.22);
    g.drawEllipse(300, 250, 260, 46);
    g.drawEllipse(900, 286, 330, 40);
    g.drawEllipse(640, 150, 200, 30);
    g.endFill();
  }, 1);

  T.sunGlow = bake(renderer, 340, 340, (g) => {
    for (let i = 16; i >= 1; i--) {
      g.beginFill(0xffb35c, 0.028);
      g.drawCircle(170, 170, i * 10.5);
      g.endFill();
    }
  }, 1);

  T.sun = bake(renderer, 92, 92, (g) => {
    g.beginFill(PALETTE.sun);
    g.drawCircle(46, 46, 42);
    g.endFill();
    g.beginFill(PALETTE.sunCore);
    g.drawCircle(46, 46, 34);
    g.endFill();
  });

  T.cloud = bake(renderer, 220, 64, (g) => {
    g.beginFill(0xf7c8a0, 0.85);
    g.drawEllipse(70, 42, 62, 17);
    g.drawEllipse(122, 32, 54, 21);
    g.drawEllipse(166, 44, 46, 14);
    g.endFill();
    g.beginFill(0xffe3c2, 0.9);
    g.drawEllipse(118, 28, 44, 15);
    g.endFill();
  });

  const ridge = (points, color, pines) => (g) => {
    g.beginFill(color);
    g.moveTo(0, 120);
    for (const [x, y] of points) g.lineTo(x, y);
    g.lineTo(1280, 120);
    g.closePath();
    g.endFill();
    if (pines) {
      g.beginFill(PALETTE.pine);
      for (let x = 24; x < 1280; x += 46) {
        const base = 118 - Math.abs(Math.sin(x * 0.011)) * 26;
        const h = 20 + ((x * 7) % 13);
        g.moveTo(x, base - h);
        g.lineTo(x - 7, base);
        g.lineTo(x + 7, base);
        g.closePath();
      }
      g.endFill();
    }
  };
  T.mountainFar = bake(renderer, 1280, 120, ridge(
    [[0, 86], [180, 40], [340, 74], [520, 26], [700, 66], [880, 34], [1060, 72], [1280, 48]],
    PALETTE.mountainFar, false), 1);
  T.mountainNear = bake(renderer, 1280, 120, ridge(
    [[0, 104], [220, 66], [430, 96], [640, 58], [850, 92], [1080, 64], [1280, 92]],
    PALETTE.mountainNear, true), 1);

  T.bird = bake(renderer, 34, 16, (g) => {
    g.lineStyle(3, 0x2c2145, 0.9);
    g.moveTo(2, 10);
    g.quadraticCurveTo(9, 2, 17, 9);
    g.quadraticCurveTo(25, 2, 32, 10);
  });

  // Dock: one plank, tiled by the scene; posts stand in the water.
  T.plank = bake(renderer, 64, 22, (g) => {
    g.beginFill(PALETTE.wood);
    g.drawRect(0, 0, 64, 22);
    g.endFill();
    g.beginFill(PALETTE.woodLight);
    g.drawRect(0, 0, 64, 5);
    g.endFill();
    g.beginFill(PALETTE.woodDark);
    g.drawRect(0, 18, 64, 4);
    g.endFill();
    g.lineStyle(1.4, PALETTE.woodDark, 0.65);
    g.moveTo(6, 10); g.lineTo(58, 9);
    g.moveTo(10, 14); g.lineTo(50, 15);
    g.beginFill(0x3a2817);
    g.drawCircle(7, 11, 2);
    g.drawCircle(57, 11, 2);
    g.endFill();
  });

  T.post = bake(renderer, 26, 150, (g) => {
    g.beginFill(PALETTE.woodDark);
    g.drawRect(3, 0, 20, 150);
    g.endFill();
    g.beginFill(PALETTE.wood);
    g.drawRect(3, 0, 7, 150);
    g.endFill();
    g.beginFill(0x2e6f7e, 0.5);
    g.drawRect(3, 96, 20, 54);
    g.endFill();
  });

  T.lantern = bake(renderer, 44, 62, (g) => {
    g.beginFill(0x2e2a33);
    g.drawRect(18, 0, 8, 8);
    g.moveTo(6, 18); g.lineTo(22, 6); g.lineTo(38, 18); g.closePath();
    g.endFill();
    g.beginFill(0xffc46b);
    g.drawRoundedRect(10, 18, 24, 32, 5);
    g.endFill();
    g.beginFill(0xfff0c4);
    g.drawEllipse(22, 35, 7, 11);
    g.endFill();
    g.lineStyle(3, 0x2e2a33);
    g.drawRoundedRect(10, 18, 24, 32, 5);
    g.moveTo(22, 18); g.lineTo(22, 50);
    g.lineStyle(0);
    g.beginFill(0x2e2a33);
    g.drawRect(8, 50, 28, 6);
    g.endFill();
  });

  T.lanternGlow = bake(renderer, 190, 190, (g) => {
    for (let i = 12; i >= 1; i--) {
      g.beginFill(0xffc46b, 0.035);
      g.drawCircle(95, 95, i * 7.8);
      g.endFill();
    }
  }, 1);

  // The angler, side-on facing right, feet at the bottom of the box.
  T.angler = bake(renderer, 104, 158, (g) => {
    // Boots and legs.
    g.beginFill(PALETTE.boot);
    g.drawRoundedRect(30, 140, 26, 14, 4);
    g.drawRoundedRect(58, 140, 28, 14, 4);
    g.endFill();
    g.beginFill(0x3d4a57);
    g.drawRect(36, 104, 15, 40);
    g.drawRect(60, 104, 15, 40);
    g.endFill();
    // Coat with a warm hem.
    g.beginFill(PALETTE.coat);
    g.moveTo(30, 112);
    g.quadraticCurveTo(28, 58, 42, 44);
    g.lineTo(70, 44);
    g.quadraticCurveTo(82, 62, 80, 112);
    g.closePath(); g.endFill();
    g.beginFill(PALETTE.coatDark);
    g.drawRect(30, 102, 50, 10);
    g.endFill();
    g.beginFill(PALETTE.gold);
    g.drawCircle(62, 66, 3);
    g.drawCircle(62, 82, 3);
    g.endFill();
    // Far arm resting, near arm reaching to the rod grip.
    g.lineStyle(13, PALETTE.coatDark, 1);
    g.moveTo(44, 56);
    g.quadraticCurveTo(36, 84, 44, 100);
    g.lineStyle(13, PALETTE.coat, 1);
    g.moveTo(66, 56);
    g.quadraticCurveTo(84, 68, 94, 82);
    g.lineStyle(0);
    g.beginFill(PALETTE.skin);
    g.drawCircle(95, 83, 7);
    g.endFill();
    // Head, beard, hat.
    g.beginFill(PALETTE.skin);
    g.drawCircle(56, 32, 16);
    g.endFill();
    g.beginFill(0x6e5138);
    g.moveTo(48, 40);
    g.quadraticCurveTo(58, 58, 70, 44);
    g.quadraticCurveTo(72, 34, 66, 34);
    g.quadraticCurveTo(58, 44, 48, 40);
    g.closePath(); g.endFill();
    g.beginFill(0x1c1626);
    g.drawCircle(64, 30, 2.4);
    g.endFill();
    g.beginFill(PALETTE.hat);
    g.drawEllipse(56, 20, 26, 7);
    g.drawRoundedRect(40, 2, 32, 19, 7);
    g.endFill();
    g.beginFill(PALETTE.scarf);
    g.drawRect(40, 15, 32, 6);
    g.endFill();
  });

  // Scarf tail, separate sprite so it can flutter in the evening breeze.
  T.scarfTail = bake(renderer, 46, 20, (g) => {
    g.beginFill(PALETTE.scarf);
    g.moveTo(44, 4);
    g.quadraticCurveTo(24, 0, 4, 8);
    g.lineTo(2, 15);
    g.quadraticCurveTo(24, 12, 44, 16);
    g.closePath(); g.endFill();
    g.beginFill(0xc2431f);
    g.drawRect(2, 7, 5, 8);
    g.endFill();
  });

  // Rod: anchored at the grip (left end), tapering to the tip.
  T.rod = bake(renderer, 300, 26, (g) => {
    g.beginFill(0x4a3220);
    g.drawRoundedRect(0, 9, 44, 9, 4);
    g.endFill();
    g.beginFill(0x8a5a33);
    g.moveTo(40, 10);
    g.lineTo(298, 12.4);
    g.lineTo(298, 13.6);
    g.lineTo(40, 17);
    g.closePath(); g.endFill();
    g.beginFill(PALETTE.gold);
    for (const x of [110, 180, 240, 288]) g.drawCircle(x, 13, 3.4);
    g.endFill();
    // Reel under the grip.
    g.beginFill(0x2e2a33);
    g.drawCircle(52, 21, 8);
    g.endFill();
    g.beginFill(PALETTE.gold);
    g.drawCircle(52, 21, 3.4);
    g.endFill();
  });

  // Miso the dock cat, plus a tail that flicks on its own.
  T.cat = bake(renderer, 62, 56, (g) => {
    g.beginFill(PALETTE.cat);
    g.drawEllipse(30, 40, 24, 15);
    g.drawCircle(44, 22, 14);
    g.moveTo(34, 14); g.lineTo(36, 2); g.lineTo(44, 10); g.closePath();
    g.moveTo(48, 10); g.lineTo(56, 2); g.lineTo(57, 15); g.closePath();
    g.endFill();
    g.beginFill(0xe8a0b4);
    g.moveTo(37, 12); g.lineTo(38, 6); g.lineTo(42, 10); g.closePath();
    g.moveTo(51, 10); g.lineTo(55, 5); g.lineTo(55, 13); g.closePath();
    g.endFill();
    g.beginFill(0xffc46b);
    g.drawEllipse(49, 22, 2.6, 3.6);
    g.endFill();
    g.beginFill(PALETTE.cat);
    g.drawRoundedRect(40, 46, 18, 8, 4);
    g.endFill();
  });

  T.catTail = bake(renderer, 44, 40, (g) => {
    g.lineStyle(8, PALETTE.cat, 1);
    g.moveTo(40, 36);
    g.quadraticCurveTo(14, 34, 8, 12);
    g.beginFill(0xf3ead8);
    g.drawCircle(8, 10, 5.5);
    g.endFill();
  });

  T.bucket = bake(renderer, 58, 52, (g) => {
    g.beginFill(0x7d8a94);
    g.moveTo(6, 12); g.lineTo(52, 12); g.lineTo(47, 50); g.lineTo(11, 50);
    g.closePath(); g.endFill();
    g.beginFill(0x9fb0ba);
    g.drawEllipse(29, 12, 23, 6);
    g.endFill();
    g.beginFill(0x2e6f7e);
    g.drawEllipse(29, 12, 19, 4.4);
    g.endFill();
    g.lineStyle(3, 0x5d6b74);
    g.arc(29, 12, 21, Math.PI * 1.08, Math.PI * 1.92);
    g.lineStyle(0);
    g.beginFill(0xe4572e);
    g.drawEllipse(24, 10, 7, 3.4);
    g.endFill();
  });

  T.crate = bake(renderer, 66, 52, (g) => {
    g.beginFill(PALETTE.wood);
    g.drawRect(2, 4, 62, 46);
    g.endFill();
    g.lineStyle(4, PALETTE.woodDark);
    g.drawRect(4, 6, 58, 42);
    g.moveTo(4, 6); g.lineTo(62, 48);
    g.moveTo(62, 6); g.lineTo(4, 48);
  });

  T.bobber = bake(renderer, 30, 42, (g) => {
    g.lineStyle(3, 0xf3ead8);
    g.moveTo(15, 16); g.lineTo(15, 3);
    g.lineStyle(0);
    g.beginFill(0xe4572e);
    g.drawCircle(15, 4, 4);
    g.endFill();
    g.beginFill(0xf3ead8);
    g.drawCircle(15, 27, 13);
    g.endFill();
    g.beginFill(0xd64524);
    g.arc(15, 27, 13, Math.PI, Math.PI * 2);
    g.closePath(); g.endFill();
    g.beginFill(0xffffff, 0.75);
    g.drawEllipse(10, 21, 4, 2.6);
    g.endFill();
  });

  T.ripple = bake(renderer, 90, 30, (g) => {
    g.lineStyle(3, 0xcfeef2, 0.9);
    g.drawEllipse(45, 15, 42, 12);
    g.lineStyle(2, 0xcfeef2, 0.5);
    g.drawEllipse(45, 15, 30, 8);
  });

  T.droplet = bake(renderer, 14, 20, (g) => {
    g.beginFill(0xbfe8f2);
    g.moveTo(7, 0);
    g.quadraticCurveTo(14, 11, 12, 15);
    g.quadraticCurveTo(10, 20, 7, 20);
    g.quadraticCurveTo(4, 20, 2, 15);
    g.quadraticCurveTo(0, 11, 7, 0);
    g.closePath(); g.endFill();
    g.beginFill(0xffffff, 0.85);
    g.drawCircle(5, 13, 2);
    g.endFill();
  });

  T.sparkle = bake(renderer, 28, 28, (g) => {
    g.beginFill(0xffe9a8);
    g.moveTo(14, 0);
    g.quadraticCurveTo(16, 11, 28, 14);
    g.quadraticCurveTo(16, 17, 14, 28);
    g.quadraticCurveTo(12, 17, 0, 14);
    g.quadraticCurveTo(12, 11, 14, 0);
    g.closePath(); g.endFill();
  });

  T.coin = bake(renderer, 30, 30, (g) => {
    g.beginFill(PALETTE.goldDark);
    g.drawCircle(15, 15, 14);
    g.endFill();
    g.beginFill(PALETTE.gold);
    g.drawCircle(15, 15, 12);
    g.endFill();
    g.lineStyle(2, PALETTE.goldDark, 0.8);
    g.drawCircle(15, 15, 8.5);
    g.beginFill(0xffe9a8);
    g.drawEllipse(10, 9, 4, 2.6);
    g.endFill();
  });

  T.bubble = bake(renderer, 20, 20, (g) => {
    g.lineStyle(2, 0xcfeef2, 0.75);
    g.drawCircle(10, 10, 8);
    g.beginFill(0xffffff, 0.8);
    g.drawCircle(7, 6, 2.2);
    g.endFill();
  });

  T.lily = bake(renderer, 76, 30, (g) => {
    g.beginFill(0x3e7d4e);
    g.moveTo(38, 15);
    g.arc(38, 15, 36, 0.35, Math.PI * 2 - 0.35);
    g.closePath(); g.endFill();
    g.beginFill(0x57a05e);
    g.drawEllipse(30, 11, 22, 7);
    g.endFill();
    g.beginFill(0xf2a7c3);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      g.drawEllipse(52 + Math.cos(a) * 6, 10 + Math.sin(a) * 3.4, 5.5, 3.4);
    }
    g.endFill();
    g.beginFill(0xffd98a);
    g.drawCircle(52, 10, 3.4);
    g.endFill();
  });

  T.reed = bake(renderer, 60, 120, (g) => {
    const blades = [[8, 70, -8], [20, 104, -3], [32, 88, 2], [44, 112, 6], [54, 76, 10]];
    for (const [x, h, lean] of blades) {
      g.beginFill(0x3e7d4e);
      g.moveTo(x - 3, 120);
      g.quadraticCurveTo(x + lean * 0.4, 120 - h * 0.6, x + lean, 120 - h);
      g.quadraticCurveTo(x + lean * 0.4 + 4, 120 - h * 0.6, x + 3, 120);
      g.closePath(); g.endFill();
    }
    g.beginFill(0x6e4a2f);
    g.drawRoundedRect(41, 6, 7, 26, 3.5);
    g.endFill();
  });

  T.lightRay = bake(renderer, 90, 300, (g) => {
    for (let i = 0; i < 10; i++) {
      g.beginFill(0xffe9a8, 0.016);
      const inset = i * 4;
      g.moveTo(18 + inset, 0);
      g.lineTo(72 - inset, 0);
      g.lineTo(88 - inset, 300);
      g.lineTo(2 + inset, 300);
      g.closePath(); g.endFill();
    }
  }, 1);

  T.shimmer = bake(renderer, 90, 8, (g) => {
    g.beginFill(0xffd9a0, 0.85);
    g.drawEllipse(45, 4, 43, 3.2);
    g.endFill();
  });

  // Glass panel + button sources for NineSlicePlane scaling.
  T.panel = bake(renderer, 72, 72, (g) => {
    g.beginFill(PALETTE.panel, 0.88);
    g.drawRoundedRect(1, 1, 70, 70, 14);
    g.endFill();
    g.lineStyle(2, PALETTE.panelEdge, 0.55);
    g.drawRoundedRect(1.5, 1.5, 69, 69, 13);
  });

  T.button = bake(renderer, 72, 48, (g) => {
    g.beginFill(0x3a2b55, 0.95);
    g.drawRoundedRect(1, 1, 70, 46, 12);
    g.endFill();
    g.lineStyle(2, PALETTE.gold, 0.8);
    g.drawRoundedRect(1.5, 1.5, 69, 45, 11);
  });

  T.barFill = bake(renderer, 40, 16, (g) => {
    g.beginFill(0xffffff);
    g.drawRoundedRect(0, 0, 40, 16, 8);
    g.endFill();
  });

  // The cast of fish.
  T.fish = {};
  for (const [id, art] of Object.entries(FISH_ART)) {
    T.fish[id] = bake(renderer, 132, 64, (g) => drawFish(g, { id, ...art }));
  }

  return T;
}

export { PALETTE };
