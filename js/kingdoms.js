/* SEVEN KINGDOMS (alpha): a turn-based strategy game. You rule one kingdom; six AI rulers share one
   learning mind trained by reinforcement learning (linear Q-learning, TD(0)) after every move of every
   game, and they remember whether you keep your alliances (trust carries across games).
   Pure engine: browser (window.BGKINGDOMS) and Node (module.exports). Deterministic given the seed. */
(function (root) {
  'use strict';
  const IDS = ['sun', 'dunes', 'iron', 'oasis', 'peaks', 'river', 'forest'];
  const COLORS = ['#e8c547', '#d08a3a', '#8a9bb0', '#3fae8a', '#a57bd0', '#3b82f6', '#5a8f3a'];
  const TYPES = ['attack', 'recruit', 'fortify', 'move', 'pass'];
  const NF = 12, REGIONS = 21, MAJORITY = 11, RECRUIT_COST = 10, RECRUIT_TROOPS = 5, FORT_COST = 15;
  const W0 = [-0.4, 0.15, 0.1, 0.05, -0.2, 1.2, 0, -0.3, 0.1, 0.6, 0, 0.2];
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

  /* ---------- deterministic RNG stored in the game state ---------- */
  function rnd(G) { let a = (G.rs = (G.rs + 0x6D2B79F5) | 0); let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }

  /* ---------- map: centre kingdom + six around it, three regions each ---------- */
  function makeMap() {
    const C = [[50, 50]]; for (let i = 0; i < 6; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 3; C.push([50 + 33 * Math.cos(a), 50 + 33 * Math.sin(a)]); }
    const regions = [];
    C.forEach(([cx, cy], k) => {
      const base = k === 0 ? -Math.PI / 2 : Math.atan2(cy - 50, cx - 50) + Math.PI, rad = k === 0 ? 10 : 8.5;
      for (let j = 0; j < 3; j++) { const a = base + (j * 2 * Math.PI) / 3; regions.push({ id: regions.length, home: k, sub: j, x: Math.round((cx + rad * Math.cos(a)) * 10) / 10, y: Math.round((cy + rad * Math.sin(a)) * 10) / 10 }); }
    });
    const nb = regions.map(() => new Set()), link = (a, b) => { nb[a].add(b); nb[b].add(a); };
    for (let k = 0; k < 7; k++) for (let i = 0; i < 3; i++) for (let j = i + 1; j < 3; j++) link(k * 3 + i, k * 3 + j);
    const kAdj = []; for (let i = 1; i <= 6; i++) { kAdj.push([0, i]); kAdj.push([i, (i % 6) + 1]); }
    const d = (a, b) => Math.hypot(regions[a].x - regions[b].x, regions[a].y - regions[b].y);
    for (const [ka, kb] of kAdj) {
      const pairs = []; for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) pairs.push([ka * 3 + i, kb * 3 + j]);
      pairs.sort((p, q) => d(p[0], p[1]) - d(q[0], q[1])); link(pairs[0][0], pairs[0][1]);
      const second = pairs.find((p) => p[0] !== pairs[0][0] && p[1] !== pairs[0][1]); if (second && d(second[0], second[1]) < d(pairs[0][0], pairs[0][1]) * 1.35) link(second[0], second[1]);
    }
    return { regions, nb: nb.map((s) => [...s].sort((a, b) => a - b)) };
  }
  const MAP = makeMap();

  function newLearner() { return { v: 1, w: W0.slice(), games: 0, eps: 0.15, trust: Object.fromEntries(IDS.map((k) => [k, 0])), record: { player: 0, ai: 0, draw: 0 }, updates: 0 }; }
  const LEVELS = { novice: { ap: 3, eps: 0.35, learned: 0 }, adept: { ap: 3, eps: 0.12, learned: 1 }, master: { ap: 2, eps: 0.03, learned: 1 } };
  function newGame(seed, player, level) {
    const lv = LEVELS[level] ? level : 'adept';
    const G = { v: 1, seed: seed >>> 0, rs: seed >>> 0, turn: 1, maxTurn: 40, level: lv, apMax: LEVELS[lv].ap, player: player == null ? 1 : player, ap: LEVELS[lv].ap, over: false, result: null, log: [],
      regions: MAP.regions.map((r) => ({ id: r.id, k: r.home, troops: r.home === 0 ? 8 : 6, fort: r.sub === 0 ? 1 : 0 })),
      kingdoms: IDS.map((id, i) => ({ id, gold: i === (player == null ? 1 : player) ? 30 : 20, alive: true, allyUntil: 0, lastAsk: -9, aggr: [0.05, 0.15, 0.25, 0, 0.1, -0.05, 0.2][i], pend: null })) };
    return G;
  }

  /* ---------- queries ---------- */
  const regionsOf = (G, k) => G.regions.filter((r) => r.k === k);
  const troopsOf = (G, k) => regionsOf(G, k).reduce((s, r) => s + r.troops, 0);
  const strength = (G, k) => troopsOf(G, k) + regionsOf(G, k).length * 3;
  const allied = (G, a, b) => (a === G.player ? G.kingdoms[b].allyUntil >= G.turn : b === G.player ? G.kingdoms[a].allyUntil >= G.turn : false);
  const hostile = (G, a, b) => a !== b && !allied(G, a, b);
  function threat(G, r) { const me = G.regions[r]; let e = 0; for (const n of MAP.nb[r]) { const o = G.regions[n]; if (hostile(G, me.k, o.k)) e += o.troops; } return clamp(e / (me.troops + 1), 0, 3); }
  /* Reward signal: territory first, armies second; a human majority hurts every AI ruler. */
  const potential = (G, k) => regionsOf(G, k).length + troopsOf(G, k) / 40 - (regionsOf(G, G.player).length / REGIONS) * 3;
  const defense = (r) => r.troops * (1 + 0.25 * r.fort) * 1.1;

  function legal(G, k) {
    const A = [{ t: 'pass' }], K = G.kingdoms[k], mine = regionsOf(G, k);
    for (const r of mine) {
      if (r.troops >= 3) for (const n of MAP.nb[r.id]) { const o = G.regions[n]; if (o.k !== k) { if (k !== G.player && allied(G, k, o.k)) continue; A.push({ t: 'attack', from: r.id, to: n }); } else if (r.troops > 3) A.push({ t: 'move', from: r.id, to: n }); }
      if (K.gold >= RECRUIT_COST) A.push({ t: 'recruit', r: r.id });
      if (K.gold >= FORT_COST && r.fort < 3) A.push({ t: 'fortify', r: r.id });
    }
    return A;
  }

  /* ---------- actions ---------- */
  function apply(G, k, a, L) {
    const K = G.kingdoms[k], R = G.regions, ev = [];
    const bad = (why) => ({ ok: false, why });
    if (G.over || !K.alive) return bad('over');
    if (a.t === 'pass') return { ok: true, ev };
    if (a.t === 'recruit') { const r = R[a.r]; if (!r || r.k !== k) return bad('not yours'); if (K.gold < RECRUIT_COST) return bad('gold'); K.gold -= RECRUIT_COST; r.troops += RECRUIT_TROOPS; ev.push({ k: 'lg_recruit', a: [k, r.id] }); }
    else if (a.t === 'fortify') { const r = R[a.r]; if (!r || r.k !== k) return bad('not yours'); if (K.gold < FORT_COST || r.fort >= 3) return bad('gold'); K.gold -= FORT_COST; r.fort++; ev.push({ k: 'lg_fortify', a: [k, r.id] }); }
    else if (a.t === 'move') {
      const f = R[a.from], to = R[a.to]; if (!f || !to || f.k !== k || to.k !== k || !MAP.nb[f.id].includes(to.id) || f.troops < 2) return bad('move');
      const n = f.troops - 1; f.troops = 1; to.troops += n; ev.push({ k: 'lg_move', a: [k, n, f.id, to.id] });
    } else if (a.t === 'attack') {
      const f = R[a.from], to = R[a.to]; if (!f || !to || f.k !== k || to.k === k || !MAP.nb[f.id].includes(to.id) || f.troops < 2) return bad('attack');
      const dk = to.k;
      if (k === G.player && allied(G, k, dk)) { G.kingdoms[dk].allyUntil = 0; if (L) { L.trust[IDS[dk]] = clamp(L.trust[IDS[dk]] - 0.4, -1, 1); IDS.forEach((id, i) => { if (i !== G.player && i !== dk) L.trust[id] = clamp(L.trust[id] - 0.1, -1, 1); }); } ev.push({ k: 'lg_betray', a: [k, dk] }); }
      const sent = f.troops - 1; f.troops = 1;
      const att = sent * (0.8 + rnd(G) * 0.4), def = defense(to) * (0.8 + rnd(G) * 0.4);
      if (att > def) { const left = Math.max(1, Math.round(sent - (def / 1.1) * 0.7)); to.k = k; to.troops = left; to.fort = Math.max(0, to.fort - 1); ev.push({ k: 'lg_conquer', a: [k, to.id, dk] }); if (!regionsOf(G, dk).length) { G.kingdoms[dk].alive = false; ev.push({ k: 'lg_fall', a: [dk, k] }); } }
      else { to.troops = Math.max(1, Math.round(to.troops - sent * 0.5)); ev.push({ k: 'lg_repelled', a: [dk, k, to.id] }); }
    } else return bad('type');
    G.log.push(...ev.map((e) => Object.assign({ turn: G.turn }, e))); G.log = G.log.slice(-60);
    return { ok: true, ev };
  }
  function playerAct(G, a, L) { if (G.over) return { ok: false, why: 'over' }; if (G.ap <= 0) return { ok: false, why: 'ap' }; const r = apply(G, G.player, a, L); if (r.ok && a.t !== 'pass') { G.ap--; check(G, L); } return r; }

  /* Diplomacy: ask a kingdom for an 8-turn alliance. Its answer depends on relative strength, a shared stronger neighbour,
     and how much the AI rulers have learned to trust you across all your games. */
  function propose(G, k, L) {
    const K = G.kingdoms[k]; if (G.over || G.ap <= 0) return { ok: false, why: 'ap' }; if (!K.alive || k === G.player) return { ok: false, why: 'who' };
    if (K.allyUntil >= G.turn) return { ok: false, why: 'already' }; if (G.turn - K.lastAsk < 3) return { ok: false, why: 'soon' };
    K.lastAsk = G.turn; G.ap--;
    const ratio = strength(G, G.player) / Math.max(1, strength(G, k));
    const others = IDS.map((_, i) => i).filter((i) => i !== k && i !== G.player && G.kingdoms[i].alive);
    const bigger = others.some((i) => strength(G, i) > strength(G, k) * 1.2 && regionsOf(G, i).some((r) => MAP.nb[r.id].some((n) => G.regions[n].k === k)));
    const score = (L ? L.trust[K.id] : 0) * 0.8 + (ratio - 0.8) * 0.6 + (bigger ? 0.3 : 0) + (rnd(G) - 0.5) * 0.3;
    const yes = score > 0; if (yes) K.allyUntil = G.turn + 8;
    const ev = { turn: G.turn, k: yes ? 'lg_ally_yes' : 'lg_ally_no', a: [k] }; G.log.push(ev);
    return { ok: true, accepted: yes, score: Math.round(score * 100) / 100 };
  }

  /* ---------- the learning mind ---------- */
  function phi(G, k, a) {
    const f = new Array(NF).fill(0), R = G.regions; f[TYPES.indexOf(a.t)] = 1;
    f[8] = Math.min(G.kingdoms[k].gold, 60) / 60; f[10] = regionsOf(G, k).length / REGIONS;
    if (a.t === 'attack') { const d = R[a.to]; f[5] = Math.min((R[a.from].troops - 1) / (defense(d) + 1), 3) / 3; f[6] = d.k === G.player ? regionsOf(G, G.player).length / 7 : 0; f[7] = d.fort / 3; f[11] = regionsOf(G, d.k).length / REGIONS; }
    if (a.t === 'recruit' || a.t === 'fortify') f[9] = threat(G, a.r) / 3;
    if (a.t === 'move') f[9] = threat(G, a.to) / 3 - threat(G, a.from) / 6;
    return f;
  }
  const q = (L, f) => f.reduce((s, v, i) => s + v * L.w[i], 0);
  function td(L, f, qOld, target, alpha) { const err = target - qOld, al = alpha || 0.02; for (let i = 0; i < NF; i++) L.w[i] = clamp(L.w[i] + al * err * f[i], -5, 5); L.updates++; return err; }
  function settle(G, k, L, nextBest) { const K = G.kingdoms[k]; if (!K.pend || !L) return; const r = potential(G, k) - K.pend.pot; td(L, K.pend.f, K.pend.q, r + 0.9 * nextBest); K.pend = null; }

  function aiTurn(G, k, L, opts) {
    const K = G.kingdoms[k]; if (!K.alive || G.over) return [];
    const lv = LEVELS[G.level] || LEVELS.adept, W = L && lv.learned ? L : { w: W0 };
    const explore = opts && opts.greedy ? 0 : Math.max(lv.eps, L && lv.learned ? L.eps * 0.5 : 0), learn = !(opts && opts.frozen), done = [];
    for (let ap = 0; ap < 2 && !G.over && K.alive; ap++) {
      const cands = legal(G, k), scored = cands.map((a) => { const f = phi(G, k, a); return { a, f, q: q(W, f), ql: L ? q(L, f) : q(W, f), bias: a.t === 'attack' ? K.aggr : 0 }; });
      const best = scored.reduce((m, s) => Math.max(m, s.ql), -1e9);
      if (learn) settle(G, k, L, best);
      let pick = scored.reduce((m, s) => (s.q + s.bias > m.q + m.bias ? s : m), scored[0]);
      if (rnd(G) < explore) pick = scored[Math.floor(rnd(G) * scored.length)];
      const pot = potential(G, k); apply(G, k, pick.a, L); done.push(pick.a);
      if (learn && L) K.pend = { f: pick.f, q: Math.round(pick.ql * 1000) / 1000, pot: Math.round(pot * 1000) / 1000 };
      check(G, L);
    }
    return done;
  }
  const income = (G, k) => { const K = G.kingdoms[k]; if (K.alive) K.gold = Math.min(200, K.gold + 3 * regionsOf(G, k).length + regionsOf(G, k).reduce((s, r) => s + r.fort, 0)); };

  function endTurn(G, L, opts) {
    if (G.over) return;
    for (let k = 0; k < 7 && !G.over; k++) if (k !== G.player) { income(G, k); aiTurn(G, k, L, opts); }
    if (G.over) return;
    G.turn++;
    IDS.forEach((id, k) => { const K = G.kingdoms[k]; if (K.allyUntil === G.turn - 1 && K.alive && L) { L.trust[id] = clamp(L.trust[id] + 0.15, -1, 1); G.log.push({ turn: G.turn, k: 'lg_ally_end', a: [k] }); } });
    income(G, G.player); G.ap = G.apMax || 2; check(G, L);
  }
  function check(G, L) {
    if (G.over) return;
    const n = regionsOf(G, G.player).length, rivals = G.kingdoms.filter((K, i) => i !== G.player && K.alive).length;
    if (n >= MAJORITY || rivals === 0) finish(G, L, 'win'); else if (n === 0) finish(G, L, 'lose'); else if (G.turn > G.maxTurn) finish(G, L, 'time');
  }
  function finish(G, L, how) {
    G.over = true; const n = regionsOf(G, G.player).length;
    const ranks = G.kingdoms.map((K, i) => ({ i, s: regionsOf(G, i).length * 100 + troopsOf(G, i) })).sort((a, b) => b.s - a.s);
    const rank = ranks.findIndex((x) => x.i === G.player) + 1;
    const won = how === 'win' || (how === 'time' && rank === 1);
    G.result = { how, won, regions: n, rank, score: Math.round(clamp(n / MAJORITY, 0, 1) * 70 + (won ? 30 : n > 0 ? Math.max(0, 12 - rank * 2) : 0)) };
    if (L) {
      for (let k = 0; k < 7; k++) if (k !== G.player && G.kingdoms[k].pend) { const K = G.kingdoms[k]; td(L, K.pend.f, K.pend.q, potential(G, k) - K.pend.pot + (K.alive ? 1 : -3) + (won ? -4 : 2)); K.pend = null; }
      L.games++; L.eps = Math.max(0.05, 0.15 * Math.pow(0.97, L.games)); L.w = L.w.map((x) => Math.round(x * 1000) / 1000);
      if (won) L.record.player++; else if (how === 'lose') L.record.ai++; else L.record.draw++;
    }
    G.log.push({ turn: G.turn, k: won ? 'lg_won' : how === 'lose' ? 'lg_lost' : 'lg_time', a: [G.player, rank] });
  }

  /* Plain-language reading of what the AI has learned (largest learned shifts from the starting weights). */
  function lessons(L) {
    const names = ['w_attack', 'w_recruit', 'w_fortify', 'w_move', 'w_pass', 'w_odds', 'w_player', 'w_forts', 'w_gold', 'w_threat', 'w_size', 'w_leader'];
    return L.w.map((v, i) => ({ key: names[i], w: v, shift: Math.round((v - W0[i]) * 100) / 100 })).sort((a, b) => Math.abs(b.shift) - Math.abs(a.shift));
  }
  /* Advisor: a sensible rule-based move for kingdom k (shown as a hint to the player, used as the sparring partner in self-play). */
  function advise(G, k) {
    const c = legal(G, k), R = G.regions; let best = { a: { t: 'pass' }, v: 0, why: 'adv_pass' };
    for (const a of c) {
      let v = 0, why = '';
      if (a.t === 'attack') { const odds = (R[a.from].troops - 1) / (defense(R[a.to]) + 1); if (k === G.player && allied(G, k, R[a.to].k)) continue; v = odds > 1.25 ? 2 + odds : -1; why = 'adv_attack'; }
      else if (a.t === 'recruit') { v = 0.6 + threat(G, a.r); why = 'adv_recruit'; }
      else if (a.t === 'fortify') { v = R[a.r].fort === 0 && threat(G, a.r) > 1 ? 1.5 + threat(G, a.r) * 0.3 : 0.2; why = 'adv_fortify'; }
      else if (a.t === 'move') { v = threat(G, a.to) - threat(G, a.from) > 0.8 ? 1 + threat(G, a.to) * 0.5 : 0; why = 'adv_move'; }
      if (v > best.v) best = { a, v, why };
    }
    return best;
  }
  /* Self-play: lets the AI train before you play (and is used by the tests). */
  function selfPlay(L, games, seed) {
    const stats = []; for (let g = 0; g < games; g++) {
      const G = newGame((seed || 1) + g * 101, 1 + (g % 6), ['novice', 'adept', 'master'][g % 3]);
      while (!G.over) { for (let ap = 0; ap < 2 && !G.over; ap++) { const m = rnd(G) < 0.8 ? advise(G, G.player).a : legal(G, G.player)[Math.floor(rnd(G) * legal(G, G.player).length)]; if (m.t === 'pass') { G.ap = 0; break; } playerAct(G, m, L); } endTurn(G, L); }
      stats.push(G.result);
    }
    return stats;
  }

  const API = { LEVELS, IDS, COLORS, TYPES, MAP, REGIONS, MAJORITY, RECRUIT_COST, RECRUIT_TROOPS, FORT_COST, W0, newLearner, newGame, legal, advise, apply, playerAct, propose, aiTurn, endTurn, regionsOf, troopsOf, strength, allied, threat, phi, q, td, lessons, selfPlay, defense, rnd };
  if (typeof module !== 'undefined' && module.exports) module.exports = API; else root.BGKINGDOMS = API;
})(typeof window !== 'undefined' ? window : globalThis);
