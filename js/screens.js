/* The 15 screens. */
(function () {
  'use strict';
  const A = window.A, BG = window.BG, D = window.BGDATA, h = A.h, t = A.t, SC = A.screens;
  const card = (title, ...c) => h('div', { class: 'card' }, title ? h('h3', {}, title) : null, ...c);
  const kv = (k, v) => h('div', { class: 'kv' }, h('span', { class: 'muted' }, k), h('b', {}, v));
  const back = () => A.go('command');

  /* ---- 0. Vault lock ---- */
  SC.lock = () => {
    const box = A.view('s_lock'); const pass = h('input', { class: 'inp', type: 'password', autocomplete: 'current-password', dir: 'ltr', 'aria-label': t('vault_pass') }), err = h('p', { class: 'warn' });
    const go = async () => { err.textContent = t('loading'); try { await A.unlockVault(pass.value); A.audit('vault_unlock'); A.buildShell(); A.setLang(A.S.lang); } catch (e) { err.textContent = t('err_pass'); } };
    pass.addEventListener('keydown', (e) => { if (e.key === 'Enter') go(); });
    box.append(h('div', { class: 'hero' }, h('div', { class: 'sigil big', 'aria-hidden': 'true' }, '◈'), h('p', {}, t('vault_locked'))), card(null, pass, h('button', { class: 'btn gold wide', onclick: go }, t('net_unlock')), err),
      card(null, h('p', { class: 'muted small' }, t('vault_forgot')), h('button', { class: 'btn danger', onclick: async () => { if (await A.confirm(t('wipe_q'))) { localStorage.removeItem('bg.state.v1'); location.hash = '#welcome'; location.reload(); } } }, t('wipe_all'))));
    setTimeout(() => pass.focus(), 50);
  };

  /* ---- 1. Welcome / onboarding ---- */
  SC.welcome = () => {
    const box = A.view('s_welcome'); const name = h('input', { class: 'inp', value: A.S.name, placeholder: t('name_ph'), maxlength: 40 });
    box.append(h('div', { class: 'hero' }, h('div', { class: 'sigil big', 'aria-hidden': 'true' }, '◈'), h('h1', {}, t('app_name')), h('p', { class: 'muted' }, t('tagline'))),
      card(t('lang'), h('div', { class: 'row wrap' }, ['ar', 'en', 'fr'].map((l) => h('button', { class: 'btn' + (A.S.lang === l ? ' gold' : ''), onclick: () => { A.S.name = name.value; A.setLang(l); } }, { ar: 'العربية', en: 'English', fr: 'Français' }[l])))),
      card(t('your_name'), name),
      card(t('privacy_pledge'), h('ul', { class: 'small' }, ['pp_1', 'pp_2', 'pp_3', 'pp_4'].map((k) => h('li', {}, t(k))))),
      h('button', { class: 'btn gold wide', onclick: () => { A.S.name = name.value.trim(); A.S.onboarded = true; A.audit('onboarded'); A.save(); A.go('command'); } }, t('begin')));
  };

  /* ---- 2. Master Command Center ---- */
  function localMaster(q) {
    const s = BG.normalize(q), st = A.skillStats().filter((x) => x.n), avg = st.length ? Math.round(BG.mean(st.map((x) => x.avg))) : null, w = A.weakest(), nl = A.nextLesson();
    if (/progress|score|stat|تقدم|نتيج|درج|progr|resultat|bilan/.test(s)) return avg == null ? t('m_noprog') : t('m_progress', avg, w ? t('sk_' + w.skill) : '–');
    if (/train|lesson|mission|practice|تدريب|درس|مهم|entra|lecon|exercice/.test(s)) return nl ? t('m_train', A.ltitle(nl)) : t('m_train_free');
    if (/voice|speak|صوت|خطاب|تحدث|voix|parl/.test(s)) return t('m_voice');
    if (/research|search|بحث|ابحث|recherche|cherch/.test(s)) return t('m_research');
    if (/evolution|update|improve|تطوير|تحسين|ameliorer/.test(s)) return t('m_evo', A.S.evo.proposals.filter((p) => p.status === 'new' || p.status === 'tested').length);
    return t('m_default');
  }
  A.localMaster = (q) => localMaster(q);
  A.masterReply = (q) => masterReply(q);
  async function masterReply(q) {
    const p = A.provider('coaching');
    if (p) {
      try {
        const st = A.skillStats().filter((x) => x.n).map((x) => x.skill + ':' + x.avg).join(', ');
        const sys = 'You are THE MASTER of the Bene Gesserit training system: disciplined, analytical, demanding, calm and strategic. Reply in ' + { ar: 'Arabic', en: 'English', fr: 'French' }[A.S.lang] + ', concisely. Never claim that facial expressions, gestures, voice or body language reveal thoughts, intentions, honesty or personality with certainty. Never diagnose. User skill averages: ' + (st || 'none yet') + '.';
        const r = await A.aiCall('coaching', [{ role: 'system', content: sys }, { role: 'user', content: q }]); if (r) return r;
      } catch (e) { return t('err_ai', e.message) + '\n' + localMaster(q); }
    }
    return localMaster(q);
  }
  SC.command = () => {
    const box = A.view('s_command'); const nl = A.nextLesson(), caps = A.capsQuick(), capN = Object.values(caps).filter(Boolean).length, capT = Object.keys(caps).length;
    const today = A.fmtDay(Date.now()), td = A.S.history.filter((x) => A.fmtDay(x.ts) === today);
    const obj = [[t('obj_lesson'), td.some((x) => x.lesson)], [t('obj_cog'), td.some((x) => D.COGNITIVE.includes(x.ex))], [t('obj_voice'), td.some((x) => x.ex === 'voicelab' || x.ex === 'shadow')]];
    const pend = A.S.evo.proposals.filter((p) => p.status === 'new' || p.status === 'tested').length, conns = Object.values(A.S.net.enabled).filter(Boolean).length;
    const lastR = A.S.reports[A.S.reports.length - 1], aiOn = !!A.provider('coaching');
    box.append(h('p', { class: 'greet' }, A.S.name ? t('greet_name', A.S.name) : t('greet')),
      h('button', { class: 'btn gold wide lt-cta', onclick: () => A.go('tutor') }, '🎧 ' + t('lt_cta')),
      h('div', { class: 'tiles' },
        A.brainSummary ? card(t('bn_tile'), (() => { const p = A.brainSummary().plan[0]; return h('p', {}, '🧠 ' + t('bk_' + p.kingdom) + ' — ' + t('bp_' + p.reason, p.avg, '–')); })(), h('button', { class: 'btn small', onclick: () => A.go('brain') }, t('s_brain'))) : null,
        card(t('s_kingdoms'), h('p', { class: 'small' }, A.S.realm && A.S.realm.game && !A.S.realm.game.over ? t('kg_tile_on', A.S.realm.game.turn) : t('kg_tile')), h('button', { class: 'btn small', onclick: () => A.go('kingdoms') }, '♛ ' + t('kg_play'))),
        card(t('mission'), h('p', {}, nl ? A.ltitle(nl) : t('mission_free')), h('button', { class: 'btn gold', onclick: () => { if (nl) A.pendingLesson = nl.id; A.go('academy'); } }, t('begin'))),
        card(t('objectives'), ...obj.map(([k, ok]) => h('div', { class: ok ? 'good' : 'muted' }, (ok ? '✓ ' : '○ ') + k))),
        card(t('reviews_due'), (() => { const due = A.dueLessons(); return due.length ? h('div', {}, ...due.slice(0, 4).map((l) => h('button', { class: 'btn small block', onclick: () => { A.pendingLesson = l.id; A.go('academy'); } }, A.ltitle(l)))) : h('p', { class: 'muted' }, t('reviews_none')); })()),
        card(t('ai_status'), h('p', {}, aiOn ? t('ai_online') : t('ai_local')), h('p', { class: 'muted small' }, t('ai_status_note'))),
        card(t('s_evolution'), kv(t('version'), A.version()), kv(t('pending'), pend), kv(t('evo_discovery'), A.S.evo.autoDiscovery ? t('on') : t('off'))),
        card(t('research_activity'), h('p', {}, lastR ? lastR.q + ' · ' + A.fmt(lastR.ts) : t('none')), kv(t('reports'), A.S.reports.length)),
        card(t('sensors'), kv(t('supported'), capN + ' / ' + capT), h('button', { class: 'btn small', onclick: () => A.go('hardware') }, t('s_hardware'))),
        card(t('services'), kv(t('connectors'), conns), kv(t('providers'), A.S.providers.length)),
        card(t('security_status'), h('p', { class: 'good' }, t('sec_ok')), h('p', { class: 'muted small' }, window.isSecureContext ? t('sec_ctx_ok') : t('sec_ctx_bad'))),
        card(t('system_version'), h('p', {}, 'v' + A.version() + ' · ' + t('stable')))),
      card(t('command_line'), h('div', { class: 'chat', id: 'chat', 'aria-live': 'polite' }, A.chat.map((m) => h('div', { class: 'msg ' + m.r }, m.text))),
        h('div', { class: 'row' }, h('input', { class: 'inp', id: 'ask', placeholder: t('ask_ph'), dir: 'auto', onkeydown: (e) => { if (e.key === 'Enter') send(); } }), h('button', { class: 'btn gold', onclick: send }, t('send')), h('button', { class: 'btn', 'aria-label': t('mic_cmd'), onclick: dictate }, '🎙')),
        h('label', { class: 'chk' }, h('input', Object.assign({ type: 'checkbox', onchange: (e) => { A.S.prefs.speak = e.target.checked; A.save(); } }, A.S.prefs.speak ? { checked: 'checked' } : {})), h('span', {}, t('speak_replies')))));
    async function send() {
      const inp = document.getElementById('ask'), q = inp.value.trim(); if (!q) return; inp.value = ''; A.chat.push({ r: 'u', text: q }); push();
      const r = await masterReply(q); A.chat.push({ r: 'm', text: r }); push(); if (A.S.prefs.speak) A.speak(r);
    }
    function push() { const c = document.getElementById('chat'); if (!c) return; c.replaceChildren(...A.chat.map((m) => h('div', { class: 'msg ' + m.r }, m.text))); c.scrollTop = c.scrollHeight; }
    function dictate() {
      const SR = A.SR(); if (!SR) return A.toast(t('vc_nosr'));
      const r = new SR(); r.lang = A.tag(); r.interimResults = false; A.rec(true, t('mic')); A.audit('mic_on', 'command');
      r.onresult = (e) => { document.getElementById('ask').value = e.results[0][0].transcript; send(); }; r.onerror = () => A.toast(t('perm_mic_denied')); r.onend = () => A.rec(false); try { r.start(); } catch (e) { A.rec(false); }
    }
  };

  /* ---- 3. Training Academy ---- */
  SC.academy = () => {
    const box = A.view('s_academy'); const pend = A.pendingLesson; A.pendingLesson = null;
    const arena = h('div', { class: 'card hidden' });
    const open = (l) => { arena.classList.remove('hidden'); A.lessonIntro(arena, l, () => { arena.classList.add('hidden'); A.go('academy'); }); arena.scrollIntoView({ behavior: 'smooth' }); };
    for (let lv = 1; lv <= 4; lv++) {
      const un = A.unlocked(lv);
      box.append(h('h3', { class: 'lvl' }, t('level', lv) + ' — ' + t('lv_' + lv), un ? '' : ' 🔒'), un ? null : h('p', { class: 'muted small' }, t('lv_locked')),
        ...D.LESSONS.filter((l) => l.level === lv).map((l) => { const b = A.best(l.id); return h('button', { class: 'lesson', disabled: un ? false : 'disabled', onclick: () => open(l) }, h('span', {}, A.ltitle(l)), h('span', { class: 'muted' }, b == null ? t('not_started') : t('best') + ' ' + b + (A.S.srs[l.id] ? (A.S.srs[l.id].due <= Date.now() ? ' · ' + t('due_now') : ' · ' + t('due_in', Math.max(1, Math.ceil((A.S.srs[l.id].due - Date.now()) / 864e5)))) : ''))); }));
    }
    box.append(arena);
    if (pend) { const l = D.LESSONS.find((x) => x.id === pend); if (l && A.unlocked(l.level)) open(l); }
  };

  /* ---- 4. Camera lab ---- */
  SC.camera = () => { const box = A.view('s_camera'); A.labs.camera(box); };

  /* ---- 5. Voice laboratory ---- */
  SC.voice = () => {
    const box = A.view('s_voice'); const lab = h('div', { class: 'card' }); box.append(lab); A.runEx(lab, 'voicelab', {}, null, () => A.go('voice'));
    const sh = card(t('voice_learning')); box.append(sh); A.labs.shadow(sh);
    const rec = A.S.history.filter((x) => x.skill === 'voice').slice(-8).reverse();
    box.append(card(t('recent'), rec.length ? h('ul', {}, rec.map((x) => h('li', {}, A.fmt(x.ts) + ' · ' + t('ex_' + x.ex) + ' · ' + x.score))) : h('p', { class: 'muted' }, t('none'))));
  };

  /* ---- 6. Human Observation Lab ---- */
  SC.observe = () => {
    const box = A.view('s_observe'); box.append(card(null, h('p', {}, t('obs_intro')), h('p', { class: 'warn' }, t('obs_never'))));
    const lab = h('div', { class: 'card' }); box.append(lab);
    box.append(h('div', { class: 'row wrap' }, h('button', { class: 'btn', onclick: () => A.runEx(lab, 'observe', { n: 4 }, null, () => A.go('observe')) }, t('obs_basic')), h('button', { class: 'btn gold', onclick: () => A.runEx(lab, 'observe', { n: 6 }, null, () => A.go('observe')) }, t('obs_full')), h('button', { class: 'btn', onclick: () => A.go('camera') }, t('s_camera'))));
  };

  /* ---- 7. Cognitive training ---- */
  SC.cognitive = () => {
    const box = A.view('s_cognitive'); const lab = h('div', { class: 'card hidden' });
    box.append(h('div', { class: 'tiles' }, D.COGNITIVE.map((ex) => { const d = A.diffFor(ex, 0); return h('button', { class: 'lesson col', onclick: () => { lab.classList.remove('hidden'); A.runEx(lab, ex, {}, null, () => { lab.classList.add('hidden'); A.go('cognitive'); }); lab.scrollIntoView({ behavior: 'smooth' }); } }, h('b', {}, t('ex_' + ex)), h('span', { class: 'muted small' }, t('sk_' + D.SKILL_OF[ex]) + ' · ' + t('difficulty') + ' ' + d + '/5')); })), lab);
  };

  /* ---- 8. Strategic simulation ---- */
  SC.strategy = () => {
    const box = A.view('s_strategy'); const lab = h('div', { class: 'card' }); box.append(h('button', { class: 'btn gold wide', onclick: () => A.go('kingdoms') }, '♛ ' + t('kg_play')), card(null, h('p', {}, t('st_intro'))), lab); A.runEx(lab, 'strategy', {}, null, () => A.go('strategy'));
  };

  /* ---- 9. Research intelligence ---- */
  const strip = (s) => new DOMParser().parseFromString(String(s), 'text/html').body.textContent;
  const CONN = {
    openalex: { name: 'OpenAlex', cls: 'scholarly', url: (q) => 'https://api.openalex.org/works?search=' + encodeURIComponent(q) + '&per_page=5&select=id,title,publication_year,cited_by_count,type,doi', parse: (j) => (j.results || []).map((r) => ({ title: r.title || '(untitled)', year: r.publication_year, url: r.doi || r.id, meta: t('rs_cites', r.cited_by_count || 0) + (r.type ? ' · ' + r.type : '') })) },
    wikipedia: { name: 'Wikipedia', cls: 'encyclopedic', url: (q) => 'https://' + A.S.lang + '.wikipedia.org/w/api.php?action=query&list=search&srsearch=' + encodeURIComponent(q) + '&srlimit=5&format=json&origin=*', parse: (j) => ((j.query && j.query.search) || []).map((r) => ({ title: r.title, year: null, url: 'https://' + A.S.lang + '.wikipedia.org/?curid=' + r.pageid, meta: strip(r.snippet).slice(0, 140) })) },
    huggingface: { name: 'Hugging Face', cls: 'community', url: (q) => 'https://huggingface.co/api/models?search=' + encodeURIComponent(q) + '&limit=5&sort=downloads&direction=-1', parse: (j) => (Array.isArray(j) ? j : []).map((r) => ({ title: r.id, year: r.createdAt ? new Date(r.createdAt).getFullYear() : null, url: 'https://huggingface.co/' + r.id, meta: t('rs_dl', r.downloads || 0) + (r.pipeline_tag ? ' · ' + r.pipeline_tag : '') })) },
  };
  A.research = async (q, ids) => {
    const items = [], errs = [];
    await Promise.all(ids.map(async (id) => {
      try { const r = await A.netFetch(id, CONN[id].url(q)); const j = await r.json(); CONN[id].parse(j).forEach((x) => items.push(Object.assign({ source: CONN[id].name, cls: CONN[id].cls }, x))); }
      catch (e) { errs.push(CONN[id].name + ': ' + e.message); }
    }));
    A.S.net.searches.push({ ts: Date.now(), q, n: items.length }); A.S.net.searches = A.S.net.searches.slice(-50); A.save();
    return { items, errs };
  };
  SC.research = () => {
    const box = A.view('s_research'); const q = h('input', { class: 'inp', placeholder: t('rs_ph'), dir: 'auto' }), out = h('div'); const chosen = {};
    const chips = Object.keys(CONN).map((id) => { chosen[id] = !!A.S.net.enabled[id]; return h('label', { class: 'chk' }, h('input', Object.assign({ type: 'checkbox', onchange: (e) => { chosen[id] = e.target.checked; } }, chosen[id] ? { checked: 'checked' } : {})), h('span', {}, CONN[id].name + ' · ' + t('rel_' + CONN[id].cls))); });
    box.append(card(null, h('p', { class: 'muted small' }, t('rs_policy')), q, h('div', { class: 'row wrap' }, chips), h('button', { class: 'btn gold', onclick: go }, t('search'))), out);
    const reports = h('div'); box.append(card(t('reports'), reports)); drawReports();
    async function go() {
      const query = q.value.trim(); if (!query) return; out.replaceChildren(h('p', {}, t('loading')));
      const ids = Object.keys(chosen).filter((k) => chosen[k]); if (!ids.length) { out.replaceChildren(h('p', { class: 'warn' }, t('rs_none_sel'))); return; }
      const { items, errs } = await A.research(query, ids), yr = new Date().getFullYear();
      out.replaceChildren(card(t('rs_results'), errs.length ? h('p', { class: 'warn small' }, errs.join(' | ')) : null, items.length ? h('ul', { class: 'src' }, items.map((x) => h('li', {}, A.link(x.url, x.title), h('div', { class: 'muted small' }, x.source + ' · ' + t('rel_' + x.cls) + (x.year ? ' · ' + x.year : '') + (x.meta ? ' · ' + x.meta : '')), h('div', { class: 'small' }, h('span', { class: 'bdg partial' }, t('rs_unverified')), x.year && yr - x.year > (x.cls === 'community' ? 3 : 5) ? h('span', { class: 'bdg no' }, t('rs_old')) : null)))) : h('p', { class: 'muted' }, t('rs_empty')), h('p', { class: 'muted small' }, t('rs_status_note')),
        h('div', { class: 'row wrap' }, h('button', { class: 'btn gold', onclick: () => { const rep = { id: Date.now(), ts: Date.now(), q: query, items: items.map((x) => ({ source: x.source, cls: x.cls, title: x.title, url: x.url, year: x.year })), status: 'unverified' }; A.S.reports.push(rep); A.save(); if (A.sendHooks) A.sendHooks('report', rep); A.toast(t('saved')); drawReports(); } }, t('rs_save')), A.provider('summarization') ? h('button', { class: 'btn', onclick: () => summarize(query, items) }, t('rs_summarize')) : null, A.provider('research') ? h('button', { class: 'btn', onclick: () => evaluate(query, items) }, t('rs_evaluate')) : null)));
    }
    async function summarize(query, items) {
      try { const r = await A.aiCall('summarization', [{ role: 'system', content: 'Summarize the following search results in ' + { ar: 'Arabic', en: 'English', fr: 'French' }[A.S.lang] + '. Distinguish facts from hypotheses. Do not invent sources.' }, { role: 'user', content: query + '\n' + items.map((x) => '- ' + x.title + ' (' + x.source + ', ' + (x.year || '?') + ')').join('\n') }]); out.append(card(t('rs_ai_summary'), h('p', {}, r), h('p', { class: 'muted small' }, t('rs_ai_note')))); } catch (e) { A.toast(e.message); }
    }
    async function evaluate(query, items) {
      try { const r = await A.aiCall('research', [{ role: 'system', content: 'You evaluate evidence quality. For each listed item give: source type, likely reliability (high/medium/low) with one-line reason, and whether it is likely outdated. Then state which claims would still need verification in the primary source. Reply in ' + { ar: 'Arabic', en: 'English', fr: 'French' }[A.S.lang] + '. Do not invent sources or results.' }, { role: 'user', content: query + '\n' + items.map((x, i) => (i + 1) + '. ' + x.title + ' | ' + x.source + ' (' + x.cls + ') | ' + (x.year || '?') + ' | ' + (x.meta || '')).join('\n') }]); out.append(card(t('rs_evaluate'), h('p', { dir: 'auto', style: 'white-space:pre-wrap' }, r), h('p', { class: 'muted small' }, t('rs_ai_note')))); } catch (e) { A.toast(e.message); }
    }
    function drawReports() {
      reports.replaceChildren(...(A.S.reports.length ? A.S.reports.slice().reverse().map((r) => h('details', {}, h('summary', {}, r.q + ' · ' + A.fmt(r.ts)), h('ul', { class: 'src' }, r.items.map((x) => h('li', {}, A.link(x.url, x.title), h('span', { class: 'muted small' }, ' ' + x.source + (x.year ? ' · ' + x.year : ''))))), h('div', { class: 'row' }, h('button', { class: 'btn small', onclick: () => A.download('report-' + r.id + '.json', r) }, t('export')), h('button', { class: 'btn small danger', onclick: () => { A.S.reports = A.S.reports.filter((y) => y.id !== r.id); A.save(); drawReports(); } }, t('delete'))))) : [h('p', { class: 'muted' }, t('none'))]));
    }
  };

  /* ---- 10. Evolution engine ---- */
  const hash = (s) => { let x = 5381; for (let i = 0; i < s.length; i++) x = ((x << 5) + x + s.charCodeAt(i)) | 0; return (x >>> 0).toString(36); };
  A.selfAudit = () => {
    const E = A.S.evo, made = []; const add = (p) => { if (!E.proposals.find((x) => x.id === p.id)) { E.proposals.push(Object.assign({ status: 'new', ts: Date.now(), test: null }, p)); made.push(p.id); } };
    const H = A.S.history;
    if (!A.S.flags.adaptive2 && H.length >= 5) add({ id: 'adaptive2', kind: 'flag', patch: { flags: { adaptive2: true } } });
    if (!A.S.flags.strictFillers && H.filter((x) => x.ex === 'voicelab' && x.mistakes.some((m) => m.k === 'fillers')).length >= 1) add({ id: 'strictFillers', kind: 'flag', patch: { flags: { strictFillers: true } } });
    if (!A.S.flags.spacedReview && H.length >= 3) add({ id: 'spacedReview', kind: 'flag', patch: { flags: { spacedReview: true } } });
    if (!A.S.flags.brainDifficulty && A.S.brain && Object.values(A.S.brain.k).some((x) => x.n >= 8)) add({ id: 'brainDifficulty', kind: 'flag', patch: { flags: { brainDifficulty: true } } });
    if (!('FaceDetector' in window)) add({ id: 'landmarks', kind: 'manual' });
    if (!A.SR()) add({ id: 'nativeasr', kind: 'manual' });
    if (A.S.errors.length) add({ id: 'bugs', kind: 'manual' });
    A.S.evo.lastAudit = Date.now(); A.save(); return made;
  };
  A.discover = async () => {
    const found = [];
    const jobs = [['huggingface', 'arabic speech recognition'], ['openalex', 'adaptive cognitive training']];
    for (const [id, q] of jobs) {
      try { const r = await A.netFetch(id, CONN[id].url(q)); const items = CONN[id].parse(await r.json()); if (items[0]) { const pid = 'r_' + hash(items[0].title); if (!A.S.evo.proposals.find((x) => x.id === pid)) { A.S.evo.proposals.push({ id: pid, kind: 'research', title: items[0].title, why: CONN[id].name + ' · ' + q, url: items[0].url, status: 'new', ts: Date.now(), test: null }); found.push(pid); } } }
      catch (e) { /* connector disabled or offline: skip silently, logged by gateway */ }
    }
    A.S.evo.lastDiscovery = Date.now(); A.save(); return found;
  };
  A.autoDiscovery = () => {
    const E = A.S.evo; if (!navigator.onLine) return;
    if (E.autoDiscovery && Date.now() - E.lastDiscovery > 864e5) A.discover().then(() => { A.selfAudit(); if (E.autoExperiment) runAllTests(); });
  };
  function runAllTests() { A.S.evo.proposals.filter((p) => p.status === 'new' && p.kind === 'flag').forEach((p) => { p.test = BG.sandbox(A.S, p); p.status = 'tested'; }); A.save(); }
  async function applyProposal(p) {
    if (p.kind !== 'flag' || !p.test || !p.test.pass) return A.toast(t('evo_need_test'));
    if (!(await A.confirm(t('evo_confirm', pTitle(p), JSON.stringify(p.patch))))) return;
    const before = BG.clone(A.S.flags);
    try {
      BG.applyPatch(A.S, p.patch); const hc = BG.healthCheck(A.S); if (!hc.ok) throw new Error(hc.problems.join(','));
      const ver = BG.nextVersion(A.version()); A.S.evo.versions.push({ ver, ts: Date.now(), proposal: p.id, note: pTitle(p), config: { flags: BG.clone(A.S.flags) } }); p.status = 'applied'; A.audit('evo_apply', p.id + ' → ' + ver); A.toast(t('evo_applied', ver));
    } catch (e) { A.S.flags = before; p.status = 'failed'; p.error = e.message; A.audit('evo_fail', p.id); A.toast(t('evo_rolled_back')); }
    A.save(); A.render();
  }
  async function rollback(v) {
    if (!(await A.confirm(t('evo_rb_confirm', v.ver)))) return;
    A.S.flags = BG.clone(v.config.flags); const ver = BG.nextVersion(A.version()); A.S.evo.versions.push({ ver, ts: Date.now(), proposal: null, note: t('evo_rb_note', v.ver), config: { flags: BG.clone(A.S.flags) } }); A.audit('evo_rollback', v.ver + ' → ' + ver); A.save(); A.render();
  }
  const pTitle = (p) => (p.title ? p.title : t('prop_' + p.id));
  SC.evolution = () => {
    const box = A.view('s_evolution'), E = A.S.evo;
    const tog = (key, label) => h('label', { class: 'chk' }, h('input', Object.assign({ type: 'checkbox', onchange: (e) => { E[key] = e.target.checked; A.audit('evo_mode', key + '=' + e.target.checked); A.save(); } }, E[key] ? { checked: 'checked' } : {})), h('span', {}, label));
    box.append(card(t('evo_modes'), tog('autoDiscovery', t('mode_discovery')), tog('autoExperiment', t('mode_experiment')), h('label', { class: 'chk' }, h('input', { type: 'checkbox', checked: 'checked', disabled: 'disabled' }), h('span', {}, t('mode_approval'))), h('p', { class: 'muted small' }, t('evo_policy'))));
    const list = h('div'); const actions = h('div', { class: 'row wrap' }, h('button', { class: 'btn gold', onclick: () => { const m = A.selfAudit(); if (E.autoExperiment) runAllTests(); A.toast(t('evo_audit_done', m.length)); A.render(); } }, t('evo_audit')), h('button', { class: 'btn', onclick: async (e) => { e.target.disabled = true; const f = await A.discover(); A.selfAudit(); if (E.autoExperiment) runAllTests(); A.toast(t('evo_disc_done', f.length)); A.render(); } }, t('evo_discover')), h('button', { class: 'btn', onclick: () => { runAllTests(); A.render(); } }, t('evo_test_all')), A.provider('code') && A.S.errors.length ? h('button', { class: 'btn', onclick: async (e) => {
      e.target.disabled = true;
      try { const r = await A.aiCall('code', [{ role: 'system', content: 'You review runtime errors from a static vanilla-JS PWA (files: ui.js, screens.js, labs.js, exercises.js, vision.js, companion.js, core.js). Suggest likely causes and fixes as a short list. Do not output secrets. Reply in ' + { ar: 'Arabic', en: 'English', fr: 'French' }[A.S.lang] + '.' }, { role: 'user', content: JSON.stringify(A.S.errors.slice(-15)) }]);
        const pid = 'ai_' + Date.now().toString(36); E.proposals.push({ id: pid, kind: 'manual', title: t('evo_ai_title'), why: String(r || '').slice(0, 1500), status: 'new', ts: Date.now(), test: null }); A.save(); A.render(); }
      catch (x) { A.toast(x.message); e.target.disabled = false; }
    } }, t('evo_ai_errors')) : null);
    box.append(card(t('evo_proposals'), actions, list));
    const ps = E.proposals.slice().reverse(); list.append(...(ps.length ? ps.map((p) => h('div', { class: 'prop' }, h('b', {}, pTitle(p)), h('div', { class: 'muted small', dir: 'auto', style: 'white-space:pre-wrap' }, p.why || t('propd_' + p.id)), h('div', {}, h('span', { class: 'bdg ' + (p.status === 'applied' ? 'ok' : p.status === 'failed' || p.status === 'rejected' ? 'no' : 'partial') }, t('ps_' + p.status)), ' ', h('span', { class: 'bdg' }, t('pk_' + p.kind))),
      p.test ? h('div', { class: 'small' }, p.test.checks.map((c) => h('div', { class: c.ok ? 'good' : 'warn' }, (c.ok ? '✓ ' : '✗ ') + t('chk_' + c.k) + (c.note ? ' (' + c.note + ')' : ''))), h('div', { class: 'muted' }, t('evo_compare', p.test.baseline.meanDifficulty == null ? '–' : p.test.baseline.meanDifficulty.toFixed(2), p.test.candidate.meanDifficulty == null ? '–' : p.test.candidate.meanDifficulty.toFixed(2), p.test.samples))) : null,
      p.url ? h('div', { class: 'small' }, A.link(p.url, t('rs_open'))) : null,
      h('div', { class: 'row wrap' }, p.kind === 'flag' && (p.status === 'new' || p.status === 'tested') ? h('button', { class: 'btn small', onclick: () => { p.test = BG.sandbox(A.S, p); p.status = 'tested'; A.save(); A.render(); } }, t('evo_test')) : null, p.kind === 'flag' && p.status === 'tested' && p.test.pass ? h('button', { class: 'btn small gold', onclick: () => applyProposal(p) }, t('evo_approve')) : null, p.status === 'new' || p.status === 'tested' ? h('button', { class: 'btn small', onclick: () => { p.status = p.kind === 'flag' ? 'rejected' : 'noted'; A.audit('evo_' + p.status, p.id); A.save(); A.render(); } }, t(p.kind === 'flag' ? 'evo_reject' : 'evo_note')) : null))) : [h('p', { class: 'muted' }, t('none'))]));
    box.append(card(t('evo_versions'), h('ul', {}, E.versions.slice().reverse().map((v, i) => h('li', {}, 'v' + v.ver + ' · ' + A.fmt(v.ts) + ' · ' + v.note + ' · ' + Object.entries(v.config.flags).filter(([, x]) => x).map(([k]) => k).join(',') + ' ', i > 0 ? h('button', { class: 'btn small', onclick: () => rollback(v) }, t('evo_rollback')) : h('span', { class: 'bdg ok' }, t('current'))))), h('p', { class: 'muted small' }, t('evo_scope'))));
    const rank = (r) => r.sc.use * 0.35 + r.sc.feas * 0.25 + r.sc.safe * 0.25 + r.sc.perf * 0.15;
    box.append(card(t('roadmap'), h('p', { class: 'muted small' }, t('rm_note')), ...D.ROADMAP.slice().sort((a, b) => rank(b) - rank(a)).map((r, i) => h('details', {}, h('summary', {}, '#' + (i + 1) + ' ' + r.n[A.S.lang] + ' · ' + rank(r).toFixed(2) + ' ', h('span', { class: 'bdg ' + (r.status === 'done' ? 'ok' : r.status === 'partial' ? 'partial' : 'no') }, t('rm_' + (r.status || 'todo')))),
      h('div', { class: 'small', dir: 'ltr' }, kv('Hardware', r.hw), kv('APIs', r.api), kv('Models', r.models), kv('Complexity', r.cx), kv('Cost', r.cost), kv('Privacy', r.priv), kv('Benefit', r.benefit), kv('Test plan', r.test), kv('Scores (use/feas/safe/perf)', [r.sc.use, r.sc.feas, r.sc.safe, r.sc.perf].join(' / ')))))));
  };

  /* ---- 11. Performance analytics ---- */
  const spark = (vals) => {
    const w = 300, hgt = 80, svg = A.svg('svg', { viewBox: '0 0 ' + w + ' ' + hgt, class: 'spark', role: 'img', 'aria-label': t('weekly') }); if (!vals.length) return svg;
    const pts = vals.map((v, i) => [vals.length === 1 ? w / 2 : 10 + i * (w - 20) / (vals.length - 1), v == null ? null : hgt - 8 - (v / 100) * (hgt - 16)]).filter((p) => p[1] != null);
    if (pts.length > 1) svg.append(A.svg('polyline', { points: pts.map((p) => p.join(',')).join(' '), fill: 'none', stroke: '#c9a24b', 'stroke-width': 2 }));
    pts.forEach((p) => svg.append(A.svg('circle', { cx: p[0], cy: p[1], r: 3.5, fill: '#f2ead8' }))); return svg;
  };
  SC.analytics = () => {
    const box = A.view('s_analytics'), H = A.S.history, now = Date.now(), day = 864e5;
    const days = [...Array(7)].map((_, i) => { const d = A.fmtDay(now - (6 - i) * day), l = H.filter((x) => A.fmtDay(x.ts) === d); return { d, avg: l.length ? Math.round(BG.mean(l.map((x) => x.score))) : null, n: l.length }; });
    const trainDays = new Set(H.filter((x) => now - x.ts < 14 * day).map((x) => A.fmtDay(x.ts))).size; let streak = 0; for (let i = 0; i < 365; i++) { if (H.some((x) => A.fmtDay(x.ts) === A.fmtDay(now - i * day))) streak++; else if (i > 0) break; else break; }
    const st = A.skillStats(), w = A.weakest();
    const curve = H.slice(-20).map((x) => x.score);
    const ms = [[t('ms_first'), H.length >= 1], [t('ms_ten'), H.length >= 10], [t('ms_90'), H.some((x) => x.score >= 90)], [t('ms_l2'), A.unlocked(2)], [t('ms_l3'), A.unlocked(3)], [t('ms_l4'), A.unlocked(4)], [t('ms_streak'), streak >= 7]];
    box.append(card(t('daily'), kv(t('today'), (days[6].avg == null ? '–' : days[6].avg) + ' · ' + days[6].n + ' ' + t('sessions'))),
      card(t('weekly'), spark(days.map((x) => x.avg)), h('div', { class: 'muted small' }, days.map((x) => x.d.slice(5) + ':' + (x.avg == null ? '–' : x.avg)).join('  '))),
      card(t('consistency'), kv(t('days14'), trainDays + ' / 14 (' + Math.round(trainDays / 14 * 100) + '%)'), kv(t('streak'), streak)),
      card(t('curve'), spark(curve), h('p', { class: 'muted small' }, t('last_n', curve.length))),
      card(t('skills'), h('table', { class: 'tbl' }, h('tbody', {}, st.map((s) => h('tr', {}, h('td', {}, t('sk_' + s.skill)), h('td', {}, s.n ? s.avg : '–'), h('td', { class: s.trend > 0 ? 'good' : s.trend < 0 ? 'warn' : 'muted' }, s.n ? (s.trend > 0 ? '▲' : s.trend < 0 ? '▼' : '■') + ' ' + Math.abs(s.trend) : ''), h('td', { class: 'muted small' }, s.n + '×')))))),
      card(t('weakness'), w ? h('p', {}, t('weak_is', t('sk_' + w.skill), w.avg)) : h('p', { class: 'muted' }, t('none')), w ? h('button', { class: 'btn small', onclick: () => A.go('cognitive') }, t('s_cognitive')) : null),
      card(t('milestones'), ...ms.map(([k, ok]) => h('div', { class: ok ? 'good' : 'muted' }, (ok ? '✓ ' : '○ ') + k))),
      card(t('scoring'), h('p', { class: 'muted small' }, t('scoring_note')), h('p', { class: 'warn small' }, t('not_diagnosis'))));
  };

  /* ---- 12. Device hardware diagnostics ---- */
  SC.hardware = () => {
    const box = A.view('s_hardware'); A.labs.hardware(box);
    const lab = h('div', { class: 'card' }); box.append(card(t('bal_title'), h('p', { class: 'muted small' }, t('bal_note')), h('button', { class: 'btn', onclick: () => A.runEx(lab, 'balance', {}, null, () => A.go('hardware')) }, t('begin'))), lab);
  };

  /* ---- 13. Network & AI connections ---- */
  SC.network = () => {
    const box = A.view('s_network'), N = A.S.net; const online = h('b', { class: navigator.onLine ? 'good' : 'warn' }, navigator.onLine ? t('online') : t('offline'));
    box.append(card(t('net_status'), h('p', {}, online), h('p', { class: 'muted small' }, t('net_policy')), h('button', { class: 'btn danger', onclick: async () => { if (await A.confirm(t('net_disc_all_q'))) { Object.keys(N.enabled).forEach((k) => (N.enabled[k] = false)); A.keys = {}; A.audit('net_disconnect_all'); A.save(); A.render(); } } }, t('net_disc_all'))));
    box.append(card(t('connectors'), h('table', { class: 'tbl' }, h('tbody', {}, Object.keys(N.enabled).map((id) => { const u = N.usage[id] && N.usage[id].day === A.fmtDay(Date.now()) ? N.usage[id].n : 0; return h('tr', {}, h('td', {}, id === 'ai' ? t('net_ai') : id === 'models' ? t('net_models_conn') : id === 'webhooks' ? t('hk_title') : CONN[id].name), h('td', {}, u + ' / ', h('input', { class: 'inp tiny', type: 'number', min: 0, max: 1000, value: N.limits[id], dir: 'ltr', 'aria-label': t('net_limit'), onchange: (e) => { N.limits[id] = Math.max(0, +e.target.value | 0); A.save(); } })), h('td', {}, h('button', { class: 'btn small' + (N.enabled[id] ? ' gold' : ''), onclick: () => { N.enabled[id] = !N.enabled[id]; A.audit('net_toggle', id + '=' + N.enabled[id]); A.save(); A.render(); } }, N.enabled[id] ? t('connected') : t('disconnected')))); }))), h('p', { class: 'muted small' }, t('net_perm'))));
    // providers
    const f = { kind: h('select', { class: 'inp', 'aria-label': t('pk2_label') }, ['chat', 'gemini-live', 'openai-realtime'].map((k) => h('option', { value: k }, t('pk2_' + k)))), name: h('input', { class: 'inp', placeholder: t('net_name') }), url: h('input', { class: 'inp', placeholder: 'https://api.example.com/v1', dir: 'ltr' }), model: h('input', { class: 'inp', placeholder: t('net_model'), dir: 'ltr' }), voice: h('input', { class: 'inp', placeholder: t('net_voice'), dir: 'ltr' }), key: h('input', { class: 'inp', type: 'password', placeholder: t('net_key'), autocomplete: 'off', dir: 'ltr' }), pass: h('input', { class: 'inp', type: 'password', placeholder: t('net_pass_new'), autocomplete: 'new-password', dir: 'ltr' }), consent: h('input', { type: 'checkbox' }) };
    const PRESETS = [
      { id: 'gemini-live', kind: 'gemini-live', name: 'Gemini Live', url: '', model: 'gemini-4-live', voice: 'Charon', role: 'live', keyUrl: 'https://aistudio.google.com/apikey' },
      { id: 'openai-rt', kind: 'openai-realtime', name: 'OpenAI Realtime', url: 'https://api.openai.com/v1', model: 'gpt-realtime-2.1', voice: 'marin', role: 'live', keyUrl: 'https://platform.openai.com/api-keys' },
      { id: 'gemini-chat', kind: 'chat', name: 'Gemini (chat)', url: 'https://generativelanguage.googleapis.com/v1beta/openai', model: 'gemini-2.5-flash', voice: '', role: 'coaching', keyUrl: 'https://aistudio.google.com/apikey' },
      { id: 'openai-chat', kind: 'chat', name: 'OpenAI (chat)', url: 'https://api.openai.com/v1', model: 'gpt-4.1-mini', voice: '', role: 'coaching', keyUrl: 'https://platform.openai.com/api-keys' },
      { id: 'openrouter', kind: 'chat', name: 'OpenRouter', url: 'https://openrouter.ai/api/v1', model: 'openrouter/auto', voice: '', role: 'coaching', keyUrl: 'https://openrouter.ai/keys' },
    ];
    let preset = null; const keyLink = h('p', { class: 'small' });
    const syncKind = () => { const k = f.kind.value; f.url.classList.toggle('hidden', k === 'gemini-live'); f.voice.classList.toggle('hidden', k === 'chat'); };
    f.kind.onchange = syncKind; syncKind();
    const presetRow = h('div', { class: 'row wrap' }, PRESETS.map((x) => h('button', { class: 'btn small', onclick: () => { preset = x; f.kind.value = x.kind; f.name.value = x.name; f.url.value = x.url; f.model.value = x.model; f.voice.value = x.voice; syncKind(); keyLink.replaceChildren(t('net_getkey') + ' ', A.link(x.keyUrl, x.keyUrl)); f.key.focus(); } }, x.name)));
    const plist = h('div'); const drawP = () => plist.replaceChildren(...(A.S.providers.length ? A.S.providers.map((p) => h('div', { class: 'prop' }, h('b', {}, p.name), h('div', { class: 'muted small', dir: 'ltr' }, t('pk2_' + (p.kind || 'chat')) + ' · ' + (p.kind === 'gemini-live' ? 'generativelanguage.googleapis.com' : p.baseUrl) + ' · ' + p.model + (p.voice ? ' · ' + p.voice : '')), h('div', { class: 'small' }, A.keys[p.id] ? t('net_unlocked') : t('net_locked')), h('div', { class: 'row wrap' }, h('button', { class: 'btn small', onclick: async () => { try { await A.unlock(p); drawP(); } catch (e) { A.toast(e.message); } } }, t('net_unlock')), (!p.kind || p.kind === 'chat') ? h('button', { class: 'btn small', onclick: () => discover(p) }, t('net_discover')) : null, h('button', { class: 'btn small danger', onclick: async () => { if (await A.confirm(t('delete') + '?')) { A.S.providers = A.S.providers.filter((x) => x.id !== p.id); Object.keys(A.S.roles).forEach((r) => { if (A.S.roles[r] === p.id) delete A.S.roles[r]; }); delete A.keys[p.id]; A.audit('provider_delete', p.name); A.save(); A.render(); } } }, t('delete'))))) : [h('p', { class: 'muted' }, t('none'))]));
    drawP();
    async function discover(p) { try { const key = await A.unlock(p); const r = await A.netFetch('ai', p.baseUrl.replace(/\/$/, '') + '/models', { headers: { Authorization: 'Bearer ' + key } }); const j = await r.json(); const ids = ((j.data || j.models || []).map((m) => m.id || m.name)).slice(0, 30); const ov = h('div', { class: 'overlay' }, h('div', { class: 'dlg' }, h('h3', {}, t('net_models')), h('div', { class: 'row wrap' }, ids.map((id) => h('button', { class: 'btn small', dir: 'ltr', onclick: () => { p.model = id; A.save(); ov.remove(); A.render(); } }, id))), h('button', { class: 'btn', onclick: () => ov.remove() }, t('cancel')))); document.body.append(ov); } catch (e) { A.toast(e.message); } }
    box.append(card(t('net_providers'), h('p', { class: 'muted small' }, t('net_prov_note')), plist, h('h4', {}, t('net_add')), h('p', { class: 'muted small' }, t('net_presets')), presetRow, keyLink, h('label', {}, t('pk2_label')), f.kind, f.name, f.url, f.model, f.voice, f.key, f.pass, h('label', { class: 'chk' }, f.consent, h('span', {}, t('net_consent'))),
      h('button', { class: 'btn gold', onclick: async () => {
        const kind = f.kind.value, url = kind === 'gemini-live' ? 'https://generativelanguage.googleapis.com' : f.url.value.trim();
        if (!/^https:\/\/[^\s]+$/.test(url)) return A.toast(t('err_https')); if (!f.name.value.trim() || !f.model.value.trim() || !f.key.value || f.pass.value.length < 8) return A.toast(t('net_fill'));
        if (!(window.crypto && crypto.subtle)) return A.toast(t('err_crypto'));
        const enc = await BG.encryptString(f.key.value.trim(), f.pass.value); const p = { id: Date.now().toString(36), kind, name: f.name.value.trim(), baseUrl: url, model: f.model.value.trim(), voice: f.voice.value.trim(), enc, consent: f.consent.checked };
        A.S.providers.push(p);
        const role = preset && preset.kind === kind ? preset.role : kind === 'chat' ? 'coaching' : 'live';
        if (!A.S.roles[role]) A.S.roles[role] = p.id; if (kind === 'chat') ['reasoning', 'summarization', 'research', 'vision'].forEach((r) => { if (!A.S.roles[r]) A.S.roles[r] = p.id; });
        f.key.value = ''; f.pass.value = ''; A.audit('provider_add', p.name + ' (' + kind + ')'); A.save(); A.toast(t('net_added', t('role_' + role))); A.render();
      } }, t('save'))));
    const roles = ['live', 'reasoning', 'coaching', 'vision', 'speech', 'research', 'summarization', 'code'];
    box.append(card(t('net_roles'), h('p', { class: 'muted small' }, t('net_roles_note')), ...roles.map((r) => h('div', { class: 'kv' }, h('span', {}, t('role_' + r)), h('select', { class: 'inp', onchange: (e) => { if (e.target.value) A.S.roles[r] = e.target.value; else delete A.S.roles[r]; A.audit('role_set', r); A.save(); } }, h('option', { value: '' }, t('none')), A.S.providers.filter((p) => (r === 'live') === (p.kind === 'gemini-live' || p.kind === 'openai-realtime')).map((p) => h('option', Object.assign({ value: p.id }, A.S.roles[r] === p.id ? { selected: 'selected' } : {}), p.name)))))));
    const cmpOut = h('div'), cmpIn = h('input', { class: 'inp', placeholder: t('net_cmp_ph'), dir: 'auto' });
    box.append(card(t('net_compare'), cmpIn, h('button', { class: 'btn', onclick: async () => {
      const q = cmpIn.value.trim(); if (!q) return; cmpOut.replaceChildren(h('p', {}, t('loading')));
      const rows = []; for (const p of A.S.providers.filter((x) => x.consent && (!x.kind || x.kind === 'chat'))) { const t0 = performance.now(); try { const r = await A.aiWith(p, [{ role: 'user', content: q }]); rows.push(h('div', { class: 'prop' }, h('b', {}, p.name + ' · ' + p.model), h('div', { class: 'muted small' }, Math.round(performance.now() - t0) + ' ms'), h('p', {}, r))); } catch (e) { rows.push(h('div', { class: 'prop warn' }, p.name + ': ' + e.message)); } }
      cmpOut.replaceChildren(...(rows.length ? rows : [h('p', { class: 'muted' }, t('none'))]));
    } }, t('net_compare_run')), cmpOut));
    if (A.integrationsCard) box.append(A.integrationsCard(card));
    box.append(card(t('net_history'), N.searches.length ? h('ul', { class: 'small' }, N.searches.slice(-10).reverse().map((s) => h('li', {}, A.fmt(s.ts) + ' · ' + s.q + ' (' + s.n + ')'))) : h('p', { class: 'muted' }, t('none'))), card(t('net_log'), N.log.length ? h('ul', { class: 'small', dir: 'ltr' }, N.log.slice(-15).reverse().map((l) => h('li', {}, new Date(l.ts).toISOString().slice(11, 19) + ' ' + l.id + ' ' + l.host + ' → ' + l.status))) : h('p', { class: 'muted' }, t('none'))));
  };

  /* ---- 14. Security & privacy ---- */
  SC.security = () => {
    const box = A.view('s_security'); const out = h('div'); const pstate = async (n) => { try { return (await navigator.permissions.query({ name: n })).state; } catch (e) { return t('unknown'); } };
    (async () => { const c = await pstate('camera'), m = await pstate('microphone'), g = await pstate('geolocation'); out.replaceChildren(kv(t('s_camera'), c), kv(t('mic'), m), kv('GPS', g), h('p', { class: 'muted small' }, t('sec_perm_note'))); })();
    const enc = A.S.providers.length, items = [[t('sc_consent'), true], [t('sc_indicator'), true], [t('sc_nobg'), true], [t('sc_local'), true], [t('sc_keys'), enc === 0 || A.S.providers.every((p) => p.enc && p.enc.ct)], [t('sc_ctx'), window.isSecureContext], [t('sc_https'), true], [t('sc_approval'), true], [t('sc_nosecedit'), true], [t('sc_notpe'), false]];
    box.append(card(t('sec_checklist'), ...items.map(([k, ok]) => h('div', { class: ok ? 'good' : 'warn' }, (ok ? '✓ ' : '△ ') + k))), card(t('sec_perms'), out),
      card(t('sec_retention'), h('p', { class: 'muted small' }, t('sec_ret_note')), h('input', { class: 'inp tiny', type: 'number', min: 7, max: 3650, value: A.S.prefs.retentionDays, dir: 'ltr', onchange: (e) => { A.S.prefs.retentionDays = BG.clamp(+e.target.value | 0, 7, 3650); A.save(); } }), ' ' + t('days')),
      card(t('sec_audit'), A.S.audit.length ? h('ul', { class: 'small' }, A.S.audit.slice(-25).reverse().map((a) => h('li', {}, A.fmt(a.ts) + ' · ' + a.a + (a.d ? ' · ' + a.d : '')))) : h('p', { class: 'muted' }, t('none'))),
      card(t('sec_errors'), A.S.errors.length ? h('ul', { class: 'small', dir: 'ltr' }, A.S.errors.slice(-5).map((e) => h('li', {}, new Date(e.ts).toISOString().slice(0, 19) + ' ' + e.m))) : h('p', { class: 'good' }, t('none'))));
  };

  /* ---- 15. Settings & personal profile ---- */
  SC.settings = () => {
    const box = A.view('s_settings'); const P = A.S.prefs;
    const name = h('input', { class: 'inp', value: A.S.name, maxlength: 40, onchange: (e) => { A.S.name = e.target.value.trim(); A.save(); } });
    box.append(card(t('profile'), h('label', {}, t('your_name')), name, h('label', {}, t('lang')), h('div', { class: 'row wrap' }, ['ar', 'en', 'fr'].map((l) => h('button', { class: 'btn' + (A.S.lang === l ? ' gold' : ''), onclick: () => A.setLang(l) }, { ar: 'العربية', en: 'English', fr: 'Français' }[l])))));
    const vsel = (l) => { const vs = A.voicesFor(l); return h('div', { class: 'kv' }, h('span', {}, l.toUpperCase()), h('select', { class: 'inp', onchange: (e) => { P.voice[l] = e.target.value; A.save(); } }, h('option', { value: '' }, vs.length ? t('auto') : t('hw_novoice')), vs.map((v) => h('option', Object.assign({ value: v.name }, P.voice[l] === v.name ? { selected: 'selected' } : {}), v.name)))); };
    box.append(card(t('voice_settings'), ['ar', 'en', 'fr'].map(vsel), h('label', {}, t('rate') + ' ', h('b', {}, P.rate)), h('input', { type: 'range', class: 'rng', min: 0.6, max: 1.4, step: 0.1, value: P.rate, onchange: (e) => { P.rate = +e.target.value; A.save(); } }), h('label', {}, t('pitch') + ' ', h('b', {}, P.pitch)), h('input', { type: 'range', class: 'rng', min: 0.6, max: 1.4, step: 0.1, value: P.pitch, onchange: (e) => { P.pitch = +e.target.value; A.save(); } }), h('button', { class: 'btn', onclick: () => { if (!A.speak(t('voice_test'))) A.toast(t('no_tts')); } }, t('voice_try')), h('p', { class: 'muted small' }, t('voice_note'))));
    // learned preferences
    const H = A.S.history; const hrs = {}; H.forEach((x) => { const hr = new Date(x.ts).getHours(); hrs[hr] = (hrs[hr] || 0) + 1; }); const topH = Object.keys(hrs).sort((a, b) => hrs[b] - hrs[a])[0]; const ex = {}; H.forEach((x) => { ex[x.ex] = (ex[x.ex] || 0) + 1; }); const topE = Object.keys(ex).sort((a, b) => ex[b] - ex[a])[0];
    box.append(card(t('learned'), kv(t('pref_time'), topH == null ? '–' : topH + ':00'), kv(t('pref_ex'), topE ? t('ex_' + topE) : '–'), kv(t('sessions'), H.length), kv(t('completed'), D.LESSONS.filter((l) => A.best(l.id) != null).length + ' / ' + D.LESSONS.length)));
    const mem = h('div'); const drawM = () => mem.replaceChildren(...(A.S.memory.length ? A.S.memory.map((m) => h('div', { class: 'prop' }, h('div', { class: 'muted small' }, t('mk_' + m.kind) + ' · ' + A.fmt(m.ts)), h('div', { dir: 'auto' }, m.text), h('div', { class: 'row' }, h('button', { class: 'btn small', onclick: async () => { const v = await A.ask(t('edit'), 'text'); if (v) { m.text = v.slice(0, 500); m.auto = false; A.save(); drawM(); } } }, t('edit')), h('button', { class: 'btn small danger', onclick: () => { A.S.memory = A.S.memory.filter((x) => x !== m); A.save(); drawM(); } }, t('delete'))))) : [h('p', { class: 'muted' }, t('none'))]));
    drawM(); const note = h('input', { class: 'inp', placeholder: t('mem_add_ph'), dir: 'auto', maxlength: 500 });
    box.append(card(t('memory'), mem, note, h('button', { class: 'btn', onclick: () => { if (!note.value.trim()) return; A.S.memory.push({ id: Date.now(), kind: 'note', text: note.value.trim(), ts: Date.now() }); note.value = ''; A.save(); drawM(); } }, t('add'))));
    box.append(card(t('goals'), A.S.goals.length ? h('ul', {}, A.S.goals.map((g) => h('li', {}, t('sk_' + g.skill) + ' ≥ ' + g.target + ' — ' + g.text + ' ', h('button', { class: 'btn small danger', onclick: () => { A.S.goals = A.S.goals.filter((x) => x !== g); A.save(); A.render(); } }, t('delete'))))) : h('p', { class: 'muted' }, t('none'))));
    const tg = (key, label, fn) => h('label', { class: 'chk' }, h('input', Object.assign({ type: 'checkbox', onchange: (e) => { P[key] = e.target.checked; A.save(); if (fn) fn(e.target.checked); } }, P[key] ? { checked: 'checked' } : {})), h('span', {}, label));
    box.append(card(t('feel'), tg('haptics', t('haptics_on'), (v) => { if (v) A.buzz(60); })));
    if (A.companionSettings) box.append(A.companionSettings(card));
    box.append(card(t('vault'), h('p', { class: 'muted small' }, t('vault_note')), P.vault ? h('div', { class: 'row wrap' }, h('span', { class: 'bdg ok' }, t('vault_on')), h('button', { class: 'btn small', onclick: () => { A.flush().then(() => location.reload()); } }, t('vault_lock_now')), h('button', { class: 'btn small danger', onclick: async () => { if (await A.confirm(t('vault_off_q'))) { await A.disableVault(); A.render(); } } }, t('vault_disable')))
      : h('button', { class: 'btn gold', onclick: async () => {
        if (!(window.crypto && crypto.subtle)) return A.toast(t('err_crypto'));
        const a = await A.ask(t('vault_new'), 'password'); if (!a) return; if (a.length < 8) return A.toast(t('net_fill'));
        const b = await A.ask(t('vault_repeat'), 'password'); if (a !== b) return A.toast(t('vault_mismatch'));
        await A.enableVault(a); A.toast(t('vault_on')); A.render();
      } }, t('vault_enable'))));
    const file = h('input', { type: 'file', accept: 'application/json,.json', class: 'hidden', onchange: async (e) => {
      const f = e.target.files && e.target.files[0]; if (!f) return; if (f.size > 5e6) return A.toast(t('import_bad'));
      try {
        const data = JSON.parse(await f.text()); if (!data || typeof data !== 'object' || !Array.isArray(data.history)) throw new Error('shape');
        if (!(await A.confirm(t('import_q', data.history.length)))) return;
        const keep = { providers: A.S.providers, roles: A.S.roles, prefs: { vault: A.S.prefs.vault } };
        delete data.providers; delete data.roles; if (data.prefs) delete data.prefs.vault;
        const fresh = JSON.parse(JSON.stringify(A.S)); fresh.history = []; fresh.memory = []; fresh.goals = []; fresh.reports = []; fresh.srs = {};
        BG.deepMerge(fresh, data); BG.deepMerge(fresh, keep); const hc = BG.healthCheck(fresh); if (!hc.ok) throw new Error(hc.problems.join(','));
        A.S = fresh; A.audit('import', String(data.history.length)); A.save(); A.toast(t('saved')); A.setLang(A.S.lang);
      } catch (x) { A.toast(t('import_bad')); }
    } });
    box.append(card(t('data'), h('div', { class: 'row wrap' }, h('button', { class: 'btn', onclick: () => file.click() }, t('import')), file, h('button', { class: 'btn', onclick: () => { const x = BG.clone(A.S); x.providers = x.providers.map((p) => Object.assign({}, p, { enc: null })); A.download('bene-gesserit-export.json', x); A.audit('export'); } }, t('export')), h('button', { class: 'btn danger', onclick: async () => { if (await A.confirm(t('reset_q'))) { A.S.history = []; A.S.memory = []; A.S.goals = []; A.S.reports = []; A.S.brain = null; A.audit('profile_reset'); A.save(); A.render(); } } }, t('reset_profile')), h('button', { class: 'btn danger', onclick: async () => { if (await A.confirm(t('wipe_q'))) { localStorage.removeItem('bg.state.v1'); location.hash = '#welcome'; location.reload(); } } }, t('wipe_all'))), h('p', { class: 'muted small' }, t('export_note')), h('p', { class: 'muted small' }, t('design_note')), h('p', { class: 'small' }, h('a', { href: 'design/tokens.json', target: '_blank' }, 'design/tokens.json'))));
    box.append(card(t('about'), kv(t('system_version'), 'v' + A.version()), h('p', { class: 'warn small' }, t('not_diagnosis'))));
  };
})();
