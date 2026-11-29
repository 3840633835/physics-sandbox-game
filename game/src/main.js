// Beamworks — bootstrap and game loop: wires the world, the renderer, the
// input, the toolbar and the sound bank together, runs the fixed-step
// loop, and stages deterministic screenshot scenes when ?shot= is given.
import { CHALLENGES, VIEW, WORLD } from './config.js';
import { SoundBank } from './audio.js';
import { InputHandler } from './input.js';
import { drawWorld } from './render.js';
import { stageShot } from './shots.js';
import { Toolbar } from './ui.js';
import { World } from './world.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const toolbarRoot = document.getElementById('toolbar');

const world = new World();
const sounds = new SoundBank();
world.onSound = (name, strength) => sounds.play(name, strength);

let challenge = CHALLENGES[0];
let lastStats = 0;

const toolbar = new Toolbar(toolbarRoot, {
  onTool: (id) => input.setTool(id),
  onChallenge: (id) => setChallenge(id),
  onTogglePause: () => togglePause(),
  onTest: () => world.startTest(),
  onClear: () => world.reset(world.challenge),
  onToggleSound: () => {
    sounds.enabled = !sounds.enabled;
    toolbar.setSound(sounds.enabled);
  },
  onGravity: (factor) => {
    world.engine.gravity = WORLD.gravity * factor;
  },
  onWind: (value) => {
    world.engine.wind = value;
  },
});

const input = new InputHandler(world, canvas, {
  onPlace: (tool) => sounds.play(tool === 'bomb' ? 'blast' : 'place', 0.8),
  onToolChange: (id) => toolbar.setTool(id),
  onTogglePause: () => togglePause(),
  onClear: () => world.reset(world.challenge),
  onTest: () => world.startTest(),
  onReset: () => world.reset(world.challenge),
  onToggleSound: () => {
    sounds.enabled = !sounds.enabled;
    toolbar.setSound(sounds.enabled);
  },
});
input.attach();

function setChallenge(id) {
  challenge = CHALLENGES.find((c) => c.id === id) || CHALLENGES[0];
  world.reset(challenge.id);
  toolbar.setChallenge(challenge.id);
  statusEl.textContent = challenge.goal;
}

function togglePause() {
  world.paused = !world.paused;
  toolbar.setPaused(world.paused);
}

function updateStats(now) {
  if (now - lastStats < 250) return;
  lastStats = now;
  const c = world.counts();
  const bombs = world.challenge === 'knockdown' ? ` · bombs ${world.bombsLeft}` : '';
  toolbar.setStats(`parts ${c.parts} · points ${c.particles} · joints ${c.sticks} · broken ${c.broken}${bombs}`);
  if (world.won) statusEl.textContent = world.winText;
  else if (world.testState === 'lost') statusEl.textContent = 'The ball fell short — strengthen the bridge and TEST again.';
  else statusEl.textContent = challenge.goal;
}

// Screenshot mode: ?shot=1..4 stages one deterministic scene, draws it
// once, and marks the page ready so a screenshot tool knows when to fire.
const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
if (shot !== null) {
  stageShot(shot, world);
  challenge = CHALLENGES.find((c) => c.id === world.challenge) || CHALLENGES[0];
  toolbar.setChallenge(world.challenge);
  toolbar.setTool('beam');
  drawWorld(ctx, world, { ghost: null, challenge });
  updateStats(performance.now());
  document.title = 'shot-ready';
} else {
  setChallenge('free');
  toolbar.setTool('beam');
  let last = performance.now();
  const frame = (now) => {
    const dt = Math.min((now - last) / 1000, 1 / 30);
    last = now;
    input.applyDrag(dt);
    world.update(dt);
    drawWorld(ctx, world, { ghost: input.ghost, challenge });
    updateStats(now);
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
