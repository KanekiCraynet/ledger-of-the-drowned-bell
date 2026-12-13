// Boot, input, sound and screenshot staging for Ledger of the Drowned Bell.

import { newRun, enterNode, playCard, endTurn, restChoice, gainRelic, mkCard,
         needsTarget, playable, banner, spawnEnemy } from './engine.js';
import { RELICS } from './data.js';
import { render, W, H } from './render.js';

const canvas = document.getElementById('game');
const g = canvas.getContext('2d');
const status = document.getElementById('status');
const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed')) || (Date.now() % 900000 + 1000);

let run = newRun(seed);
const mouse = { x: -99, y: -99 };

// --- tiny synth: bubbles, card swish, bell toll (no audio assets) ---
let audio = null;
function tone(freq, dur, type = 'sine', gain = 0.12, slide = 0) {
  if (run.muted) return;
  try {
    audio = audio || new (window.AudioContext || window.webkitAudioContext)();
    const o = audio.createOscillator(), v = audio.createGain();
    o.type = type; o.frequency.value = freq;
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), audio.currentTime + dur);
    v.gain.setValueAtTime(gain, audio.currentTime);
    v.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + dur);
    o.connect(v).connect(audio.destination); o.start(); o.stop(audio.currentTime + dur);
  } catch { /* sound is decoration */ }
}
const sfx = {
  card: () => tone(620, 0.12, 'triangle', 0.08, 260),
  hit: () => tone(150, 0.2, 'sawtooth', 0.1, -80),
  block: () => tone(300, 0.14, 'square', 0.05),
  bell: () => { tone(196, 1.6, 'sine', 0.2); tone(294, 1.2, 'sine', 0.1); tone(392, 0.9, 'sine', 0.06); },
  coin: () => tone(1180, 0.14, 'triangle', 0.08, 300),
  hurt: () => tone(110, 0.28, 'sawtooth', 0.12, -50),
};

function toast(text) { run.toast = { text, t: 0 }; }
function announce() {
  status.textContent = run.screen === 'combat' && run.combat
    ? `Combat. HP ${run.hp}, breath ${run.breath} of ${run.maxBreath}, energy ${run.combat.energy}, ` +
      run.combat.enemies.filter(e => !e.dead).map(e => `${e.name} ${e.hp} HP, intends ${e.intent.label}`).join('. ')
    : `Screen: ${run.screen}. HP ${run.hp}, breath ${run.breath} of ${run.maxBreath}.`;
}

function act(hit) {
  if (!hit) return;
  const c = run.combat;
  switch (hit.action) {
    case 'start': run.screen = 'map'; sfx.bell(); break;
    case 'restart': run = newRun((Date.now() % 900000) + 1000); run.screen = 'map'; break;
    case 'to-map': run.screen = 'map'; break;
    case 'node': enterNode(run, hit.node); sfx.card(); break;
    case 'relic': toast(`${RELICS[hit.id].name} — ${RELICS[hit.id].text}`); break;
    case 'card': {
      const card = hit.card;
      if (!playable(run, card)) { toast('Not enough Energy for that card.'); break; }
      if (needsTarget(card)) { c.selected = c.selected === card ? null : card; sfx.card(); }
      else if (playCard(run, card)) { sfx.card(); if (card.id === 'toll') sfx.bell(); }
      break;
    }
    case 'enemy':
      if (c?.selected && playCard(run, c.selected, hit.enemy)) sfx.hit();
      break;
    case 'endturn': sfx.hurt(); endTurn(run); break;
    case 'reward-card':
      run.deck.push(hit.card); run.reward = null; run.screen = 'map';
      toast('Card added to your deck.'); sfx.coin(); break;
    case 'reward-skip':
      run.gold += 15; run.reward = null; run.screen = 'map'; sfx.coin(); break;
    case 'rest': restChoice(run, hit.what); sfx.block(); break;
    case 'rest-upgrade':
      restChoice(run, 'upgrade', hit.card); toast('Card honed: +3 to its numbers.'); sfx.coin(); break;
    case 'shop-card':
      if (run.gold >= hit.item.price) {
        run.gold -= hit.item.price; hit.item.sold = true;
        run.deck.push(hit.item.card); toast('Bought. It joins your deck.'); sfx.coin();
      } else toast('Not enough salvage.');
      break;
    case 'shop-relic':
      if (!hit.item.sold && run.gold >= hit.item.price) {
        run.gold -= hit.item.price; hit.item.sold = true;
        gainRelic(run, hit.item.id); toast(`Relic: ${RELICS[hit.item.id].name}`); sfx.bell();
      } else if (!hit.item.sold) toast('Not enough salvage.');
      break;
    case 'shop-heal':
      if (!run.shop.healed && run.gold >= run.shop.healPrice) {
        run.gold -= run.shop.healPrice; run.shop.healed = true;
        run.hp = Math.min(run.maxHp, run.hp + 25); sfx.block();
      } else if (!run.shop.healed) toast('Not enough salvage.');
      break;
  }
  announce();
}

function toLogical(ev) {
  const r = canvas.getBoundingClientRect();
  const scale = Math.min(r.width / W, r.height / H);
  return { x: (ev.clientX - r.left - (r.width - W * scale) / 2) / scale,
           y: (ev.clientY - r.top - (r.height - H * scale) / 2) / scale };
}
canvas.addEventListener('pointermove', ev => Object.assign(mouse, toLogical(ev)));
canvas.addEventListener('pointerdown', ev => {
  const p = toLogical(ev);
  const hits = (run.ui || []).filter(u => p.x >= u.x && p.x <= u.x + u.w && p.y >= u.y && p.y <= u.y + u.h);
  act(hits[hits.length - 1]);
});

window.addEventListener('keydown', ev => {
  const k = ev.key.toLowerCase();
  if (k === 'm') { run.muted = !run.muted; toast(run.muted ? 'Muted.' : 'Sound on.'); return; }
  if (k === 'r' && run.screen !== 'combat') { act({ action: 'restart' }); return; }
  if (k === 'escape' && run.combat) { run.combat.selected = null; return; }
  if (k === 'enter' || k === ' ') {
    ev.preventDefault();
    if (run.screen === 'title') act({ action: 'start' });
    else if (run.screen === 'combat') act({ action: 'endturn' });
    else if (run.screen === 'summary') act({ action: 'restart' });
    return;
  }
  const num = Number(k);
  if (num >= 1 && num <= 9) {
    if (run.screen === 'combat') {
      const card = run.combat.hand[num - 1];
      if (card) act({ action: 'card', card });
    } else if (run.screen === 'reward') {
      const card = run.reward.choices[num - 1];
      if (card) act({ action: 'reward-card', card });
    } else if (run.screen === 'map') {
      const nodes = (run.ui || []).filter(u => u.action === 'node');
      if (nodes[num - 1]) act(nodes[num - 1]);
    }
  }
});

// --- screenshot staging: real game states, reached through the real rules ---
function stage(shot) {
  run.screen = 'map';
  const path = [0, 1, 2, 1, 2, 1];
  if (shot === 'map') {
    // walk three rooms so the map shows progress, then stop on the map
    run.at = run.tiers[2][2]; run.tiers[0][0].done = run.tiers[1][1].done = run.tiers[2][2].done = true;
    run.hp = 54; run.breath = 27; run.gold = 96; run.kills = 5;
    run.deck.push(mkCard('pressure'), mkCard('ballast'));
    gainRelic(run, 'lantern');
    return;
  }
  if (shot === 'reward') {
    // elite cleared: draft 1 of 3 (incl. an EXHALE rare) + relic drop
    run.deck.push(mkCard('brass'), mkCard('pressure'), mkCard('silt'));
    run.hp = 47; run.breath = 21; run.gold = 148; run.kills = 7;
    run.at = run.tiers[4][0];
    path.forEach((i, t) => { if (t < 4) run.tiers[t][i].done = true; });
    run.tiers[4][0].done = true;
    gainRelic(run, 'lantern');
    run.reward = { choices: [mkCard('choir'), mkCard('undertow'), mkCard('secondwind')],
                   gold: 46, relic: 'lantern' };
    run.screen = 'reward';
    return;
  }
  // combat-family shots: descend with a developed deck
  run.deck.push(mkCard('brass'), mkCard('pressure'), mkCard('silt'), mkCard('toll'), mkCard('winch'));
  run.hp = 58; run.gold = 112; run.kills = 6;
  gainRelic(run, 'lantern');
  const elite = run.tiers[4][0];
  path.forEach((i, t) => { if (t < 4) run.tiers[t][i].done = true; });
  enterNode(run, elite);
  const c = run.combat;
  if (shot === 'combat') {
    // cover: two enemies, attack + breath-drain intents, card selected to target
    const crab = spawnEnemy(run, 'crab', 4), leech = spawnEnemy(run, 'leech', 4);
    crab.hp = 48; crab.maxHp = 70; crab.vuln = 2; crab.intent = { kind: 'attack', dmg: 6, hits: 2, label: 'Twin Peal' };
    leech.hp = 26; leech.maxHp = 34; leech.intent = { kind: 'drain', breath: 5, label: 'Sip the Ledger' };
    c.enemies = [crab, leech];
    c.block = 9; c.turn = 3;
    c.hand = [mkCard('undertow'), mkCard('toll'), mkCard('reefwall'), mkCard('deepbreath'), mkCard('brass')];
  } else {
    c.enemies[0].hp = 61; c.enemies[0].vuln = 2;
    c.hand = [mkCard('toll'), mkCard('pressure'), mkCard('plate'), mkCard('deepbreath'), mkCard('brass')];
  }
  c.energy = 3; run.breath = 24;
  if (shot === 'exhale') {
    playCard(run, c.hand[0]);           // actually exhale: banner + max breath drop
    c.hand = [mkCard('brass'), mkCard('plate'), mkCard('silt'), mkCard('jab')];
    c.energy = 1;
  }
  if (shot === 'summary') {
    run.over = 'won'; run.screen = 'summary'; run.at = run.tiers[6][0];
    run.tiers.flat().forEach(n => { n.done = false; });
    [0, 1, 2, 1, 0, 2].forEach((i, t) => { run.tiers[t][i].done = true; });
    run.tiers[6][0].done = true;
    run.kills = 11; run.turns = 34; run.exhaled = 7;
    run.deck.push(mkCard('anchor'), mkCard('ledger'));
    gainRelic(run, 'valve');
  }
  run.banner && (run.banner.t = shot === 'exhale' ? 0.4 : 99);
}
if (params.get('shot')) stage(params.get('shot'));

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  const t = now / 1000;
  if (run.banner) run.banner.t += dt;
  if (run.toast) run.toast.t += dt;
  const c = run.combat;
  if (c) {
    c.shake = Math.max(0, c.shake - dt * 26);
    c.fx = c.fx.filter(f => (f.t += dt) < 1.5);
    c.enemies.forEach(e => { e.flash = Math.max(0, e.flash - dt * 3); e.lunge = Math.max(0, e.lunge - dt * 2.4); });
  }
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const cw = canvas.clientWidth, ch = canvas.clientHeight;
  if (canvas.width !== cw * dpr || canvas.height !== ch * dpr) {
    canvas.width = cw * dpr; canvas.height = ch * dpr;
  }
  const scale = Math.min(canvas.width / W, canvas.height / H);
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.fillStyle = '#020a12'; g.fillRect(0, 0, canvas.width, canvas.height);
  g.translate((canvas.width - W * scale) / 2, (canvas.height - H * scale) / 2);
  g.scale(scale, scale);
  render(g, run, t, mouse);
  requestAnimationFrame(frame);
}
announce();
requestAnimationFrame(frame);
