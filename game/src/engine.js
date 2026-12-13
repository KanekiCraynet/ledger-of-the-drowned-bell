// Run state and rules for Ledger of the Drowned Bell.
// Breath is the twist: it drains every turn, EXHALE cards spend Max Breath
// forever, and winning means ringing the bell and ascending — not looting.

import { CARDS, ENEMIES, RELICS, REWARD_POOL } from './data.js';

export function makeRng(seed) {
  let s = seed >>> 0 || 1;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

let uid = 1;
export const mkCard = id => ({ uid: uid++, id, upg: false });
export const cardDef = c => CARDS[c.id];

// Upgraded cards hit/block/heal for +3 (shown as a brass + on the card).
export function cardNums(c) {
  const d = cardDef(c), b = c.upg ? 3 : 0;
  return { dmg: (d.dmg || 0) + (d.dmg ? b : 0), dmgAll: (d.dmgAll || 0) + (d.dmgAll ? b : 0),
           block: (d.block || 0) + (d.block ? b : 0), breath: (d.breath || 0) + (d.breath ? b : 0) };
}

const TIERS = [
  ['fight', 'fight'],
  ['fight', 'rest', 'fight'],
  ['fight', 'shop', 'elite'],
  ['rest', 'fight', 'fight'],
  ['elite', 'shop', 'fight'],
  ['fight', 'rest', 'elite'],
  ['boss'],
];

export function newRun(seed) {
  const rng = makeRng(seed);
  const tiers = TIERS.map((types, t) => types.map((type, i) => ({
    type, tier: t, i, depth: 90 + t * 105, done: false, next: [],
  })));
  for (let t = 0; t < tiers.length - 1; t++)
    for (const n of tiers[t]) {
      const below = tiers[t + 1];
      n.next = below.filter(m => Math.abs(m.i - n.i) <= 1 || below.length === 1).map(m => m.i);
      if (!n.next.length) n.next = [Math.min(n.i, below.length - 1)];
    }
  return {
    seed, rng, screen: 'title', tiers, at: null, tier: -1,
    hp: 84, maxHp: 84, breath: 40, maxBreath: 40, gold: 45,
    deck: ['jab','jab','jab','jab','plate','plate','plate','plate','deepbreath','flare'].map(mkCard),
    relics: ['bell'], bellUsed: false, kills: 0, turns: 0, exhaled: 0,
    combat: null, reward: null, shop: null, banner: null, log: [],
    muted: false, over: null,
  };
}

export const hasRelic = (run, id) => run.relics.includes(id);
export const depthOf = run => run.at ? run.at.depth : 0;

function pick(run, arr) { return arr[Math.floor(run.rng() * arr.length)]; }
function shuffle(run, arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(run.rng() * (i + 1)); [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function reachable(run) {
  if (!run.at) return run.tiers[0];
  return run.at.next.map(i => run.tiers[run.at.tier + 1][i]);
}

export function spawnEnemy(run, id, tier) {
  const d = ENEMIES[id];
  const hp = Math.round(d.hp[0] + run.rng() * (d.hp[1] - d.hp[0]) + tier * 5);
  return { id, name: d.name, kind: d.kind, hp, maxHp: hp, block: 0, str: 0,
           vuln: 0, weak: 0, moveIdx: Math.floor(run.rng() * d.moves.length),
           intent: null, flash: 0, lunge: 0, dead: false };
}

function rollIntent(run, e) {
  const moves = ENEMIES[e.id].moves;
  e.intent = moves[e.moveIdx % moves.length];
  e.moveIdx++;
}

export function startCombat(run, node) {
  const t = node.tier;
  let ids;
  if (node.type === 'boss') ids = ['keeper'];
  else if (node.type === 'elite') ids = ['crab'];
  else if (t === 0) ids = [pick(run, ['angler', 'eel'])];
  else if (t < 3) ids = shuffle(run, ['angler', 'eel', 'wraith', 'leech']).slice(0, 2);
  else ids = shuffle(run, ['eel', 'wraith', 'hulk', 'angler', 'leech']).slice(0, run.rng() < 0.25 ? 3 : 2);
  const c = run.combat = {
    node, enemies: ids.map(id => spawnEnemy(run, id, t)),
    draw: shuffle(run, [...run.deck]), hand: [], discard: [], exhaust: [],
    energy: 3, block: 0, strength: 0, turn: 0, selected: null, busy: 0,
    fx: [], shake: 0, won: false,
  };
  c.enemies.forEach(e => rollIntent(run, e));
  startTurn(run, true);
  run.screen = 'combat';
  banner(run, node.type === 'boss' ? 'THE BELL KEEPER — ring it, then ascend'
        : node.type === 'elite' ? 'ELITE — Cathedral Crab' : `Depth ${node.depth} m`);
}

export function banner(run, text, sub = '') { run.banner = { text, sub, t: 0 }; }

function drawCards(run, n) {
  const c = run.combat;
  for (let i = 0; i < n; i++) {
    if (!c.draw.length) { c.draw = shuffle(run, c.discard); c.discard = []; }
    if (!c.draw.length || c.hand.length >= 10) return;
    c.hand.push(c.draw.pop());
  }
}

function startTurn(run, first = false) {
  const c = run.combat;
  c.turn++; run.turns++;
  c.block = hasRelic(run, 'valve') ? 3 : 0;
  c.energy = 3 + (first && hasRelic(run, 'keel') ? 1 : 0);
  // The sea takes its tax: pressure drains breath every turn.
  run.breath -= 2;
  if (run.breath <= 0) {
    run.breath = 0;
    hurtPlayer(run, 6, 'suffocating');
    fx(run, 'player', 'NO AIR −6', '#ff7a5c');
  }
  drawCards(run, 5 + (first && hasRelic(run, 'lantern') ? 1 : 0));
}

export function fx(run, target, text, color = '#ffe9b0', big = false) {
  run.combat?.fx.push({ target, text, color, big, t: 0,
    x: (run.rng() - 0.5) * 60, y: (run.rng() - 0.5) * 20 });
}

function hurtPlayer(run, raw, why = '') {
  const c = run.combat;
  let dmg = raw;
  if (c && c.block > 0) { const absorbed = Math.min(c.block, dmg); c.block -= absorbed; dmg -= absorbed; }
  run.hp -= dmg;
  if (c) c.shake = Math.max(c.shake, dmg > 0 ? 7 : 2);
  if (run.hp <= 0) {
    if (hasRelic(run, 'bell') && !run.bellUsed) {
      run.bellUsed = true; run.hp = 1; run.breath = run.maxBreath;
      banner(run, 'THE DROWNED BELL TOLLS', 'You should be dead. The ledger disagrees — once.');
      fx(run, 'player', 'BELL SAVES YOU', '#7fe7d2', true);
    } else {
      run.hp = 0; run.over = 'dead'; run.screen = 'summary';
    }
  }
  return dmg;
}

function hurtEnemy(run, e, raw) {
  let dmg = raw + (run.combat?.strength || 0);
  if (e.vuln > 0) dmg = Math.floor(dmg * 1.5);
  if (e.block > 0) { const absorbed = Math.min(e.block, dmg); e.block -= absorbed; dmg -= absorbed; }
  e.hp -= dmg; e.flash = 1;
  fx(run, e, `−${dmg}`, '#ffd166', dmg >= 15);
  if (e.hp <= 0 && !e.dead) { e.dead = true; run.kills++; fx(run, e, 'SUNK', '#7fe7d2', true); }
  return dmg;
}

export const needsTarget = c => { const d = cardDef(c); return !!(d.dmg && !d.dmgAll); };
export const playable = (run, c) => run.combat && cardDef(c).cost <= run.combat.energy && !run.combat.won;

export function playCard(run, card, target = null) {
  const c = run.combat, d = cardDef(card), n = cardNums(card);
  if (!playable(run, card)) return false;
  if (needsTarget(card) && (!target || target.dead)) return false;
  c.energy -= d.cost;
  c.hand = c.hand.filter(h => h !== card);
  (d.exhaust ? c.exhaust : c.discard).push(card);
  c.selected = null;

  if (d.exhale) {
    run.maxBreath = Math.max(6, run.maxBreath - d.exhale);
    run.breath = Math.min(run.breath, run.maxBreath);
    run.exhaled += d.exhale;
    banner(run, `EXHALED — Max Breath −${d.exhale}`, 'That air is never coming back. Make it count.');
    fx(run, 'player', `MAX BREATH −${d.exhale}`, '#ff7a5c', true);
    c.shake = 9;
  }
  if (d.dmgAll) for (let i = 0; i < (d.hitsAll || 1); i++)
    c.enemies.filter(e => !e.dead).forEach(e => hurtEnemy(run, e, n.dmgAll));
  if (d.dmg) {
    const wasVuln = target.vuln > 0;
    let dealt = 0;
    for (let i = 0; i < (d.hits || 1); i++) dealt += hurtEnemy(run, target, n.dmg);
    if (d.blockFromDmg) c.block += dealt;
    if (d.vuln) target.vuln += d.vuln;
    if (d.drawIfVuln && wasVuln) drawCards(run, d.drawIfVuln);
  }
  if (d.blockPerEnemy) {
    const gained = d.blockPerEnemy * c.enemies.filter(e => !e.dead).length;
    c.block += gained; fx(run, 'player', `+${gained} Block`, '#9fd8ff');
  }
  if (d.heal) { run.hp = Math.min(run.maxHp, run.hp + d.heal); fx(run, 'player', `+${d.heal} HP`, '#7fe7d2'); }
  if (d.block) { c.block += n.block; fx(run, 'player', `+${n.block} Block`, '#9fd8ff'); }
  if (d.breath) { run.breath = Math.min(run.maxBreath, run.breath + n.breath); fx(run, 'player', `+${n.breath} Breath`, '#7fe7d2'); }
  if (d.refillBreath) { run.breath = run.maxBreath; fx(run, 'player', 'BREATH FULL', '#7fe7d2', true); }
  if (d.energy) c.energy += d.energy;
  if (d.strength) { c.strength += d.strength; fx(run, 'player', `+${d.strength} Strength`, '#ffd166'); }
  if (d.weakAll) c.enemies.forEach(e => { if (!e.dead) e.weak += d.weakAll; });
  if (d.vulnAll) c.enemies.forEach(e => { if (!e.dead) e.vuln += d.vulnAll; });
  if (d.draw) drawCards(run, d.draw);
  checkWin(run);
  return true;
}

function checkWin(run) {
  const c = run.combat;
  if (!c || c.won || c.enemies.some(e => !e.dead)) return;
  c.won = true;
  const node = c.node;
  if (node.type === 'boss') { run.over = 'won'; run.screen = 'summary'; return; }
  run.breath = Math.min(run.maxBreath, run.breath + 6);
  const gold = Math.round((18 + node.tier * 6 + run.rng() * 12) * (hasRelic(run, 'ledger') ? 1.4 : 1));
  run.gold += gold;
  const choices = shuffle(run, [...REWARD_POOL]).slice(0, 3).map(mkCard);
  let relic = null;
  if (node.type === 'elite') {
    const left = Object.keys(RELICS).filter(r => !run.relics.includes(r));
    if (left.length) { relic = pick(run, left); gainRelic(run, relic); }
  }
  run.reward = { choices, gold, relic };
  run.screen = 'reward';
}

export function gainRelic(run, id) {
  run.relics.push(id);
  if (id === 'lung') { run.maxBreath += 9; run.breath = run.maxBreath; }
}

export function endTurn(run) {
  const c = run.combat;
  if (!c || c.won || run.over) return;
  c.discard.push(...c.hand); c.hand = []; c.selected = null;
  for (const e of c.enemies) {
    if (e.dead || run.over) continue;
    const m = e.intent; e.lunge = 1;
    if (m.kind === 'attack') {
      let dmg = m.dmg + e.str;
      if (e.weak > 0) dmg = Math.floor(dmg * 0.75);
      for (let i = 0; i < (m.hits || 1); i++) {
        const dealt = hurtPlayer(run, dmg);
        fx(run, 'player', dealt > 0 ? `−${dealt}` : 'Blocked', dealt > 0 ? '#ff7a5c' : '#9fd8ff');
      }
    } else if (m.kind === 'defend') { e.block += m.block; fx(run, e, `+${m.block} Block`, '#9fd8ff'); }
    else if (m.kind === 'buff') { e.str += m.str; fx(run, e, `+${m.str} Strength`, '#ffd166'); }
    else if (m.kind === 'drain') {
      run.breath = Math.max(0, run.breath - m.breath);
      fx(run, 'player', `−${m.breath} Breath`, '#c792ff', true);
    }
    if (e.vuln > 0) e.vuln--;
    if (e.weak > 0) e.weak--;
    rollIntent(run, e);
  }
  if (!run.over) startTurn(run);
}

export function enterNode(run, node) {
  run.at = node; node.done = true; run.tier = node.tier;
  if (node.type === 'fight' || node.type === 'elite' || node.type === 'boss') startCombat(run, node);
  else if (node.type === 'rest') run.screen = 'rest';
  else if (node.type === 'shop') {
    const cards = shuffle(run, [...REWARD_POOL]).slice(0, 3).map(id => ({
      card: mkCard(id), price: { common: 45, uncommon: 70, rare: 110 }[CARDS[id].rarity], sold: false }));
    const left = Object.keys(RELICS).filter(r => !run.relics.includes(r));
    run.shop = { cards, relic: left.length ? { id: pick(run, left), price: 130, sold: false } : null,
                 healPrice: 40, healed: false };
    run.screen = 'shop';
  }
}

export function restChoice(run, what, card = null) {
  if (what === 'heal') run.hp = Math.min(run.maxHp, run.hp + Math.round(run.maxHp * 0.4));
  if (what === 'air') { run.maxBreath += 6; run.breath = run.maxBreath; }
  if (what === 'upgrade' && card) card.upg = true;
  run.screen = 'map';
}
