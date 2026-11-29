// Beamworks — the toolbar and HUD: tool buttons, challenge picker, play
// controls, gravity and wind sliders, and the live stats line. All DOM;
// the canvas only draws the world itself.
import { CHALLENGES, TOOLS } from './config.js';

export class Toolbar {
  constructor(root, callbacks) {
    this.root = root;
    this.cb = callbacks; // {onTool, onChallenge, onTogglePause, onTest, onClear, onToggleSound, onGravity, onWind}
    this.toolButtons = new Map();
    this.challengeButtons = new Map();
    this.build();
  }

  el(tag, cls, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined) e.textContent = text;
    return e;
  }

  build() {
    const bar = this.el('div', 'toolbar');

    const brand = this.el('div', 'brand', 'BEAMWORKS');
    const sub = this.el('span', 'brand-sub', 'physics sandbox');
    brand.appendChild(sub);
    bar.appendChild(brand);

    const tools = this.el('div', 'group tools');
    for (const t of TOOLS) {
      const b = this.el('button', 'tool-btn', t.name);
      b.title = `${t.hint}`;
      b.dataset.tool = t.id;
      b.addEventListener('click', () => this.cb.onTool(t.id));
      tools.appendChild(b);
      this.toolButtons.set(t.id, b);
    }
    bar.appendChild(tools);

    const challenges = this.el('div', 'group challenges');
    for (const c of CHALLENGES) {
      const b = this.el('button', 'challenge-btn', c.name);
      b.title = c.goal;
      b.dataset.challenge = c.id;
      b.addEventListener('click', () => this.cb.onChallenge(c.id));
      challenges.appendChild(b);
      this.challengeButtons.set(c.id, b);
    }
    bar.appendChild(challenges);

    const actions = this.el('div', 'group actions');
    this.testBtn = this.el('button', 'action-btn test-btn', 'TEST BRIDGE');
    this.testBtn.title = 'Release the test ball (T)';
    this.testBtn.addEventListener('click', () => this.cb.onTest());
    actions.appendChild(this.testBtn);
    this.pauseBtn = this.el('button', 'action-btn', 'Pause');
    this.pauseBtn.title = 'Pause / resume (Space)';
    this.pauseBtn.addEventListener('click', () => this.cb.onTogglePause());
    actions.appendChild(this.pauseBtn);
    const clearBtn = this.el('button', 'action-btn', 'Clear');
    clearBtn.title = 'Remove everything you built (C)';
    clearBtn.addEventListener('click', () => this.cb.onClear());
    actions.appendChild(clearBtn);
    this.soundBtn = this.el('button', 'action-btn', 'Sound: On');
    this.soundBtn.title = 'Mute / unmute (M)';
    this.soundBtn.addEventListener('click', () => this.cb.onToggleSound());
    actions.appendChild(this.soundBtn);
    bar.appendChild(actions);

    const sliders = this.el('div', 'group sliders');
    sliders.appendChild(this.el('label', 'slider-label', 'Gravity'));
    this.gravity = this.el('input');
    this.gravity.type = 'range';
    this.gravity.min = '0.3';
    this.gravity.max = '1.6';
    this.gravity.step = '0.1';
    this.gravity.value = '1';
    this.gravity.addEventListener('input', () => this.cb.onGravity(parseFloat(this.gravity.value)));
    sliders.appendChild(this.gravity);
    sliders.appendChild(this.el('label', 'slider-label', 'Wind'));
    this.wind = this.el('input');
    this.wind.type = 'range';
    this.wind.min = '-200';
    this.wind.max = '200';
    this.wind.step = '10';
    this.wind.value = '0';
    this.wind.addEventListener('input', () => this.cb.onWind(parseFloat(this.wind.value)));
    sliders.appendChild(this.wind);
    bar.appendChild(sliders);

    this.stats = this.el('div', 'stats', '');
    bar.appendChild(this.stats);

    this.root.appendChild(bar);
  }

  setTool(id) {
    for (const [key, b] of this.toolButtons) b.classList.toggle('active', key === id);
  }

  setChallenge(id) {
    for (const [key, b] of this.challengeButtons) b.classList.toggle('active', key === id);
    this.testBtn.style.display = id === 'bridge' ? '' : 'none';
  }

  setPaused(paused) {
    this.pauseBtn.textContent = paused ? 'Play' : 'Pause';
  }

  setSound(enabled) {
    this.soundBtn.textContent = enabled ? 'Sound: On' : 'Sound: Off';
  }

  setStats(text) {
    this.stats.textContent = text;
  }
}
