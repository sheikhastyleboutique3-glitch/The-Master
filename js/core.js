/* BENE GESSERIT core: pure logic (no DOM). Works in browser (window.BG) and Node (module.exports). */
(function (root) {
  'use strict';
  const VERSION = '1.2.0';
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const clone = (o) => JSON.parse(JSON.stringify(o));
  const mean = (a) => (a.length ? a.reduce((s, v) => s + v, 0) / a.length : 0);
  const std = (a) => { if (a.length < 2) return 0; const m = mean(a); return Math.sqrt(mean(a.map((v) => (v - m) * (v - m)))); };
  const BAD = ['__proto__', 'constructor', 'prototype'];
  const pctl = (a, q) => { const x = a.slice().sort((p, r) => p - r); return x[Math.min(x.length - 1, Math.max(0, Math.round(q * (x.length - 1))))]; };

  function deepMerge(t, s) {
    if (!s || typeof s !== 'object') return t;
    for (const k of Object.keys(s)) {
      if (BAD.includes(k)) continue;
      const v = s[k];
      if (v && typeof v === 'object' && !Array.isArray(v)) {
        if (!t[k] || typeof t[k] !== 'object' || Array.isArray(t[k])) t[k] = {};
        deepMerge(t[k], v);
      } else t[k] = v;
    }
    return t;
  }

  /* ---------- text ---------- */
  function normalize(s) {
    return String(s || '').toLowerCase().normalize('NFD')
      .replace(/[\u0300-\u036f\u064B-\u065F\u0670\u0640]/g, '')
      .replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه')
      .replace(/[^\p{L}\p{N}\s]/gu, ' ').replace(/\s+/g, ' ').trim();
  }
  function levenshtein(a, b) {
    const m = a.length, n = b.length;
    if (!m) return n; if (!n) return m;
    let prev = Array.from({ length: n + 1 }, (_, j) => j);
    for (let i = 1; i <= m; i++) {
      const cur = [i];
      for (let j = 1; j <= n; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = cur;
    }
    return prev[n];
  }
  function similarity(a, b) {
    a = normalize(a); b = normalize(b);
    const L = Math.max(a.length, b.length);
    return L ? 1 - levenshtein(a, b) / L : 1;
  }
  const FILLERS = {
    en: ['um', 'uh', 'erm', 'like', 'you know', 'actually', 'basically', 'sort of', 'i mean'],
    ar: ['يعني', 'اه', 'امم', 'ايه', 'طيب', 'بس', 'كده', 'خلاص'],
    fr: ['euh', 'ben', 'bah', 'genre', 'voila', 'du coup', 'en fait', 'quoi', 'bref'],
  };
  const FILLERS_STRICT = { en: ['right', 'so', 'well'], ar: ['والله', 'شوف'], fr: ['alors', 'donc', 'enfin'] };
  function countFillers(text, lang, strict) {
    const norm = ' ' + normalize(text) + ' ';
    const list = (FILLERS[lang] || FILLERS.en).concat(strict ? (FILLERS_STRICT[lang] || []) : []);
    let n = 0;
    for (const f of list) { const m = norm.match(new RegExp('(?= ' + f + ' )', 'g')); if (m) n += m.length; }
    return n;
  }
  const wordCount = (t) => { const x = normalize(t); return x ? x.split(' ').length : 0; };

  /* ---------- audio ---------- */
  function rms(buf) { let s = 0; for (let i = 0; i < buf.length; i++) s += buf[i] * buf[i]; return Math.sqrt(s / buf.length); }
  /* YIN pitch estimator (de Cheveigné & Kawahara, 2002). Returns Hz or null when unvoiced. */
  function pitch(buf, sr) {
    const n = buf.length; if (rms(buf) < 0.01) return null;
    const minLag = Math.floor(sr / 400), maxLag = Math.min(Math.floor(sr / 70), Math.floor(n / 2));
    const d = new Float32Array(maxLag + 1);
    for (let tau = 1; tau <= maxLag; tau++) { let s = 0; for (let i = 0; i < n - maxLag; i++) { const x = buf[i] - buf[i + tau]; s += x * x; } d[tau] = s; }
    let run = 0, tau = -1; const cm = new Float32Array(maxLag + 1); cm[0] = 1;
    for (let t = 1; t <= maxLag; t++) { run += d[t]; cm[t] = run ? d[t] * t / run : 1; }
    for (let t = minLag; t <= maxLag; t++) if (cm[t] < 0.15) { while (t + 1 <= maxLag && cm[t + 1] < cm[t]) t++; tau = t; break; }
    if (tau < 0) return null;
    const x0 = tau > 1 ? cm[tau - 1] : cm[tau], x2 = tau < maxLag ? cm[tau + 1] : cm[tau], den = 2 * (2 * cm[tau] - x2 - x0);
    const better = den ? tau + (x2 - x0) / den : tau;
    return sr / better;
  }

  /* Transparent speech scoring. See EXINFO.voicelab.crit */
  function speechReport(o) {
    const lang = o.lang || 'en', dur = Math.max(1, o.durSec || 1);
    const hasText = !!(o.transcript && o.transcript.trim());
    const words = hasText ? wordCount(o.transcript) : 0;
    const wpm = hasText ? Math.round(words / (dur / 60)) : null;
    const fillers = hasText ? countFillers(o.transcript, lang, o.strict) : null;
    const lpm = (o.longPauses || 0) / (dur / 60);
    const vols = o.volumes || [], pit = (o.pitches || []).filter(Boolean);
    const volCV = vols.length > 5 ? std(vols) / (mean(vols) || 1) : null;
    const semis = pit.length > 5 ? std(pit.map((f) => 12 * Math.log2(f))) : null;
    const parts = [];
    if (hasText) {
      const pace = wpm >= 110 && wpm <= 160 ? 1 : wpm < 110 ? clamp((wpm - 60) / 50, 0, 1) : clamp((220 - wpm) / 60, 0, 1);
      parts.push({ k: 'pace', pts: 35 * pace, max: 35 });
      const ratio = words ? fillers / words : 0;
      parts.push({ k: 'fillers', pts: 25 * (1 - clamp(ratio / 0.08, 0, 1)), max: 25 });
    }
    parts.push({ k: 'pauses', pts: 20 * (1 - clamp(lpm / 6, 0, 1)), max: 20 });
    if (volCV != null) parts.push({ k: 'volume', pts: 10 * (1 - clamp((volCV - 0.6) / 0.8, 0, 1)), max: 10 });
    if (semis != null) parts.push({ k: 'pitchvar', pts: 10 * clamp(semis / 2, 0, 1), max: 10 });
    const got = parts.reduce((s, p) => s + p.pts, 0), max = parts.reduce((s, p) => s + p.max, 0);
    const score = Math.round((got / max) * 100);
    const mistakes = [];
    for (const p of parts) if (p.pts < 0.7 * p.max) {
      const n = p.k === 'pace' ? wpm : p.k === 'fillers' ? fillers : p.k === 'pauses' ? (o.longPauses || 0) : 1;
      mistakes.push({ k: p.k, n });
    }
    const range = pit.length > 5 ? Math.round(12 * Math.log2(pctl(pit, 0.9) / pctl(pit, 0.1)) * 10) / 10 : null;
    const talk = o.voicedFrames != null && o.totalFrames ? Math.round(o.voicedFrames / o.totalFrames * 100) : null;
    return { score, wpm, words, fillers, longPauses: o.longPauses || 0, volCV, semis, range, talk, medianHz: pit.length ? Math.round(pctl(pit, 0.5)) : null, parts, mistakes };
  }

  /* ---------- adaptation ---------- */
  function difficulty(scores, flags) {
    if (!scores || !scores.length) return 1;
    let m;
    if (flags && flags.adaptive2) {
      const l = scores.slice(-3), w = l.map((_, i) => i + 1);
      m = l.reduce((a, v, i) => a + v * w[i], 0) / w.reduce((a, b) => a + b, 0);
      if (l.length >= 2) { const d = l[l.length - 1] - l[0]; if (d > 5) m += 3; else if (d < -5) m -= 3; }
    } else { const l = scores.slice(-5); m = mean(l); }
    return m < 50 ? 1 : m < 70 ? 2 : m < 85 ? 3 : m < 95 ? 4 : 5;
  }

  /* ---------- evolution engine safety ---------- */
  const PATCHABLE = ['flags']; // patches may never touch net, providers, audit, prefs, security
  function applyPatch(S, patch) {
    for (const k of Object.keys(patch || {})) if (!PATCHABLE.includes(k)) throw new Error('patch key not allowed: ' + k);
    for (const [k, v] of Object.entries(patch.flags || {})) { if (BAD.includes(k) || typeof v !== 'boolean') throw new Error('bad flag ' + k); }
    deepMerge(S, patch);
    return S;
  }
  function healthCheck(S) {
    const p = [];
    if (!S || typeof S !== 'object') return { ok: false, problems: ['state'] };
    if (!['ar', 'en', 'fr'].includes(S.lang)) p.push('lang');
    if (!S.flags || typeof S.flags !== 'object') p.push('flags');
    else for (const v of Object.values(S.flags)) if (typeof v !== 'boolean') p.push('flag type');
    if (!Array.isArray(S.history)) p.push('history');
    if (!S.evo || !Array.isArray(S.evo.versions)) p.push('versions');
    if (!S.net || typeof S.net.enabled !== 'object') p.push('net');
    return { ok: p.length === 0, problems: p };
  }
  function nextVersion(v) { const a = String(v).split('.').map(Number); a[2] = (a[2] || 0) + 1; return a.join('.'); }

  /* Runs a proposal against a CLONE of the state. Never touches the live object. */
  function sandbox(S, proposal) {
    const live = JSON.stringify(S);
    const checks = [];
    const shadow = clone(S);
    let applied = true;
    try { applyPatch(shadow, proposal.patch || {}); } catch (e) { applied = false; checks.push({ k: 'patch', ok: false, note: e.message }); }
    if (applied) checks.push({ k: 'patch', ok: true });
    const hc = healthCheck(shadow);
    checks.push({ k: 'health', ok: hc.ok, note: hc.problems.join(',') });
    let mono = true, rng = true, prev = 0;
    for (let s = 0; s <= 100; s += 5) { const d = difficulty([s], shadow.flags); if (d < prev) mono = false; if (d < 1 || d > 5) rng = false; prev = d; }
    checks.push({ k: 'monotone', ok: mono && rng });
    const sample = { transcript: 'hello um this is a short test of speech', durSec: 5, longPauses: 0, volumes: [0.1, 0.12, 0.11, 0.1, 0.12, 0.1], pitches: [], lang: 'en', strict: shadow.flags.strictFillers };
    const r1 = speechReport(sample), r2 = speechReport(sample);
    checks.push({ k: 'deterministic', ok: r1.score === r2.score && r1.score >= 0 && r1.score <= 100 });
    // compare against the user's own history
    const bySkill = {};
    for (const h of S.history || []) (bySkill[h.skill] = bySkill[h.skill] || []).push(h.score);
    const run = (flags) => { const ds = []; for (const arr of Object.values(bySkill)) for (let i = 1; i <= arr.length; i++) ds.push(difficulty(arr.slice(0, i), flags)); return { mean: ds.length ? mean(ds) : null, n: ds.length }; };
    const t0 = Date.now(); const base = run(S.flags); const t1 = Date.now(); const cand = run(shadow.flags); const t2 = Date.now();
    const fast = (t2 - t1) <= Math.max(25, (t1 - t0) * 5);
    checks.push({ k: 'speed', ok: fast });
    checks.push({ k: 'isolation', ok: JSON.stringify(S) === live });
    return { ts: Date.now(), pass: checks.every((c) => c.ok), checks, baseline: { meanDifficulty: base.mean, ms: t1 - t0 }, candidate: { meanDifficulty: cand.mean, ms: t2 - t1 }, samples: base.n };
  }

  /* ---------- vault (API keys) ---------- */
  const b64 = (u8) => { let s = ''; for (const b of u8) s += String.fromCharCode(b); return btoa(s); };
  const unb64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
  async function deriveKey(pass, salt) {
    const c = root.crypto, enc = new TextEncoder();
    const base = await c.subtle.importKey('raw', enc.encode(pass), 'PBKDF2', false, ['deriveKey']);
    return c.subtle.deriveKey({ name: 'PBKDF2', salt, iterations: 200000, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  }
  async function encryptString(plain, pass) {
    const c = root.crypto, salt = c.getRandomValues(new Uint8Array(16)), iv = c.getRandomValues(new Uint8Array(12));
    const key = await deriveKey(pass, salt);
    const ct = new Uint8Array(await c.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(plain)));
    return { s: b64(salt), iv: b64(iv), ct: b64(ct) };
  }
  async function decryptString(box, pass) {
    const key = await deriveKey(pass, unb64(box.s));
    const pt = await root.crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(box.iv) }, key, unb64(box.ct));
    return new TextDecoder().decode(pt);
  }

  /* ---------- vision math (MediaPipe landmarks) ---------- */
  /* Head pose in degrees from a 4x4 column-major facial transformation matrix. */
  function headPose(m) {
    if (!m || m.length < 16) return null;
    const r00 = m[0], r10 = m[1], r20 = m[2], r21 = m[6], r22 = m[10];
    const deg = 180 / Math.PI;
    const r = (x) => Math.round(x * deg) || 0;
    return { yaw: r(Math.atan2(-r20, Math.hypot(r00, r10))), pitch: r(Math.atan2(r21, r22)), roll: r(Math.atan2(r10, r00)) };
  }
  /* Iris position inside each eye, -1 (one corner) .. +1 (other corner). Uses the 478-point mesh (iris 468-477). */
  function gaze(lm) {
    if (!lm || lm.length < 478) return null;
    const eye = (outer, inner, top, bot, iris) => {
      const c = iris.reduce((a, i) => ({ x: a.x + lm[i].x / iris.length, y: a.y + lm[i].y / iris.length }), { x: 0, y: 0 });
      const w = lm[inner].x - lm[outer].x, hgt = lm[bot].y - lm[top].y;
      return { h: w ? ((c.x - lm[outer].x) / w) * 2 - 1 : 0, v: hgt ? ((c.y - lm[top].y) / hgt) * 2 - 1 : 0, open: w ? Math.abs(hgt / w) : 0 };
    };
    const a = eye(33, 133, 159, 145, [468, 469, 470, 471, 472]), b = eye(263, 362, 386, 374, [473, 474, 475, 476, 477]);
    return { h: (a.h - b.h) / 2, v: (a.v + b.v) / 2, open: (a.open + b.open) / 2 };
  }
  /* Posture from pose landmarks (0 nose, 7/8 ears, 11/12 shoulders). Descriptive only. */
  function posture(pl) {
    if (!pl || pl.length < 13) return null;
    const L = pl[11], R = pl[12]; if ((L.visibility != null && L.visibility < 0.5) || (R.visibility != null && R.visibility < 0.5)) return null;
    const tilt = Math.round(Math.atan2(R.y - L.y, R.x - L.x) * 180 / Math.PI);
    const tiltAbs = Math.min(Math.abs(tilt), Math.abs(180 - Math.abs(tilt)));
    const sw = Math.hypot(R.x - L.x, R.y - L.y) || 1, my = (L.y + R.y) / 2;
    const ears = (pl[7].y + pl[8].y) / 2;
    return { shoulderTilt: tiltAbs, headHeight: Math.round(((my - ears) / sw) * 100) / 100 };
  }
  function blinkCounter(threshold) {
    let closed = false, n = 0; const th = threshold || 0.12;
    return { push(open) { if (open == null) return n; if (!closed && open < th) { closed = true; n++; } else if (closed && open > th * 1.4) closed = false; return n; }, get count() { return n; } };
  }

  /* ---------- spaced review (SM-2 style intervals) ---------- */
  function schedule(card, score, now) {
    card = card || { reps: 0, ease: 2.5, interval: 0, due: 0 };
    const q = score >= 90 ? 5 : score >= 75 ? 4 : score >= 60 ? 3 : score >= 40 ? 2 : 1;
    const c = { reps: card.reps, ease: card.ease, interval: card.interval };
    if (q < 3) { c.reps = 0; c.interval = 1; }
    else { c.reps++; c.interval = c.reps === 1 ? 1 : c.reps === 2 ? 3 : Math.round(c.interval * c.ease); }
    c.ease = clamp(c.ease + (0.1 - (5 - q) * (0.08 + (5 - q) * 0.02)), 1.3, 2.8);
    c.due = (now != null ? now : Date.now()) + c.interval * 864e5;
    return c;
  }

  /* ---------- whole-state vault ---------- */
  async function vaultKey(pass, saltB64) { const salt = saltB64 ? unb64(saltB64) : root.crypto.getRandomValues(new Uint8Array(16)); return { key: await deriveKey(pass, salt), salt: b64(salt) }; }
  async function seal(key, obj) {
    const iv = root.crypto.getRandomValues(new Uint8Array(12));
    const ct = new Uint8Array(await root.crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(JSON.stringify(obj))));
    return { iv: b64(iv), ct: b64(ct) };
  }
  async function open(key, box) { const pt = await root.crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(box.iv) }, key, unb64(box.ct)); return JSON.parse(new TextDecoder().decode(pt)); }

  const BG = { VERSION, headPose, gaze, posture, blinkCounter, schedule, vaultKey, seal, open, pctl, clamp, clone, mean, std, deepMerge, normalize, levenshtein, similarity, countFillers, wordCount, rms, pitch, speechReport, difficulty, applyPatch, healthCheck, nextVersion, sandbox, encryptString, decryptString, PATCHABLE };
  if (typeof module !== 'undefined' && module.exports) module.exports = BG; else root.BG = BG;
})(typeof window !== 'undefined' ? window : globalThis);
