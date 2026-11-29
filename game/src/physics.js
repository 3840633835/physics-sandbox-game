// Beamworks — the physics engine: Verlet particles, distance constraints
// (sticks), ropes that only pull, breakable beams, and collisions against
// static terrain, other particles and sticks. No dependencies, deterministic
// for a fixed step count: the same scene stepped the same number of times
// always lands in the same place, which is what screenshots need.
import { WORLD } from './config.js';

let nextId = 1;

/** One point of mass. px/py is where it was last step (Verlet). */
export class Particle {
  constructor(x, y, radius, invMass) {
    this.id = nextId++;
    this.x = x;
    this.y = y;
    this.px = x;
    this.py = y;
    this.r = radius;
    this.invMass = invMass; // 0 = pinned to the world
    this.pinned = false;
    this.pinX = x;
    this.pinY = y;
    this.dead = false;
  }
  pin() {
    this.savedInvMass = this.invMass;
    this.pinned = true;
    this.invMass = 0;
    this.pinX = this.x;
    this.pinY = this.y;
  }
  unpin(invMass) {
    this.pinned = false;
    // Restores the mass the particle had when it was pinned, so a blast
    // or a hard knock can wake a frozen structure back to life.
    this.invMass = invMass !== undefined ? invMass : (this.savedInvMass ?? 1);
  }
  speed() {
    const dx = this.x - this.px;
    const dy = this.y - this.py;
    return Math.hypot(dx, dy);
  }
}

/**
 * A distance constraint between two particles.
 * kind 'beam' holds its length both ways and can snap; 'rope' only pulls
 * when stretched and never pushes; 'rod' is stiff and never breaks.
 */
export class Stick {
  constructor(a, b, kind, material, breakAt = 0) {
    this.a = a;
    this.b = b;
    this.kind = kind;
    this.material = material;
    this.rest = Math.hypot(b.x - a.x, b.y - a.y);
    this.breakAt = breakAt; // fractional stretch that snaps it, 0 = unbreakable
    this.broken = false;
    this.strain = 0; // last measured stretch, for creak sounds and sag colour
  }
}

/** A static terrain edge the particles collide with. */
export class Segment {
  constructor(x1, y1, x2, y2) {
    this.x1 = x1;
    this.y1 = y1;
    this.x2 = x2;
    this.y2 = y2;
  }
}

export class Engine {
  constructor() {
    this.particles = [];
    this.sticks = [];
    this.segments = [];
    this.gravity = WORLD.gravity;
    this.wind = 0; // horizontal acceleration, set by the toolbar
    this.onBreak = null; // (stick) => void, for splinters and sound
    this.onImpact = null; // (x, y, strength) => void, for thuds
    this.brokenCount = 0;
  }

  addParticle(p) {
    this.particles.push(p);
    return p;
  }

  addStick(s) {
    this.sticks.push(s);
    return s;
  }

  addSegment(s) {
    this.segments.push(s);
    return s;
  }

  clearDynamics() {
    this.particles.length = 0;
    this.sticks.length = 0;
    this.brokenCount = 0;
  }

  /** A radial blast: everything inside radius gets thrown away from the centre. */
  blast(x, y, radius, power) {
    for (const p of this.particles) {
      const dx = p.x - x;
      const dy = p.y - y;
      const d = Math.hypot(dx, dy);
      if (d >= radius || d <= 0.01) continue;
      // A blast wakes a pinned structure: the castle stands frozen until
      // a bomb goes off next to it, then its parts fly like everything else.
      if (p.pinned) p.unpin();
      if (p.invMass === 0) continue;
      // The kick: distance-scaled, so the centre flies and the edge is
      // only nudged. 0.12 here used to be the factor, and it threw crates
      // fifty thousand pixels: a particle 10 px out gained ~300 px/substep.
      const force = (power * (1 - d / radius)) / Math.max(d, 1);
      p.px -= dx * force * 0.006;
      p.py -= dy * force * 0.006;
    }
  }

  step(dt) {
    const sub = WORLD.substeps;
    const h = dt / sub;
    for (const s of this.sticks) s.strain = 0; // fresh load reading each frame
    this.buildAdjacency();
    for (let s = 0; s < sub; s++) {
      this.integrate(h);
      this.measureStrain();
      // Constraints iterate on their own; collisions run once per substep
      // after them. Colliding inside the iteration loop ratchets energy:
      // the solver pulls a particle back into a beam the collision just
      // pushed it out of, thirty times a frame.
      for (let i = 0; i < WORLD.iterations; i++) this.solveSticks();
      this.solveCollisions();
      this.solvePins();
    }
    this.checkBreaks();
  }

  // Which particles each stick joins, rebuilt every frame: a particle
  // resting on a beam it is bolted to must not collide with that beam.
  buildAdjacency() {
    this.joined = new Map();
    for (const s of this.sticks) {
      if (s.broken) continue;
      let a = this.joined.get(s.a.id);
      if (!a) this.joined.set(s.a.id, (a = new Set()));
      let b = this.joined.get(s.b.id);
      if (!b) this.joined.set(s.b.id, (b = new Set()));
      a.add(s.b.id);
      b.add(s.a.id);
    }
  }

  isJoined(p, q) {
    const set = this.joined?.get(p.id);
    return set ? set.has(q.id) : false;
  }

  // Strain is read after gravity has pulled but before the solver pulls
  // everything back to rest length: that is the load a beam really feels.
  // The worst substep of the frame is what can snap a stick.
  measureStrain() {
    for (const s of this.sticks) {
      if (s.broken || s.rest <= 0) continue;
      const dist = Math.hypot(s.b.x - s.a.x, s.b.y - s.a.y);
      const strain = Math.abs(dist - s.rest) / s.rest;
      if (strain > s.strain) s.strain = strain;
    }
  }

  integrate(h) {
    const drag = WORLD.airDrag;
    const gx = this.wind;
    const gy = this.gravity;
    const acc = h * h;
    for (const p of this.particles) {
      if (p.invMass === 0) continue;
      const vx = (p.x - p.px) * drag;
      const vy = (p.y - p.py) * drag;
      p.px = p.x;
      p.py = p.y;
      p.x += vx + gx * acc * p.invMass;
      p.y += vy + gy * acc * p.invMass;
    }
  }

  solvePins() {
    for (const p of this.particles) {
      if (p.pinned) {
        p.x = p.pinX;
        p.y = p.pinY;
        p.px = p.pinX;
        p.py = p.pinY;
      }
    }
  }

  solveSticks() {
    for (const s of this.sticks) {
      if (s.broken) continue;
      const a = s.a;
      const b = s.b;
      let dx = b.x - a.x;
      let dy = b.y - a.y;
      const dist = Math.hypot(dx, dy) || 0.0001;
      // A rope only pulls when it is stretched past its rest length.
      if (s.kind === 'rope' && dist <= s.rest) continue;
      const diff = (dist - s.rest) / dist;
      const stiffness = s.kind === 'rod' ? 1 : s.kind === 'rope' ? 1 : 0.9;
      const w = a.invMass + b.invMass;
      if (w === 0) continue;
      const ka = (a.invMass / w) * stiffness;
      const kb = (b.invMass / w) * stiffness;
      dx *= diff;
      dy *= diff;
      a.x += dx * ka;
      a.y += dy * ka;
      b.x -= dx * kb;
      b.y -= dy * kb;
    }
  }

  solveCollisions() {
    const ps = this.particles;
    // Terrain first: the deck ends rest on the cliff edges, so the stick
    // solver below must see them already supported, or each substep
    // ends with a shove that yanks the truss apart. Terrain runs again
    // at the end, so a particle another collision pushed below the
    // ground is put back above it instead of tunnelling through.
    for (const p of ps) {
      if (p.invMass === 0) continue;
      for (const seg of this.segments) {
        this.collideSegment(p, seg);
      }
    }
    // Particle against particle (circles). A positional correction moves
    // the previous position by the same delta, so the correction itself
    // adds no velocity: without that, resting contact ratchets energy
    // into the pair every iteration and the stack explodes.
    for (let i = 0; i < ps.length; i++) {
      const a = ps[i];
      for (let j = i + 1; j < ps.length; j++) {
        const b = ps[j];
        if (a.invMass === 0 && b.invMass === 0) continue;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const min = a.r + b.r;
        const d2 = dx * dx + dy * dy;
        if (d2 >= min * min || d2 === 0) continue;
        const d = Math.sqrt(d2);
        const push = (min - d) / d;
        const w = a.invMass + b.invMass;
        const ka = a.invMass / w;
        const kb = b.invMass / w;
        const ax = dx * push * ka;
        const ay = dy * push * ka;
        const bx = dx * push * kb;
        const by = dy * push * kb;
        a.x -= ax;
        a.y -= ay;
        a.px -= ax;
        a.py -= ay;
        b.x += bx;
        b.y += by;
        b.px += bx;
        b.py += by;
        // Kill the approaching part of the relative velocity along the
        // contact normal (a small bounce kept): without this, gravity
        // keeps adding downward speed to a resting stack while the
        // positional push above stays velocity-neutral, and the stack
        // eventually tunnels through itself.
        const nx = dx / d;
        const ny = dy / d;
        const rvx = (b.x - b.px) - (a.x - a.px);
        const rvy = (b.y - b.py) - (a.y - a.py);
        const rvn = rvx * nx + rvy * ny;
        if (rvn < 0) {
          const e = 0.1;
          const dv = -(1 + e) * rvn;
          a.px += nx * dv * ka;
          a.py += ny * dv * ka;
          b.px -= nx * dv * kb;
          b.py -= ny * dv * kb;
        }
        if (this.onImpact && push * d > 2) this.onImpact((a.x + b.x) / 2, (a.y + b.y) / 2, push * d);
      }
    }
    // Particle against sticks (a ball resting on a beam).
    for (const p of ps) {
      if (p.invMass === 0) continue;
      for (const s of this.sticks) {
        if (s.broken || s.kind === 'rope') continue;
        if (p === s.a || p === s.b) continue;
        // Bolted together: a particle joined to either end of the stick
        // rests on it by construction and must not collide with it.
        if (this.isJoined(p, s.a) || this.isJoined(p, s.b)) continue;
        this.collideStick(p, s);
      }
    }
    // Terrain last: the ground is immovable, so a particle another
    // collision just pushed below it is put back above it instead of
    // tunnelling through on the next step.
    for (const p of ps) {
      if (p.invMass === 0) continue;
      for (const seg of this.segments) {
        this.collideSegment(p, seg);
      }
    }
  }

  collideSegment(p, seg) {
    const dx = seg.x2 - seg.x1;
    const dy = seg.y2 - seg.y1;
    const len2 = dx * dx + dy * dy || 1;
    let t = ((p.x - seg.x1) * dx + (p.y - seg.y1) * dy) / len2;
    t = Math.max(0, Math.min(1, t));
    const cx = seg.x1 + dx * t;
    const cy = seg.y1 + dy * t;
    let nx = p.x - cx;
    let ny = p.y - cy;
    let d = Math.hypot(nx, ny);
    // When the normal flips (the particle is on the wrong side of the
    // line), the push must carry it all the way to resting distance on
    // the right side — r + d, not r - d. r - d was the tunnelling bug:
    // a corner 0.2 px inside the band got pushed up 0.2 px, stayed
    // below the line with its velocity zeroed, and sat there forever
    // while the rods dragged the whole crate down after it. The swept
    // check below has to run BEFORE the d >= r return, or a fast
    // particle jumps clean over the contact band and is never seen.
    let flipped = false;
    if (d === 0) {
      // Exactly on the line: use the previous position's side, else up.
      const pdx = p.px - cx;
      const pdy = p.py - cy;
      const pd = Math.hypot(pdx, pdy);
      if (pd > 0.001) {
        nx = pdx / pd;
        ny = pdy / pd;
      } else {
        nx = 0;
        ny = -1;
      }
      d = 0.0001;
    } else {
      nx /= d;
      ny /= d;
      // Tunnelling guard: a fast particle can cross the segment in one
      // substep, which flips the normal to the wrong side. When the
      // previous position was on the opposite side — or exactly on the
      // line, as a resting particle's is — push back the way it came
      // instead of deeper through. A strict < 0 here was the bug that
      // sank every resting crate through the floor: its corners sit
      // exactly on the ground line, so the guard never fired and the
      // push drove them down 5 px per substep.
      const dPrev = (p.px - cx) * nx + (p.py - cy) * ny;
      if (d >= p.r && dPrev < 0) {
        // Swept crossing: the particle jumped clean over the contact
        // band in one substep (a bomb-thrown crate landing at speed).
        // Put it back at resting distance on the side it came from.
        const back = d + p.r;
        p.x -= nx * back;
        p.y -= ny * back;
        p.px -= nx * back;
        p.py -= ny * back;
        nx = -nx;
        ny = -ny;
        d = p.r - 0.001;
      } else if (d >= p.r) {
        return;
      } else if (dPrev <= 0) {
        nx = -nx;
        ny = -ny;
        flipped = true;
      }
    }
    const depth = flipped ? p.r + d : p.r - d;
    // The correction moves the previous position by the same delta, so
    // the push itself adds no velocity: without this, a resting crate
    // corner pushed 5 px out of the ground gains a -5 px/substep
    // upward velocity and the whole crate hops into the air.
    p.x += nx * depth;
    p.y += ny * depth;
    p.px += nx * depth;
    p.py += ny * depth;
    // Reflect the implicit velocity off the surface, then take Coulomb
    // friction out of the tangential part: at most |vn| * mu per hit, so
    // a ball resting on the ground keeps rolling instead of sticking.
    const vx = p.x - p.px;
    const vy = p.y - p.py;
    const vn = vx * nx + vy * ny;
    if (vn < 0) {
      const e = WORLD.groundBounce;
      let rx = vx - (1 + e) * vn * nx;
      let ry = vy - (1 + e) * vn * ny;
      const rn = rx * nx + ry * ny;
      const tx = rx - rn * nx;
      const ty = ry - rn * ny;
      const tlen = Math.hypot(tx, ty);
      const maxFric = -vn * WORLD.groundFriction;
      if (tlen > 0 && maxFric > 0) {
        const loss = Math.min(tlen, maxFric);
        rx -= (tx / tlen) * loss;
        ry -= (ty / tlen) * loss;
      }
      p.px = p.x - rx;
      p.py = p.y - ry;
      if (this.onImpact && -vn > 6) this.onImpact(p.x, p.y, -vn);
    }
  }

  collideStick(p, s) {
    const ax = s.a.x;
    const ay = s.a.y;
    const bx = s.b.x;
    const by = s.b.y;
    const dx = bx - ax;
    const dy = by - ay;
    const len2 = dx * dx + dy * dy || 1;
    let t = ((p.x - ax) * dx + (p.y - ay) * dy) / len2;
    t = Math.max(0, Math.min(1, t));
    const cx = ax + dx * t;
    const cy = ay + dy * t;
    let nx = p.x - cx;
    let ny = p.y - cy;
    const radius = 5; // a beam's half-thickness
    const d = Math.hypot(nx, ny);
    const min = p.r + radius;
    if (d >= min || d === 0) return;
    nx /= d;
    ny /= d;
    const depth = min - d;
    // Two-sided: the particle and the beam share the correction by
    // inverse mass, so a crate resting on a plank is held up by the
    // plank instead of shoving the plank's own particles down through
    // the floor. One-sided contact was the stack killer: every substep
    // the load pushed its support down a little further, the support's
    // rods fought back, and the stored energy came out as a climb.
    // The correction moves previous positions by the same delta, so it
    // adds no velocity on either side.
    const wP = p.invMass;
    const wS = (s.a.invMass + s.b.invMass) / 2;
    const w = wP + wS;
    if (w === 0) return;
    const kp = wP / w;
    const ks = wS / w;
    p.x += nx * depth * kp;
    p.y += ny * depth * kp;
    p.px += nx * depth * kp;
    p.py += ny * depth * kp;
    const wa = ks * (1 - t);
    const wb = ks * t;
    s.a.x -= nx * depth * wa;
    s.a.y -= ny * depth * wa;
    s.a.px -= nx * depth * wa;
    s.a.py -= ny * depth * wa;
    s.b.x -= nx * depth * wb;
    s.b.y -= ny * depth * wb;
    s.b.px -= nx * depth * wb;
    s.b.py -= ny * depth * wb;
    // Kill the velocity still driving the particle into the beam,
    // measured against the beam's own motion, so a resting ball does
    // not gather speed while it sits on the beam.
    const svx = ((s.a.x - s.a.px) + (s.b.x - s.b.px)) / 2;
    const svy = ((s.a.y - s.a.py) + (s.b.y - s.b.py)) / 2;
    const vn = (p.x - p.px - svx) * nx + (p.y - p.py - svy) * ny;
    if (vn < 0) {
      const e = 0.2;
      const dv = -(1 + e) * vn;
      p.px -= nx * dv;
      p.py -= ny * dv;
    }
  }

  checkBreaks() {
    for (const s of this.sticks) {
      if (s.broken || s.breakAt <= 0) continue;
      if (s.strain > s.breakAt) {
        s.broken = true;
        this.brokenCount++;
        if (this.onBreak) this.onBreak(s);
      }
    }
    if (this.sticks.some((s) => s.broken)) {
      this.sticks = this.sticks.filter((s) => !s.broken);
    }
  }
}
