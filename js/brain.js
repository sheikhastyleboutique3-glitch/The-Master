/* THE BRAIN: an on-device learning model split into 7 kingdoms of the mind.
   Each kingdom owns a small neural network (11 inputs → 8 tanh → 1 sigmoid) trained online by
   gradient descent on YOUR results. It forecasts your score BEFORE each session (an honest out-of-sample
   test), learns which difficulty keeps you in the productive zone, finds your best training hour,
   and plans what to train next (upper-confidence ranking over need, decay, learning gain and uncertainty).
   Pure logic: works in the browser (window.BGBRAIN) and in Node (module.exports). */
(function (root) {
  'use strict';
  const KINGDOMS = ['mind', 'memory', 'voice', 'observation', 'strategy', 'calm', 'mastery'];
  const KOF = { attention: 'mind', flexibility: 'mind', reasoning: 'mind', memory: 'memory', voice: 'voice', observation: 'observation', nonverbal: 'observation', strategy: 'strategy', regulation: 'calm', balance: 'calm', integrated: 'mastery', mastery: 'mastery', selfawareness: 'mastery' };
  const SUBS = {}; for (const [s, k] of Object.entries(KOF)) (SUBS[k] = SUBS[k] || []).push(s);
  const NIN = 11, NH = 8, BUF = 120, DAY = 864e5;
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const mean = (a) => (a.length ? a.reduce((s, v) => s + v, 0) / a.length : 0);
  const r3 = (x) => Math.round(x * 1000) / 1000;

  function rng(seed) { let a = seed >>> 0 || 1; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

  /* ---------- tiny neural network ---------- */
  function net(seed) {
    const r = rng(seed), s = 1 / Math.sqrt(NIN);
    return { w1: Array.from({ length: NH * NIN }, () => r3((r() * 2 - 1) * s)), b1: Array(NH).fill(0), w2: Array.from({ length: NH }, () => r3((r() * 2 - 1) * 0.5)), b2: 0 };
  }
  function forward(m, x) {
    const hdn = new Array(NH); let z = m.b2;
    for (let j = 0; j < NH; j++) { let a = m.b1[j]; for (let i = 0; i < NIN; i++) a += m.w1[j * NIN + i] * x[i]; hdn[j] = Math.tanh(a); z += m.w2[j] * hdn[j]; }
    return { hdn, y: 1 / (1 + Math.exp(-z)) };
  }
  /* one SGD step, cross-entropy loss on a 0..1 target (gradient at the output is y - t) */
  function step(m, x, t, lr) {
    const { hdn, y } = forward(m, x), dz = y - t;
    for (let j = 0; j < NH; j++) {
      const dh = dz * m.w2[j] * (1 - hdn[j] * hdn[j]);
      m.w2[j] -= lr * dz * hdn[j];
      for (let i = 0; i < NIN; i++) m.w1[j * NIN + i] -= lr * dh * x[i];
      m.b1[j] -= lr * dh;
    }
    m.b2 -= lr * dz;
    return (y - t) * (y - t);
  }
  const roundNet = (m) => { m.w1 = m.w1.map(r3); m.b1 = m.b1.map(r3); m.w2 = m.w2.map(r3); m.b2 = r3(m.b2); };

  /* ---------- features ---------- */
  function features(c) {
    const hr = (c.hour / 24) * 2 * Math.PI, sub = c.subIdx || 0;
    return [
      clamp((c.diff || 3) / 5, 0, 1),
      Math.sin(hr), Math.cos(hr),
      clamp(c.daysSince, 0, 14) / 14,
      c.recent == null ? 0.5 : c.recent / 100,
      clamp(c.today, 0, 5) / 5,
      clamp(c.count, 0, 60) / 60,
      sub === 0 ? 1 : 0, sub === 1 ? 1 : 0, sub === 2 ? 1 : 0,
      c.lesson ? 1 : 0,
    ];
  }
  function context(entry, prior) {
    const k = KOF[entry.skill]; const mine = prior.filter((h) => KOF[h.skill] === k);
    const last = mine[mine.length - 1], d = new Date(entry.ts), day0 = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
    return {
      kingdom: k, diff: entry.diff || 3, hour: d.getHours() + d.getMinutes() / 60,
      daysSince: last ? (entry.ts - last.ts) / DAY : 14, recent: mine.length ? mean(mine.slice(-5).map((h) => h.score)) : null,
      today: prior.filter((h) => h.ts >= day0 && h.ts < entry.ts).length, count: mine.length,
      subIdx: Math.max(0, (SUBS[k] || []).indexOf(entry.skill)), lesson: !!entry.lesson,
    };
  }

  /* ---------- brain ---------- */
  function create(seed) {
    const b = { v: 1, seed: seed || 7, samples: 0, k: {} };
    KINGDOMS.forEach((k, i) => { b.k[k] = { net: net((seed || 7) * 31 + i), buf: [], n: 0, mae: null, errs: [], scores: [], gain: 0, lastTs: 0, lastPred: null }; });
    return b;
  }
  function predict(b, k, c) { const K = b.k[k]; if (!K) return null; return Math.round(forward(K.net, features(c)).y * 100); }

  /* Learn from one finished session. `prior` = history BEFORE this entry. Returns { kingdom, predicted, actual }. */
  function learn(b, entry, prior, opts) {
    const k = KOF[entry.skill]; if (!k || !b.k[k]) return null;
    const K = b.k[k], c = context(entry, prior || []), x = features(c), t = clamp(entry.score / 100, 0, 1);
    const pred = K.n >= 3 ? Math.round(forward(K.net, x).y * 100) : null;
    if (pred != null) { const e = Math.abs(pred - entry.score); K.mae = K.mae == null ? e : K.mae * 0.85 + e * 0.15; K.errs.push(Math.round(e)); K.errs = K.errs.slice(-30); }
    const before = K.scores.length ? mean(K.scores.slice(-5)) : null;
    if (before != null) K.gain = K.gain * 0.8 + clamp(entry.score - before, -30, 30) * 0.2;
    K.scores.push(entry.score); K.scores = K.scores.slice(-30);
    K.buf.push(x.map(r3).concat([r3(t)])); if (K.buf.length > BUF) K.buf.shift();
    const r = rng((b.seed + b.samples * 977) >>> 0), lr = (opts && opts.lr) || 0.15, steps = (opts && opts.steps) || 24;
    step(K.net, x, t, lr);
    for (let i = 0; i < steps; i++) { const s = K.buf[Math.floor(r() * K.buf.length)]; step(K.net, s.slice(0, NIN), s[NIN], lr); }
    roundNet(K.net); K.n++; K.lastTs = entry.ts; b.samples++; K.lastPred = pred == null ? null : { pred, actual: entry.score, ts: entry.ts };
    return { kingdom: k, predicted: pred, actual: entry.score };
  }
  function rebuild(history, seed) {
    const b = create(seed); const H = (history || []).slice().sort((a, c) => a.ts - c.ts);
    H.forEach((e, i) => learn(b, e, H.slice(0, i), { steps: 12 }));
    return b;
  }

  /* Training loss on the replay buffer (lower = the network fits your data). */
  function fit(b, k) { const K = b.k[k]; if (!K || !K.buf.length) return null; return Math.round(Math.sqrt(mean(K.buf.map((s) => { const y = forward(K.net, s.slice(0, NIN)).y; return (y - s[NIN]) * (y - s[NIN]); }))) * 100); }

  function baseCtx(b, k, history, now) {
    const H = (history || []).filter((h) => KOF[h.skill] === k), last = H[H.length - 1], d = new Date(now || Date.now());
    return { kingdom: k, diff: 3, hour: d.getHours(), daysSince: last ? ((now || Date.now()) - last.ts) / DAY : 14, recent: H.length ? mean(H.slice(-5).map((h) => h.score)) : null, today: 0, count: H.length, subIdx: 0, lesson: false };
  }
  /* Difficulty whose forecast is closest to the target success rate (default 75 %: hard but winnable). */
  function recommendDifficulty(b, k, ctx, target) {
    const K = b.k[k]; if (!K || K.n < 8) return null; const tg = target || 75;
    const preds = [1, 2, 3, 4, 5].map((d) => predict(b, k, Object.assign({}, ctx, { diff: d })));
    let best = 1, bd = 1e9; preds.forEach((p, i) => { const dd = Math.abs(p - tg) - i * 0.01; if (dd < bd) { bd = dd; best = i + 1; } });
    return { diff: best, preds };
  }
  function bestHour(b, k, ctx) {
    const K = b.k[k]; if (!K || K.n < 12) return null;
    const hours = new Set(K.buf.map((s) => Math.round(((Math.atan2(s[1], s[2]) / (2 * Math.PI)) * 24 + 24) % 24))); if (hours.size < 3) return null;
    let bh = 0, bp = -1; for (const hr of hours) { const p = predict(b, k, Object.assign({}, ctx, { hour: hr })); if (p > bp) { bp = p; bh = hr; } }
    return { hour: bh, pred: bp };
  }
  /* What to train next: need + decay + learning gain + uncertainty (UCB-style exploration). */
  function plan(b, history, now) {
    now = now || Date.now(); const T = b.samples + 1;
    return KINGDOMS.map((k) => {
      const K = b.k[k], avg = K.scores.length ? mean(K.scores.slice(-10)) : 50;
      const parts = { need: (100 - avg) / 100, decay: K.lastTs ? clamp((now - K.lastTs) / DAY, 0, 14) / 14 : 1, gain: (clamp(K.gain, -20, 20) + 20) / 40, explore: K.n < 3 ? 1 : clamp(Math.sqrt((2 * Math.log(T)) / K.n), 0, 1) };
      const score = 0.35 * parts.need + 0.25 * parts.decay + 0.2 * parts.gain + 0.2 * parts.explore;
      const w = { need: 0.35 * parts.need, decay: 0.25 * parts.decay, gain: 0.2 * parts.gain, explore: 0.2 * parts.explore };
      const reason = K.n < 3 ? 'explore' : Object.keys(w).sort((a, c) => w[c] - w[a])[0];
      return { kingdom: k, score: Math.round(score * 100), reason, avg: Math.round(avg), days: K.lastTs ? Math.round((now - K.lastTs) / DAY) : null };
    }).sort((a, c) => c.score - a.score);
  }
  function insights(b, history, now) {
    return KINGDOMS.map((k) => {
      const K = b.k[k], ctx = baseCtx(b, k, history, now);
      return { kingdom: k, n: K.n, avg: K.scores.length ? Math.round(mean(K.scores.slice(-10))) : null, trend: Math.round(K.gain), mae: K.mae == null ? null : Math.round(K.mae), fit: fit(b, k), next: K.n >= 3 ? predict(b, k, ctx) : null, diff: recommendDifficulty(b, k, ctx), hour: bestHour(b, k, ctx), errs: K.errs.slice(), lastPred: K.lastPred };
    });
  }

  const API = { KINGDOMS, KOF, SUBS, NIN, NH, baseCtx, create, learn, rebuild, predict, features, context, recommendDifficulty, bestHour, plan, insights, fit, forward, step, net, rng };
  if (typeof module !== 'undefined' && module.exports) module.exports = API; else root.BGBRAIN = API;
})(typeof window !== 'undefined' ? window : globalThis);
