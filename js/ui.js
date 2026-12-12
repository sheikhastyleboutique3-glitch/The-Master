/* UI kernel: state, i18n, DOM helpers, router, network gateway, voice output. */
(function () {
  'use strict';
  const BG = window.BG, D = window.BGDATA, I = window.I18N;
  const A = (window.A = { screens: {}, ex: {}, labs: {}, keys: {}, timers: [], leave: [], chat: [] });
  const LS = 'bg.state.v1';

  const defaults = () => ({
    v: 1, lang: 'ar', name: '', onboarded: false, history: [], memory: [], goals: [],
    prefs: { retentionDays: 365, speak: false, rate: 1, pitch: 1, voice: { ar: '', en: '', fr: '' }, haptics: true, vault: false, aiSpeech: false },
    srs: {},
    flags: { adaptive2: false, strictFillers: false, spacedReview: false, brainDifficulty: false },
    evo: { autoDiscovery: false, autoExperiment: false, proposals: [], versions: [], lastDiscovery: 0 },
    net: { enabled: { openalex: true, wikipedia: true, huggingface: true, ai: true, models: true, webhooks: true }, limits: { openalex: 50, wikipedia: 50, huggingface: 50, ai: 100, models: 5, webhooks: 100 }, usage: {}, log: [], searches: [] },
    providers: [], roles: {}, reports: [], audit: [], errors: [], agents: [], chats: [], hooks: [], ui: {},
  });

  function hydrate(raw) {
    const S = defaults();
    if (raw && typeof raw === 'object') BG.deepMerge(S, raw);
    if (!S.evo.versions.length) S.evo.versions.push({ ver: BG.VERSION, ts: Date.now(), proposal: null, note: 'baseline', config: { flags: BG.clone(S.flags) } });
    const cut = Date.now() - S.prefs.retentionDays * 864e5;
    S.history = S.history.filter((h) => h.ts >= cut);
    return S;
  }
  let raw = null;
  try { raw = JSON.parse(localStorage.getItem(LS)); } catch (e) { raw = null; }
  if (raw && raw.vault && raw.vault.box) { A.S = hydrate({ lang: raw.lang, onboarded: true }); A.S.prefs.vault = true; A.locked = raw.vault; }
  else A.S = hydrate(raw);

  /* Vault: when enabled, everything except the language is AES-GCM encrypted at rest. */
  let chain = Promise.resolve(), dirty = false;
  A.save = () => {
    if (A.locked) return;
    if (A.S.prefs.vault && !A.vaultKey) return; // never write plaintext while the vault is meant to be on
    if (A.S.prefs.vault && A.vaultKey) {
      if (dirty) return; dirty = true;
      chain = chain.then(async () => { dirty = false; const box = await BG.seal(A.vaultKey.key, A.S); localStorage.setItem(LS, JSON.stringify({ v: 1, lang: A.S.lang, vault: { salt: A.vaultKey.salt, box } })); }).catch(() => A.toast(A.t('err_storage')));
      return;
    }
    try { localStorage.setItem(LS, JSON.stringify(A.S)); } catch (e) { A.toast(A.t('err_storage')); }
  };
  A.flush = () => chain;
  A.unlockVault = async (pass) => {
    const v = A.locked, k = await BG.vaultKey(pass, v.salt);
    const data = await BG.open(k.key, v.box); // throws on wrong passphrase
    A.vaultKey = k; A.S = hydrate(data); A.S.prefs.vault = true; A.locked = null; return true;
  };
  A.enableVault = async (pass) => { A.vaultKey = await BG.vaultKey(pass); A.S.prefs.vault = true; A.audit('vault_on'); A.save(); await A.flush(); };
  A.disableVault = async () => { A.S.prefs.vault = false; A.vaultKey = null; A.audit('vault_off'); A.save(); };

  A.t = (k, ...r) => {
    let s = (I[A.S.lang] || {})[k];
    if (s == null) s = I.en[k];
    if (s == null) { (A.missing = A.missing || new Set()).add(k); s = k; }
    r.forEach((v, i) => { s = s.split('{' + i + '}').join(v); });
    return s;
  };
  A.version = () => A.S.evo.versions[A.S.evo.versions.length - 1].ver;

  A.h = function h(tag, a, ...c) {
    const e = document.createElement(tag);
    for (const k in a || {}) {
      const v = a[k];
      if (k === 'class') e.className = v;
      else if (k.slice(0, 2) === 'on' && typeof v === 'function') e.addEventListener(k.slice(2), v);
      else if (v !== false && v != null) e.setAttribute(k, v);
    }
    c.flat(9).forEach((x) => { if (x == null || x === false) return; e.append(x.nodeType ? x : document.createTextNode(String(x))); });
    return e;
  };
  const h = A.h;
  A.svg = (tag, a) => { const e = document.createElementNS('http://www.w3.org/2000/svg', tag); for (const k in a || {}) e.setAttribute(k, a[k]); return e; };
  A.shuffle = (a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  A.ri = (a, b) => a + Math.floor(Math.random() * (b - a + 1));

  A.after = (fn, ms) => { const id = setTimeout(fn, ms); A.timers.push(['t', id]); return id; };
  A.every = (fn, ms) => { const id = setInterval(fn, ms); A.timers.push(['i', id]); return id; };
  A.clearTimers = () => { A.timers.forEach(([k, id]) => (k === 't' ? clearTimeout(id) : clearInterval(id))); A.timers = []; };
  A.onLeave = (fn) => A.leave.push(fn);
  const bus = {}; A.on = (ev, fn) => (bus[ev] = bus[ev] || []).push(fn); A.emit = (ev, d) => (bus[ev] || []).forEach((f) => { try { f(d); } catch (e) { /* ignore */ } });

  A.toast = (msg) => {
    const t = h('div', { class: 'toast', role: 'status' }, msg);
    document.body.append(t); setTimeout(() => t.remove(), 3200);
  };
  A.confirm = (msg) => new Promise((res) => {
    const ov = h('div', { class: 'overlay', role: 'dialog', 'aria-modal': 'true' });
    const done = (v) => { ov.remove(); res(v); };
    ov.append(h('div', { class: 'dlg' }, h('p', {}, msg), h('div', { class: 'row' }, h('button', { class: 'btn gold', onclick: () => done(true) }, A.t('yes')), h('button', { class: 'btn', onclick: () => done(false) }, A.t('cancel')))));
    document.body.append(ov);
  });
  A.ask = (msg, type) => new Promise((res) => {
    const ov = h('div', { class: 'overlay', role: 'dialog', 'aria-modal': 'true' });
    const inp = h('input', { class: 'inp', type: type || 'text', autocomplete: 'off', dir: 'ltr' });
    const done = (v) => { ov.remove(); res(v); };
    ov.append(h('div', { class: 'dlg' }, h('p', {}, msg), inp, h('div', { class: 'row' }, h('button', { class: 'btn gold', onclick: () => done(inp.value) }, A.t('ok')), h('button', { class: 'btn', onclick: () => done(null) }, A.t('cancel')))));
    document.body.append(ov); inp.focus();
  });
  A.audit = (a, d) => { A.S.audit.push({ ts: Date.now(), a, d: d || '' }); A.S.audit = A.S.audit.slice(-200); A.save(); };
  A.rec = (on, kind) => { A.emit('rec', on); const r = document.getElementById('rec'); if (!r) return; r.classList.toggle('hidden', !on); r.textContent = on ? '● ' + A.t('recording') + (kind ? ' · ' + kind : '') : ''; if (on) A.audit('rec_on', kind); };
  A.download = (name, obj) => {
    const url = URL.createObjectURL(new Blob([JSON.stringify(obj, null, 2)], { type: 'application/json' }));
    const a = h('a', { href: url, download: name }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 2000);
  };
  A.fmt = (ts) => new Date(ts).toLocaleString(A.S.lang === 'ar' ? 'ar' : A.S.lang);
  A.fmtDay = (ts) => new Date(ts).toISOString().slice(0, 10);
  A.link = (url, label) => (/^https:\/\//.test(url) ? h('a', { href: url, target: '_blank', rel: 'noopener noreferrer' }, label || url) : h('span', {}, label || ''));

  /* ---------- voice output ---------- */
  const TAG = { ar: 'ar-SA', en: 'en-US', fr: 'fr-FR' };
  A.tag = (l) => TAG[l || A.S.lang];
  A.voicesFor = (l) => ('speechSynthesis' in window ? speechSynthesis.getVoices() : []).filter((v) => v.lang.toLowerCase().startsWith(l));
  A.speak = (text, l, o) => {
    l = l || A.S.lang; o = o || {};
    if (!('speechSynthesis' in window) || !text) return false;
    const u = new SpeechSynthesisUtterance(String(text).replace(/[*_#`>|]+/g, ' ').replace(/\s+/g, ' ').trim()); u.lang = TAG[l];
    const vs = A.voicesFor(l); const pick = vs.find((v) => v.name === A.S.prefs.voice[l]) || vs[0];
    if (pick) u.voice = pick;
    u.rate = (A.S.prefs.rate || 1) * (o.rate || 1); u.pitch = A.S.prefs.pitch;
    if (o.onstart) u.onstart = o.onstart; if (o.onend) { u.onend = o.onend; u.onerror = o.onend; } if (o.onboundary) u.onboundary = o.onboundary;
    if (!o.queue) speechSynthesis.cancel(); speechSynthesis.speak(u); return true;
  };
  /* Speak and resolve when finished (or after a safety timeout). */
  A.say = (text, l, o) => new Promise((res) => {
    let done = false; const fin = () => { if (!done) { done = true; res(); } };
    const words = String(text || '').split(/\s+/).length;
    if (!A.speak(text, l, Object.assign({}, o, { onend: fin }))) return fin();
    setTimeout(fin, 4000 + words * 650 / ((o && o.rate) || 1));
  });
  A.SR = () => window.SpeechRecognition || window.webkitSpeechRecognition;
  A.native = () => !!(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform());
  A.plugin = (name) => {
    const C = window.Capacitor; if (!C || !A.native()) return null;
    if (C.Plugins && C.Plugins[name]) return C.Plugins[name];
    try { return C.registerPlugin ? C.registerPlugin(name) : null; } catch (e) { return null; }
  };
  A.nativeSR = () => A.plugin('SpeechRecognition');
  A.canListen = () => !!(A.SR() || A.nativeSR());
  A.buzz = (ms) => {
    if (!A.S.prefs.haptics) return;
    const H = A.plugin('Haptics');
    try { if (H) H.vibrate({ duration: ms || 40 }); else if (navigator.vibrate) navigator.vibrate(ms || 40); } catch (e) { /* ignore */ }
  };
  /* One utterance → text. Browser recogniser first, then the Android native recogniser. */
  A.listenOnce = async () => {
    const SR = A.SR();
    if (SR) return new Promise((res, rej) => {
      const r = new SR(); r.lang = A.tag(); r.interimResults = false; r.maxAlternatives = 1; let got = '';
      r.onresult = (e) => { got = e.results[0][0].transcript; }; r.onerror = (e) => rej(new Error(e.error || 'sr')); r.onend = () => res(got);
      try { r.start(); } catch (e) { rej(e); }
    });
    const N = A.nativeSR(); if (!N) throw new Error(A.t('vc_nosr'));
    const perm = await N.requestPermissions(); if (perm && perm.speechRecognition && perm.speechRecognition !== 'granted') throw new Error(A.t('perm_mic_denied'));
    const r = await N.start({ language: A.tag(), maxResults: 1, partialResults: false, popup: false });
    return (r && r.matches && r.matches[0]) || '';
  };

  /* ---------- network gateway: every external call passes here ---------- */
  A.netFetch = async (id, url, init) => {
    const n = A.S.net;
    if (!/^https:\/\//.test(url)) throw new Error(A.t('err_https'));
    if (!n.enabled[id]) throw new Error(A.t('err_disconnected'));
    const day = A.fmtDay(Date.now());
    if (!n.usage[id] || n.usage[id].day !== day) n.usage[id] = { day, n: 0 };
    if (n.usage[id].n >= (n.limits[id] || 0)) throw new Error(A.t('err_limit'));
    n.usage[id].n++;
    const ctl = new AbortController(); const to = setTimeout(() => ctl.abort(), (init && init.timeout) || 20000);
    if (init && init.signal) { if (init.signal.aborted) ctl.abort(); else init.signal.addEventListener('abort', () => ctl.abort()); }
    let status = 'ERR';
    try {
      const opts = Object.assign({ credentials: 'omit', referrerPolicy: 'no-referrer' }, init || {}); opts.signal = ctl.signal; delete opts.timeout; delete opts.allowOpaque;
      const r = await fetch(url, opts);
      status = r.type === 'opaque' ? 'sent' : r.status;
      if (!r.ok && !(init && init.allowOpaque && r.type === 'opaque')) { let msg = ''; try { const j = await r.clone().json(); msg = (j.error && (j.error.message || j.error)) || ''; } catch (e) { /* ignore */ } throw new Error('HTTP ' + r.status + (msg ? ': ' + String(msg).slice(0, 160) : '')); }
      return r;
    } finally {
      clearTimeout(to);
      n.log.push({ ts: Date.now(), id, host: new URL(url).host, status }); n.log = n.log.slice(-100); A.save();
    }
  };
  /* Gate for long-lived connections (WebSocket / WebRTC): same switches, limits and log as netFetch. Keys are never logged. */
  A.netOpen = (id, host) => {
    const n = A.S.net; if (!n.enabled[id]) throw new Error(A.t('err_disconnected'));
    const day = A.fmtDay(Date.now()); if (!n.usage[id] || n.usage[id].day !== day) n.usage[id] = { day, n: 0 };
    if (n.usage[id].n >= (n.limits[id] || 0)) throw new Error(A.t('err_limit')); n.usage[id].n++;
    n.log.push({ ts: Date.now(), id, host, status: 'live' }); n.log = n.log.slice(-100); A.save();
  };
  A.provider = (role) => A.S.providers.find((p) => p.id === A.S.roles[role]);
  A.unlock = async (p) => {
    if (A.keys[p.id]) return A.keys[p.id];
    const pass = await A.ask(A.t('net_pass'), 'password'); if (!pass) throw new Error('cancelled');
    try { A.keys[p.id] = await BG.decryptString(p.enc, pass); A.audit('key_unlock', p.name); return A.keys[p.id]; } catch (e) { throw new Error(A.t('err_pass')); }
  };
  A.aiWith = async (p, messages) => {
    if (!p.consent) throw new Error(A.t('err_consent'));
    const key = await A.unlock(p);
    const r = await A.netFetch('ai', p.baseUrl.replace(/\/$/, '') + '/chat/completions', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + key }, body: JSON.stringify({ model: p.model, messages }) });
    const j = await r.json();
    return j.choices && j.choices[0] && j.choices[0].message && j.choices[0].message.content;
  };
  A.aiTranscribe = async (blob) => {
    const p = A.provider('speech'); if (!p) return null; if (!p.consent) throw new Error(A.t('err_consent'));
    const key = await A.unlock(p); const fd = new FormData();
    fd.append('file', blob, 'speech.' + (/ogg/.test(blob.type) ? 'ogg' : /mp4|aac/.test(blob.type) ? 'm4a' : 'webm')); fd.append('model', p.model); fd.append('language', A.S.lang);
    const r = await A.netFetch('ai', p.baseUrl.replace(/\/$/, '') + '/audio/transcriptions', { method: 'POST', headers: { Authorization: 'Bearer ' + key }, body: fd });
    const j = await r.json(); return j.text || '';
  };
  A.aiCall = async (role, messages) => { const p = A.provider(role); return p ? A.aiWith(p, messages) : null; };

  /* ---------- progress helpers ---------- */
  A.record = (ex, lesson, res, diff) => {
    const e = { ts: Date.now(), ex, skill: res.skill && D.SKILLS.includes(res.skill) ? res.skill : D.SKILL_OF[ex], lesson: lesson || null, score: Math.round(BG.clamp(res.score, 0, 100)), diff, mistakes: (res.mistakes || []).map((m) => ({ k: m.k, n: m.n })) };
    A.S.history.push(e); if (A.S.history.length > 2000) A.S.history.shift();
    if (lesson) A.S.srs[lesson] = BG.schedule(A.S.srs[lesson], e.score, e.ts);
    A.save(); A.emit('result', e); return e;
  };
  A.skillScores = (skill) => A.S.history.filter((x) => x.skill === skill).map((x) => x.score);
  A.diffFor = (ex, boost) => { const bd = A.brainDiff ? A.brainDiff(ex) : null; return BG.clamp((bd || BG.difficulty(A.skillScores(D.SKILL_OF[ex]), A.S.flags)) + (boost || 0), 1, 5); };
  A.skillStats = () => {
    const out = [];
    for (const s of D.SKILLS) {
      const sc = A.skillScores(s); if (!sc.length) { out.push({ skill: s, n: 0, avg: null, trend: 0 }); continue; }
      const last = sc.slice(-3), prior = sc.slice(-6, -3);
      out.push({ skill: s, n: sc.length, avg: Math.round(BG.mean(sc)), trend: prior.length ? Math.round(BG.mean(last) - BG.mean(prior)) : 0 });
    }
    return out;
  };
  A.weakest = () => { const l = A.skillStats().filter((s) => s.n > 0).sort((a, b) => a.avg - b.avg); return l[0] || null; };
  A.best = (id) => { const l = A.S.history.filter((x) => x.lesson === id); return l.length ? Math.max(...l.map((x) => x.score)) : null; };
  A.lastTry = (id) => { const l = A.S.history.filter((x) => x.lesson === id); return l.length ? l[l.length - 1].ts : 0; };
  A.unlocked = (lv) => {
    if (lv === 1) return true;
    const bests = D.LESSONS.filter((l) => l.level === lv - 1).map((l) => A.best(l.id));
    return bests.every((b) => b != null) && BG.mean(bests) >= 60;
  };
  A.dueLessons = () => { const now = Date.now(); return D.LESSONS.filter((l) => A.unlocked(l.level) && A.S.srs[l.id] && A.S.srs[l.id].due <= now); };
  A.nextLesson = () => {
    if (A.S.flags.spacedReview) { const due = A.dueLessons().sort((a, b) => A.S.srs[a.id].due - A.S.srs[b.id].due); if (due.length) return due[0]; }
    const todo = D.LESSONS.filter((l) => A.unlocked(l.level)).filter((l) => { const b = A.best(l.id); return b == null || b < 85; });
    if (!todo.length) return null;
    return A.S.flags.spacedReview ? todo.slice().sort((a, b) => A.lastTry(a.id) - A.lastTry(b.id))[0] : todo[0];
  };
  A.ltitle = (l) => l.t[A.S.lang];

  /* ---------- router / shell ---------- */
  const ALL = ['welcome', 'command', 'tutor', 'chat', 'brain', 'kingdoms', 'academy', 'camera', 'voice', 'observe', 'cognitive', 'strategy', 'research', 'evolution', 'analytics', 'hardware', 'network', 'security', 'settings'];
  const MAIN = ['command', 'tutor', 'chat', 'academy', 'analytics'];
  const ICON = { welcome: '✦', command: '◈', tutor: '🎧', chat: '✉', brain: '🧠', kingdoms: '♛', academy: '⌬', camera: '◉', voice: '♪', observe: '◎', cognitive: '✧', strategy: '♞', research: '⌕', evolution: '∞', analytics: '▥', hardware: '⌁', network: '⇄', security: '⛨', settings: '⚙' };
  A.go = (name) => { if (location.hash === '#' + name) A.render(); else location.hash = '#' + name; };
  A.view = (titleKey) => {
    const v = document.getElementById('view'); v.replaceChildren();
    const box = h('section', { class: 'screen' }, h('h2', { class: 'title' }, A.t(titleKey)));
    v.append(box); document.getElementById('hdr-title').textContent = A.t(titleKey); return box;
  };
  A.render = () => {
    A.clearTimers(); A.leave.forEach((f) => { try { f(); } catch (e) { /* ignore */ } }); A.leave = []; A.rec(false);
    let name = (location.hash || '#command').slice(1);
    if (!ALL.includes(name)) name = 'command';
    if (A.locked) name = 'lock';
    else if (!A.S.onboarded && name !== 'welcome') name = 'welcome';
    document.getElementById('drawer').classList.add('hidden');
    document.querySelectorAll('[data-nav]').forEach((b) => b.classList.toggle('on', b.dataset.nav === name));
    document.body.classList.toggle('locked', !!A.locked);
    A.current = name; A.emit('screen', name);
    try { A.screens[name](); } catch (e) {
      A.S.errors.push({ ts: Date.now(), m: String(e && e.message), s: name }); A.S.errors = A.S.errors.slice(-50); A.save();
      A.view('s_command').append(h('p', { class: 'warn' }, A.t('err_screen')), h('button', { class: 'btn', onclick: () => A.go('command') }, A.t('s_command')));
    }
    window.scrollTo(0, 0);
  };
  A.setLang = (l) => {
    A.S.lang = l; document.documentElement.lang = l; document.documentElement.dir = l === 'ar' ? 'rtl' : 'ltr'; A.save(); A.buildShell(); A.render();
  };
  A.buildShell = () => {
    const app = document.getElementById('app'); app.replaceChildren();
    const nav = h('nav', { class: 'bnav', 'aria-label': 'main' }, MAIN.map((n) => h('button', { class: 'nb', 'data-nav': n, onclick: () => A.go(n) }, h('span', { class: 'ic', 'aria-hidden': 'true' }, ICON[n]), h('span', {}, A.t('s_' + n)))),
      h('button', { class: 'nb', onclick: () => document.getElementById('drawer').classList.toggle('hidden'), 'aria-label': A.t('menu') }, h('span', { class: 'ic', 'aria-hidden': 'true' }, '☰'), h('span', {}, A.t('menu'))));
    const drawer = h('div', { id: 'drawer', class: 'drawer hidden' }, h('div', { class: 'dgrid' }, ALL.map((n) => h('button', { class: 'dbtn', 'data-nav': n, onclick: () => A.go(n) }, h('span', { class: 'ic', 'aria-hidden': 'true' }, ICON[n]), h('span', {}, A.t('s_' + n))))));
    const langs = h('div', { class: 'langs' }, ['ar', 'en', 'fr'].map((l) => h('button', { class: 'lb' + (A.S.lang === l ? ' on' : ''), onclick: () => A.setLang(l), 'aria-label': l }, l.toUpperCase())));
    app.append(h('header', { class: 'hdr' }, h('div', { class: 'brand' }, h('span', { class: 'sigil', 'aria-hidden': 'true' }, '◈'), h('span', { id: 'hdr-title' }, A.t('app_name'))), langs), drawer, h('main', { id: 'view', tabindex: '-1' }), nav);
  };
  A.boot = () => {
    document.documentElement.lang = A.S.lang; document.documentElement.dir = A.S.lang === 'ar' ? 'rtl' : 'ltr';
    window.addEventListener('error', (e) => { A.S.errors.push({ ts: Date.now(), m: String(e.message).slice(0, 200) }); A.S.errors = A.S.errors.slice(-50); try { A.save(); } catch (x) { /* ignore */ } });
    A.buildShell(); window.addEventListener('hashchange', A.render); A.render();
    if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) navigator.serviceWorker.register('sw.js').catch(() => {});
    if ('speechSynthesis' in window) speechSynthesis.onvoiceschanged = () => { if (location.hash === '#settings') A.render(); };
    if (A.autoDiscovery && !A.locked) A.autoDiscovery();
  };
})();
