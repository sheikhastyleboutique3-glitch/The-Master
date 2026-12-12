/* The Master's companion: a small animated robot available on every screen.
   - Tap the floating button to show/hide it. It remembers the choice.
   - It reacts to app events (screen changes, results, recording, pending proposals) even while hidden,
     and shows a dot on the button when it has something new to say.
   - Background: in the Android app it can post one daily training reminder (local notification).
     It never uses the camera or microphone in the background. */
(function () {
  'use strict';
  const A = window.A, h = A.h, t = A.t, svg = A.svg;
  const DEF = { visible: true, reminders: false, hour: 19, talk: false, tips: true };
  const C = () => { const P = A.S.prefs; if (!P.companion || typeof P.companion !== 'object') P.companion = {}; for (const k in DEF) if (!(k in P.companion)) P.companion[k] = DEF[k]; return P.companion; };
  const MOODS = ['idle', 'happy', 'concerned', 'thinking', 'speaking', 'listening', 'alert', 'sleep'];
  let el = null, face = null, bubble = null, fab = null, dot = null, idleT = null, lastMsg = '', moodT = null, inp = null;

  function buildFace() {
    const s = svg('svg', { viewBox: '0 0 100 100', class: 'bot', role: 'img', 'aria-label': t('c_name') });
    const g = (tag, a) => { const e = svg(tag, a); s.append(e); return e; };
    g('line', { x1: 50, y1: 14, x2: 50, y2: 4, class: 'b-ant' }); g('circle', { cx: 50, cy: 4, r: 4, class: 'b-light' });
    g('rect', { x: 14, y: 14, width: 72, height: 62, rx: 22, class: 'b-head' });
    g('rect', { x: 22, y: 24, width: 56, height: 40, rx: 15, class: 'b-visor' });
    g('rect', { x: 6, y: 36, width: 8, height: 18, rx: 4, class: 'b-ear' }); g('rect', { x: 86, y: 36, width: 8, height: 18, rx: 4, class: 'b-ear' });
    const eyes = svg('g', { class: 'b-eyes' }); s.append(eyes);
    eyes.append(svg('ellipse', { cx: 37, cy: 42, rx: 6, ry: 7, class: 'b-eye' }), svg('ellipse', { cx: 63, cy: 42, rx: 6, ry: 7, class: 'b-eye' }));
    g('path', { d: 'M29 31 L45 33', class: 'b-brow l' }); g('path', { d: 'M71 31 L55 33', class: 'b-brow r' });
    const mouths = { idle: 'M41 55 Q50 58 59 55', happy: 'M37 53 Q50 64 63 53', concerned: 'M39 58 Q50 51 61 58', thinking: 'M42 56 L58 54', speaking: 'M42 53 Q50 62 58 53 Q50 57 42 53', listening: 'M44 55 Q50 58 56 55', alert: 'M44 54 Q50 60 56 54 Q50 56 44 54', sleep: 'M43 56 L57 56' };
    for (const [m, d] of Object.entries(mouths)) g('path', { d, class: 'b-mouth m-' + m });
    g('rect', { x: 32, y: 78, width: 36, height: 16, rx: 6, class: 'b-body' }); g('circle', { cx: 50, cy: 86, r: 3, class: 'b-core' });
    const z = svg('text', { x: 74, y: 22, class: 'b-z' }); z.textContent = 'z'; s.append(z);
    return s;
  }

  A.botFace = () => buildFace();
  A.companionSay = (text) => say(text, 'thinking', { silent: true, hold: 7000 });
  function mood(m, ms) {
    if (!face || !MOODS.includes(m)) return; face.setAttribute('data-mood', m);
    clearTimeout(moodT); if (ms) moodT = setTimeout(() => mood('idle'), ms);
  }
  function say(text, m, opts) {
    opts = opts || {}; lastMsg = text;
    if (!C().visible) { if (dot && !opts.quiet) dot.classList.remove('hidden'); return; }
    if (bubble) { bubble.querySelector('.c-text').textContent = text; bubble.classList.remove('hidden'); }
    mood(m || 'idle', opts.hold || 6000); wake();
    if (C().talk && !opts.silent) { mood('speaking', 0); const ok = A.speak(text); if (ok && 'speechSynthesis' in window) { const end = () => { if (face && face.getAttribute('data-mood') === 'speaking') mood('idle'); }; setTimeout(function poll() { if (speechSynthesis.speaking) setTimeout(poll, 300); else end(); }, 400); } else mood(m || 'idle', 4000); }
  }
  function wake() { clearTimeout(idleT); idleT = setTimeout(() => { mood('sleep'); if (bubble) bubble.classList.add('hidden'); }, 90000); }

  function tipFor(screen) { const k = 'tip_' + screen; const v = t(k); return v === k ? t('tip_generic') : v; }

  async function ask(q) {
    if (!q) return; mood('thinking', 0); if (bubble) bubble.querySelector('.c-text').textContent = '…';
    let r; try { r = A.masterReply ? await A.masterReply(q) : t('m_default'); } catch (e) { r = t('m_default'); }
    A.chat.push({ r: 'u', text: q }, { r: 'm', text: r }); A.chat = A.chat.slice(-30);
    say(r, 'idle', { hold: 9000 });
  }

  function build() {
    if (el) el.remove(); if (fab) fab.remove();
    dot = h('span', { class: 'c-dot hidden' });
    fab = h('button', { class: 'c-fab', 'aria-label': t('c_toggle'), title: t('c_toggle'), onclick: () => { const c = C(); c.visible = !c.visible; A.save(); el.classList.toggle('hidden', !c.visible); dot.classList.add('hidden'); if (c.visible) say(lastMsg || tipFor(A.current), 'happy', { silent: true }); } }, h('span', { 'aria-hidden': 'true' }, '◉'), dot);
    face = buildFace(); face.addEventListener('click', () => { wake(); say(tipFor(A.current), 'happy'); });
    inp = h('input', { class: 'inp c-inp', dir: 'auto', placeholder: t('c_ask'), 'aria-label': t('c_ask'), onkeydown: (e) => { if (e.key === 'Enter') { const q = inp.value.trim(); inp.value = ''; ask(q); } } });
    const mic = h('button', { class: 'btn small', 'aria-label': t('mic_cmd'), onclick: async () => {
      if (!A.canListen()) return say(t('vc_nosr'), 'concerned');
      mood('listening', 0); A.rec(true, t('mic'));
      try { const q = await A.listenOnce(); A.rec(false); if (q) ask(q); else mood('idle'); } catch (e) { A.rec(false); say(e.message || t('perm_mic_denied'), 'concerned'); }
    } }, '🎙');
    const talk = h('button', { class: 'btn small' + (C().talk ? ' gold' : ''), 'aria-label': t('c_talk'), title: t('c_talk'), onclick: () => { const c = C(); c.talk = !c.talk; A.save(); talk.classList.toggle('gold', c.talk); if (!C().talk && 'speechSynthesis' in window) speechSynthesis.cancel(); } }, '🔊');
    const close = h('button', { class: 'c-x', 'aria-label': t('cancel'), onclick: () => bubble.classList.add('hidden') }, '×');
    bubble = h('div', { class: 'c-bubble hidden', role: 'status', 'aria-live': 'polite' }, close, h('p', { class: 'c-text', dir: 'auto' }), h('div', { class: 'row' }, inp, mic, talk),
      h('div', { class: 'row wrap c-quick' }, h('button', { class: 'btn small', onclick: () => say(tipFor(A.current), 'happy') }, t('c_tip')), h('button', { class: 'btn small', onclick: () => ask(t('c_q_mission')) }, t('mission')), h('button', { class: 'btn small', onclick: () => ask(t('c_q_progress')) }, t('c_progress')), h('button', { class: 'btn small gold', onclick: () => A.go('tutor') }, '🎧 ' + t('s_tutor'))));
    el = h('div', { class: 'companion' + (C().visible ? '' : ' hidden') }, bubble, face);
    document.body.append(el, fab);
    mood('idle'); wake();
  }

  /* ---------- reactions (run whether visible or not) ---------- */
  A.on('screen', (name) => {
    if (!fab) return;
    const hide = !!(name === 'lock' || name === 'welcome' || A.locked); fab.classList.toggle('hidden', hide); el.classList.toggle('hidden', hide || !C().visible);
    if (hide) return;
    if (name === 'command') {
      const pend = A.S.evo.proposals.filter((p) => p.status === 'new' || p.status === 'tested').length, due = A.dueLessons ? A.dueLessons().length : 0;
      if (due) return say(t('c_due', due), 'alert', { silent: true });
      if (pend) return say(t('c_pending', pend), 'alert', { silent: true });
    }
    if (C().tips) say(tipFor(name), 'idle', { silent: true, quiet: true });
  });
  A.on('result', (e) => {
    const n = A.S.history.filter((x) => x.skill === e.skill).length;
    if (e.score >= 85) say(t('c_happy', e.score, t('sk_' + e.skill)), 'happy', { hold: 7000 });
    else if (e.score >= 60) say(t('c_ok', e.score), 'idle', { hold: 7000 });
    else say(t('c_concerned', e.score, n > 1 ? t('c_again') : ''), 'concerned', { hold: 8000 });
  });
  A.on('thinking', (on) => { if (face) mood(on ? 'thinking' : 'idle', on ? 0 : 1); });
  A.on('rec', (on) => { if (!face) return; if (on) mood('listening', 0); else if (face.getAttribute('data-mood') === 'listening') mood('idle'); });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && el && A.S.onboarded && !A.locked) { const last = A.S.history[A.S.history.length - 1]; const hrs = last ? (Date.now() - last.ts) / 36e5 : 99; if (hrs > 20) say(t('c_welcome_back'), 'happy', { silent: true }); } });

  /* ---------- background reminder (Android app) ---------- */
  A.scheduleReminder = async (on) => {
    const LN = A.plugin('LocalNotifications'); if (!LN) { if (on) A.toast(t('c_rem_native')); return false; }
    try {
      await LN.cancel({ notifications: [{ id: 1001 }] }).catch(() => {});
      if (!on) { A.audit('reminder_off'); return true; }
      const p = await LN.requestPermissions(); if (p && p.display && p.display !== 'granted') { A.toast(t('perm_denied')); return false; }
      await LN.schedule({ notifications: [{ id: 1001, title: t('app_name'), body: t('c_remind'), schedule: { on: { hour: C().hour, minute: 0 }, allowWhileIdle: true } }] });
      A.audit('reminder_on', C().hour + ':00'); return true;
    } catch (e) { A.toast(String(e.message || e)); return false; }
  };
  A.companionSettings = (card) => {
    const c = C();
    const tg = (key, label, fn) => h('label', { class: 'chk' }, h('input', Object.assign({ type: 'checkbox', onchange: async (e) => { c[key] = e.target.checked; A.save(); if (fn) { const ok = await fn(e.target.checked); if (ok === false) { c[key] = false; e.target.checked = false; A.save(); } } } }, c[key] ? { checked: 'checked' } : {})), h('span', {}, label));
    const hour = h('input', { class: 'inp tiny', type: 'number', min: 0, max: 23, value: c.hour, dir: 'ltr', 'aria-label': t('c_hour'), onchange: (e) => { c.hour = Math.max(0, Math.min(23, +e.target.value | 0)); A.save(); if (c.reminders) A.scheduleReminder(true); } });
    return card(t('c_name'), h('p', { class: 'muted small' }, t('c_note')), tg('visible', t('c_show'), (v) => { el.classList.toggle('hidden', !v); }), tg('tips', t('c_tips')), tg('talk', t('c_talk')),
      tg('reminders', t('c_rem'), (v) => A.scheduleReminder(v)), h('div', { class: 'kv' }, h('span', {}, t('c_hour')), hour), h('p', { class: 'muted small' }, A.native() ? t('c_rem_note') : t('c_rem_native')));
  };

  const prevShell = A.buildShell;
  A.buildShell = () => { prevShell(); build(); };
})();
