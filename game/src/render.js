// Canvas rendering for Ledger of the Drowned Bell (1280x720 logical).
// Everything is drawn with paths — no image assets, no network.

import { CARDS, RELICS } from './data.js';
import { cardDef, cardNums, reachable, depthOf, playable, needsTarget } from './engine.js';

export const W = 1280, H = 720;
const BRASS = '#d9a441', PARCH = '#f3e5c3', TEAL = '#7fe7d2', CORAL = '#ff7a5c', INK = '#10222e';
const RARITY = { starter: '#8fa3ad', common: '#b8c9a3', uncommon: '#7fb8d9', rare: '#e0a458' };
const TYPE = { attack: '#c65b4e', block: '#4e7fa8', utility: '#5f9e7a' };

function rr(g, x, y, w, h, r) {
  g.beginPath(); g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
}
function text(g, s, x, y, size, color = PARCH, align = 'left', weight = 600, font = 'Georgia, serif') {
  g.fillStyle = color; g.font = `${weight} ${size}px ${font}`;
  g.textAlign = align; g.textBaseline = 'middle'; g.fillText(s, x, y);
}
function wrap(g, s, x, y, maxW, size, color, lh = size * 1.25) {
  g.font = `500 ${size}px Georgia, serif`;
  const words = s.split(' '); let line = '', yy = y;
  for (const w of words) {
    if (g.measureText(line + ' ' + w).width > maxW && line) {
      text(g, line, x, yy, size, color, 'center', 500); line = w; yy += lh;
    } else line = line ? line + ' ' + w : w;
  }
  if (line) text(g, line, x, yy, size, color, 'center', 500);
  return yy;
}

const bubbles = Array.from({ length: 70 }, (_, i) => ({
  x: (i * 173) % W, y: (i * 291) % H, r: 1 + (i % 4), v: 12 + (i % 5) * 7,
}));

function background(g, run, t) {
  const depth = Math.min(1, depthOf(run) / 720);
  const grad = g.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, depth > 0.7 ? '#03101d' : '#0a3348');
  grad.addColorStop(0.55, '#062033'); grad.addColorStop(1, '#020a12');
  g.fillStyle = grad; g.fillRect(0, 0, W, H);
  // god rays
  g.save(); g.globalAlpha = 0.10 - depth * 0.06; g.fillStyle = '#bfe9ff';
  for (let i = 0; i < 5; i++) {
    const x = 120 + i * 260 + Math.sin(t * 0.3 + i) * 24;
    g.beginPath(); g.moveTo(x, 0); g.lineTo(x + 90, 0); g.lineTo(x + 230, H); g.lineTo(x + 40, H); g.fill();
  }
  g.restore();
  // wreck silhouette + the bell
  g.fillStyle = 'rgba(2,14,22,0.85)';
  g.beginPath(); g.moveTo(0, H); g.lineTo(0, 640); g.lineTo(300, 600); g.lineTo(560, 648);
  g.lineTo(900, 596); g.lineTo(W, 642); g.lineTo(W, H); g.fill();
  g.strokeStyle = 'rgba(2,14,22,0.9)'; g.lineWidth = 16;
  g.beginPath(); g.moveTo(1010, 640); g.lineTo(1046, 300); g.stroke();          // mast
  g.lineWidth = 7; g.beginPath(); g.moveTo(1046, 300); g.lineTo(1170, 348); g.stroke();
  drawBell(g, 1172, 396, 44, t);
  g.fillStyle = 'rgba(2,14,22,0.9)';
  for (let i = 0; i < 9; i++) { // hull ribs
    g.save(); g.translate(140 + i * 118, 668); g.rotate(-0.5 + i * 0.1);
    g.fillRect(-7, -86, 14, 96); g.restore();
  }
  // bubbles
  g.strokeStyle = 'rgba(180,230,255,0.5)'; g.lineWidth = 1.2;
  for (const b of bubbles) {
    const y = H - ((b.y + t * b.v) % H);
    g.beginPath(); g.arc(b.x + Math.sin(t + b.y) * 6, y, b.r, 0, 7); g.stroke();
  }
  // plankton glow
  g.fillStyle = 'rgba(127,231,210,0.55)';
  for (let i = 0; i < 46; i++) {
    const x = (i * 271 + Math.sin(t * 0.7 + i * 2) * 14 + W) % W, y = (i * 149) % 560 + 40;
    g.fillRect(x, y, 2.4, 2.4);
  }
}

function drawBell(g, x, y, s, t = 0) {
  g.save(); g.translate(x, y); g.rotate(Math.sin(t * 0.8) * 0.05);
  const grad = g.createLinearGradient(-s, 0, s, 0);
  grad.addColorStop(0, '#8a6420'); grad.addColorStop(0.5, '#e8bc62'); grad.addColorStop(1, '#7a5518');
  g.fillStyle = grad;
  g.beginPath(); g.moveTo(-s * 0.28, -s); g.quadraticCurveTo(0, -s * 1.25, s * 0.28, -s);
  g.quadraticCurveTo(s * 0.55, -s * 0.2, s * 0.95, s * 0.55);
  g.lineTo(-s * 0.95, s * 0.55); g.quadraticCurveTo(-s * 0.55, -s * 0.2, -s * 0.28, -s); g.fill();
  g.fillRect(-s, s * 0.55, s * 2, s * 0.16);
  g.beginPath(); g.arc(0, s * 0.92, s * 0.2, 0, 7); g.fill();
  g.restore();
}

function drawDiver(g, x, y, s, t) {
  g.save(); g.translate(x, y + Math.sin(t * 1.4) * 5);
  // lantern glow
  const glow = g.createRadialGradient(s * 0.9, -s * 0.2, 4, s * 0.9, -s * 0.2, s * 2.4);
  glow.addColorStop(0, 'rgba(255,214,130,0.5)'); glow.addColorStop(1, 'rgba(255,214,130,0)');
  g.fillStyle = glow; g.beginPath(); g.arc(s * 0.9, -s * 0.2, s * 2.4, 0, 7); g.fill();
  g.fillStyle = '#17303d';
  g.beginPath(); g.ellipse(0, s * 0.25, s * 0.42, s * 0.78, 0.25, 0, 7); g.fill();   // suit
  g.strokeStyle = '#17303d'; g.lineWidth = s * 0.24; g.lineCap = 'round';
  g.beginPath(); g.moveTo(-s * 0.1, s * 0.85); g.lineTo(-s * 0.55, s * 1.45); g.stroke(); // legs
  g.beginPath(); g.moveTo(s * 0.25, s * 0.85); g.lineTo(s * 0.1, s * 1.5); g.stroke();
  g.beginPath(); g.moveTo(s * 0.3, -s * 0.05); g.lineTo(s * 0.92, -s * 0.22); g.stroke(); // arm to lantern
  // brass helmet
  const hg = g.createLinearGradient(-s * 0.5, 0, s * 0.5, 0);
  hg.addColorStop(0, '#8a6420'); hg.addColorStop(0.5, '#e8bc62'); hg.addColorStop(1, '#7a5518');
  g.fillStyle = hg; g.beginPath(); g.arc(0, -s * 0.62, s * 0.52, 0, 7); g.fill();
  g.fillStyle = '#0b2436'; g.beginPath(); g.arc(s * 0.14, -s * 0.62, s * 0.3, 0, 7); g.fill();
  g.strokeStyle = '#5e4514'; g.lineWidth = 3;
  g.beginPath(); g.arc(s * 0.14, -s * 0.62, s * 0.3, 0, 7); g.stroke();
  for (let i = -1; i <= 1; i++) { g.beginPath(); g.moveTo(s * 0.14 + i * s * 0.15, -s * 0.9); g.lineTo(s * 0.14 + i * s * 0.15, -s * 0.34); g.stroke(); }
  // air hose up
  g.strokeStyle = 'rgba(217,164,65,0.75)'; g.lineWidth = 5;
  g.beginPath(); g.moveTo(-s * 0.4, -s * 0.95);
  g.bezierCurveTo(-s * 1.3, -s * 2.2, -s * 0.4, -s * 3.4, -s * 1.1, -s * 5); g.stroke();
  // lantern
  g.fillStyle = '#ffd682'; rr(g, s * 0.8, -s * 0.42, s * 0.26, s * 0.4, 4); g.fill();
  g.strokeStyle = BRASS; g.lineWidth = 3; rr(g, s * 0.8, -s * 0.42, s * 0.26, s * 0.4, 4); g.stroke();
  g.restore();
}

function drawEnemy(g, e, x, y, s, t) {
  g.save(); g.translate(x, y + Math.sin(t * 1.1 + x) * 6);
  const body = e.flash > 0.4 ? '#e8f4f8' : '#12303f';
  const rim = e.flash > 0.4 ? '#ffffff' : TEAL;
  g.lineWidth = 3; g.strokeStyle = rim; g.fillStyle = body;
  if (e.kind === 'angler') {
    g.beginPath(); g.ellipse(0, 0, s * 1.05, s * 0.72, 0, 0, 7); g.fill(); g.stroke();
    g.beginPath(); g.moveTo(s * 0.95, 0); g.lineTo(s * 1.6, -s * 0.55); g.lineTo(s * 1.6, s * 0.55); g.fill();
    g.fillStyle = '#0a1c28'; g.beginPath(); g.ellipse(-s * 0.55, s * 0.18, s * 0.42, s * 0.3, 0.2, 0, 7); g.fill();
    g.fillStyle = '#e8f4f8';
    for (let i = 0; i < 6; i++) { const tx = -s * 0.9 + i * s * 0.16;
      g.beginPath(); g.moveTo(tx, s * 0.02); g.lineTo(tx + s * 0.07, s * 0.24); g.lineTo(tx + s * 0.14, s * 0.02); g.fill(); }
    g.strokeStyle = rim; g.beginPath(); g.moveTo(-s * 0.4, -s * 0.65);
    g.quadraticCurveTo(-s * 0.9, -s * 1.5, -s * 1.35, -s * 1.05); g.stroke();
    const lg = g.createRadialGradient(-s * 1.35, -s * 1.05, 2, -s * 1.35, -s * 1.05, s * 0.85);
    lg.addColorStop(0, 'rgba(255,230,160,0.95)'); lg.addColorStop(1, 'rgba(255,230,160,0)');
    g.fillStyle = lg; g.beginPath(); g.arc(-s * 1.35, -s * 1.05, s * 0.85, 0, 7); g.fill();
    g.fillStyle = '#ffe9a8'; g.beginPath(); g.arc(-s * 1.35, -s * 1.05, s * 0.13, 0, 7); g.fill();
    g.fillStyle = '#ffd166'; g.beginPath(); g.arc(-s * 0.62, -s * 0.3, s * 0.09, 0, 7); g.fill();
  } else if (e.kind === 'eel') {
    g.strokeStyle = body; g.lineWidth = s * 0.42; g.lineCap = 'round';
    g.beginPath(); g.moveTo(s * 1.5, s * 0.5);
    g.bezierCurveTo(s * 0.6, -s * 0.9, -s * 0.5, s * 0.9, -s * 1.25, -s * 0.25); g.stroke();
    g.strokeStyle = rim; g.lineWidth = 2.5;
    g.beginPath(); g.moveTo(s * 1.5, s * 0.28);
    g.bezierCurveTo(s * 0.6, -s * 1.12, -s * 0.5, s * 0.68, -s * 1.25, -s * 0.47); g.stroke();
    g.fillStyle = body; g.beginPath(); g.ellipse(-s * 1.35, -s * 0.3, s * 0.42, s * 0.28, -0.4, 0, 7); g.fill();
    g.fillStyle = '#c792ff'; g.beginPath(); g.arc(-s * 1.5, -s * 0.42, s * 0.08, 0, 7); g.fill();
  } else if (e.kind === 'wraith') {
    g.globalAlpha = 0.88;
    g.beginPath(); g.moveTo(0, -s * 1.25);
    g.quadraticCurveTo(s * 0.85, -s * 0.9, s * 0.7, s * 0.4);
    for (let i = 0; i < 4; i++) g.quadraticCurveTo(s * (0.5 - i * 0.33), s * 1.15, s * (0.32 - i * 0.33), s * 0.45);
    g.quadraticCurveTo(-s * 0.85, -s * 0.9, 0, -s * 1.25); g.fill(); g.stroke();
    g.globalAlpha = 1; g.fillStyle = '#0a1c28';
    g.beginPath(); g.ellipse(0, -s * 0.55, s * 0.34, s * 0.44, 0, 0, 7); g.fill();
    g.fillStyle = '#c792ff';
    g.beginPath(); g.arc(-s * 0.14, -s * 0.62, s * 0.07, 0, 7); g.fill();
    g.beginPath(); g.arc(s * 0.14, -s * 0.62, s * 0.07, 0, 7); g.fill();
  } else if (e.kind === 'hulk' || e.kind === 'crab') {
    g.beginPath(); g.ellipse(0, s * 0.15, s * 1.15, s * 0.8, 0, Math.PI, 0); g.lineTo(s * 1.15, s * 0.75);
    g.lineTo(-s * 1.15, s * 0.75); g.closePath(); g.fill(); g.stroke();
    g.strokeStyle = 'rgba(127,231,210,0.45)';
    for (let i = -2; i <= 2; i++) { g.beginPath(); g.moveTo(i * s * 0.42, -s * 0.55); g.lineTo(i * s * 0.5, s * 0.72); g.stroke(); }
    g.strokeStyle = '#1d4a5a'; g.lineWidth = s * 0.13; g.lineCap = 'round';
    for (const side of [-1, 1]) for (let i = 0; i < 3; i++) {
      g.beginPath(); g.moveTo(side * s * 1.0, s * (0.35 + i * 0.2));
      g.lineTo(side * s * 1.55, s * (0.75 + i * 0.28)); g.stroke();
    }
    if (e.kind === 'crab') { // cathedral spires + claws like bells
      g.fillStyle = body; g.strokeStyle = rim; g.lineWidth = 3;
      for (const dx of [-0.55, 0, 0.55]) {
        g.beginPath(); g.moveTo(dx * s - s * 0.16, -s * 0.55); g.lineTo(dx * s, -s * 1.5);
        g.lineTo(dx * s + s * 0.16, -s * 0.55); g.fill(); g.stroke();
      }
      drawBell(g, -s * 1.45, -s * 0.35, s * 0.42, t);
      drawBell(g, s * 1.45, -s * 0.35, s * 0.42, t + 2);
    }
    g.fillStyle = '#ffd166';
    g.beginPath(); g.arc(-s * 0.3, s * 0.05, s * 0.08, 0, 7); g.fill();
    g.beginPath(); g.arc(s * 0.3, s * 0.05, s * 0.08, 0, 7); g.fill();
  } else if (e.kind === 'keeper') {
    g.beginPath(); g.moveTo(-s * 0.75, s * 1.15); g.quadraticCurveTo(-s * 0.9, -s * 0.4, -s * 0.4, -s * 0.75);
    g.lineTo(s * 0.4, -s * 0.75); g.quadraticCurveTo(s * 0.9, -s * 0.4, s * 0.75, s * 1.15); g.closePath();
    g.fill(); g.stroke();
    drawBell(g, 0, -s * 1.05, s * 0.62, t);
    g.fillStyle = '#0a1c28'; g.beginPath(); g.ellipse(0, -s * 0.28, s * 0.3, s * 0.4, 0, 0, 7); g.fill();
    g.fillStyle = CORAL;
    g.beginPath(); g.arc(-s * 0.12, -s * 0.36, s * 0.065, 0, 7); g.fill();
    g.beginPath(); g.arc(s * 0.12, -s * 0.36, s * 0.065, 0, 7); g.fill();
    g.strokeStyle = BRASS; g.lineWidth = 4;
    g.beginPath(); g.moveTo(s * 0.7, -s * 0.2); g.lineTo(s * 1.35, s * 0.75); g.stroke(); // bell rope staff
    drawBell(g, s * 1.42, s * 0.95, s * 0.3, t + 1);
  }
  g.restore();
}

function drawIcon(g, icon, x, y, s, color = BRASS) {
  g.save(); g.translate(x, y); g.strokeStyle = color; g.fillStyle = color;
  g.lineWidth = Math.max(2.4, s * 0.11); g.lineCap = 'round';
  if (icon === 'bell') { drawBell(g, 0, s * 0.1, s * 0.72, 0); }
  else if (icon === 'harpoon' || icon === 'cut') {
    g.beginPath(); g.moveTo(-s * 0.7, s * 0.7); g.lineTo(s * 0.55, -s * 0.55); g.stroke();
    g.beginPath(); g.moveTo(s * 0.55, -s * 0.55); g.lineTo(s * 0.15, -s * 0.62); g.lineTo(s * 0.62, -s * 0.15); g.closePath(); g.fill();
    g.beginPath(); g.moveTo(s * 0.1, -s * 0.1); g.lineTo(-s * 0.25, -s * 0.05); g.stroke();
  } else if (icon === 'hooks') {
    for (const dx of [-0.35, 0.35]) { g.beginPath(); g.arc(dx * s, -s * 0.15, s * 0.34, Math.PI * 0.1, Math.PI * 1.5); g.stroke();
      g.beginPath(); g.moveTo(dx * s, s * 0.2); g.lineTo(dx * s, s * 0.75); g.stroke(); }
  } else if (icon === 'plate' || icon === 'helm' || icon === 'veil' || icon === 'reef') {
    g.beginPath(); g.moveTo(0, -s * 0.8); g.quadraticCurveTo(s * 0.75, -s * 0.55, s * 0.65, s * 0.1);
    g.quadraticCurveTo(s * 0.5, s * 0.7, 0, s * 0.85); g.quadraticCurveTo(-s * 0.5, s * 0.7, -s * 0.65, s * 0.1);
    g.quadraticCurveTo(-s * 0.75, -s * 0.55, 0, -s * 0.8); g.stroke();
    g.beginPath(); g.moveTo(0, -s * 0.8); g.lineTo(0, s * 0.85); g.stroke();
  } else if (icon === 'breath') {
    for (const [dx, dy, r] of [[-0.35, 0.35, 0.3], [0.3, 0.05, 0.42], [-0.05, -0.55, 0.26]]) {
      g.beginPath(); g.arc(dx * s, dy * s, r * s, 0, 7); g.stroke(); }
  } else if (icon === 'lantern') {
    rr(g, -s * 0.42, -s * 0.55, s * 0.84, s * 1.1, s * 0.16); g.stroke();
    g.beginPath(); g.arc(0, 0, s * 0.24, 0, 7); g.fill();
    g.beginPath(); g.moveTo(0, -s * 0.55); g.lineTo(0, -s * 0.85); g.stroke();
  } else if (icon === 'anchor' || icon === 'keel') {
    g.beginPath(); g.arc(0, -s * 0.62, s * 0.2, 0, 7); g.stroke();
    g.beginPath(); g.moveTo(0, -s * 0.42); g.lineTo(0, s * 0.72); g.stroke();
    g.beginPath(); g.moveTo(-s * 0.55, -s * 0.05); g.lineTo(s * 0.55, -s * 0.05); g.stroke();
    g.beginPath(); g.arc(0, s * 0.05, s * 0.68, Math.PI * 0.15, Math.PI * 0.85); g.stroke();
  } else if (icon === 'ledger') {
    rr(g, -s * 0.55, -s * 0.75, s * 1.1, s * 1.5, 4); g.stroke();
    for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(-s * 0.34, -s * 0.35 + i * s * 0.38);
      g.lineTo(s * 0.34, -s * 0.35 + i * s * 0.38); g.stroke(); }
  } else if (icon === 'chain' || icon === 'rigging') {
    for (let i = 0; i < 3; i++) { g.save(); g.translate(-s * 0.45 + i * s * 0.45, s * 0.45 - i * s * 0.45);
      g.rotate(-0.7); g.beginPath(); g.ellipse(0, 0, s * 0.3, s * 0.18, 0, 0, 7); g.stroke(); g.restore(); }
  } else if (icon === 'crate' || icon === 'ballast' || icon === 'airlock' || icon === 'valve') {
    rr(g, -s * 0.62, -s * 0.62, s * 1.24, s * 1.24, 5); g.stroke();
    g.beginPath(); g.moveTo(-s * 0.62, 0); g.lineTo(s * 0.62, 0);
    g.moveTo(0, -s * 0.62); g.lineTo(0, s * 0.62); g.stroke();
  } else { g.beginPath(); g.arc(0, 0, s * 0.5, 0, 7); g.stroke(); }
  g.restore();
}

export function drawCard(g, run, card, x, y, w, h, opts = {}) {
  const d = cardDef(card);
  g.save();
  if (opts.dim) g.globalAlpha = 0.55;
  g.shadowColor = 'rgba(0,0,0,0.55)'; g.shadowBlur = 14; g.shadowOffsetY = 6;
  const grad = g.createLinearGradient(x, y, x, y + h);
  grad.addColorStop(0, '#f7ecd2'); grad.addColorStop(1, '#e2cda0');
  g.fillStyle = grad; rr(g, x, y, w, h, 14); g.fill();
  g.shadowBlur = 0; g.shadowOffsetY = 0;
  g.lineWidth = opts.selected ? 5 : 3;
  g.strokeStyle = opts.selected ? TEAL : (d.exhale ? CORAL : RARITY[d.rarity]);
  rr(g, x, y, w, h, 14); g.stroke();
  // art window
  const ah = h * 0.42;
  const ag = g.createLinearGradient(x, y, x, y + ah);
  ag.addColorStop(0, '#0d3d55'); ag.addColorStop(1, '#051a29');
  g.fillStyle = ag; rr(g, x + 8, y + 8, w - 16, ah, 9); g.fill();
  g.fillStyle = 'rgba(127,231,210,0.6)';
  for (let i = 0; i < 7; i++) g.fillRect(x + 16 + (i * 37) % (w - 30), y + 16 + (i * 23) % (ah - 24), 2.4, 2.4);
  drawIcon(g, d.icon, x + w / 2, y + 8 + ah / 2, Math.min(w, ah) * 0.34, d.exhale ? CORAL : '#e8bc62');
  // cost orb
  g.fillStyle = '#0d3d55'; g.beginPath(); g.arc(x + 22, y + 22, 19, 0, 7); g.fill();
  g.strokeStyle = BRASS; g.lineWidth = 3; g.beginPath(); g.arc(x + 22, y + 22, 19, 0, 7); g.stroke();
  text(g, String(d.cost), x + 22, y + 23, 24, '#ffe9b0', 'center', 700);
  if (card.upg) text(g, '+', x + w - 18, y + 20, 26, '#b8860b', 'center', 700);
  const nameSize = d.name.length > 16 ? 16.5 : 19;
  text(g, d.name, x + w / 2, y + ah + 26, nameSize, INK, 'center', 700);
  g.fillStyle = TYPE[d.type]; rr(g, x + w / 2 - 44, y + ah + 40, 88, 21, 10); g.fill();
  text(g, d.type.toUpperCase(), x + w / 2, y + ah + 51, 12.5, '#fff', 'center', 700, 'Verdana, sans-serif');
  wrap(g, d.text, x + w / 2, y + ah + 82, w - 24, 15.5, '#33454f', 19);
  if (opts.key) {
    g.fillStyle = 'rgba(4,18,29,0.85)'; g.beginPath(); g.arc(x + w / 2, y + h - 15, 12, 0, 7); g.fill();
    text(g, opts.key, x + w / 2, y + h - 14, 14, TEAL, 'center', 700, 'Verdana, sans-serif');
  }
  g.restore();
}

function bar(g, x, y, w, h, frac, color, label, value) {
  g.fillStyle = 'rgba(2,14,22,0.72)'; rr(g, x - 4, y - 4, w + 8, h + 8, 9); g.fill();
  g.fillStyle = '#122b3a'; rr(g, x, y, w, h, 6); g.fill();
  g.fillStyle = color; if (frac > 0) { rr(g, x, y, Math.max(10, w * Math.min(1, frac)), h, 6); g.fill(); }
  text(g, `${label}  ${value}`, x + w / 2 + 1, y + h / 2 + 2, 16, 'rgba(2,14,22,0.9)', 'center', 700, 'Verdana, sans-serif');
  text(g, `${label}  ${value}`, x + w / 2, y + h / 2 + 1, 16, '#fff', 'center', 700, 'Verdana, sans-serif');
}

function hud(g, run, t) {
  // top-left: HP + Breath; top-center: depth gauge; top-right: gold + relics
  bar(g, 24, 20, 250, 26, run.hp / run.maxHp, run.hp <= 18 ? CORAL : '#c65b4e', 'HULL (HP)', `${run.hp}/${run.maxHp}`);
  const lowAir = run.breath <= 10;
  bar(g, 24, 58, 250, 26, run.breath / run.maxBreath,
      lowAir && Math.sin(t * 6) > 0 ? CORAL : '#3fa8a0', 'BREATH', `${run.breath}/${run.maxBreath}`);
  if (run.combat && run.combat.block > 0)
    text(g, `Block ${run.combat.block}`, 288, 33, 19, '#9fd8ff', 'left', 700, 'Verdana, sans-serif');
  // depth gauge
  const dx = W / 2;
  g.fillStyle = 'rgba(2,14,22,0.72)'; rr(g, dx - 150, 14, 300, 62, 12); g.fill();
  g.strokeStyle = 'rgba(217,164,65,0.6)'; g.lineWidth = 2; rr(g, dx - 150, 14, 300, 62, 12); g.stroke();
  text(g, `DEPTH ${depthOf(run)} m`, dx, 34, 24, '#ffe9b0', 'center', 700);
  g.fillStyle = '#122b3a'; rr(g, dx - 128, 52, 256, 9, 5); g.fill();
  g.fillStyle = TEAL; rr(g, dx - 128, 52, 256 * Math.min(1, depthOf(run) / 720), 9, 5); g.fill();
  text(g, 'surface', dx - 128, 70, 11, '#9fc4d4', 'left', 500, 'Verdana, sans-serif');
  text(g, 'the bell', dx + 128, 70, 11, '#9fc4d4', 'right', 500, 'Verdana, sans-serif');
  // gold + relics
  text(g, `Salvage ${run.gold}`, W - 24, 32, 21, '#ffd166', 'right', 700, 'Verdana, sans-serif');
  run.relics.forEach((r, i) => {
    const x = W - 44 - i * 52;
    g.fillStyle = 'rgba(2,14,22,0.72)'; g.beginPath(); g.arc(x, 72, 21, 0, 7); g.fill();
    g.strokeStyle = r === 'bell' && run.bellUsed ? '#5a6b73' : BRASS; g.lineWidth = 2.5;
    g.beginPath(); g.arc(x, 72, 21, 0, 7); g.stroke();
    drawIcon(g, RELICS[r].icon, x, 72, 15, r === 'bell' && run.bellUsed ? '#5a6b73' : '#e8bc62');
    run.ui.push({ x: x - 21, y: 51, w: 42, h: 42, action: 'relic', id: r });
  });
}

function intentLabel(e) {
  const m = e.intent;
  if (!m) return '';
  if (m.kind === 'attack') return `⚔ ${m.dmg + e.str}${m.hits ? '×' + m.hits : ''} ${m.label}`;
  if (m.kind === 'defend') return `🛡 +${m.block} ${m.label}`;
  if (m.kind === 'buff') return `▲ +${m.str} Str ${m.label}`;
  if (m.kind === 'drain') return `◍ −${m.breath} Breath ${m.label}`;
  return m.label;
}

function combatScreen(g, run, t, mouse) {
  const c = run.combat;
  const shakeX = c.shake > 0 ? (Math.random() - 0.5) * c.shake : 0;
  g.save(); g.translate(shakeX, 0);
  drawDiver(g, 205, 322, 92, t);
  text(g, 'THE DIVER', 205, 478, 16, PARCH, 'center', 700, 'Verdana, sans-serif');
  if (c.strength) text(g, `Strength +${c.strength}`, 205, 502, 15.5, '#ffd166', 'center', 700, 'Verdana, sans-serif');
  // planning readout: total incoming attack damage vs current Block
  const incoming = c.enemies.filter(e => !e.dead && e.intent?.kind === 'attack')
    .reduce((s, e) => s + Math.floor((e.intent.dmg + e.str) * (e.weak > 0 ? 0.75 : 1)) * (e.intent.hits || 1), 0);
  const drain = c.enemies.filter(e => !e.dead && e.intent?.kind === 'drain')
    .reduce((s, e) => s + e.intent.breath, 0);
  const chip = `Incoming ⚔ ${incoming}${drain ? ` · ◍ −${drain} Breath` : ''} · Block ${c.block}`;
  g.font = '700 16px Verdana, sans-serif';
  const chipW = g.measureText(chip).width + 32;
  g.fillStyle = incoming > c.block ? 'rgba(64,16,10,0.9)' : 'rgba(6,42,44,0.9)';
  rr(g, 24, 100, chipW, 32, 16); g.fill();
  g.strokeStyle = incoming > c.block ? CORAL : TEAL; g.lineWidth = 2;
  rr(g, 24, 100, chipW, 32, 16); g.stroke();
  text(g, chip, 24 + chipW / 2, 121, 16, '#ffe9d9', 'center', 700, 'Verdana, sans-serif');

  const alive = c.enemies;
  const slotW = Math.min(300, 760 / alive.length);
  alive.forEach((e, i) => {
    const x = 560 + slotW * i + slotW / 2 - (e.lunge > 0 ? e.lunge * 46 : 0);
    const s = e.kind === 'keeper' ? 105 : e.kind === 'crab' ? 92 : 76;
    if (e.dead) { g.save(); g.globalAlpha = 0.25; drawEnemy(g, e, x, 400, s, t); g.restore(); return; }
    const targetable = c.selected && needsTarget(c.selected);
    if (targetable) {
      g.strokeStyle = CORAL; g.lineWidth = 3.5; g.setLineDash([9, 7]);
      g.beginPath(); g.ellipse(x, 330, s * 1.45, s * 1.5, 0, 0, 7); g.stroke(); g.setLineDash([]);
    }
    drawEnemy(g, e, x, 308, s, t);
    // intent bubble
    const label = intentLabel(e);
    g.font = '700 17px Verdana, sans-serif';
    const tw = g.measureText(label).width + 30;
    g.fillStyle = 'rgba(40,10,8,0.88)'; rr(g, x - tw / 2, 308 - s * 1.72, tw, 34, 17); g.fill();
    g.strokeStyle = CORAL; g.lineWidth = 2; rr(g, x - tw / 2, 308 - s * 1.72, tw, 34, 17); g.stroke();
    text(g, label, x, 308 - s * 1.72 + 18, 17, '#ffd9cf', 'center', 700, 'Verdana, sans-serif');
    text(g, e.name.toUpperCase(), x, 424, 18, PARCH, 'center', 700, 'Verdana, sans-serif');
    bar(g, x - 95, 436, 190, 22, e.hp / e.maxHp, '#c65b4e', '', `${e.hp}/${e.maxHp}`);
    const tags = [];
    if (e.block) tags.push(`Block ${e.block}`);
    if (e.str) tags.push(`Str +${e.str}`);
    if (e.vuln) tags.push(`Vuln ${e.vuln}`);
    if (e.weak) tags.push(`Weak ${e.weak}`);
    if (tags.length) text(g, tags.join(' · '), x, 472, 15.5, '#9fd8ff', 'center', 700, 'Verdana, sans-serif');
    run.ui.push({ x: x - slotW / 2, y: 170, w: slotW, h: 360, action: 'enemy', enemy: e });
  });

  // energy + piles + end turn
  g.fillStyle = '#0d3d55'; g.beginPath(); g.arc(70, 618, 40, 0, 7); g.fill();
  g.strokeStyle = BRASS; g.lineWidth = 4; g.beginPath(); g.arc(70, 618, 40, 0, 7); g.stroke();
  text(g, `${c.energy}`, 70, 612, 36, '#ffe9b0', 'center', 700);
  text(g, 'ENERGY', 70, 640, 12, '#9fc4d4', 'center', 700, 'Verdana, sans-serif');
  text(g, `Deck ${c.draw.length}`, 150, 600, 17, PARCH, 'left', 700, 'Verdana, sans-serif');
  text(g, `Discard ${c.discard.length}`, 150, 626, 17, '#9fc4d4', 'left', 600, 'Verdana, sans-serif');
  text(g, `Exhaust ${c.exhaust.length}`, 150, 652, 17, '#9fc4d4', 'left', 600, 'Verdana, sans-serif');
  text(g, `Turn ${c.turn}`, 150, 568, 16, TEAL, 'left', 700, 'Verdana, sans-serif');

  const bw = 196, bh = 62, bx = W - bw - 26, by = 580;
  g.fillStyle = '#7a2e22'; rr(g, bx, by, bw, bh, 14); g.fill();
  g.strokeStyle = CORAL; g.lineWidth = 3; rr(g, bx, by, bw, bh, 14); g.stroke();
  text(g, 'END TURN', bx + bw / 2, by + 24, 24, '#ffe9d9', 'center', 700, 'Verdana, sans-serif');
  text(g, 'Enter · breath −2', bx + bw / 2, by + 48, 13.5, '#ffb59f', 'center', 600, 'Verdana, sans-serif');
  run.ui.push({ x: bx, y: by, w: bw, h: bh, action: 'endturn' });

  // hand
  const n = c.hand.length, cw = 160, ch = 232;
  const spread = Math.min(cw + 10, 800 / Math.max(1, n));
  const x0 = W / 2 - (spread * (n - 1) + cw) / 2;
  c.hand.forEach((card, i) => {
    const sel = c.selected === card;
    const hover = mouse && mouse.x > x0 + i * spread && mouse.x < x0 + i * spread + cw && mouse.y > 470;
    const y = H - ch - 8 - (sel ? 40 : hover ? 20 : 0);
    drawCard(g, run, card, x0 + i * spread, y, cw, ch,
      { dim: !playable(run, card), selected: sel, key: String(i + 1) });
    run.ui.push({ x: x0 + i * spread, y, w: cw, h: ch, action: 'card', card });
  });
  if (c.selected && needsTarget(c.selected))
    text(g, 'Choose a target — click an enemy (Esc to cancel)', W / 2, 128, 22, CORAL, 'center', 700, 'Verdana, sans-serif');

  // floating combat text
  for (const f of c.fx) {
    const pos = f.target === 'player' ? { x: 215, y: 250 }
      : { x: 560 + slotW * c.enemies.indexOf(f.target) + slotW / 2, y: 235 };
    g.save(); g.globalAlpha = Math.max(0, 1 - f.t / 1.5);
    text(g, f.text, pos.x + f.x, pos.y + f.y - f.t * 46, f.big ? 34 : 25, f.color, 'center', 700, 'Verdana, sans-serif');
    g.restore();
  }
  g.restore();
}

const NODE_STYLE = {
  fight: { icon: 'harpoon', label: 'Fight', color: '#c65b4e' },
  elite: { icon: 'bell', label: 'ELITE', color: '#e0a458' },
  rest:  { icon: 'breath', label: 'Air Pocket', color: '#3fa8a0' },
  shop:  { icon: 'crate', label: 'Salvage Shop', color: '#d9a441' },
  boss:  { icon: 'bell', label: 'THE BELL KEEPER', color: CORAL },
};

function mapScreen(g, run, t) {
  text(g, 'THE DESCENT', W / 2, 118, 40, '#ffe9b0', 'center', 700);
  text(g, 'Pick your next room. Deeper = richer salvage, thinner air. Ring the bell at 720 m, then ascend.',
       W / 2, 150, 18, '#cfe6ef', 'center', 500);
  const open = reachable(run);
  const pos = n => ({ x: W / 2 + (n.i - (run.tiers[n.tier].length - 1) / 2) * 250,
                      y: 188 + n.tier * 69 });
  g.strokeStyle = 'rgba(159,196,212,0.4)'; g.lineWidth = 3; g.setLineDash([7, 8]);
  for (const tier of run.tiers) for (const n of tier) for (const j of n.next) {
    const a = pos(n), b = pos(run.tiers[n.tier + 1][j]);
    g.beginPath(); g.moveTo(a.x, a.y + 24); g.lineTo(b.x, b.y - 24); g.stroke();
  }
  g.setLineDash([]);
  for (const tier of run.tiers) for (const n of tier) {
    const { x, y } = pos(n), st = NODE_STYLE[n.type];
    const isOpen = open.includes(n), isAt = run.at === n;
    const r = n.type === 'boss' ? 32 : 24;
    if (isOpen) {
      g.strokeStyle = TEAL; g.lineWidth = 3.5;
      g.beginPath(); g.arc(x, y, r + 9 + Math.sin(t * 4) * 3, 0, 7); g.stroke();
    }
    g.fillStyle = n.done && !isAt ? '#20333f' : 'rgba(4,24,38,0.92)';
    g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
    g.strokeStyle = isAt ? '#ffe9b0' : st.color; g.lineWidth = isAt ? 4.5 : 3;
    g.beginPath(); g.arc(x, y, r, 0, 7); g.stroke();
    drawIcon(g, st.icon, x, y, r * 0.55, n.done && !isAt ? '#5a6b73' : st.color);
    text(g, isOpen || n.type === 'boss' ? `${st.label} · ${n.depth}m` : st.label,
         x, y + r + 13, isOpen || n.type === 'boss' ? 15 : 12.5,
         isOpen ? TEAL : n.type === 'boss' ? CORAL : 'rgba(207,230,239,0.75)',
         'center', 700, 'Verdana, sans-serif');
    if (isOpen) run.ui.push({ x: x - r - 8, y: y - r - 8, w: (r + 8) * 2, h: (r + 8) * 2, action: 'node', node: n });
  }
  if (run.at) drawDiver(g, pos(run.at).x - 76, pos(run.at).y - 6, 30, t);
  text(g, `Deck ${run.deck.length} cards · Kills ${run.kills} · Seed ${run.seed}`,
       W / 2, H - 26, 16, '#9fc4d4', 'center', 600, 'Verdana, sans-serif');
}

function panel(g, x, y, w, h) {
  g.fillStyle = 'rgba(3,18,29,0.88)'; rr(g, x, y, w, h, 18); g.fill();
  g.strokeStyle = 'rgba(217,164,65,0.65)'; g.lineWidth = 2.5; rr(g, x, y, w, h, 18); g.stroke();
}
function button(g, run, x, y, w, h, label, sub, action, data = {}, color = '#0d3d55') {
  g.fillStyle = color; rr(g, x, y, w, h, 13); g.fill();
  g.strokeStyle = BRASS; g.lineWidth = 2.5; rr(g, x, y, w, h, 13); g.stroke();
  text(g, label, x + w / 2, y + h / 2 - (sub ? 13 : 0), 21, '#ffe9b0', 'center', 700, 'Verdana, sans-serif');
  if (sub) text(g, sub, x + w / 2, y + h / 2 + 17, 14.5, '#cfe6ef', 'center', 500, 'Verdana, sans-serif');
  run.ui.push({ x, y, w, h, action, ...data });
}

function rewardScreen(g, run, t) {
  const r = run.reward;
  panel(g, 190, 104, 900, 540);
  text(g, 'ROOM CLEARED', W / 2, 152, 40, '#ffe9b0', 'center', 700);
  text(g, `Salvaged ${r.gold} gold${r.relic ? ` · Relic found: ${RELICS[r.relic].name} — ${RELICS[r.relic].text}` : ''}`,
       W / 2, 192, 18.5, TEAL, 'center', 600, 'Verdana, sans-serif');
  text(g, 'Add one card to your deck:', W / 2, 228, 19, PARCH, 'center', 500);
  r.choices.forEach((card, i) => {
    const x = W / 2 - 330 + i * 240;
    drawCard(g, run, card, x, 256, 196, 278, { key: String(i + 1) });
    run.ui.push({ x, y: 256, w: 196, h: 278, action: 'reward-card', card });
  });
  button(g, run, W / 2 - 150, 566, 300, 56, 'Skip card', '+15 salvage instead', 'reward-skip');
}

function restScreen(g, run) {
  panel(g, 240, 120, 800, 470);
  text(g, 'AIR POCKET', W / 2, 176, 42, '#ffe9b0', 'center', 700);
  text(g, 'A trapped dome of old air inside the wreck. Choose one:', W / 2, 218, 19, PARCH, 'center', 500);
  button(g, run, W / 2 - 320, 262, 640, 72, 'Patch the suit', `Heal ${Math.round(run.maxHp * 0.4)} HP (now ${run.hp}/${run.maxHp})`, 'rest', { what: 'heal' });
  button(g, run, W / 2 - 320, 352, 640, 72, 'Refill the tanks', `+6 Max Breath and refill (now ${run.breath}/${run.maxBreath})`, 'rest', { what: 'air' });
  const upgradable = run.deck.filter(c => !c.upg);
  text(g, '…or hone one card (+3 to its numbers):', W / 2, 458, 18, PARCH, 'center', 500);
  upgradable.slice(0, 6).forEach((card, i) => {
    const x = W / 2 - 330 + i * 112;
    g.fillStyle = '#f3e5c3'; rr(g, x, 484, 104, 74, 10); g.fill();
    g.strokeStyle = RARITY[cardDef(card).rarity]; g.lineWidth = 3; rr(g, x, 484, 104, 74, 10); g.stroke();
    drawIcon(g, cardDef(card).icon, x + 52, 510, 20, '#8a6420');
    wrap(g, cardDef(card).name, x + 52, 540, 98, 12.5, INK, 14);
    run.ui.push({ x, y: 484, w: 104, h: 74, action: 'rest-upgrade', card });
  });
}

function shopScreen(g, run) {
  const s = run.shop;
  panel(g, 170, 100, 940, 552);
  text(g, 'SALVAGE SHOP', W / 2, 148, 40, '#ffe9b0', 'center', 700);
  text(g, `A crab in a diving helmet keeps the ledger. You have ${run.gold} salvage.`,
       W / 2, 186, 18.5, PARCH, 'center', 500);
  s.cards.forEach((item, i) => {
    const x = W / 2 - 340 + i * 240;
    drawCard(g, run, item.card, x, 214, 196, 278, { dim: item.sold || run.gold < item.price });
    text(g, item.sold ? 'SOLD' : `${item.price} salvage`, x + 98, 516, 19,
         item.sold ? '#5a6b73' : '#ffd166', 'center', 700, 'Verdana, sans-serif');
    if (!item.sold) run.ui.push({ x, y: 214, w: 196, h: 278, action: 'shop-card', item });
  });
  if (s.relic) {
    const r = RELICS[s.relic.id];
    button(g, run, W / 2 - 470, 548, 440, 72,
           s.relic.sold ? 'Relic sold' : `Relic: ${r.name} — ${s.relic.price}`,
           r.text, 'shop-relic', { item: s.relic });
  }
  button(g, run, W / 2 + 30, 548, 440, 72,
         s.healed ? 'Suit patched' : `Patch suit +25 HP — ${s.healPrice}`,
         `now ${run.hp}/${run.maxHp}`, 'shop-heal');
  button(g, run, W - 236, 118, 190, 54, 'Leave →', '', 'to-map', {}, '#7a2e22');
}

function titleScreen(g, run, t) {
  drawDiver(g, 300, 400, 110, t);
  drawBell(g, 980, 300, 92, t);
  text(g, 'LEDGER OF THE', W / 2, 150, 44, '#9fc4d4', 'center', 600);
  text(g, 'DROWNED BELL', W / 2, 222, 96, '#ffe9b0', 'center', 700);
  wrap(g, 'A roguelike deckbuilder at the bottom of the sea. Your cards are your air: ' +
          'breath drains every turn, EXHALE cards spend your Max Breath forever, and ' +
          'winning means ringing the bell at 720 m and ascending — not killing everything.',
       W / 2, 300, 760, 21, '#d7ecf5', 29);
  button(g, run, W / 2 - 190, 428, 380, 76, 'BEGIN THE DESCENT', 'Enter · seed ' + run.seed, 'start');
  text(g, 'Click cards to play · 1–9 select · Enter ends turn · M mute · R new run',
       W / 2, 552, 18, '#9fc4d4', 'center', 600, 'Verdana, sans-serif');
  text(g, 'Deck 10 cards · Energy 3/turn · Enemies show their intent · The Drowned Bell saves you once',
       W / 2, 586, 17, '#7fa6ba', 'center', 500, 'Verdana, sans-serif');
}

function summaryScreen(g, run, t) {
  const won = run.over === 'won';
  if (won) { drawBell(g, W / 2, 168, 72, t); drawDiver(g, W / 2 - 300, 300, 76, t); }
  text(g, won ? 'THE BELL TOLLS — YOU ASCEND' : 'THE LEDGER CLOSES',
       W / 2, won ? 298 : 190, 50, won ? '#ffe9b0' : CORAL, 'center', 700);
  wrap(g, won ? 'The keeper sinks. The bell sings through 720 metres of black water, ' +
                'and the hose pulls you up toward a grey, beautiful sky.'
              : 'The sea keeps what it is owed. Somewhere below, a bell waits for the next diver.',
       W / 2, won ? 348 : 248, 780, 20, '#d7ecf5', 27);
  const stats = [
    ['Depth reached', `${depthOf(run)} m`], ['Rooms cleared', `${run.tiers.flat().filter(n => n.done).length}`],
    ['Creatures sunk', `${run.kills}`], ['Turns taken', `${run.turns}`],
    ['Max Breath exhaled away', `${run.exhaled}`], ['Final deck', `${run.deck.length} cards`],
    ['Relics', run.relics.map(r => RELICS[r].name).join(', ')],
  ];
  stats.forEach(([k, v], i) =>
    text(g, `${k}:  ${v}`, W / 2, (won ? 424 : 316) + i * 26, 18.5, PARCH, 'center', 600, 'Verdana, sans-serif'));
  button(g, run, W / 2 - 170, H - 92, 340, 62, 'DIVE AGAIN', 'R · new seed', 'restart');
}

export function render(g, run, t, mouse) {
  run.ui = [];
  background(g, run, t);
  if (run.screen === 'title') titleScreen(g, run, t);
  else if (run.screen === 'map') { mapScreen(g, run, t); hud(g, run, t); }
  else if (run.screen === 'combat') { combatScreen(g, run, t, mouse); hud(g, run, t); }
  else if (run.screen === 'reward') { rewardScreen(g, run, t); hud(g, run, t); }
  else if (run.screen === 'rest') { restScreen(g, run); hud(g, run, t); }
  else if (run.screen === 'shop') { shopScreen(g, run); hud(g, run, t); }
  else if (run.screen === 'summary') summaryScreen(g, run, t);
  if (run.banner && run.banner.t < 2.6) {
    const a = Math.min(1, run.banner.t * 5, (2.6 - run.banner.t) * 2);
    g.save(); g.globalAlpha = Math.max(0, a);
    g.fillStyle = 'rgba(2,14,22,0.78)'; g.fillRect(0, 292, W, run.banner.sub ? 104 : 76);
    g.fillStyle = BRASS; g.fillRect(0, 292, W, 3); g.fillRect(0, 292 + (run.banner.sub ? 104 : 76) - 3, W, 3);
    text(g, run.banner.text, W / 2, 292 + (run.banner.sub ? 36 : 39), 36, '#ffe9b0', 'center', 700);
    if (run.banner.sub) text(g, run.banner.sub, W / 2, 292 + 74, 19, '#cfe6ef', 'center', 500);
    g.restore();
  }
  if (run.toast && run.toast.t < 2.2) {
    g.save(); g.globalAlpha = Math.min(1, (2.2 - run.toast.t) * 2);
    g.font = '600 17px Verdana, sans-serif';
    const tw = g.measureText(run.toast.text).width + 36;
    g.fillStyle = 'rgba(2,14,22,0.9)'; rr(g, W / 2 - tw / 2, 96, tw, 40, 20); g.fill();
    g.strokeStyle = BRASS; g.lineWidth = 2; rr(g, W / 2 - tw / 2, 96, tw, 40, 20); g.stroke();
    text(g, run.toast.text, W / 2, 117, 17, PARCH, 'center', 600, 'Verdana, sans-serif');
    g.restore();
  }
}
