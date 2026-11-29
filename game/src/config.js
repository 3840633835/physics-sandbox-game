// Beamworks — configuration: world size, physics tuning, materials and tools.
// One place for every number the rest of the game reads, so tuning never
// means hunting through the engine, the renderer or the levels.
export const VIEW = { width: 1280, height: 800 };
export const WORLD = {
  gravity: 1500,          // px / s^2, straight down
  airDrag: 0.999,         // velocity kept per step (Verlet damping)
  groundFriction: 0.15,  // Coulomb mu: tangential loss per hit is at most |vn| * mu
  groundBounce: 0.25,    // normal bounce on ground contact
  substeps: 3,            // physics substeps per frame
  iterations: 10,         // constraint solver passes per substep
  maxParticles: 600,      // safety cap: the toolbar refuses to add more
  maxSticks: 900,
};

export const GROUND_Y = 660;
export const CHASM = { left: 520, right: 760 }; // the gap the bridge must span
export const RAMP = { x: 980, y: GROUND_Y, topX: 1120, topY: 500 };

// A material is how a part looks and how heavy and bouncy it is.
export const MATERIALS = {
  wood:   { density: 1.0, bounce: 0.15, color: '#b07a3e', dark: '#8a5c28', light: '#d9a05b' },
  pine:   { density: 0.8, bounce: 0.15, color: '#c99a55', dark: '#a1763a', light: '#e8c07e' },
  metal:  { density: 1.6, bounce: 0.30, color: '#7d8a99', dark: '#5a6673', light: '#a9b6c4' },
  rope:   { density: 0.2, bounce: 0.05, color: '#d8c49a', dark: '#b39b6d', light: '#efe0b8' },
  rubber: { density: 0.9, bounce: 0.55, color: '#3e4a5a', dark: '#2c3542', light: '#5d6d80' },
  crate:  { density: 1.1, bounce: 0.10, color: '#c98f3d', dark: '#9c6c26', light: '#e3b264' },
  stone:  { density: 2.0, bounce: 0.05, color: '#8d8d94', dark: '#6b6b72', light: '#aeaeb6' },
};

// Tools the toolbar offers, in the order they appear.
export const TOOLS = [
  { id: 'drag',   name: 'Drag',   hint: 'Grab and throw parts' },
  { id: 'beam',   name: 'Beam',   hint: 'Drag to lay a wooden beam' },
  { id: 'plank',  name: 'Plank',  hint: 'Drag to lay a rigid plank' },
  { id: 'ball',   name: 'Ball',   hint: 'Click to drop a bouncy ball' },
  { id: 'crate',  name: 'Crate',  hint: 'Click to drop a heavy crate' },
  { id: 'wheel',  name: 'Wheel',  hint: 'Click to drop a rolling wheel' },
  { id: 'rope',   name: 'Rope',   hint: 'Drag between two points to hang a rope' },
  { id: 'pin',    name: 'Pin',    hint: 'Click a part to nail it in place' },
  { id: 'bomb',   name: 'Bomb',   hint: 'Click to blast everything nearby' },
  { id: 'erase',  name: 'Erase',  hint: 'Click a part to remove it' },
];

// Challenges: free play plus three goals that give the sandbox a win.
export const CHALLENGES = [
  { id: 'free',      name: 'Free Play',   goal: 'Build anything. No rules, no timer.' },
  { id: 'bridge',    name: 'Bridge the Gap', goal: 'Span the chasm, then press TEST and roll the ball to the flag.' },
  { id: 'tower',     name: 'Reach the Flag', goal: 'Stack parts high enough to touch the flag.' },
  { id: 'knockdown', name: 'Knock It Down',  goal: 'Topple the castle. You have 3 bombs.' },
];

export const PALETTE = {
  skyTop: '#7ec8f2',
  skyMid: '#bfe6f7',
  skyBottom: '#eef7e8',
  sun: '#ffd94d',
  hillFar: '#a8d3a0',
  hillNear: '#7fb877',
  dirt: '#8a6b48',
  dirtDark: '#6e5436',
  grass: '#5da24a',
  grassLight: '#7cc164',
  chasm: '#3d2f23',
};
