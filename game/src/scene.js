// scene.js — builds the dusk lake: sky, sun, mountains, water, dock,
// angler, cat, and the glass HUD. Everything on stage is a Sprite
// (or NineSlicePlane panel) using textures baked in textures.js.
// The single Graphics object is the fishing line itself — a curve,
// not an entity — redrawn each frame between rod tip and bobber.

export const STAGE = { width: 1280, height: 480, surfaceY: 176, deckY: 172 };
export const ROD_GRIP = { x: 282, y: 99 };
export const ROD_LENGTH = 255;

const TEXT = {
  title: { fontFamily: 'Georgia, serif', fontSize: 21, fill: 0xffd98a, fontWeight: 'bold' },
  heading: { fontFamily: 'Georgia, serif', fontSize: 17, fill: 0xffd98a, fontWeight: 'bold' },
  body: { fontFamily: '"Avenir Next", "Segoe UI", sans-serif', fontSize: 14, fill: 0xf3e9d2 },
  small: { fontFamily: '"Avenir Next", "Segoe UI", sans-serif', fontSize: 12, fill: 0xc9b995 },
  number: { fontFamily: '"Avenir Next", "Segoe UI", sans-serif', fontSize: 15, fill: 0xffffff, fontWeight: 'bold' },
  prompt: { fontFamily: '"Avenir Next", "Segoe UI", sans-serif', fontSize: 16, fill: 0xfff6e0, fontWeight: '600' },
};

export function makeText(content, style = TEXT.body, anchorX = 0, anchorY = 0) {
  const text = new PIXI.Text(content, style);
  text.anchor.set(anchorX, anchorY);
  text.resolution = 2;
  return text;
}

export function makePanel(T, width, height) {
  const panel = new PIXI.NineSlicePlane(T.panel, 16, 16, 16, 16);
  panel.width = width;
  panel.height = height;
  return panel;
}

export function makeButton(T, label, width = 170, height = 44) {
  const button = new PIXI.Container();
  const bg = new PIXI.NineSlicePlane(T.button, 14, 14, 14, 14);
  bg.width = width;
  bg.height = height;
  const text = makeText(label, { ...TEXT.body, fontSize: 15, fontWeight: 'bold', fill: 0xffd98a }, 0.5, 0.5);
  text.position.set(width / 2, height / 2);
  button.addChild(bg, text);
  button.eventMode = 'static';
  button.cursor = 'pointer';
  button.bg = bg;
  button.label = text;
  return button;
}

function sprite(texture, x, y, anchorX = 0.5, anchorY = 0.5) {
  const s = new PIXI.Sprite(texture);
  s.anchor.set(anchorX, anchorY);
  s.position.set(x, y);
  return s;
}

export function buildScene(app, T, rng) {
  const world = new PIXI.Container();
  app.stage.addChild(world);

  // --- Sky, sun, mountains -------------------------------------------
  const sky = sprite(T.sky, 0, 0, 0, 0);
  world.addChild(sky);

  const sunGlow = sprite(T.sunGlow, 770, 118);
  sunGlow.alpha = 0.95;
  const sun = sprite(T.sun, 770, 118);
  world.addChild(sunGlow, sun);

  const clouds = [];
  for (const [x, y, scale, speed] of [[180, 52, 1, 3.2], [520, 34, 0.72, 2.2], [1020, 58, 1.15, 2.7], [1240, 30, 0.6, 1.8]]) {
    const cloud = sprite(T.cloud, x, y);
    cloud.scale.set(scale);
    cloud.alpha = 0.8;
    cloud.userData = { speed };
    clouds.push(cloud);
    world.addChild(cloud);
  }

  const birds = [];
  for (let i = 0; i < 3; i++) {
    const bird = sprite(T.bird, 300 + i * 90, 60 + i * 16);
    bird.alpha = 0.75;
    bird.userData = { speed: 14 + i * 3, phase: i * 1.7 };
    birds.push(bird);
    world.addChild(bird);
  }

  world.addChild(sprite(T.mountainFar, 0, 58, 0, 0));
  world.addChild(sprite(T.mountainNear, 0, 64, 0, 0));

  // --- Water ----------------------------------------------------------
  const water = sprite(T.water, 0, STAGE.surfaceY - 8, 0, 0);
  world.addChild(water);

  // Sun glitter column on the surface.
  const shimmers = [];
  for (let i = 0; i < 26; i++) {
    const shimmer = sprite(T.shimmer, 640 + rng.range(-30, 300), STAGE.surfaceY + 4 + rng.range(0, 66));
    shimmer.scale.set(rng.range(0.35, 1.25), 1);
    shimmer.alpha = rng.range(0.1, 0.45);
    shimmer.userData = { phase: rng.range(0, Math.PI * 2), baseAlpha: shimmer.alpha };
    shimmers.push(shimmer);
    world.addChild(shimmer);
  }

  // Light rays slanting into the deep.
  const rays = [];
  for (const x of [560, 700, 830]) {
    const ray = sprite(T.lightRay, x, STAGE.surfaceY + 130);
    ray.rotation = 0.22;
    ray.alpha = 0.55;
    rays.push(ray);
    world.addChild(ray);
  }

  // Lily pads and reeds frame the cast zone.
  for (const [x, s] of [[392, 0.9], [470, 0.65], [952, 0.8]]) {
    const lily = sprite(T.lily, x, STAGE.surfaceY + 8);
    lily.scale.set(s);
    lily.userData = { phase: x };
    world.addChild(lily);
    shimmers.push(lily);
  }
  const reedLeft = sprite(T.reed, 338, STAGE.surfaceY + 26, 0.5, 1);
  const reedRight = sprite(T.reed, 986, STAGE.surfaceY + 30, 0.5, 1);
  reedRight.scale.x = -1.15;
  reedRight.scale.y = 1.15;
  world.addChild(reedLeft, reedRight);

  // Ambient fish drifting in the blue, silhouettes only.
  const ambientFish = [];
  const ambientKinds = ['sunperch', 'reedtrout', 'mirrorcarp', 'pike', 'catfish'];
  for (let i = 0; i < 6; i++) {
    const fish = sprite(T.fish[ambientKinds[i % ambientKinds.length]],
      rng.range(400, 940), rng.range(240, 420));
    fish.tint = 0x6d93a8;
    fish.alpha = 0.42;
    fish.scale.set(rng.range(0.55, 0.95));
    fish.userData = {
      speed: rng.range(9, 22) * (i % 2 ? 1 : -1),
      phase: rng.range(0, Math.PI * 2),
      baseY: fish.y,
    };
    if (fish.userData.speed < 0) fish.scale.x *= -1;
    ambientFish.push(fish);
    world.addChild(fish);
  }

  // --- Dock, angler, cat ---------------------------------------------
  const dock = new PIXI.Container();
  world.addChild(dock);
  for (const x of [36, 148, 292]) {
    dock.addChild(sprite(T.post, x, STAGE.deckY + 118, 0.5, 0.5));
  }
  for (let x = -8; x < 316; x += 62) {
    dock.addChild(sprite(T.plank, x + 31, STAGE.deckY + 11));
  }
  // Lantern post at the dock's end.
  const lanternPost = sprite(T.post, 312, STAGE.deckY - 44);
  lanternPost.scale.set(0.8, 0.95);
  dock.addChild(lanternPost);
  const lanternGlow = sprite(T.lanternGlow, 312, STAGE.deckY - 104);
  lanternGlow.alpha = 0.85;
  const lantern = sprite(T.lantern, 312, STAGE.deckY - 104);
  dock.addChild(lanternGlow, lantern);

  const crate = sprite(T.crate, 54, STAGE.deckY - 24);
  const bucket = sprite(T.bucket, 196, STAGE.deckY - 22);
  dock.addChild(crate, bucket);

  const catTail = sprite(T.catTail, 120, STAGE.deckY - 4, 0.92, 0.95);
  const cat = sprite(T.cat, 140, STAGE.deckY - 26);
  dock.addChild(catTail, cat);

  const angler = sprite(T.angler, 240, STAGE.deckY, 0.5, 1);
  angler.scale.set(0.98);
  const scarf = sprite(T.scarfTail, 240, STAGE.deckY - 110, 0.95, 0.5);
  dock.addChild(angler, scarf);

  const rod = sprite(T.rod, ROD_GRIP.x, ROD_GRIP.y, 0.02, 0.5);
  rod.scale.set(ROD_LENGTH / 300);
  rod.rotation = -0.36;
  dock.addChild(rod);

  // The line: one Graphics curve, rod tip to bobber or fish.
  const line = new PIXI.Graphics();
  world.addChild(line);

  const bobber = sprite(T.bobber, 0, 0, 0.5, 0.72);
  bobber.visible = false;
  world.addChild(bobber);

  const fx = new PIXI.Container();
  world.addChild(fx);

  // --- HUD ------------------------------------------------------------
  const hud = new PIXI.Container();
  app.stage.addChild(hud);

  // Top-left: day + dusk meter + coins.
  const dayPanel = makePanel(T, 200, 78);
  dayPanel.position.set(14, 12);
  hud.addChild(dayPanel);
  const dayText = makeText('Day 1', TEXT.heading);
  dayText.position.set(28, 20);
  const duskLabel = makeText('until dark', TEXT.small);
  duskLabel.position.set(28, 50);
  const duskTrack = new PIXI.NineSlicePlane(T.panel, 16, 16, 16, 16);
  duskTrack.width = 104; duskTrack.height = 14;
  duskTrack.position.set(92, 50);
  duskTrack.alpha = 0.7;
  const duskFill = sprite(T.barFill, 94, 52, 0, 0);
  duskFill.height = 10;
  duskFill.tint = 0xf2a65a;
  hud.addChild(dayText, duskLabel, duskTrack, duskFill);

  const coinIcon = sprite(T.coin, 34, 104);
  coinIcon.scale.set(0.85);
  const coinsText = makeText('0', TEXT.number);
  coinsText.position.set(54, 94);
  const coinsLabel = makeText('coins', TEXT.small);
  coinsLabel.position.set(54, 112);
  hud.addChild(coinIcon, coinsText, coinsLabel);

  // Right: today's log — the counted catch and what the day is worth.
  const logPanel = makePanel(T, 272, 308);
  logPanel.position.set(994, 12);
  hud.addChild(logPanel);
  const logTitle = makeText("Today's log", TEXT.title);
  logTitle.position.set(1014, 24);
  const logCount = makeText('0 caught', TEXT.small, 1, 0);
  logCount.position.set(1246, 32);
  const logRows = new PIXI.Container();
  logRows.position.set(1014, 62);
  const logEmpty = makeText('Nothing yet.\nThe lake is patient.', TEXT.small);
  logEmpty.position.set(1014, 66);
  const logRule = sprite(T.barFill, 1014, 272, 0, 0);
  logRule.width = 232; logRule.height = 2;
  logRule.tint = 0xffd98a; logRule.alpha = 0.4;
  const logTotalLabel = makeText("Day's worth", TEXT.body);
  logTotalLabel.position.set(1014, 284);
  const logTotal = makeText('0 coins', { ...TEXT.number, fill: 0xffd98a }, 1, 0);
  logTotal.position.set(1246, 282);
  hud.addChild(logTitle, logCount, logRows, logEmpty, logRule, logTotalLabel, logTotal);

  const shopButton = makeButton(T, 'Tackle shop  (S)', 272, 46);
  shopButton.position.set(994, 330);
  hud.addChild(shopButton);

  // Bottom prompt pill.
  const promptPill = makePanel(T, 560, 44);
  promptPill.position.set(360, 424);
  const promptText = makeText('Hold to charge your cast', TEXT.prompt, 0.5, 0.5);
  promptText.position.set(640, 446);
  hud.addChild(promptPill, promptText);

  // Cast power meter, appears while charging.
  const powerMeter = new PIXI.Container();
  powerMeter.position.set(430, 392);
  const powerTrack = makePanel(T, 420, 26);
  const powerFill = sprite(T.barFill, 4, 5, 0, 0);
  powerFill.height = 16;
  powerFill.tint = 0xf2a65a;
  const powerLabel = makeText('CAST', { ...TEXT.small, fill: 0xffd98a, fontWeight: 'bold' }, 0.5, 1);
  powerLabel.position.set(210, -4);
  const zoneTicks = [];
  for (const [label, frac] of [['Shallows', 0.18], ['Midwater', 0.55], ['The Deep', 0.9]]) {
    const tick = makeText(label, { ...TEXT.small, fontSize: 11 }, 0.5, 0);
    tick.position.set(420 * frac, 28);
    zoneTicks.push(tick);
  }
  powerMeter.addChild(powerTrack, powerFill, powerLabel, ...zoneTicks);
  powerMeter.visible = false;
  hud.addChild(powerMeter);

  // Tension meter for the reel-in fight.
  const tensionMeter = new PIXI.Container();
  tensionMeter.position.set(430, 384);
  const tensionTrack = makePanel(T, 420, 30);
  const tensionZone = sprite(T.barFill, 0, 5, 0, 0);
  tensionZone.height = 20;
  tensionZone.tint = 0x57a05e;
  tensionZone.alpha = 0.55;
  const tensionFill = sprite(T.barFill, 4, 7, 0, 0);
  tensionFill.height = 16;
  tensionFill.tint = 0xffd98a;
  const tensionLabel = makeText('LINE TENSION: hold to reel, ease off in the red',
    { ...TEXT.small, fill: 0xffd98a, fontWeight: 'bold' }, 0.5, 1);
  tensionLabel.position.set(210, -4);
  const lineHpLabel = makeText('line', TEXT.small, 1, 0.5);
  lineHpLabel.position.set(-8, 15);
  const lineHpFill = sprite(T.barFill, 0, 34, 0, 0);
  lineHpFill.height = 6;
  lineHpFill.tint = 0xbfe8f2;
  tensionMeter.addChild(tensionTrack, tensionZone, tensionFill, tensionLabel, lineHpLabel, lineHpFill);
  tensionMeter.visible = false;
  hud.addChild(tensionMeter);

  const overlay = new PIXI.Container();
  overlay.visible = false;
  app.stage.addChild(overlay);

  // Ambient motion: clouds drift, water glitters, cat tail flicks,
  // lantern breathes, ambient fish cruise. Called every frame.
  let clock = 0;
  function updateAmbient(dt) {
    clock += dt;
    for (const cloud of clouds) {
      cloud.x += cloud.userData.speed * dt;
      if (cloud.x > 1420) cloud.x = -160;
    }
    for (const bird of birds) {
      bird.x += bird.userData.speed * dt;
      bird.y += Math.sin(clock * 2.4 + bird.userData.phase) * 6 * dt;
      bird.scale.y = 0.8 + Math.sin(clock * 9 + bird.userData.phase) * 0.35;
      if (bird.x > 1340) bird.x = -40;
    }
    for (const shimmer of shimmers) {
      const p = shimmer.userData.phase;
      shimmer.alpha = (shimmer.userData.baseAlpha ?? 0.9) * (0.65 + 0.35 * Math.sin(clock * 2.2 + p));
      if (shimmer.texture === T.lily) shimmer.y = STAGE.surfaceY + 8 + Math.sin(clock * 1.3 + p) * 1.6;
    }
    for (const ray of rays) ray.alpha = 0.42 + 0.16 * Math.sin(clock * 0.7 + ray.x);
    for (const fish of ambientFish) {
      fish.x += fish.userData.speed * dt;
      fish.y = fish.userData.baseY + Math.sin(clock * 1.1 + fish.userData.phase) * 9;
      fish.rotation = Math.sin(clock * 2 + fish.userData.phase) * 0.06;
      if (fish.x > 1010) { fish.x = 1010; fish.userData.speed *= -1; fish.scale.x *= -1; }
      if (fish.x < 340) { fish.x = 340; fish.userData.speed *= -1; fish.scale.x *= -1; }
    }
    lanternGlow.alpha = 0.78 + 0.14 * Math.sin(clock * 7.3) * Math.sin(clock * 3.1);
    lantern.rotation = Math.sin(clock * 1.4) * 0.05;
    catTail.rotation = Math.sin(clock * 1.8) * 0.22;
    scarf.rotation = Math.sin(clock * 2.6) * 0.12 - 0.2;
    sunGlow.alpha = 0.9 + 0.08 * Math.sin(clock * 0.8);
  }

  return {
    world, fx, hud, overlay,
    sun, sunGlow, angler, scarf, rod, cat, catTail, bucket, lantern, lanternGlow,
    line, bobber,
    dayText, duskFill, coinsText, coinIcon,
    logRows, logEmpty, logCount, logTotal, shopButton,
    promptText, promptPill,
    powerMeter, powerFill,
    tensionMeter, tensionFill, tensionZone, lineHpFill,
    updateAmbient,
  };
}
