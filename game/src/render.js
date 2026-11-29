// Beamworks — the renderer: sky, hills, ground and chasm, every part with
// a material look of its own, ropes, pins, the flag, blast debris and the
// challenge banners. Drawing only; no simulation lives here.
import { CHASM, GROUND_Y, MATERIALS, PALETTE, RAMP, VIEW } from './config.js';

const TAU = Math.PI * 2;

function quad(ctx, pts) {
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.closePath();
}

function beamPath(ctx, a, b, half) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy) || 1;
  const nx = (-dy / len) * half;
  const ny = (dx / len) * half;
  quad(ctx, [
    { x: a.x + nx, y: a.y + ny },
    { x: b.x + nx, y: b.y + ny },
    { x: b.x - nx, y: b.y - ny },
    { x: a.x - nx, y: a.y - ny },
  ]);
}

function woodGrain(ctx, a, b, half, mat) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy) || 1;
  const nx = (-dy / len) * half;
  const ny = (dx / len) * half;
  ctx.strokeStyle = mat.dark;
  ctx.globalAlpha = 0.35;
  ctx.lineWidth = 1;
  for (const f of [-0.4, 0.05, 0.45]) {
    ctx.beginPath();
    ctx.moveTo(a.x + nx * f, a.y + ny * f);
    ctx.lineTo(b.x + nx * f, b.y + ny * f);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

export function drawSky(ctx, time) {
  const g = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  g.addColorStop(0, PALETTE.skyTop);
  g.addColorStop(0.55, PALETTE.skyMid);
  g.addColorStop(1, PALETTE.skyBottom);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);

  // Sun with a soft halo.
  ctx.save();
  ctx.fillStyle = PALETTE.sun;
  ctx.shadowColor = '#ffdf6b';
  ctx.shadowBlur = 60;
  ctx.beginPath();
  ctx.arc(1080, 110, 42, 0, TAU);
  ctx.fill();
  ctx.restore();

  // Drifting clouds.
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  const clouds = [
    { x: 180, y: 90, s: 1.0 },
    { x: 520, y: 150, s: 0.7 },
    { x: 850, y: 70, s: 0.85 },
  ];
  for (const c of clouds) {
    const cx = ((c.x + time * 6) % (VIEW.width + 260)) - 130;
    ctx.beginPath();
    ctx.ellipse(cx, c.y, 70 * c.s, 22 * c.s, 0, 0, TAU);
    ctx.ellipse(cx + 40 * c.s, c.y + 8, 46 * c.s, 16 * c.s, 0, 0, TAU);
    ctx.ellipse(cx - 44 * c.s, c.y + 8, 40 * c.s, 14 * c.s, 0, 0, TAU);
    ctx.fill();
  }

  // Far and near hills.
  ctx.fillStyle = PALETTE.hillFar;
  ctx.beginPath();
  ctx.moveTo(0, GROUND_Y);
  ctx.quadraticCurveTo(220, 540, 480, GROUND_Y);
  ctx.quadraticCurveTo(760, 560, 1020, GROUND_Y);
  ctx.quadraticCurveTo(1180, 580, VIEW.width, GROUND_Y);
  ctx.lineTo(VIEW.width, VIEW.height);
  ctx.lineTo(0, VIEW.height);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = PALETTE.hillNear;
  ctx.beginPath();
  ctx.moveTo(0, GROUND_Y);
  ctx.quadraticCurveTo(320, 600, 640, GROUND_Y);
  ctx.quadraticCurveTo(980, 610, VIEW.width, GROUND_Y);
  ctx.lineTo(VIEW.width, VIEW.height);
  ctx.lineTo(0, VIEW.height);
  ctx.closePath();
  ctx.fill();
}

export function drawGround(ctx) {
  // Dirt body with a grass cap, cut by the chasm.
  ctx.fillStyle = PALETTE.dirt;
  ctx.fillRect(0, GROUND_Y, CHASM.left, VIEW.height - GROUND_Y);
  ctx.fillRect(CHASM.right, GROUND_Y, VIEW.width - CHASM.right, VIEW.height - GROUND_Y);
  // Chasm pit: dark, with rocky walls.
  ctx.fillStyle = PALETTE.chasm;
  ctx.fillRect(CHASM.left, GROUND_Y, CHASM.right - CHASM.left, VIEW.height - GROUND_Y);
  ctx.fillStyle = PALETTE.dirtDark;
  ctx.fillRect(CHASM.left, GROUND_Y, 10, VIEW.height - GROUND_Y);
  ctx.fillRect(CHASM.right - 10, GROUND_Y, 10, VIEW.height - GROUND_Y);
  // Grass caps.
  ctx.fillStyle = PALETTE.grass;
  ctx.fillRect(0, GROUND_Y, CHASM.left, 12);
  ctx.fillRect(CHASM.right, GROUND_Y, VIEW.width - CHASM.right, 12);
  ctx.fillStyle = PALETTE.grassLight;
  ctx.fillRect(0, GROUND_Y, CHASM.left, 4);
  ctx.fillRect(CHASM.right, GROUND_Y, VIEW.width - CHASM.right, 4);
  // The launch ramp: a wooden wedge.
  ctx.fillStyle = '#a87c44';
  ctx.beginPath();
  ctx.moveTo(RAMP.x, RAMP.y);
  ctx.lineTo(RAMP.topX, RAMP.topY);
  ctx.lineTo(RAMP.topX + 90, RAMP.topY + 30);
  ctx.lineTo(RAMP.topX + 90, RAMP.y);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#7d5a2c';
  ctx.lineWidth = 3;
  ctx.stroke();
}

export function drawFlag(ctx, x, y, time, label) {
  ctx.strokeStyle = '#5a4632';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(x, y + 90);
  ctx.lineTo(x, y);
  ctx.stroke();
  const wave = Math.sin(time * 3 + x) * 5;
  ctx.fillStyle = '#e74c3c';
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.quadraticCurveTo(x + 24, y + 8 + wave, x + 44, y + 14);
  ctx.quadraticCurveTo(x + 24, y + 20 - wave, x, y + 26);
  ctx.closePath();
  ctx.fill();
  if (label) {
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(label, x + 22, y + 46);
    ctx.textAlign = 'left';
  }
}

function drawBeam(ctx, part) {
  const a = part.particles[0];
  const b = part.particles[1];
  const mat = MATERIALS[part.material];
  ctx.fillStyle = mat.color;
  beamPath(ctx, a, b, 6);
  ctx.fill();
  ctx.strokeStyle = mat.dark;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  woodGrain(ctx, a, b, 6, mat);
}

function drawPlank(ctx, part) {
  const mat = MATERIALS[part.material];
  const pts = part.particles;
  ctx.fillStyle = mat.color;
  quad(ctx, pts);
  ctx.fill();
  ctx.strokeStyle = mat.dark;
  ctx.lineWidth = 2;
  ctx.stroke();
  // Grain along the long axis.
  const a = { x: (pts[0].x + pts[3].x) / 2, y: (pts[0].y + pts[3].y) / 2 };
  const b = { x: (pts[1].x + pts[2].x) / 2, y: (pts[1].y + pts[2].y) / 2 };
  woodGrain(ctx, a, b, 4, mat);
}

function drawCrate(ctx, part) {
  const mat = MATERIALS[part.material];
  const pts = part.particles;
  ctx.fillStyle = mat.color;
  quad(ctx, pts);
  ctx.fill();
  ctx.strokeStyle = mat.dark;
  ctx.lineWidth = 2.5;
  ctx.stroke();
  // Cross planks.
  ctx.strokeStyle = mat.dark;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  ctx.lineTo(pts[2].x, pts[2].y);
  ctx.moveTo(pts[1].x, pts[1].y);
  ctx.lineTo(pts[3].x, pts[3].y);
  ctx.stroke();
}

function drawBall(ctx, part) {
  const p = part.particles[0];
  const mat = MATERIALS[part.material];
  const g = ctx.createRadialGradient(p.x - p.r * 0.35, p.y - p.r * 0.35, p.r * 0.1, p.x, p.y, p.r);
  g.addColorStop(0, mat.light);
  g.addColorStop(1, mat.dark);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(p.x, p.y, p.r, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  ctx.beginPath();
  ctx.arc(p.x - p.r * 0.35, p.y - p.r * 0.4, p.r * 0.22, 0, TAU);
  ctx.fill();
}

function drawWheel(ctx, part) {
  const hub = part.particles[0];
  const rim = part.particles.slice(1);
  const r = part.radius || 26;
  ctx.fillStyle = '#2c3542';
  ctx.beginPath();
  ctx.arc(hub.x, hub.y, r, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = '#1c232e';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.strokeStyle = '#8a94a3';
  ctx.lineWidth = 3;
  for (const p of rim) {
    ctx.beginPath();
    ctx.moveTo(hub.x, hub.y);
    ctx.lineTo(p.x, p.y);
    ctx.stroke();
  }
  ctx.fillStyle = '#c8a24a';
  ctx.beginPath();
  ctx.arc(hub.x, hub.y, 7, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = '#8a6d2c';
  ctx.lineWidth = 2;
  ctx.stroke();
}

function drawRope(ctx, part) {
  const pts = part.particles;
  ctx.strokeStyle = MATERIALS.rope.color;
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.stroke();
  // The anchor pin at the rope's head.
  const head = pts[0];
  ctx.fillStyle = '#ffd94d';
  ctx.beginPath();
  ctx.arc(head.x, head.y, 6, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = '#a8842c';
  ctx.lineWidth = 2;
  ctx.stroke();
}

function drawPart(ctx, part) {
  switch (part.kind) {
    case 'beam': drawBeam(ctx, part); break;
    case 'plank': drawPlank(ctx, part); break;
    case 'crate': drawCrate(ctx, part); break;
    case 'ball': drawBall(ctx, part); break;
    case 'wheel': drawWheel(ctx, part); break;
    case 'rope': drawRope(ctx, part); break;
    default: break;
  }
  // A pinned particle shows its nail.
  for (const p of part.particles) {
    if (!p.pinned) continue;
    ctx.fillStyle = '#ffd94d';
    ctx.beginPath();
    ctx.arc(p.x, p.y, 6, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = '#a8842c';
    ctx.lineWidth = 2;
    ctx.stroke();
  }
}

// Sticks made by connect() belong to no part, so no drawPart call ever
// draws them — yet they are the truss under the bridge, the crane jib,
// and the rods bolting wheels to a chassis. Without this pass the crane
// is an invisible frame holding a crate in mid-air, and the car reads
// as a loose plank plus loose wheels. Draw every beam/rod stick that
// no part owns, in its own material; rope sticks belong to rope parts.
function drawLooseSticks(ctx, world) {
  const owned = new Set();
  for (const part of world.parts) {
    for (const s of part.sticks || []) owned.add(s);
  }
  for (const s of world.engine.sticks) {
    if (s.broken || owned.has(s)) continue;
    if (s.kind !== 'beam' && s.kind !== 'rod') continue;
    const mat = MATERIALS[s.material] || MATERIALS.wood;
    const half = s.kind === 'beam' ? 6 : 4;
    ctx.fillStyle = mat.color;
    beamPath(ctx, s.a, s.b, half);
    ctx.fill();
    ctx.strokeStyle = mat.dark;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    if (s.kind === 'beam') woodGrain(ctx, s.a, s.b, half, mat);
  }
}

function drawEffects(ctx, world) {
  for (const e of world.effects) {
    ctx.globalAlpha = Math.max(0, e.life / e.maxLife);
    ctx.fillStyle = e.color;
    ctx.beginPath();
    ctx.arc(e.x, e.y, e.size, 0, TAU);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawGhost(ctx, ghost) {
  if (!ghost) return;
  ctx.save();
  ctx.globalAlpha = 0.55;
  ctx.setLineDash([8, 6]);
  if (ghost.kind === 'beam' || ghost.kind === 'plank' || ghost.kind === 'rope') {
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = ghost.kind === 'plank' ? 10 : 6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(ghost.x1, ghost.y1);
    ctx.lineTo(ghost.x2, ghost.y2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 12px system-ui, sans-serif';
    const len = Math.round(Math.hypot(ghost.x2 - ghost.x1, ghost.y2 - ghost.y1));
    ctx.fillText(`${len}px`, (ghost.x1 + ghost.x2) / 2 + 10, (ghost.y1 + ghost.y2) / 2 - 10);
  } else {
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(ghost.x2, ghost.y2, ghost.radius || 16, 0, TAU);
    ctx.stroke();
  }
  ctx.restore();
}

function drawBanner(ctx, world, challenge) {
  const lines = [];
  if (world.won) {
    lines.push({ text: `★ ${world.winText}`, color: '#1e7d32', bg: 'rgba(255,255,255,0.92)' });
  } else if (world.testState === 'lost') {
    lines.push({ text: 'The ball fell short — strengthen the bridge and TEST again.', color: '#b3261e', bg: 'rgba(255,255,255,0.92)' });
  } else if (challenge) {
    lines.push({ text: challenge.goal, color: '#333333', bg: 'rgba(255,255,255,0.85)' });
  }
  if (world.testState === 'rolling') {
    lines.push({ text: 'Testing the bridge…', color: '#7a5a00', bg: 'rgba(255,243,180,0.95)' });
  }
  let y = 78;
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  for (const line of lines) {
    const w = ctx.measureText(line.text).width + 28;
    ctx.fillStyle = line.bg;
    ctx.beginPath();
    ctx.roundRect((VIEW.width - w) / 2, y, w, 30, 15);
    ctx.fill();
    ctx.fillStyle = line.color;
    ctx.fillText(line.text, VIEW.width / 2, y + 20);
    y += 38;
  }
  ctx.textAlign = 'left';
}

/** Draw one frame of the world. `view` carries the drag ghost and UI state. */
export function drawWorld(ctx, world, view) {
  ctx.save();
  if (world.shake > 0.3) {
    const s = world.shake;
    ctx.translate((Math.random() - 0.5) * s, (Math.random() - 0.5) * s);
  }
  drawSky(ctx, world.time);
  drawGround(ctx);
  const flag = world.flagPos();
  if (flag) drawFlag(ctx, flag.x, flag.y, world.time, world.challenge === 'bridge' ? 'FLAG' : 'FLAG');
  for (const part of world.parts) drawPart(ctx, part);
  drawLooseSticks(ctx, world);
  drawEffects(ctx, world);
  drawGhost(ctx, view.ghost);
  ctx.restore();
  drawBanner(ctx, world, view.challenge);
}
