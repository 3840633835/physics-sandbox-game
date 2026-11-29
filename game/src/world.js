// Beamworks — the world: what the player builds with, the terrain it
// sits on, the three challenges and their win checks, and the visual
// debris (splinters, dust, blast puffs) the engine's events feed.
import { CHASM, GROUND_Y, MATERIALS, RAMP, VIEW, WORLD } from './config.js';
import { Engine, Particle, Segment, Stick } from './physics.js';
import { makeRng, range } from './rng.js';

const TAU = Math.PI * 2;

/** One thing the player built or the level placed: its particles, its sticks. */
export class Part {
  constructor(kind, material, particles, sticks) {
    this.kind = kind;
    this.material = material;
    this.particles = particles;
    this.sticks = sticks;
    this.bornAt = 0;
  }
  centre() {
    let x = 0;
    let y = 0;
    for (const p of this.particles) {
      x += p.x;
      y += p.y;
    }
    const n = Math.max(1, this.particles.length);
    return { x: x / n, y: y / n };
  }
}

export class World {
  constructor() {
    this.engine = new Engine();
    this.parts = [];
    this.effects = []; // {x, y, vx, vy, life, maxLife, size, color, kind}
    this.challenge = 'free';
    this.time = 0;
    this.paused = false;
    this.testBall = null; // the ball a bridge test releases
    this.testState = 'idle'; // idle | rolling | won | lost
    this.bombsLeft = 3;
    this.won = false;
    this.winText = '';
    this.shake = 0;
    this.rng = makeRng(20261129);
    this.towerHome = []; // knockdown: where each tower particle started
    this.engine.onBreak = (stick) => this.onStickBreak(stick);
    this.engine.onImpact = (x, y, strength) => this.onImpact(x, y, strength);
    this.onSound = null; // (name, strength) => void, wired by main.js
    this.buildTerrain();
  }

  buildTerrain() {
    const e = this.engine;
    e.segments.length = 0;
    // Left cliff, right cliff, and the chasm between them.
    e.addSegment(new Segment(-50, GROUND_Y, CHASM.left, GROUND_Y));
    e.addSegment(new Segment(CHASM.right, GROUND_Y, VIEW.width + 50, GROUND_Y));
    // Chasm walls and floor, so things that fall in rest at the bottom.
    e.addSegment(new Segment(CHASM.left, GROUND_Y, CHASM.left, VIEW.height + 40));
    e.addSegment(new Segment(CHASM.right, GROUND_Y, CHASM.right, VIEW.height + 40));
    e.addSegment(new Segment(CHASM.left, VIEW.height + 40, CHASM.right, VIEW.height + 40));
    // The launch ramp on the right.
    e.addSegment(new Segment(RAMP.x, RAMP.y, RAMP.topX, RAMP.topY));
    e.addSegment(new Segment(RAMP.topX, RAMP.topY, RAMP.topX + 90, RAMP.topY + 30));
    // Side walls keep parts in the yard.
    e.addSegment(new Segment(-50, -100, -50, VIEW.height + 40));
    e.addSegment(new Segment(VIEW.width + 50, -100, VIEW.width + 50, VIEW.height + 40));
  }

  reset(challengeId, seed = 20261129) {
    this.engine.clearDynamics();
    this.parts.length = 0;
    this.effects.length = 0;
    this.challenge = challengeId;
    this.time = 0;
    this.testBall = null;
    this.testState = 'idle';
    this.testStartedAt = 0;
    this.bombsLeft = 3;
    this.won = false;
    this.winText = '';
    this.shake = 0;
    this.towerHome.length = 0;
    this.rng = makeRng(seed);
    this.buildTerrain();
    if (challengeId === 'knockdown') this.buildCastle();
    if (challengeId === 'bridge') this.buildBridgeHint();
    if (challengeId === 'tower') this.buildTowerBase();
    if (challengeId === 'free') this.buildFreeStarter();
  }

  // ---- part builders -------------------------------------------------

  massFor(material, size) {
    return MATERIALS[material].density * Math.max(0.3, size / 60);
  }

  addBeam(x1, y1, x2, y2, material = 'wood') {
    const len = Math.hypot(x2 - x1, y2 - y1);
    if (len < 12) return null;
    const m = this.massFor(material, len);
    const a = new Particle(x1, y1, 4, 1 / m);
    const b = new Particle(x2, y2, 4, 1 / m);
    this.engine.addParticle(a);
    this.engine.addParticle(b);
    const stick = new Stick(a, b, 'beam', material, 0.22);
    this.engine.addStick(stick);
    const part = new Part('beam', material, [a, b], [stick]);
    this.parts.push(part);
    return part;
  }

  addPlank(x1, y1, x2, y2, material = 'pine') {
    // A rigid plank: a thin box of 4 particles, edges plus diagonals.
    const len = Math.hypot(x2 - x1, y2 - y1);
    if (len < 16) return null;
    const thick = 10;
    const ux = (x2 - x1) / len;
    const uy = (y2 - y1) / len;
    const nx = -uy * thick / 2;
    const ny = ux * thick / 2;
    const m = this.massFor(material, len) / 2;
    const corners = [
      new Particle(x1 + nx, y1 + ny, 4, 1 / m),
      new Particle(x2 + nx, y2 + ny, 4, 1 / m),
      new Particle(x2 - nx, y2 - ny, 4, 1 / m),
      new Particle(x1 - nx, y1 - ny, 4, 1 / m),
    ];
    for (const p of corners) this.engine.addParticle(p);
    const sticks = [];
    const link = (i, j, kind, breakAt) => {
      const s = new Stick(corners[i], corners[j], kind, material, breakAt);
      this.engine.addStick(s);
      sticks.push(s);
    };
    link(0, 1, 'rod', 0);
    link(1, 2, 'rod', 0);
    link(2, 3, 'rod', 0);
    link(3, 0, 'rod', 0);
    link(0, 2, 'rod', 0);
    link(1, 3, 'rod', 0);
    const part = new Part('plank', material, corners, sticks);
    this.parts.push(part);
    return part;
  }

  addBall(x, y, r = 16, material = 'rubber') {
    const m = MATERIALS[material].density * (r / 14) * (r / 14);
    const p = new Particle(x, y, r, 1 / m);
    this.engine.addParticle(p);
    const part = new Part('ball', material, [p], []);
    this.parts.push(part);
    return part;
  }

  addCrate(x, y, size = 44, material = 'crate') {
    const h = size / 2;
    const m = this.massFor(material, size);
    const corners = [
      new Particle(x - h, y - h, 5, 1 / m),
      new Particle(x + h, y - h, 5, 1 / m),
      new Particle(x + h, y + h, 5, 1 / m),
      new Particle(x - h, y + h, 5, 1 / m),
    ];
    for (const p of corners) this.engine.addParticle(p);
    const sticks = [];
    const link = (i, j) => {
      const s = new Stick(corners[i], corners[j], 'rod', material, 0);
      this.engine.addStick(s);
      sticks.push(s);
    };
    link(0, 1);
    link(1, 2);
    link(2, 3);
    link(3, 0);
    link(0, 2);
    link(1, 3);
    const part = new Part('crate', material, corners, sticks);
    this.parts.push(part);
    return part;
  }

  addWheel(x, y, r = 26) {
    const hub = new Particle(x, y, 6, 1 / 1.2);
    this.engine.addParticle(hub);
    const rim = [];
    const spokes = [];
    const n = 8;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU;
      const p = new Particle(x + Math.cos(a) * r, y + Math.sin(a) * r, 5, 1 / 0.8);
      this.engine.addParticle(p);
      rim.push(p);
      const s = new Stick(hub, p, 'rod', 'rubber', 0);
      this.engine.addStick(s);
      spokes.push(s);
    }
    for (let i = 0; i < n; i++) {
      const s = new Stick(rim[i], rim[(i + 1) % n], 'rod', 'rubber', 0);
      this.engine.addStick(s);
      spokes.push(s);
    }
    const part = new Part('wheel', 'rubber', [hub, ...rim], spokes);
    part.radius = r;
    this.parts.push(part);
    return part;
  }

  addRope(x1, y1, x2, y2, segments = 8) {
    const points = [];
    for (let i = 0; i <= segments; i++) {
      const t = i / segments;
      const p = new Particle(x1 + (x2 - x1) * t, y1 + (y2 - y1) * t, 2, 1 / 0.25);
      this.engine.addParticle(p);
      points.push(p);
    }
    points[0].pin();
    const sticks = [];
    for (let i = 0; i < segments; i++) {
      const s = new Stick(points[i], points[i + 1], 'rope', 'rope', 0);
      this.engine.addStick(s);
      sticks.push(s);
    }
    const part = new Part('rope', 'rope', points, sticks);
    this.parts.push(part);
    return part;
  }

  /** A lone joint particle: a point other sticks can connect to. */
  addJoint(x, y, mass = 1) {
    const p = new Particle(x, y, 4, 1 / mass);
    this.engine.addParticle(p);
    return p;
  }

  /** A stick between two particles that already exist. */
  connect(a, b, kind = 'rod', material = 'wood', breakAt = 0) {
    const s = new Stick(a, b, kind, material, breakAt);
    this.engine.addStick(s);
    return s;
  }

  pinAt(x, y) {
    let best = null;
    let bestD = 26;
    for (const p of this.engine.particles) {
      if (p.pinned) continue;
      const d = Math.hypot(p.x - x, p.y - y);
      if (d < bestD) {
        bestD = d;
        best = p;
      }
    }
    if (best) {
      best.pin();
      this.burst(best.x, best.y, 6, '#ffd94d', 60);
      return true;
    }
    return false;
  }

  eraseAt(x, y) {
    const hit = this.partAt(x, y, 30);
    if (!hit) return false;
    this.removePart(hit);
    this.burst(x, y, 10, '#c9c9c9', 90);
    return true;
  }

  partAt(x, y, radius = 24) {
    let best = null;
    let bestD = radius;
    for (const part of this.parts) {
      const c = part.centre();
      const d = Math.hypot(c.x - x, c.y - y);
      if (d < bestD) {
        bestD = d;
        best = part;
      }
    }
    return best;
  }

  removePart(part) {
    for (const p of part.particles) p.dead = true;
    this.engine.particles = this.engine.particles.filter((p) => !p.dead);
    this.engine.sticks = this.engine.sticks.filter((s) => !s.a.dead && !s.b.dead);
    this.parts = this.parts.filter((q) => q !== part);
  }

  bombAt(x, y) {
    if (this.bombsLeft <= 0 && this.challenge === 'knockdown') return false;
    if (this.challenge === 'knockdown') this.bombsLeft--;
    this.engine.blast(x, y, 190, 2600);
    this.burst(x, y, 26, '#ff9a3d', 260);
    this.burst(x, y, 14, '#ffe08a', 180);
    this.burst(x, y, 10, '#5a5a5a', 120);
    this.shake = Math.max(this.shake, 14);
    if (this.onSound) this.onSound('blast', 1);
    return true;
  }

  // ---- challenge presets ----------------------------------------------

  buildBridgeHint() {
    // A crate stack waiting on the left cliff, to show where to build.
    // Side-by-side crates sit 54 apart: their corners rest at exactly
    // contact distance instead of coincident, which would explode.
    this.addCrate(175, GROUND_Y - 27, 44);
    this.addCrate(229, GROUND_Y - 27, 44);
    this.addBall(120, GROUND_Y - 16, 15);
  }

  buildTowerBase() {
    this.addCrate(295, GROUND_Y - 27, 44);
    this.addCrate(349, GROUND_Y - 27, 44);
    // The plank rests on the crates: its bottom corners sit exactly one
    // contact distance above their top edges, never inside them.
    this.addPlank(280, GROUND_Y - 63, 364, GROUND_Y - 63);
    this.addBall(120, GROUND_Y - 16, 15);
  }

  buildCastle() {
    // The castle to knock down: a crate-and-plank keep on the right.
    // Rows sit 54 apart so stacked corners rest exactly at contact
    // distance, and each plank rests 9 above the row below it. Every
    // crate starts with its bottom corners exactly one contact distance
    // above its support — never on the line itself, or the ground push
    // fires at full radius and the crate floats away.
    const bx = 1020;
    const by = GROUND_Y;
    for (let row = 0; row < 3; row++) {
      const y = by - 27 - row * 54;
      this.addCrate(bx - 27, y, 44);
      this.addCrate(bx + 27, y, 44);
      this.addPlank(bx - 56, y - 36, bx + 56, y - 36);
    }
    this.addCrate(bx, by - 27 - 3 * 54, 44);
    this.addBall(bx, by - 27 - 3 * 54 - 42, 15);
    // The castle stands pinned until a bomb goes off next to it: a
    // stacked keep left to its own devices creeps apart under its own
    // point contacts, and a keep that falls over by itself is no
    // challenge. The blast wakes whatever it touches (see blast()).
    for (const part of this.parts) {
      for (const p of part.particles) p.pin();
    }
    for (const part of this.parts) {
      for (const p of part.particles) {
        this.towerHome.push({ p, x: p.x, y: p.y });
      }
    }
  }

  buildFreeStarter() {
    // A small yard already half-built, so free play opens on a live scene.
    this.addPlank(120, GROUND_Y - 6, 260, GROUND_Y - 6);
    this.addCrate(150, GROUND_Y - 50, 44);
    this.addBall(320, GROUND_Y - 16, 16);
    this.addWheel(430, GROUND_Y - 26, 26);
    this.addBeam(700, 420, 820, 520);
    this.addBeam(820, 520, 940, 430);
    this.addRope(880, 180, 880, 330, 8);
    this.addBall(880, 350, 15);
  }

  // ---- test & win checks ----------------------------------------------

  flagPos() {
    if (this.challenge === 'bridge') return { x: 900, y: GROUND_Y - 90 };
    if (this.challenge === 'tower') return { x: 322, y: 150 };
    return null;
  }

  startTest() {
    if (this.challenge !== 'bridge' || this.testState === 'rolling') return;
    // Spawned just left of the chasm, already rolling right: with a real
    // bridge under it the ball crosses on the deck; without one it drops
    // into the chasm and the test fails, as it should.
    const ball = this.addBall(510, GROUND_Y - 40, 16);
    ball.particles[0].px = ball.particles[0].x - 5; // ~300 px/s right
    this.testBall = ball;
    this.testState = 'rolling';
    this.testStartedAt = this.time;
  }

  update(dt) {
    if (this.paused) return;
    this.time += dt;
    this.engine.step(dt);
    // Effects drift and fade.
    for (const e of this.effects) {
      e.x += e.vx * dt;
      e.y += e.vy * dt;
      e.vy += 500 * dt;
      e.life -= dt;
    }
    this.effects = this.effects.filter((e) => e.life > 0);
    this.shake = Math.max(0, this.shake - dt * 30);
    this.checkWin();
  }

  checkWin() {
    if (this.won) return;
    if (this.challenge === 'bridge' && this.testBall) {
      const p = this.testBall.particles[0];
      // Across the chasm and still above the pit: the bridge held, even
      // if the ball bounced off the deck's far end on the way over.
      if (p.x > CHASM.right + 40 && p.y > GROUND_Y - 160) {
        this.won = true;
        this.testState = 'won';
        this.winText = 'Bridge held — the ball reached the flag!';
        if (this.onSound) this.onSound('win', 1);
      } else if (p.y > GROUND_Y + 30 || this.time - this.testStartedAt > 8) {
        // Fell into the chasm, or rolled to a stop without reaching the flag.
        this.testState = 'lost';
      }
    }
    if (this.challenge === 'tower') {
      const flag = this.flagPos();
      for (const part of this.parts) {
        for (const p of part.particles) {
          if (Math.hypot(p.x - flag.x, p.y - flag.y) < 42) {
            this.won = true;
            this.winText = 'Flag touched — your tower reaches the sky!';
            if (this.onSound) this.onSound('win', 1);
            return;
          }
        }
      }
    }
    if (this.challenge === 'knockdown') {
      let fallen = 0;
      for (const h of this.towerHome) {
        if (h.p.y > GROUND_Y - 120 || Math.abs(h.p.x - h.x) > 120) fallen++;
      }
      if (this.towerHome.length > 0 && fallen / this.towerHome.length > 0.55) {
        this.won = true;
        this.winText = 'Castle down! The yard is yours.';
        if (this.onSound) this.onSound('win', 1);
      }
    }
  }

  // ---- effects ----------------------------------------------------------

  onStickBreak(stick) {
    const mx = (stick.a.x + stick.b.x) / 2;
    const my = (stick.a.y + stick.b.y) / 2;
    this.burst(mx, my, 8, '#b07a3e', 120);
    this.shake = Math.max(this.shake, 3);
    if (this.onSound) this.onSound('snap', 0.7);
  }

  onImpact(x, y, strength) {
    if (strength < 9) return;
    if (this.effects.length > 120) return;
    this.burst(x, y, 2, '#d8cdb8', 40);
    if (this.onSound) this.onSound('thud', Math.min(1, strength / 40));
  }

  burst(x, y, count, color, speed) {
    for (let i = 0; i < count; i++) {
      const a = this.rng() * TAU;
      const v = range(this.rng, speed * 0.3, speed);
      this.effects.push({
        x, y,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v - speed * 0.3,
        life: range(this.rng, 0.4, 0.9),
        maxLife: 0.9,
        size: range(this.rng, 2, 5),
        color,
      });
    }
  }

  counts() {
    return {
      parts: this.parts.length,
      particles: this.engine.particles.length,
      sticks: this.engine.sticks.length,
      broken: this.engine.brokenCount,
    };
  }
}
