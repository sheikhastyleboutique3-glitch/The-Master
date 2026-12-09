/* BENE GESSERIT core: pure logic (no DOM). Works in browser (window.BG) and Node (module.exports). */
(function (root) {
  'use strict';
  const VERSION = '1.0.0';
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const clone = (o) => JSON.parse(JSON.stringify(o));
  const mean = (a) => (a.length ? a.reduce((s, v) => s + v, 0) / a.length : 0);
  const std = (a) => { if (a.length < 2) return 0; const m = mean(a); return Math.sqrt(mean(a.map((v) => (v - m) * (v - m)))); };
  const BAD = ['__proto__', 'constructor', 'prototype'];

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
  function pitch(buf, sr) {
    const n = buf.length; if (rms(buf) < 0.01) return null;
    const minLag = Math.floor(sr / 400), maxLag = Math.min(Math.floor(sr / 70), n - 2);
    let c0 = 0; for (let i = 0; i < n; i++) c0 += buf[i] * buf[i];
    let best = -1, bl = 0;
    for (let lag = minLag; lag <= maxLag; lag++) {
      let s = 0; for (let i = 0; i < n - lag; i++) s += buf[i] * buf[i + lag];
      if (s > best) { best = s; bl = lag; }
    }
    if (!bl || best / c0 < 0.3) return null;
    return sr / bl;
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
    return { score, wpm, words, fillers, longPauses: o.longPauses || 0, volCV, semis, parts, mistakes };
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

  const BG = { VERSION, clamp, clone, mean, std, deepMerge, normalize, levenshtein, similarity, countFillers, wordCount, rms, pitch, speechReport, difficulty, applyPatch, healthCheck, nextVersion, sandbox, encryptString, decryptString, PATCHABLE };
  if (typeof module !== 'undefined' && module.exports) module.exports = BG; else root.BG = BG;
})(typeof window !== 'undefined' ? window : globalThis);
