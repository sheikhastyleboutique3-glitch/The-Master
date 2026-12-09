/* UI kernel: state, i18n, DOM helpers, router, network gateway, voice output. */
(function () {
  'use strict';
  const BG = window.BG, D = window.BGDATA, I = window.I18N;
  const A = (window.A = { screens: {}, ex: {}, labs: {}, keys: {}, timers: [], leave: [], chat: [] });
  const LS = 'bg.state.v1';

  const defaults = () => ({
    v: 1, lang: 'ar', name: '', onboarded: false, history: [], memory: [], goals: [],
    prefs: { retentionDays: 365, speak: false, rate: 1, pitch: 1, voice: { ar: '', en: '', fr: '' } },
    flags: { adaptive2: false, strictFillers: false, spacedReview: false },
    evo: { autoDiscovery: false, autoExperiment: false, proposals: [], versions: [], lastDiscovery: 0 },
    net: { enabled: { openalex: true, wikipedia: true, huggingface: true, ai: true }, limits: { openalex: 50, wikipedia: 50, huggingface: 50, ai: 100 }, usage: {}, log: [], searches: [] },
    providers: [], roles: {}, reports: [], audit: [], errors: [],
  });

  function load() {
    let S = defaults();
    try { const raw = JSON.parse(localStorage.getItem(LS)); if (raw && typeof raw === 'object') BG.deepMerge(S, raw); } catch (e) { /* corrupt: start clean */ }
    if (!S.evo.versions.length) S.evo.versions.push({ ver: BG.VERSION, ts: Date.now(), proposal: null, note: 'baseline', config: { flags: BG.clone(S.flags) } });
    const cut = Date.now() - S.prefs.retentionDays * 864e5;
    S.history = S.history.filter((h) => h.ts >= cut);
    return S;
  }
  A.S = load();
  A.save = () => { try { localStorage.setItem(LS, JSON.stringify(A.S)); } catch (e) { A.toast(A.t('err_storage')); } };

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
  A.rec = (on, kind) => { const r = document.getElementById('rec'); if (!r) return; r.classList.toggle('hidden', !on); r.textContent = on ? '● ' + A.t('recording') + (kind ? ' · ' + kind : '') : ''; if (on) A.audit('rec_on', kind); };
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
  A.speak = (text, l) => {
    l = l || A.S.lang;
    if (!('speechSynthesis' in window)) return false;
    const u = new SpeechSynthesisUtterance(text); u.lang = TAG[l];
    const vs = A.voicesFor(l); const pick = vs.find((v) => v.name === A.S.prefs.voice[l]) || vs[0];
    if (pick) u.voice = pick;
    u.rate = A.S.prefs.rate; u.pitch = A.S.prefs.pitch;
    speechSynthesis.cancel(); speechSynthesis.speak(u); return true;
  };
  A.SR = () => window.SpeechRecognition || window.webkitSpeechRecognition;

  /* ---------- network gateway: every external call passes here ---------- */
  A.netFetch = async (id, url, init) => {
    const n = A.S.net;
    if (!/^https:\/\//.test(url)) throw new Error(A.t('err_https'));
    if (!n.enabled[id]) throw new Error(A.t('err_disconnected'));
    const day = A.fmtDay(Date.now());
    if (!n.usage[id] || n.usage[id].day !== day) n.usage[id] = { day, n: 0 };
    if (n.usage[id].n >= (n.limits[id] || 0)) throw new Error(A.t('err_limit'));
    n.usage[id].n++;
    const ctl = new AbortController(); const to = setTimeout(() => ctl.abort(), 12000);
    let status = 'ERR';
    try {
      const r = await fetch(url, Object.assign({ credentials: 'omit', referrerPolicy: 'no-referrer', signal: ctl.signal }, init || {}));
      status = r.status; if (!r.ok) throw new Error('HTTP ' + r.status); return r;
    } finally {
      clearTimeout(to);
      n.log.push({ ts: Date.now(), id, host: new URL(url).host, status }); n.log = n.log.slice(-100); A.save();
    }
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
  A.aiCall = async (role, messages) => { const p = A.provider(role); return p ? A.aiWith(p, messages) : null; };

  /* ---------- progress helpers ---------- */
  A.record = (ex, lesson, res, diff) => {
    const e = { ts: Date.now(), ex, skill: D.SKILL_OF[ex], lesson: lesson || null, score: Math.round(BG.clamp(res.score, 0, 100)), diff, mistakes: (res.mistakes || []).map((m) => ({ k: m.k, n: m.n })) };
    A.S.history.push(e); if (A.S.history.length > 2000) A.S.history.shift(); A.save(); return e;
  };
  A.skillScores = (skill) => A.S.history.filter((x) => x.skill === skill).map((x) => x.score);
  A.diffFor = (ex, boost) => BG.clamp(BG.difficulty(A.skillScores(D.SKILL_OF[ex]), A.S.flags) + (boost || 0), 1, 5);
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
  A.nextLesson = () => {
    const todo = D.LESSONS.filter((l) => A.unlocked(l.level)).filter((l) => { const b = A.best(l.id); return b == null || b < 85; });
    if (!todo.length) return null;
    return A.S.flags.spacedReview ? todo.slice().sort((a, b) => A.lastTry(a.id) - A.lastTry(b.id))[0] : todo[0];
  };
  A.ltitle = (l) => l.t[A.S.lang];

  /* ---------- router / shell ---------- */
  const ALL = ['welcome', 'command', 'academy', 'camera', 'voice', 'observe', 'cognitive', 'strategy', 'research', 'evolution', 'analytics', 'hardware', 'network', 'security', 'settings'];
  const MAIN = ['command', 'academy', 'cognitive', 'voice', 'analytics'];
  const ICON = { welcome: '✦', command: '◈', academy: '⌬', camera: '◉', voice: '♪', observe: '◎', cognitive: '✧', strategy: '♞', research: '⌕', evolution: '∞', analytics: '▥', hardware: '⌁', network: '⇄', security: '⛨', settings: '⚙' };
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
    if (!A.S.onboarded && name !== 'welcome') name = 'welcome';
    document.getElementById('drawer').classList.add('hidden');
    document.querySelectorAll('[data-nav]').forEach((b) => b.classList.toggle('on', b.dataset.nav === name));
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
    if (A.autoDiscovery) A.autoDiscovery();
  };
})();
