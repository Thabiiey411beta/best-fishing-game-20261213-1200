// game.js — Golden Hour Angler.
//
// One dock, one rod, one cat, and the last light of the day. Charge a
// cast, watch the bobber, hook on the plunge, then play the tension:
// hold to reel, ease off before the line sings too high. Every catch
// is counted in the day's log, and the log's worth buys better tackle.
//
// Rendering rule (Newton, 2026-12-12): all entities are preloaded
// PixiJS Sprites with anchors, tinting and GSAP tweens; every tap
// answers with particles + floating text, squash or shake, and a
// pitched Web Audio note. The only Graphics redrawn per frame is the
// fishing line curve itself.

import { makeRng } from './rng.js';
import { AnglerAudio } from './audio.js';
import { bakeTextures } from './textures.js';
import { buildScene, makePanel, makeButton, makeText, STAGE, ROD_GRIP, ROD_LENGTH } from './scene.js';
import { rollSpecies, rollWeightKg, valueCoins, zoneForX, UPGRADES, SPECIES } from './species.js';

const DAY_SECONDS = 150;
const CAST_MIN_X = 372;
const CAST_MAX_X = 962;
const DOCK_EDGE_X = 318;

const PROMPTS = {
  idle: 'Hold to charge your cast: farther water, rarer fish',
  charging: 'Release to throw!',
  casting: 'Away it goes...',
  waiting: 'Watch the bobber...',
  nibble: 'Something is tasting it...',
  bite: 'NOW! Click to hook!',
  reeling: 'Hold to reel, ease off when the line runs red',
  shop: 'The tackle shop',
  summary: 'Last light',
};

class GoldenHourAngler {
  constructor(app, T, scene, seed) {
    this.app = app;
    this.T = T;
    this.scene = scene;
    this.audio = new AnglerAudio();
    this.rng = makeRng(seed);
    this.seed = seed;

    this.state = 'idle';
    this.stagedFreeze = false;
    this.day = 1;
    this.dayTimeLeft = DAY_SECONDS;
    this.pendingDayEnd = false;
    this.coins = 0;
    this.lifetimeEarned = 0;
    this.upgrades = { rod: 0, line: 0, lure: 0, bait: 0 };
    this.log = [];
    this.bestCatch = null;

    this.power = 0;
    this.powerDir = 1;
    this.lastChargeStep = -1;
    this.holding = false;

    this.castX = 0;
    this.fish = null;          // { species, kg, sprite, perfect }
    this.waitTimer = 0;
    this.nibbleTimer = 0;
    this.biteWindow = 0;
    this.biteElapsed = 0;
    this.distance = 0;         // px of line out, dock edge to fish
    this.tension = 0;
    this.lineHp = 1;
    this.slackTimer = 0;
    this.surgeTimer = 0;
    this.surging = 0;
    this.reelClickTimer = 0;
    this.creakTimer = 0;
    this.bubbleTimer = 0;

    this.particles = [];
    this.floaters = [];
    this.ripples = [];
    this.initPools();

    // Dusk deepens over the day: a tinted veil above the world.
    this.duskVeil = new PIXI.Sprite(T.barFill);
    this.duskVeil.width = STAGE.width;
    this.duskVeil.height = STAGE.height;
    this.duskVeil.tint = 0x1a1033;
    this.duskVeil.alpha = 0;
    scene.world.addChild(this.duskVeil);

    this.exclaim = makeText('!', {
      fontFamily: 'Georgia, serif', fontSize: 44, fill: 0xffd98a,
      fontWeight: 'bold', stroke: 0x7a2d12, strokeThickness: 5,
    }, 0.5, 1);
    this.exclaim.visible = false;
    scene.world.addChild(this.exclaim);

    this.bindInput();
    this.refreshHud();
    this.setPrompt('idle');
    app.ticker.add(() => this.tick(Math.min(0.05, app.ticker.deltaMS / 1000)));
  }

  // --- pools: particles, floating text, ripples ----------------------
  initPools() {
    const { fx } = this.scene;
    for (let i = 0; i < 140; i++) {
      const p = new PIXI.Sprite(this.T.droplet);
      p.anchor.set(0.5);
      p.visible = false;
      p.userData = { life: 0, vx: 0, vy: 0, gravity: 0, spin: 0, fade: 1 };
      this.particles.push(p);
      fx.addChild(p);
    }
    for (let i = 0; i < 12; i++) {
      const f = makeText('', {
        fontFamily: '"Avenir Next", "Segoe UI", sans-serif', fontSize: 18,
        fill: 0xffffff, fontWeight: 'bold', stroke: 0x241a3d, strokeThickness: 4,
      }, 0.5, 0.5);
      f.visible = false;
      f.userData = { life: 0 };
      this.floaters.push(f);
      fx.addChild(f);
    }
    for (let i = 0; i < 10; i++) {
      const r = new PIXI.Sprite(this.T.ripple);
      r.anchor.set(0.5);
      r.visible = false;
      r.userData = { life: 0 };
      this.ripples.push(r);
      fx.addChild(r);
    }
  }

  burst(x, y, { texture = 'droplet', count = 14, speed = 130, gravity = 340, life = 0.7, scale = 1, tint = 0xffffff } = {}) {
    let spawned = 0;
    for (const p of this.particles) {
      if (p.visible) continue;
      const angle = this.rng.range(-Math.PI, 0);
      const v = speed * this.rng.range(0.35, 1);
      p.texture = this.T[texture];
      p.tint = tint;
      p.position.set(x + this.rng.range(-6, 6), y);
      p.scale.set(scale * this.rng.range(0.6, 1.25));
      p.rotation = this.rng.range(0, Math.PI * 2);
      p.alpha = 1;
      p.visible = true;
      Object.assign(p.userData, {
        life: life * this.rng.range(0.7, 1.2),
        vx: Math.cos(angle) * v,
        vy: Math.sin(angle) * v - 40,
        gravity,
        spin: this.rng.range(-6, 6),
        fade: 1 / (life * 0.9),
      });
      if (++spawned >= count) break;
    }
  }

  floatText(x, y, content, color = 0xfff6e0, size = 18) {
    const f = this.floaters.find((item) => !item.visible) || this.floaters[0];
    f.text = content;
    f.style.fontSize = size;
    f.style.fill = color;
    f.position.set(x, y);
    f.alpha = 1;
    f.scale.set(0.6);
    f.visible = true;
    f.userData.life = 1.5;
    gsap.to(f.scale, { x: 1, y: 1, duration: 0.28, ease: 'back.out(2.4)' });
  }

  ripple(x, y, big = false) {
    const r = this.ripples.find((item) => !item.visible) || this.ripples[0];
    r.position.set(x, y);
    r.scale.set(big ? 0.7 : 0.35);
    r.alpha = 0.85;
    r.visible = true;
    r.userData.life = 0.9;
    gsap.to(r.scale, { x: big ? 2.1 : 1.3, y: big ? 2.1 : 1.3, duration: 0.9, ease: 'power2.out' });
  }

  shake(amount = 5) {
    const { world } = this.scene;
    gsap.fromTo(world.position,
      { x: -amount, y: amount * 0.5 },
      { x: 0, y: 0, duration: 0.32, ease: 'elastic.out(1, 0.35)' });
  }

  squash(sprite, amount = 0.14) {
    const baseX = sprite.scale.x;
    const baseY = sprite.scale.y;
    gsap.fromTo(sprite.scale,
      { x: baseX * (1 + amount), y: baseY * (1 - amount) },
      { x: baseX, y: baseY, duration: 0.34, ease: 'elastic.out(1.1, 0.4)' });
  }

  // --- input -----------------------------------------------------------
  bindInput() {
    const stage = this.app.stage;
    stage.eventMode = 'static';
    stage.hitArea = new PIXI.Rectangle(0, 0, STAGE.width, STAGE.height);
    stage.on('pointerdown', (event) => this.onPress(event.global.x, event.global.y));
    stage.on('pointerup', () => this.onRelease());
    stage.on('pointerupoutside', () => this.onRelease());

    window.addEventListener('keydown', (event) => {
      if (event.repeat) return;
      if (event.code === 'Space') { event.preventDefault(); this.onPress(640, 300); }
      if (event.code === 'KeyS') this.toggleShop();
      if (event.code === 'KeyM') this.toggleMute();
      if (event.code === 'Escape' && this.state === 'shop') this.closeShop();
    });
    window.addEventListener('keyup', (event) => {
      if (event.code === 'Space') this.onRelease();
    });

    this.scene.shopButton.on('pointertap', (event) => {
      event.stopPropagation();
      this.audio.unlock();
      this.toggleShop();
    });
  }

  // Every tap answers in three channels: sparkle burst + squash + note.
  tapFeedback(x, y) {
    this.burst(x, y, { texture: 'sparkle', count: 7, speed: 70, gravity: -30, life: 0.5, scale: 0.8 });
    this.squash(this.scene.angler, 0.07);
    this.audio.nibble();
  }

  onPress(x, y) {
    this.audio.unlock();
    if (this.state === 'shop' || this.state === 'summary') return;
    this.tapFeedback(x, y);
    this.holding = true;
    if (this.state === 'idle') {
      this.state = 'charging';
      this.power = 0;
      this.powerDir = 1;
      this.lastChargeStep = -1;
      this.scene.powerMeter.visible = true;
      this.setPrompt('charging');
      gsap.to(this.scene.rod, { rotation: -0.92, duration: 0.45, ease: 'power2.out' });
      gsap.to(this.scene.angler, { rotation: -0.05, duration: 0.45 });
    } else if (this.state === 'bite') {
      this.hookFish();
    }
  }

  onRelease() {
    const wasHolding = this.holding;
    this.holding = false;
    if (this.state === 'charging' && wasHolding) this.castLine();
  }

  toggleMute() {
    const muted = this.audio.toggleMute();
    this.floatText(120, 150, muted ? 'Sound off' : 'Sound on', 0xc9b995, 15);
  }

  setPrompt(key) {
    this.scene.promptText.text = PROMPTS[key] || key;
  }

  rodTip() {
    const angle = this.scene.rod.rotation;
    return {
      x: ROD_GRIP.x + Math.cos(angle) * ROD_LENGTH,
      y: ROD_GRIP.y + Math.sin(angle) * ROD_LENGTH,
    };
  }

  // --- cast, wait, bite --------------------------------------------------
  castLine() {
    this.state = 'casting';
    this.scene.powerMeter.visible = false;
    this.setPrompt('casting');
    const rodBonus = this.upgrades.rod * 26;
    this.castX = CAST_MIN_X + (CAST_MAX_X - CAST_MIN_X + rodBonus) * this.power;
    this.castX = Math.min(982, this.castX + this.rng.range(-9, 9));
    this.audio.cast();
    this.squash(this.scene.angler, 0.16);
    gsap.to(this.scene.rod, { rotation: -0.12, duration: 0.16, ease: 'power3.out' });
    gsap.to(this.scene.rod, { rotation: -0.36, duration: 0.7, delay: 0.22, ease: 'elastic.out(1, 0.5)' });
    gsap.to(this.scene.angler, { rotation: 0.04, duration: 0.16 });
    gsap.to(this.scene.angler, { rotation: 0, duration: 0.6, delay: 0.25 });

    const tip = this.rodTip();
    const bobber = this.scene.bobber;
    bobber.visible = true;
    bobber.position.set(tip.x, tip.y);
    const flight = { t: 0 };
    const startX = tip.x, startY = tip.y;
    const peak = 120 + this.power * 90;
    gsap.to(flight, {
      t: 1, duration: 0.62 + this.power * 0.35, ease: 'none',
      onUpdate: () => {
        bobber.x = startX + (this.castX - startX) * flight.t;
        bobber.y = startY + (STAGE.surfaceY - startY) * flight.t
          - Math.sin(flight.t * Math.PI) * peak;
        bobber.rotation = flight.t * 5;
      },
      onComplete: () => this.bobberLanded(),
    });
  }

  bobberLanded() {
    const bobber = this.scene.bobber;
    bobber.rotation = 0;
    bobber.y = STAGE.surfaceY + 2;
    this.audio.plip(true);
    this.burst(this.castX, STAGE.surfaceY, { count: 16, speed: 120 });
    this.ripple(this.castX, STAGE.surfaceY + 4, true);
    this.squash(bobber, 0.3);
    this.state = 'waiting';
    this.setPrompt('waiting');
    const zone = zoneForX(this.castX);
    const species = rollSpecies(this.rng, zone.key, this.upgrades.lure, this.upgrades.bait);
    this.spawnFish(species);
    this.waitTimer = this.rng.range(1.6, 3.6);
    this.nibbleTimer = this.rng.range(0.7, 1.4);
  }

  spawnFish(species) {
    const sprite = new PIXI.Sprite(this.T.fish[species.id]);
    sprite.anchor.set(0.5);
    const startX = Math.min(970, this.castX + this.rng.range(150, 260));
    sprite.position.set(startX, this.rng.range(300, 410));
    sprite.scale.set(0.85);
    sprite.alpha = 0.92;
    this.scene.world.addChildAt(sprite, this.scene.world.getChildIndex(this.scene.fx));
    this.fish = {
      species,
      kg: rollWeightKg(this.rng, species),
      sprite,
      perfect: false,
      approach: 0,
    };
  }

  removeFish() {
    if (this.fish) {
      gsap.killTweensOf(this.fish.sprite);
      gsap.killTweensOf(this.fish.sprite.scale);
      this.fish.sprite.destroy();
      this.fish = null;
    }
  }

  startBite() {
    this.state = 'bite';
    this.biteElapsed = 0;
    this.biteWindow = 0.85 + this.upgrades.bait * 0.16;
    this.setPrompt('bite');
    this.audio.bite();
    const bobber = this.scene.bobber;
    gsap.to(bobber, { y: STAGE.surfaceY + 17, duration: 0.12, ease: 'power3.in' });
    this.ripple(this.castX, STAGE.surfaceY + 4, true);
    this.burst(this.castX, STAGE.surfaceY, { count: 10, speed: 90 });
    this.exclaim.position.set(this.castX, STAGE.surfaceY - 26);
    this.exclaim.visible = true;
    this.exclaim.scale.set(0.3);
    gsap.to(this.exclaim.scale, { x: 1, y: 1, duration: 0.22, ease: 'back.out(3)' });
    this.shake(2.5);
  }

  hookFish() {
    if (!this.fish) return;
    this.exclaim.visible = false;
    this.fish.perfect = this.biteElapsed < this.biteWindow * 0.38;
    this.state = 'reeling';
    this.setPrompt('reeling');
    this.distance = Math.max(60, this.castX - DOCK_EDGE_X);
    this.tension = 0.42;
    this.lineHp = 1;
    this.slackTimer = 0;
    this.surgeTimer = this.rng.range(0.9, 1.6);
    this.surging = 0;
    this.scene.bobber.visible = false;
    this.scene.tensionMeter.visible = true;
    this.audio.hook(this.fish.perfect);
    this.shake(4);
    this.squash(this.scene.angler, 0.18);
    this.burst(this.castX, STAGE.surfaceY, { count: 18, speed: 150 });
    this.ripple(this.castX, STAGE.surfaceY + 4, true);
    if (this.fish.perfect) {
      this.floatText(this.castX, STAGE.surfaceY - 64, 'PERFECT HOOK', 0xffd98a, 22);
      this.burst(this.castX, STAGE.surfaceY - 30, {
        texture: 'sparkle', count: 16, speed: 110, gravity: -40, life: 0.8,
      });
    }
    const sizeByWeight = 0.62 + Math.min(0.75, this.fish.kg * 0.16);
    this.fish.sprite.scale.set(sizeByWeight);
    this.fish.sprite.alpha = 1;
  }

  // --- the fight ---------------------------------------------------------
  updateReeling(dt) {
    const { species, sprite } = this.fish;
    const fight = species.fight;

    // Fight bursts: the fish surges, tension climbs on its own.
    this.surgeTimer -= dt;
    if (this.surgeTimer <= 0 && this.surging <= 0) {
      this.surging = this.rng.range(0.45, 0.85);
      this.surgeTimer = this.rng.range(1.1, 2.4) - fight * 0.12;
      this.audio.creak();
    }
    if (this.surging > 0) {
      this.surging -= dt;
      this.tension += dt * (0.16 + fight * 0.055);
      this.distance += dt * (26 + fight * 13);
    }

    if (this.holding) {
      const reelRate = 118 + this.upgrades.rod * 26;
      const inGreen = this.tension > 0.34 && this.tension < 0.8;
      this.distance -= dt * reelRate * (inGreen ? 1.18 : 0.82);
      this.tension += dt * (0.34 + fight * 0.045);
      this.reelClickTimer -= dt;
      if (this.reelClickTimer <= 0) {
        this.reelClickTimer = 0.09;
        this.audio.reelClick(this.tension);
      }
    } else {
      this.tension -= dt * 0.52;
      this.distance += dt * (7 + fight * 3);
    }
    this.tension = Math.max(0, Math.min(1.06, this.tension));
    this.distance = Math.max(0, Math.min(700, this.distance));

    // Red zone eats the line; slack line lets it shake free.
    if (this.tension > 0.9) {
      this.lineHp -= dt * (0.34 - this.upgrades.line * 0.075);
      this.creakTimer -= dt;
      if (this.creakTimer <= 0) { this.creakTimer = 0.3; this.audio.creak(); }
      if (this.lineHp <= 0) return this.lineSnapped();
    } else {
      this.lineHp = Math.min(1, this.lineHp + dt * 0.05);
    }
    if (this.tension < 0.07) {
      this.slackTimer += dt;
      if (this.slackTimer > 1.15) return this.fishEscaped('It shook the hook in the slack!');
    } else {
      this.slackTimer = 0;
    }

    // Fish position: rises toward the surface as it nears the dock,
    // thrashes harder while surging, leaps when close and angry.
    const fishX = DOCK_EDGE_X + this.distance;
    const closeness = 1 - this.distance / 660;
    const depthY = 400 - closeness * 190;
    const thrash = this.surging > 0 ? 13 : 5;
    sprite.x = fishX;
    sprite.y = depthY + Math.sin(performance.now() * 0.006) * thrash;
    sprite.rotation = Math.sin(performance.now() * 0.009) * (this.surging > 0 ? 0.34 : 0.13)
      + (this.holding ? -0.12 : 0.1);
    sprite.scale.x = -Math.abs(sprite.scale.x); // head toward the dock

    if (this.distance < 210 && this.surging > 0 && this.rng.chance(dt * 1.6)) {
      this.fishLeap();
    }
    if (this.rng.chance(dt * 2.2)) this.ripple(fishX, STAGE.surfaceY + 4);

    // Rod bends with the load.
    this.scene.rod.rotation = -0.36 + this.tension * 0.3;

    // Meters.
    const fill = this.scene.tensionFill;
    fill.width = Math.max(2, 412 * Math.min(1, this.tension));
    fill.tint = this.tension > 0.9 ? 0xe4572e : this.tension > 0.8 ? 0xf2a65a : 0xffd98a;
    this.scene.tensionZone.x = 4 + 412 * 0.34;
    this.scene.tensionZone.width = 412 * (0.8 - 0.34);
    this.scene.lineHpFill.width = 412 * Math.max(0, this.lineHp);
    this.scene.lineHpFill.tint = this.lineHp < 0.35 ? 0xe4572e : 0xbfe8f2;

    if (this.distance <= 26) this.catchFish();
  }

  fishLeap() {
    const { sprite } = this.fish;
    const startY = sprite.y;
    this.audio.splash(0.8);
    this.burst(sprite.x, STAGE.surfaceY, { count: 14, speed: 130 });
    this.ripple(sprite.x, STAGE.surfaceY + 4, true);
    gsap.to(sprite, {
      y: STAGE.surfaceY - 58, duration: 0.3, ease: 'power2.out',
      onComplete: () => {
        gsap.to(sprite, {
          y: startY, duration: 0.34, ease: 'power2.in',
          onComplete: () => {
            this.audio.splash(0.7);
            this.burst(sprite.x, STAGE.surfaceY, { count: 12, speed: 110 });
          },
        });
      },
    });
    gsap.fromTo(sprite, { rotation: -0.7 }, { rotation: 0.5, duration: 0.64 });
  }

  catchFish() {
    const { species, kg, sprite, perfect } = this.fish;
    const coins = valueCoins(species, kg, perfect);
    this.state = 'caught';
    this.scene.tensionMeter.visible = false;
    this.scene.rod.rotation = -0.36;
    this.audio.splash(1.1);
    this.burst(sprite.x, STAGE.surfaceY, { count: 22, speed: 170 });

    // The fish arcs through the golden light into the bucket.
    const from = { x: sprite.x, y: sprite.y };
    const to = { x: 196, y: STAGE.deckY - 34 };
    const flight = { t: 0 };
    sprite.scale.x = Math.abs(sprite.scale.x);
    gsap.to(flight, {
      t: 1, duration: 0.72, ease: 'none',
      onUpdate: () => {
        sprite.x = from.x + (to.x - from.x) * flight.t;
        sprite.y = from.y + (to.y - from.y) * flight.t
          - Math.sin(flight.t * Math.PI) * 190;
        sprite.rotation = Math.sin(flight.t * Math.PI * 2) * 0.7;
      },
      onComplete: () => this.landCatch(species, kg, coins, perfect),
    });
    this.setPrompt('idle');
  }

  landCatch(species, kg, coins, perfect) {
    this.audio.catchFanfare(species.rare);
    this.audio.coin();
    this.burst(196, STAGE.deckY - 40, { count: 18, speed: 140 });
    this.burst(196, STAGE.deckY - 60, {
      texture: 'sparkle', count: species.rare ? 26 : 12, speed: 120, gravity: -50, life: 0.9,
    });
    this.burst(196, STAGE.deckY - 70, {
      texture: 'coin', count: 8, speed: 90, gravity: 260, life: 0.8, scale: 0.7,
    });
    this.squash(this.scene.bucket, 0.22);
    this.squash(this.scene.angler, 0.15);
    this.shake(3);
    // Miso approves.
    gsap.to(this.scene.cat, {
      y: STAGE.deckY - 62, duration: 0.24, ease: 'power2.out', yoyo: true, repeat: 1,
    });
    this.floatText(400, 120,
      `${species.name}  ${kg.toFixed(1)} kg  +${coins} coins`,
      species.rare ? 0xffd98a : 0xfff6e0, species.rare ? 23 : 19);
    if (perfect) this.floatText(400, 148, 'perfect hook bonus included', 0xc9b995, 14);
    this.floatText(400, 176, species.blurb, 0xc9b995, 14);

    this.log.push({ species, kg, coins });
    if (!this.bestCatch || coins > this.bestCatch.coins) {
      this.bestCatch = { species, kg, coins };
    }
    this.coins += coins;
    this.lifetimeEarned += coins;
    this.removeFish();
    this.refreshHud(true);
    this.state = 'idle';
    this.maybeEndDay();
  }

  fishEscaped(message) {
    const { sprite } = this.fish;
    this.state = 'idle';
    this.scene.tensionMeter.visible = false;
    this.scene.rod.rotation = -0.36;
    this.audio.escape();
    this.floatText(sprite.x, STAGE.surfaceY - 50, message, 0xf2a7c3, 17);
    this.burst(sprite.x, STAGE.surfaceY, { count: 12, speed: 110 });
    gsap.to(sprite, {
      x: sprite.x + 320, y: 430, alpha: 0, duration: 0.8, ease: 'power2.in',
      onComplete: () => this.removeFish(),
    });
    this.fish = null;
    this.setPrompt('idle');
    this.maybeEndDay();
  }

  lineSnapped() {
    const { sprite } = this.fish;
    this.state = 'idle';
    this.scene.tensionMeter.visible = false;
    this.audio.snap();
    this.shake(7);
    gsap.to(this.scene.rod, { rotation: -0.62, duration: 0.14, ease: 'power3.out' });
    gsap.to(this.scene.rod, { rotation: -0.36, duration: 0.8, delay: 0.16, ease: 'elastic.out(1, 0.4)' });
    this.floatText(sprite.x, STAGE.surfaceY - 56, 'The line snapped!', 0xe4572e, 19);
    this.burst(sprite.x, STAGE.surfaceY, { count: 16, speed: 150 });
    gsap.to(sprite, {
      x: sprite.x + 300, y: 440, alpha: 0, duration: 0.9, ease: 'power2.in',
      onComplete: () => sprite.destroy(),
    });
    this.fish = null;
    this.setPrompt('idle');
    this.maybeEndDay();
  }

  // --- log + HUD ---------------------------------------------------------
  refreshHud(popLastRow = false) {
    const s = this.scene;
    s.dayText.text = `Day ${this.day}`;
    s.coinsText.text = String(this.coins);
    s.logCount.text = `${this.log.length} caught`;
    s.logEmpty.visible = this.log.length === 0;
    const total = this.log.reduce((sum, row) => sum + row.coins, 0);
    s.logTotal.text = `${total} coins`;

    s.logRows.removeChildren();
    const visible = this.log.slice(-7);
    visible.forEach((row, i) => {
      const y = i * 29;
      const icon = new PIXI.Sprite(this.T.fish[row.species.id]);
      icon.anchor.set(0.5);
      icon.scale.set(0.34);
      icon.position.set(22, y + 13);
      const name = makeText(row.species.name, {
        fontFamily: '"Avenir Next", "Segoe UI", sans-serif', fontSize: 13.5,
        fill: row.species.rare ? 0xffd98a : 0xf3e9d2,
        fontWeight: row.species.rare ? 'bold' : 'normal',
      });
      name.position.set(48, y + 2);
      const detail = makeText(`${row.kg.toFixed(1)} kg`, {
        fontFamily: '"Avenir Next", "Segoe UI", sans-serif', fontSize: 12, fill: 0xc9b995,
      });
      detail.position.set(48, y + 17);
      const worth = makeText(`+${row.coins}`, {
        fontFamily: '"Avenir Next", "Segoe UI", sans-serif', fontSize: 14,
        fill: 0xffd98a, fontWeight: 'bold',
      }, 1, 0);
      worth.position.set(232, y + 6);
      s.logRows.addChild(icon, name, detail, worth);
      if (popLastRow && i === visible.length - 1) {
        for (const item of [icon, name, detail, worth]) {
          const baseX = item.x;
          item.x = baseX + 26;
          item.alpha = 0;
          gsap.to(item, { x: baseX, alpha: 1, duration: 0.4, ease: 'back.out(2)' });
        }
      }
    });
    if (popLastRow) {
      gsap.fromTo(s.coinIcon.scale, { x: 1.25, y: 1.25 }, { x: 0.85, y: 0.85, duration: 0.4, ease: 'back.out(3)' });
      gsap.fromTo(s.logTotal.scale, { x: 1.3, y: 1.3 }, { x: 1, y: 1, duration: 0.4, ease: 'back.out(3)' });
    }
  }

  // --- shop ----------------------------------------------------------------
  toggleShop() {
    if (this.state === 'shop') this.closeShop();
    else if (this.state === 'idle') this.openShop();
  }

  openShop() {
    this.state = 'shop';
    this.setPrompt('shop');
    this.audio.nibble();
    this.buildShopOverlay();
    this.scene.overlay.visible = true;
    this.scene.overlay.alpha = 0;
    gsap.to(this.scene.overlay, { alpha: 1, duration: 0.25 });
  }

  closeShop() {
    this.scene.overlay.visible = false;
    this.scene.overlay.removeChildren();
    this.state = 'idle';
    this.setPrompt('idle');
    this.maybeEndDay();
  }

  buildShopOverlay() {
    const overlay = this.scene.overlay;
    overlay.removeChildren();
    const panel = makePanel(this.T, 600, 386);
    panel.position.set(340, 47);
    overlay.addChild(panel);
    const title = makeText('Tackle Shop', {
      fontFamily: 'Georgia, serif', fontSize: 27, fill: 0xffd98a, fontWeight: 'bold',
    }, 0.5, 0);
    title.position.set(640, 66);
    const purse = makeText(`You carry ${this.coins} coins`, {
      fontFamily: '"Avenir Next", "Segoe UI", sans-serif', fontSize: 15, fill: 0xc9b995,
    }, 0.5, 0);
    purse.position.set(640, 104);
    overlay.addChild(title, purse);

    UPGRADES.forEach((upgrade, i) => {
      const y = 142 + i * 62;
      const level = this.upgrades[upgrade.id];
      const name = makeText(upgrade.name, {
        fontFamily: '"Avenir Next", "Segoe UI", sans-serif', fontSize: 16,
        fill: 0xfff6e0, fontWeight: 'bold',
      });
      name.position.set(376, y);
      const blurb = makeText(upgrade.blurb, {
        fontFamily: '"Avenir Next", "Segoe UI", sans-serif', fontSize: 12.5, fill: 0xc9b995,
      });
      blurb.position.set(376, y + 22);
      overlay.addChild(name, blurb);
      // Level pips as little gold coins.
      for (let pip = 0; pip < 3; pip++) {
        const coin = new PIXI.Sprite(this.T.coin);
        coin.anchor.set(0.5);
        coin.scale.set(0.5);
        coin.position.set(596 + pip * 24, y + 14);
        coin.alpha = pip < level ? 1 : 0.22;
        if (pip >= level) coin.tint = 0x8d979f;
        overlay.addChild(coin);
      }
      if (level >= 3) {
        const maxed = makeText('Finest in the shop', {
          fontFamily: '"Avenir Next", "Segoe UI", sans-serif', fontSize: 14, fill: 0xffd98a,
        }, 0.5, 0.5);
        maxed.position.set(820, y + 16);
        overlay.addChild(maxed);
      } else {
        const price = upgrade.prices[level];
        const buy = makeButton(this.T, `Buy  ${price} coins`, 168, 42);
        buy.position.set(736, y - 4);
        if (this.coins < price) buy.alpha = 0.55;
        buy.on('pointertap', (event) => {
          event.stopPropagation();
          this.buyUpgrade(upgrade);
        });
        overlay.addChild(buy);
      }
    });

    const close = makeButton(this.T, 'Back to the dock', 220, 44);
    close.position.set(530, 392 - 26);
    close.on('pointertap', (event) => {
      event.stopPropagation();
      this.audio.nibble();
      this.closeShop();
    });
    overlay.addChild(close);
  }

  buyUpgrade(upgrade) {
    const level = this.upgrades[upgrade.id];
    const price = upgrade.prices[level];
    if (this.coins < price) {
      this.audio.denied();
      this.floatText(640, 128, 'Not enough coins yet — the lake provides', 0xf2a7c3, 15);
      this.shake(2);
      return;
    }
    this.coins -= price;
    this.upgrades[upgrade.id] += 1;
    this.audio.buy();
    this.burst(640, 240, { texture: 'sparkle', count: 18, speed: 130, gravity: -40, life: 0.8 });
    this.burst(640, 240, { texture: 'coin', count: 10, speed: 110, gravity: 240, life: 0.8, scale: 0.7 });
    this.floatText(640, 128, `${upgrade.name} improved!`, 0xffd98a, 18);
    this.refreshHud();
    this.buildShopOverlay();
  }

  // --- day cycle -------------------------------------------------------------
  maybeEndDay() {
    if (this.pendingDayEnd && this.state === 'idle') this.endDay();
  }

  endDay() {
    this.state = 'summary';
    this.pendingDayEnd = false;
    this.setPrompt('summary');
    this.audio.dayEnd();
    const overlay = this.scene.overlay;
    overlay.removeChildren();
    const panel = makePanel(this.T, 520, 340);
    panel.position.set(380, 70);
    overlay.addChild(panel);
    const total = this.log.reduce((sum, row) => sum + row.coins, 0);
    const lines = [
      [`Day ${this.day} — last light`, 27, 0xffd98a, 'Georgia, serif'],
      [`${this.log.length} fish caught`, 17, 0xf3e9d2],
      [`The day was worth ${total} coins`, 20, 0xffd98a],
      [this.bestCatch
        ? `Best of the day: ${this.bestCatch.species.name}, ${this.bestCatch.kg.toFixed(1)} kg (+${this.bestCatch.coins})`
        : 'The lake kept its secrets today.', 15, 0xc9b995],
      [`Purse: ${this.coins} coins   ·   Lifetime earned: ${this.lifetimeEarned}`, 14, 0xc9b995],
    ];
    lines.forEach(([content, size, fill, family], i) => {
      const text = makeText(content, {
        fontFamily: family || '"Avenir Next", "Segoe UI", sans-serif',
        fontSize: size, fill, fontWeight: i < 3 ? 'bold' : 'normal',
      }, 0.5, 0);
      text.position.set(640, 104 + i * 44);
      overlay.addChild(text);
    });
    const next = makeButton(this.T, `Fish Day ${this.day + 1}`, 230, 48);
    next.position.set(525, 330);
    next.on('pointertap', (event) => {
      event.stopPropagation();
      this.startNextDay();
    });
    overlay.addChild(next);
    overlay.visible = true;
    overlay.alpha = 0;
    gsap.to(overlay, { alpha: 1, duration: 0.35 });
    this.burst(640, 200, { texture: 'sparkle', count: 24, speed: 160, gravity: -30, life: 1 });
  }

  startNextDay() {
    this.day += 1;
    this.log = [];
    this.bestCatch = null;
    this.dayTimeLeft = DAY_SECONDS;
    this.scene.overlay.visible = false;
    this.scene.overlay.removeChildren();
    this.state = 'idle';
    this.setPrompt('idle');
    this.audio.catchFanfare(false);
    this.refreshHud();
    this.floatText(640, 120, `Day ${this.day} — the light returns`, 0xffd98a, 21);
  }

  // --- per-frame ---------------------------------------------------------------
  tick(dt) {
    this.scene.updateAmbient(dt);
    if (this.stagedFreeze) { this.updatePools(dt); this.drawLine(); return; }
    this.updatePools(dt);
    this.updateDayClock(dt);
    this.drawLine();

    if (this.state === 'charging') {
      this.power += this.powerDir * dt * 0.85;
      if (this.power >= 1) { this.power = 1; this.powerDir = -1; }
      if (this.power <= 0) { this.power = 0; this.powerDir = 1; }
      this.scene.powerFill.width = Math.max(2, 412 * this.power);
      this.scene.powerFill.tint = this.power > 0.82 ? 0xe4572e : 0xf2a65a;
      const step = Math.floor(this.power * 10);
      if (step !== this.lastChargeStep) {
        this.lastChargeStep = step;
        this.audio.chargeTick(this.power);
      }
      this.scene.angler.rotation = -0.05 - this.power * 0.04;
    } else if (this.state === 'waiting' && this.fish) {
      this.updateWaiting(dt);
    } else if (this.state === 'bite') {
      this.biteElapsed += dt;
      const bobber = this.scene.bobber;
      bobber.x = this.castX + Math.sin(performance.now() * 0.05) * 2;
      if (this.fish) {
        this.fish.sprite.x += (this.castX - this.fish.sprite.x) * dt * 6;
        this.fish.sprite.y += (STAGE.surfaceY + 34 - this.fish.sprite.y) * dt * 6;
        this.fish.sprite.rotation = Math.sin(performance.now() * 0.02) * 0.2;
      }
      if (this.biteElapsed > this.biteWindow) {
        this.exclaim.visible = false;
        this.audio.escape();
        this.floatText(this.castX, STAGE.surfaceY - 54, 'Too slow — it spat the hook', 0xf2a7c3, 16);
        gsap.to(bobber, { y: STAGE.surfaceY + 2, duration: 0.3, ease: 'back.out(2)' });
        const sprite = this.fish.sprite;
        gsap.to(sprite, {
          x: sprite.x + 300, y: 430, alpha: 0, duration: 0.8,
          onComplete: () => sprite.destroy(),
        });
        this.fish = null;
        this.state = 'idle';
        this.scene.bobber.visible = false;
        this.setPrompt('idle');
        this.maybeEndDay();
      }
    } else if (this.state === 'reeling' && this.fish) {
      this.updateReeling(dt);
    }

    // Bobber idle bob while waiting.
    if (this.state === 'waiting') {
      this.scene.bobber.y = STAGE.surfaceY + 2 + Math.sin(performance.now() * 0.0035) * 2.4;
      this.scene.bobber.rotation = Math.sin(performance.now() * 0.0028) * 0.09;
    }

    // Ambient bubbles from the deep.
    this.bubbleTimer -= dt;
    if (this.bubbleTimer <= 0) {
      this.bubbleTimer = this.rng.range(0.4, 1.1);
      const x = this.rng.range(380, 960);
      this.burst(x, this.rng.range(360, 450), {
        texture: 'bubble', count: 2, speed: 16, gravity: -46, life: 1.6, scale: 0.7,
      });
    }
  }

  updateWaiting(dt) {
    const { sprite } = this.fish;
    this.waitTimer -= dt;
    // The fish cruises in and circles under the bobber.
    const targetX = this.castX + Math.sin(performance.now() * 0.0016) * 46;
    const targetY = STAGE.surfaceY + 52 + Math.cos(performance.now() * 0.0021) * 16;
    sprite.x += (targetX - sprite.x) * Math.min(1, dt * 1.5);
    sprite.y += (targetY - sprite.y) * Math.min(1, dt * 1.5);
    sprite.rotation = Math.sin(performance.now() * 0.004) * 0.1;
    sprite.scale.x = (targetX >= sprite.x ? 1 : -1) * Math.abs(sprite.scale.x);

    this.nibbleTimer -= dt;
    if (this.nibbleTimer <= 0 && this.waitTimer > 0.4) {
      this.nibbleTimer = this.rng.range(0.8, 1.7);
      this.setPrompt('nibble');
      this.audio.nibble();
      const bobber = this.scene.bobber;
      gsap.to(bobber, {
        y: STAGE.surfaceY + 9, duration: 0.14, yoyo: true, repeat: 1, ease: 'power2.inOut',
      });
      this.ripple(this.castX, STAGE.surfaceY + 4);
      gsap.delayedCall(0.9, () => {
        if (this.state === 'waiting') this.setPrompt('waiting');
      });
    }
    if (this.waitTimer <= 0) this.startBite();
  }

  updateDayClock(dt) {
    if (['shop', 'summary'].includes(this.state)) return;
    if (this.dayTimeLeft > 0) {
      this.dayTimeLeft -= dt;
      if (this.dayTimeLeft <= 0) {
        this.dayTimeLeft = 0;
        this.pendingDayEnd = true;
        this.floatText(640, 96, 'The sun is setting — land this one', 0xf2a65a, 17);
        this.maybeEndDay();
      }
    }
    const progress = 1 - this.dayTimeLeft / DAY_SECONDS;
    this.scene.duskFill.width = Math.max(2, 100 * (1 - progress));
    this.scene.sun.y = 112 + progress * 34;
    this.scene.sunGlow.y = this.scene.sun.y;
    this.duskVeil.alpha = progress * 0.32;
  }

  drawLine() {
    const line = this.scene.line;
    line.clear();
    let end = null;
    if (['casting', 'waiting', 'bite'].includes(this.state) && this.scene.bobber.visible) {
      end = { x: this.scene.bobber.x, y: this.scene.bobber.y - 12 };
    } else if (this.state === 'reeling' && this.fish) {
      const s = this.fish.sprite;
      end = { x: s.x - Math.abs(s.scale.x) * 44, y: s.y - 4 };
    } else if (this.state === 'caught' && this.fish) {
      end = { x: this.fish.sprite.x, y: this.fish.sprite.y };
    }
    if (!end) return;
    const tip = this.rodTip();
    const sag = this.state === 'reeling'
      ? Math.max(4, 46 * (1 - this.tension))
      : 34;
    const midX = (tip.x + end.x) / 2;
    const midY = Math.max(tip.y, end.y) + sag;
    line.lineStyle(1.8, 0xf3ead8, 0.85);
    line.moveTo(tip.x, tip.y);
    line.quadraticCurveTo(midX, midY, end.x, end.y);
  }

  updatePools(dt) {
    for (const p of this.particles) {
      if (!p.visible) continue;
      p.userData.life -= dt;
      if (p.userData.life <= 0) { p.visible = false; continue; }
      p.userData.vy += p.userData.gravity * dt;
      p.x += p.userData.vx * dt;
      p.y += p.userData.vy * dt;
      p.rotation += p.userData.spin * dt;
      p.alpha = Math.min(1, p.userData.life * p.userData.fade);
    }
    for (const f of this.floaters) {
      if (!f.visible) continue;
      f.userData.life -= dt;
      if (f.userData.life <= 0) { f.visible = false; continue; }
      f.y -= 26 * dt;
      f.alpha = Math.min(1, f.userData.life / 0.6);
    }
    for (const r of this.ripples) {
      if (!r.visible) continue;
      r.userData.life -= dt;
      if (r.userData.life <= 0) { r.visible = false; continue; }
      r.alpha = 0.85 * (r.userData.life / 0.9);
    }
  }

  // --- screenshot staging -------------------------------------------------------
  // Deterministic scenes for the entry screenshots: real game states,
  // posed. Also handy for play-testing the loop end to end.
  stage(name) {
    this.rng = makeRng(20261213);
    this.audio.muted = true;
    const seedLog = [
      { speciesId: 'sunperch', kg: 0.7, coins: 14 },
      { speciesId: 'reedtrout', kg: 1.4, coins: 39 },
      { speciesId: 'mirrorcarp', kg: 2.6, coins: 78 },
      { speciesId: 'koi', kg: 1.8, coins: 171 },
    ];
    this.log = seedLog.map((row) => ({
      species: SPECIES.find((s) => s.id === row.speciesId),
      kg: row.kg, coins: row.coins,
    }));
    this.coins = 214;
    this.dayTimeLeft = DAY_SECONDS * 0.62;
    this.refreshHud();

    if (name === 'waiting') {
      this.castX = 706;
      this.scene.bobber.visible = true;
      this.scene.bobber.position.set(706, STAGE.surfaceY + 2);
      this.spawnFish(SPECIES.find((s) => s.id === 'pike'));
      this.fish.sprite.position.set(648, STAGE.surfaceY + 58);
      this.fish.sprite.scale.set(0.95);
      this.state = 'waiting';
      this.waitTimer = 99;
      this.setPrompt('waiting');
      this.ripple(706, STAGE.surfaceY + 4, true);
    } else if (name === 'fight') {
      this.log = this.log.slice(0, 3);
      this.refreshHud();
      this.castX = 640;
      this.spawnFish(SPECIES.find((s) => s.id === 'arowana'));
      this.fish.kg = 3.8;
      this.fish.perfect = true;
      this.fish.sprite.scale.set(-1.15, 1.15);
      this.fish.sprite.position.set(612, STAGE.surfaceY - 34);
      this.fish.sprite.rotation = 0.5;
      this.state = 'reeling';
      this.distance = 612 - DOCK_EDGE_X;
      this.tension = 0.72;
      this.lineHp = 0.82;
      this.holding = true;
      this.stagedFreeze = true;
      this.scene.tensionMeter.visible = true;
      this.scene.tensionFill.width = 412 * 0.72;
      this.scene.tensionFill.tint = 0xffd98a;
      this.scene.tensionZone.x = 4 + 412 * 0.34;
      this.scene.tensionZone.width = 412 * (0.8 - 0.34);
      this.scene.lineHpFill.width = 412 * 0.82;
      this.setPrompt('reeling');
      this.burst(612, STAGE.surfaceY, { count: 26, speed: 190 });
      this.ripple(612, STAGE.surfaceY + 4, true);
      this.floatText(612, STAGE.surfaceY - 118, 'Gilded Arowana on the line!', 0xffd98a, 21);
    } else if (name === 'catch') {
      this.spawnFish(SPECIES.find((s) => s.id === 'koi'));
      this.fish.kg = 1.8;
      this.fish.sprite.scale.set(1.0);
      this.fish.sprite.position.set(472, 112);
      this.fish.sprite.rotation = 0.4;
      this.state = 'caught';
      this.burst(472, 134, { texture: 'sparkle', count: 20, speed: 130, gravity: -40, life: 1 });
      this.burst(330, STAGE.surfaceY, { count: 16, speed: 140 });
      this.floatText(540, 66, 'Koi of Embers  1.8 kg  +171 coins', 0xffd98a, 21);
      this.setPrompt('idle');
    } else if (name === 'shop') {
      this.upgrades = { rod: 1, line: 1, lure: 0, bait: 2 };
      this.coins = 326;
      this.refreshHud();
      this.openShop();
    }
    this.drawLine();
    return this.state;
  }
}

function boot() {
  const params = new URLSearchParams(window.location.search);
  const seed = Number(params.get('seed')) || (Date.now() % 2147483647);
  const app = new PIXI.Application({
    width: STAGE.width,
    height: STAGE.height,
    backgroundColor: 0x241a3d,
    antialias: true,
  });
  document.getElementById('stage').appendChild(app.view);
  const textures = bakeTextures(app.renderer);
  const scene = buildScene(app, textures, makeRng(seed ^ 0x9e3779b9));
  const game = new GoldenHourAngler(app, textures, scene, seed);
  window.__angler = { game, stage: (name) => game.stage(name) };
}

boot();
