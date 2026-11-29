// Beamworks — the screenshot scenes behind ?shot=1..4. Each one builds a
// real scene with the game's own builders, then plays the physics forward
// a fixed number of steps from a fixed seed, so the frame a screenshot
// takes is exactly what a short game really looks like — and the same
// seed always gives the same frame.
import { CHASM, GROUND_Y } from './config.js';

const STEP = 1 / 60;

function stepFor(world, seconds) {
  const n = Math.round(seconds / STEP);
  for (let i = 0; i < n; i++) world.update(STEP);
}

/** A truss bridge across the chasm, deck planks pinned at both cliffs. */
function bridgeScene(world) {
  world.reset('bridge', 11);
  // Deck: three planks end to end, just above the chasm, joined to each other.
  const d1 = world.addPlank(498, 654, 592, 654);
  const d2 = world.addPlank(592, 654, 686, 654);
  const d3 = world.addPlank(686, 654, 782, 654);
  world.connect(d1.particles[1], d2.particles[0]);
  world.connect(d2.particles[1], d3.particles[0]);
  world.connect(d1.particles[2], d2.particles[3]);
  world.connect(d2.particles[2], d3.particles[3]);
  // Truss underneath: a joint below the deck, triangulated to it.
  const joint = world.addJoint(640, 714, 1.5);
  world.connect(joint, d1.particles[2], 'beam', 'wood', 0.22);
  world.connect(joint, d2.particles[3], 'beam', 'wood', 0.22);
  world.connect(joint, d2.particles[2], 'beam', 'wood', 0.22);
  world.connect(joint, d3.particles[3], 'beam', 'wood', 0.22);
  // Pin the deck ends to the cliffs so the bridge reads as built, not dropped.
  world.pinAt(500, 654);
  world.pinAt(780, 654);
  world.startTest();
  stepFor(world, 1.15);
}

/** A tall plank tower taking a cannonball to the side, mid-collapse. */
function collapseScene(world) {
  world.reset('free', 22);
  const x = 640;
  const tower = [];
  for (let row = 0; row < 5; row++) {
    const y = GROUND_Y - 27 - row * 54;
    tower.push(world.addCrate(x - 27, y, 44));
    tower.push(world.addCrate(x + 27, y, 44));
    tower.push(world.addPlank(x - 58, y - 36, x + 58, y - 36));
  }
  tower.push(world.addCrate(x, GROUND_Y - 27 - 5 * 54, 44));
  tower.push(world.addBall(x, GROUND_Y - 27 - 5 * 54 - 42, 15));
  // The tower stands pinned, as a built thing should: left free, its
  // stacked point contacts creep apart under their own weight. Only
  // the waist and crown are awake, so the cannonball below takes the
  // top off while the base stands.
  for (const part of tower) {
    for (const p of part.particles) p.pin();
  }
  for (let i = 9; i < tower.length; i++) {
    for (const p of tower[i].particles) p.unpin();
  }
  // The cannonball, already flying at the tower's waist.
  const shot = world.addBall(300, 430, 20);
  const p = shot.particles[0];
  p.px = p.x - 11; // ~660 px/s toward the tower
  p.py = p.y + 1;
  // A wheel and a beam lying where the yard was already busy.
  world.addWheel(300, GROUND_Y - 26, 26);
  world.addBeam(900, 500, 1020, 600);
  // Caught just after the hit: the ball is at the tower and the crown
  // is coming off, instead of long after, when the debris has flown
  // to the far wall and the tower reads as a neat stump.
  stepFor(world, 0.65);
}

/** A beam car with real wheels, launched off the ramp, mid-flight. */
function flightScene(world) {
  world.reset('free', 33);
  // The car: a plank chassis on two wheels, the wheels bolted to the chassis.
  // It starts just past the ramp's lip, already airborne, so the shot
  // catches it flying level instead of still grinding up the slope.
  const cx = 1100;
  const cy = 430;
  const chassis = world.addPlank(cx - 70, cy - 8, cx + 70, cy - 8);
  // Wheels hung below the chassis: each rim's top rests one contact
  // distance under the chassis bottom edge, so nothing starts overlapped.
  const w1 = world.addWheel(cx - 48, cy + 31, 24);
  const w2 = world.addWheel(cx + 48, cy + 31, 24);
  world.connect(chassis.particles[3], w1.particles[0]);
  world.connect(chassis.particles[2], w2.particles[0]);
  world.connect(w1.particles[0], w2.particles[0]);
  // Throw the car — only the car — up and right. The engine runs 3
  // substeps per frame, so a px/substep kick is worth 180 px/s: a
  // gentle (1,-4) already puts it near its apex at the shot time.
  for (const part of [chassis, w1, w2]) {
    for (const p of part.particles) {
      p.px = p.x - 1;
      p.py = p.y + 4;
    }
  }
  // A rope swing and a crate stack in the background yard, well clear
  // of the chasm edge: a crate straddling x=520 tips in, correctly.
  world.addRope(200, 150, 200, 300, 8);
  world.addBall(200, 320, 15);
  world.addCrate(60, GROUND_Y - 27, 44);
  world.addCrate(114, GROUND_Y - 27, 44);
  stepFor(world, 0.35);
}

/** A crane jib with a hanging crate, mid-build, tools everywhere. */
function buildScene(world) {
  world.reset('free', 44);
  // The jib: two legs and a top beam, joined at shared joints, feet pinned.
  const footA = world.addJoint(180, GROUND_Y, 2);
  const footB = world.addJoint(300, GROUND_Y, 2);
  const apex = world.addJoint(240, 380, 1.5);
  const tip = world.addJoint(460, 300, 1.5);
  world.connect(footA, apex, 'beam', 'wood', 0.22);
  world.connect(footB, apex, 'beam', 'wood', 0.22);
  world.connect(apex, tip, 'beam', 'wood', 0.22);
  world.connect(footA, footB, 'beam', 'wood', 0.22);
  footA.pin();
  footB.pin();
  // A rope from the jib tip, holding a crate in the air.
  const rope = world.addRope(460, 300, 460, 430, 6);
  const crate = world.addCrate(460, 452, 44);
  world.connect(rope.particles[rope.particles.length - 1], crate.particles[0]);
  world.connect(rope.particles[rope.particles.length - 1], crate.particles[1]);
  // A half-finished beam leaning on the jib, and yard clutter.
  world.addBeam(520, GROUND_Y, 620, 520);
  world.addPlank(700, GROUND_Y - 6, 840, GROUND_Y - 6);
  world.addWheel(900, GROUND_Y - 26, 26);
  world.addBall(980, GROUND_Y - 16, 16);
  world.addBall(120, GROUND_Y - 16, 15);
  stepFor(world, 0.6);
}

/**
 * Stage the named scene (1..4, or bridge/collapse/flight/build) and play
 * it forward. Returns the screen the renderer should draw over it.
 */
export function stageShot(name, world) {
  const key = String(name);
  if (key === '2' || key === 'collapse') collapseScene(world);
  else if (key === '3' || key === 'flight') flightScene(world);
  else if (key === '4' || key === 'build') buildScene(world);
  else bridgeScene(world);
  world.shake = 0;
  return { screen: 'play' };
}
