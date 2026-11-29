// Beamworks — mouse and keyboard input: picking a tool, dragging parts
// around (with a throw), laying beams/planks/ropes with a live ghost
// preview, and dropping balls, crates, wheels, pins, bombs and the eraser.
import { VIEW, WORLD } from './config.js';

const TOOL_KEYS = {
  Digit1: 'drag', Digit2: 'beam', Digit3: 'plank', Digit4: 'ball',
  Digit5: 'crate', Digit6: 'wheel', Digit7: 'rope', Digit8: 'pin',
  Digit9: 'bomb', Digit0: 'erase',
};

export class InputHandler {
  constructor(world, canvas, hooks) {
    this.world = world;
    this.canvas = canvas;
    this.hooks = hooks; // {onPlace(), onToolChange(id), onTogglePause(), onClear(), onTest(), onReset(), onToggleSound()}
    this.tool = 'beam';
    this.ghost = null; // {kind, x1, y1, x2, y2, radius}
    this.mouse = { x: 0, y: 0, down: false };
    this.dragParticle = null;
    this.dragVel = { x: 0, y: 0 };
    this.lastMouse = null;
    this.bound = [];
  }

  attach() {
    const on = (target, type, fn) => {
      target.addEventListener(type, fn);
      this.bound.push([target, type, fn]);
    };
    on(this.canvas, 'mousedown', (e) => this.onDown(e));
    on(this.canvas, 'mousemove', (e) => this.onMove(e));
    on(this.canvas, 'mouseup', (e) => this.onUp(e));
    on(this.canvas, 'mouseleave', () => this.onUp(null));
    on(this.canvas, 'contextmenu', (e) => e.preventDefault());
    on(window, 'keydown', (e) => this.onKey(e));
  }

  detach() {
    for (const [target, type, fn] of this.bound) target.removeEventListener(type, fn);
    this.bound.length = 0;
  }

  toWorld(e) {
    const rect = this.canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * VIEW.width,
      y: ((e.clientY - rect.top) / rect.height) * VIEW.height,
    };
  }

  setTool(id) {
    this.tool = id;
    this.ghost = null;
    this.dragParticle = null;
    if (this.hooks.onToolChange) this.hooks.onToolChange(id);
  }

  nearestParticle(x, y, radius) {
    let best = null;
    let bestD = radius;
    for (const p of this.world.engine.particles) {
      const d = Math.hypot(p.x - x, p.y - y);
      if (d < bestD) {
        bestD = d;
        best = p;
      }
    }
    return best;
  }

  countsOk() {
    const c = this.world.counts();
    return c.particles < WORLD.maxParticles && c.sticks < WORLD.maxSticks;
  }

  onDown(e) {
    if (e.button !== 0) return;
    const p = this.toWorld(e);
    this.mouse = { x: p.x, y: p.y, down: true };
    this.lastMouse = { x: p.x, y: p.y };
    const tool = this.tool;
    if (tool === 'drag') {
      this.dragParticle = this.nearestParticle(p.x, p.y, 30);
      this.dragVel = { x: 0, y: 0 };
      return;
    }
    if (tool === 'beam' || tool === 'plank' || tool === 'rope') {
      this.ghost = { kind: tool, x1: p.x, y1: p.y, x2: p.x, y2: p.y };
      return;
    }
    if (!this.countsOk()) return;
    if (tool === 'ball') this.world.addBall(p.x, p.y, 16);
    else if (tool === 'crate') this.world.addCrate(p.x, p.y, 44);
    else if (tool === 'wheel') this.world.addWheel(p.x, p.y, 26);
    else if (tool === 'pin') this.world.pinAt(p.x, p.y);
    else if (tool === 'bomb') this.world.bombAt(p.x, p.y);
    else if (tool === 'erase') this.world.eraseAt(p.x, p.y);
    if (this.hooks.onPlace) this.hooks.onPlace(tool);
  }

  onMove(e) {
    const p = this.toWorld(e);
    if (this.lastMouse) {
      this.dragVel = { x: p.x - this.lastMouse.x, y: p.y - this.lastMouse.y };
    }
    this.lastMouse = { x: p.x, y: p.y };
    this.mouse.x = p.x;
    this.mouse.y = p.y;
    if (this.ghost) {
      this.ghost.x2 = p.x;
      this.ghost.y2 = p.y;
    }
  }

  onUp() {
    this.mouse.down = false;
    if (this.ghost) {
      const g = this.ghost;
      this.ghost = null;
      const len = Math.hypot(g.x2 - g.x1, g.y2 - g.y1);
      if (len >= 14 && this.countsOk()) {
        if (g.kind === 'beam') this.world.addBeam(g.x1, g.y1, g.x2, g.y2, 'wood');
        else if (g.kind === 'plank') this.world.addPlank(g.x1, g.y1, g.x2, g.y2, 'pine');
        else if (g.kind === 'rope') this.world.addRope(g.x1, g.y1, g.x2, g.y2, Math.max(4, Math.round(len / 24)));
        if (this.hooks.onPlace) this.hooks.onPlace(g.kind);
      }
    }
    this.dragParticle = null;
  }

  /** Called every frame before the physics step: the grabbed particle follows the mouse. */
  applyDrag(dt) {
    const p = this.dragParticle;
    if (!p || !this.mouse.down) return;
    const targetX = this.mouse.x;
    const targetY = this.mouse.y;
    // Strong spring toward the cursor; the throw comes from the mouse velocity.
    const k = 0.45;
    const nx = p.x + (targetX - p.x) * k;
    const ny = p.y + (targetY - p.y) * k;
    const vx = (nx - p.x) / Math.max(dt, 0.001);
    const vy = (ny - p.y) / Math.max(dt, 0.001);
    p.px = nx - vx * dt * 0.9;
    p.py = ny - vy * dt * 0.9;
    p.x = nx;
    p.y = ny;
  }

  onKey(e) {
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT')) return;
    if (TOOL_KEYS[e.code]) {
      this.setTool(TOOL_KEYS[e.code]);
      return;
    }
    if (e.code === 'Space') {
      e.preventDefault();
      if (this.hooks.onTogglePause) this.hooks.onTogglePause();
    } else if (e.code === 'KeyC') {
      if (this.hooks.onClear) this.hooks.onClear();
    } else if (e.code === 'KeyT') {
      if (this.hooks.onTest) this.hooks.onTest();
    } else if (e.code === 'KeyR') {
      if (this.hooks.onReset) this.hooks.onReset();
    } else if (e.code === 'KeyM') {
      if (this.hooks.onToggleSound) this.hooks.onToggleSound();
    }
  }
}
