/* Agents, conversations, attachments, sharing and webhook integrations. */
(function () {
  'use strict';
  const A = window.A, BG = window.BG, h = A.h, t = A.t, SC = A.screens;
  const LANG = () => ({ ar: 'Arabic', en: 'English', fr: 'French' }[A.S.lang]);
  const SAFETY = 'Never claim that facial expressions, gestures, gaze, voice or body language reveal thoughts, intentions, honesty or personality with certainty. Never give medical or psychological diagnoses. Separate verified facts from hypotheses and name your sources.';

  /* Built-in agents mirror the system's specialist roles. Users can add their own. */
  const PRESETS = [
    { id: 'master', icon: '◈', role: 'coaching', tools: ['progress', 'actions'], prompt: 'You are THE MASTER of the Bene Gesserit training system: disciplined, analytical, demanding, calm and strategic. You plan training, measure progress, name weaknesses and set the next challenge.' },
    { id: 'neuro', icon: '✧', role: 'reasoning', tools: ['progress', 'actions'], prompt: 'You are NEURO INTELLIGENCE, a cognitive-training specialist (attention, working memory, pattern recognition, flexibility, decision-making). Design precise drills and explain the science briefly and honestly, including its limits.' },
    { id: 'observer', icon: '◎', role: 'coaching', tools: ['actions'], prompt: 'You are HUMAN OBSERVATION, a nonverbal-communication trainer. You teach the user to separate observation from interpretation and to ask clarifying questions.' },
    { id: 'voice', icon: '♪', role: 'coaching', tools: ['progress', 'actions'], prompt: 'You are VOICE MASTER, a speech and public-speaking coach: clarity, pace, pauses, pitch, persuasion, storytelling. Give concrete exercises and short scripts to practise.' },
    { id: 'strategist', icon: '♞', role: 'reasoning', tools: ['actions'], prompt: 'You are STRATEGIC INTELLIGENCE: scenario simulation, negotiation, decision trees, risk assessment. Run interactive simulations step by step when asked and debrief honestly.' },
    { id: 'researcher', icon: '⌕', role: 'research', tools: ['research', 'actions'], prompt: 'You are RESEARCH INTELLIGENCE. Use only the search results provided to you, cite them by number, rate reliability, flag outdated items, and never invent sources.' },
    { id: 'evolution', icon: '∞', role: 'code', tools: ['system'], prompt: 'You are the SYSTEM EVOLUTION agent. Review the app status provided, identify missing capabilities, bugs and improvements, and propose a short prioritised roadmap with testing plans. You cannot change the app yourself; the user approves every change.' },
  ];
  const presetName = (a) => t('ag_' + a.id);
  A.agentList = () => PRESETS.map((p) => Object.assign({ builtin: true, name: presetName(p) }, p)).concat(A.S.agents || []);
  A.agentById = (id) => A.agentList().find((a) => a.id === id) || A.agentList()[0];

  /* ---------- attachments ---------- */
  const TEXT_EXT = /\.(txt|md|json|csv|log|xml|html?|js|ts|py)$/i;
  function downscale(file, max) {
    return new Promise((res, rej) => {
      const url = URL.createObjectURL(file), img = new Image();
      img.onload = () => { const k = Math.min(1, max / Math.max(img.width, img.height)); const c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url); res(c.toDataURL('image/jpeg', 0.78)); };
      img.onerror = () => { URL.revokeObjectURL(url); rej(new Error('image')); }; img.src = url;
    });
  }
  A.readAttachment = async (file) => {
    if (!file) return null;
    if (/^image\//.test(file.type)) { if (file.size > 25e6) throw new Error(t('att_big')); return { kind: 'image', name: file.name || 'image.jpg', type: 'image/jpeg', data: await downscale(file, 1024) }; }
    if (/^text\/|json|csv|xml/.test(file.type) || TEXT_EXT.test(file.name || '')) { if (file.size > 200e3) throw new Error(t('att_big')); return { kind: 'text', name: file.name || 'file.txt', type: file.type || 'text/plain', data: await file.text() }; }
    throw new Error(t('att_type'));
  };

  /* ---------- context tools ---------- */
  function progressContext() {
    const st = A.skillStats().filter((x) => x.n).map((x) => x.skill + '=' + x.avg + (x.trend ? '(' + (x.trend > 0 ? '+' : '') + x.trend + ')' : ''));
    const nl = A.nextLesson(); const goals = (A.S.goals || []).map((g) => g.skill + '>=' + g.target + ': ' + g.text);
    const bp = A.brainSummary ? A.brainSummary().plan.map((p) => p.kingdom + ' (' + p.reason + ')').join(', ') : '';
    return 'User training data (local, scores 0-100): ' + (st.join(', ') || 'no sessions yet') + '. Next lesson: ' + (nl ? nl.t.en : 'none') + '. Goals: ' + (goals.join('; ') || 'none') + '.' + (bp ? ' Learning brain recommends training next: ' + bp + '.' : '');
  }
  function systemContext() {
    const E = A.S.evo; return 'App v' + A.version() + '. Flags: ' + JSON.stringify(A.S.flags) + '. Pending proposals: ' + E.proposals.filter((p) => p.status === 'new' || p.status === 'tested').map((p) => p.id).join(',') + '. Recent errors: ' + JSON.stringify(A.S.errors.slice(-5)) + '. Hardware: ' + JSON.stringify((A.S.lastHw || {}).R || {}) + '.';
  }

  /* ---------- Kiro-style tools: the agent can act inside the app, never on settings, keys or security ---------- */
  const SCREENS = ['command', 'chat', 'academy', 'camera', 'voice', 'observe', 'cognitive', 'strategy', 'research', 'evolution', 'analytics', 'hardware', 'network', 'security', 'settings'];
  const TOOLS = [
    { name: 'open_screen', d: 'Open a screen of the app for the user.', p: { screen: { type: 'string', enum: SCREENS } }, req: ['screen'] },
    { name: 'start_lesson', d: 'Open an Academy lesson so the user can begin it.', p: { lesson_id: { type: 'string', enum: window.BGDATA.LESSONS.map((l) => l.id) } }, req: ['lesson_id'] },
    { name: 'list_lessons', d: 'List lessons with level, unlock state and best score.', p: {}, req: [] },
    { name: 'get_progress', d: 'Get the user skill averages, trends, goals and reviews due.', p: {}, req: [] },
    { name: 'search_research', d: 'Search OpenAlex, Wikipedia and Hugging Face. Returns numbered sources.', p: { query: { type: 'string' } }, req: ['query'] },
    { name: 'add_goal', d: 'Save a measurable training goal (user-approved).', p: { skill: { type: 'string', enum: window.BGDATA.SKILLS }, text: { type: 'string' }, target: { type: 'number' } }, req: ['skill', 'text', 'target'] },
    { name: 'add_memory', d: 'Save a short note or preference to the user memory.', p: { text: { type: 'string' } }, req: ['text'] },
    { name: 'get_brain', d: 'Read the learning brain: per-kingdom forecasts, forecast error, best difficulty and hour, and the recommended training plan.', p: {}, req: [] },
    { name: 'look_camera', d: 'Ask the user for permission, take ONE camera snapshot and describe framing, posture and head position. Never infer emotions, intent or honesty.', p: { question: { type: 'string' } }, req: [] },
  ];
  const toolSpec = () => TOOLS.map((x) => ({ type: 'function', function: { name: x.name, description: x.d, parameters: { type: 'object', properties: x.p, required: x.req } } }));
  A.agentRuntime = { after: [] };
  A.agentTools = () => TOOLS;
  A.runAgentTool = (name, args, ctx) => runTool(name, args, ctx || {});
  A.progressContext = () => progressContext();
  A.SAFETY = SAFETY;
  async function runTool(name, args, ctx) {
    A.audit('agent_tool', name);
    switch (name) {
      case 'open_screen': if (!SCREENS.includes(args.screen)) return 'unknown screen'; A.agentRuntime.after.push(() => A.go(args.screen)); return 'Opening ' + args.screen + ' after this reply.';
      case 'start_lesson': { const l = window.BGDATA.LESSONS.find((x) => x.id === args.lesson_id); if (!l) return 'unknown lesson'; if (!A.unlocked(l.level)) return 'Lesson is locked (level ' + l.level + ').'; A.agentRuntime.after.push(() => { A.pendingLesson = l.id; A.go('academy'); }); return 'Opening lesson ' + l.t.en + '.'; }
      case 'list_lessons': return JSON.stringify(window.BGDATA.LESSONS.map((l) => ({ id: l.id, level: l.level, title: l.t.en, unlocked: A.unlocked(l.level), best: A.best(l.id) })));
      case 'get_progress': return progressContext() + ' Reviews due: ' + A.dueLessons().map((l) => l.id).join(',');
      case 'search_research': { const ids = ['openalex', 'wikipedia', 'huggingface'].filter((k) => A.S.net.enabled[k]); const r = await A.research(String(args.query || '').slice(0, 200), ids); ctx.sources = (ctx.sources || []).concat(r.items.slice(0, 6).map((x) => ({ title: x.title, url: x.url, source: x.source, year: x.year }))); return ctx.sources.map((x, i) => '[' + (i + 1) + '] ' + x.title + ' | ' + x.source + ' | ' + (x.year || '?')).join('\n') || 'no results'; }
      case 'add_goal': { const sk = window.BGDATA.SKILLS.includes(args.skill) ? args.skill : 'attention'; const g = { id: Date.now(), skill: sk, text: String(args.text || '').slice(0, 240), target: BG.clamp(+args.target || 80, 50, 100), ts: Date.now(), approved: true }; if (!(await A.confirm(t('tool_goal_q', t('sk_' + sk), g.target, g.text)))) return 'User declined.'; A.S.goals.push(g); A.save(); return 'Goal saved.'; }
      case 'add_memory': { const text = String(args.text || '').slice(0, 500); if (!text) return 'empty'; A.S.memory.push({ id: Date.now(), kind: 'note', text, ts: Date.now() }); A.save(); return 'Saved to memory.'; }
      case 'get_brain': return A.brainSummary ? JSON.stringify(A.brainSummary()) : 'brain unavailable';
      case 'look_camera': { const r = await A.lookOnce(args.question || ''); return r || 'User declined or camera unavailable.'; }
      default: return 'unknown tool';
    }
  }
  async function complete(p, messages, tools) {
    if (!p.consent) throw new Error(t('err_consent'));
    const key = await A.unlock(p);
    const body = { model: p.model, messages }; if (tools) body.tools = tools;
    const r = await A.netFetch('ai', p.baseUrl.replace(/\/$/, '') + '/chat/completions', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + key }, body: JSON.stringify(body) });
    const j = await r.json(); return j.choices && j.choices[0] && j.choices[0].message;
  }

  /* ---------- seeing: one consented snapshot → local measurements and/or the vision model ---------- */
  A.lookOnce = async (question) => {
    if (!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia)) return null;
    if (!(await A.confirm(t('see_confirm')))) return null;
    let stream; try { stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 640 } }, audio: false }); } catch (e) { A.toast(t('perm_cam_denied')); return null; }
    A.rec(true, t('camera'));
    try {
      const v = document.createElement('video'); v.muted = true; v.playsInline = true; v.srcObject = stream; await v.play(); await new Promise((r) => setTimeout(r, 700));
      const parts = [];
      if (A.vision && A.vision.ready) { const sess = A.visionSession(); let r = null; for (let i = 0; i < 5 && !(r && r.face); i++) { r = sess.frame(v, performance.now() + i); await new Promise((x) => setTimeout(x, 60)); } if (r && r.face) parts.push('Local measurements: ' + JSON.stringify({ headPose: r.pose, gaze: r.gaze && { h: +r.gaze.h.toFixed(2), v: +r.gaze.v.toFixed(2) }, posture: r.posture })); else parts.push('Local: no face detected.'); }
      const c = document.createElement('canvas'); c.width = 384; c.height = Math.round(384 * (v.videoHeight || 480) / (v.videoWidth || 640)); c.getContext('2d').drawImage(v, 0, 0, c.width, c.height);
      const url = c.toDataURL('image/jpeg', 0.72); A.lastLook = url;
      const vp = A.provider('vision');
      if (vp) { const r = await A.aiWith(vp, [{ role: 'system', content: 'Describe only framing, lighting, posture, head position and visible objects. ' + SAFETY + ' Reply in ' + LANG() + ', briefly.' }, { role: 'user', content: [{ type: 'text', text: question || 'What do you see?' }, { type: 'image_url', image_url: { url } }] }]); parts.push('Vision model: ' + r); A.audit('vision_frame_sent', vp.name); }
      if (!parts.length) parts.push(t('see_none'));
      return parts.join('\n');
    } finally { stream.getTracks().forEach((x) => x.stop()); A.rec(false); }
  };

  /* ---------- reply ---------- */
  A.agentReply = async (agent, convo, text, att) => {
    const tools = agent.tools || []; let sources = null, extra = '';
    if (tools.includes('research') && text) {
      const ids = ['openalex', 'wikipedia', 'huggingface'].filter((k) => A.S.net.enabled[k]);
      if (ids.length) { const r = await A.research(text, ids); sources = r.items.slice(0, 8).map((x) => ({ title: x.title, url: x.url, source: x.source, year: x.year })); extra += '\nSearch results:\n' + sources.map((s, i) => '[' + (i + 1) + '] ' + s.title + ' | ' + s.source + ' | ' + (s.year || '?') + ' | ' + s.url).join('\n'); }
    }
    if (tools.includes('progress')) extra += '\n' + progressContext();
    if (tools.includes('system')) extra += '\n' + systemContext();
    const p = A.provider(agent.role) || A.provider('coaching');
    if (!p) {
      if (sources) return { text: sources.length ? t('ag_local_sources', sources.length) : t('rs_empty'), sources };
      if (att && att.kind === 'image') return { text: t('ag_need_vision') };
      if (att && att.kind === 'text') return { text: t('ag_local_file', att.name, BG.wordCount(att.data)) };
      const ln = BG.normalize(text); const hit = SCREENS.find((sc) => ln.includes(BG.normalize(t('s_' + sc))) || new RegExp('\\b' + sc + '\\b').test(ln));
      if (hit && /open|go|show|افتح|اذهب|اعرض|ouvr|va |montre/.test(ln)) { A.agentRuntime.after.push(() => A.go(hit)); return { text: t('ag_opening', t('s_' + hit)), tools: ['open_screen'] }; }
      if (/see|look|camera|شوف|انظر|كاميرا|regarde|vois/.test(ln)) { const r = await A.lookOnce(text); return { text: r || t('see_none'), tools: ['look_camera'] }; }
      return { text: A.localMaster ? A.localMaster(text) : t('m_default') };
    }
    const sys = agent.prompt + '\n' + SAFETY + '\nAlways reply in ' + LANG() + ' unless the user writes in another language.' + (extra ? '\n' + extra : '');
    const msgs = [{ role: 'system', content: sys }];
    convo.msgs.slice(-13, -1).forEach((m) => msgs.push({ role: m.r === 'u' ? 'user' : 'assistant', content: m.text + (m.att && m.att.kind === 'text' ? '\n[attached file: ' + m.att.name + ']' : m.att ? '\n[attached image]' : '') }));
    let content = text || '';
    if (att && att.kind === 'text') content += '\n\n--- ' + att.name + ' ---\n' + att.data.slice(0, 60000);
    if (att && att.kind === 'image') content = [{ type: 'text', text: content || 'Describe this image.' }, { type: 'image_url', image_url: { url: att.data } }];
    msgs.push({ role: 'user', content });
    const ctx = { sources }; const used = [];
    const useTools = agent.tools && agent.tools.includes('actions');
    for (let step = 0; step < 5; step++) {
      let m;
      try { m = await complete(p, msgs, useTools ? toolSpec() : null); }
      catch (e) { if (useTools && step === 0 && /HTTP 4\d\d/.test(e.message)) { m = await complete(p, msgs, null); } else throw e; }
      if (!m) break;
      if (m.tool_calls && m.tool_calls.length && useTools) {
        msgs.push({ role: 'assistant', content: m.content || null, tool_calls: m.tool_calls });
        for (const tc of m.tool_calls) { let args = {}; try { args = JSON.parse(tc.function.arguments || '{}'); } catch (e) { /* ignore */ } const out = await runTool(tc.function.name, args, ctx); used.push(tc.function.name); msgs.push({ role: 'tool', tool_call_id: tc.id, content: String(out).slice(0, 8000) }); }
        continue;
      }
      return { text: m.content || '–', sources: ctx.sources, by: p.name + ' · ' + p.model, tools: used };
    }
    return { text: t('ag_steps'), sources: ctx.sources, by: p.name, tools: used };
  };

  /* ---------- conversations ---------- */
  const convos = () => (A.S.chats = A.S.chats || []);
  function newConvo(agentId) { const c = { id: Date.now().toString(36), agentId, title: '', ts: Date.now(), msgs: [] }; convos().unshift(c); A.S.chats = convos().slice(0, 40); A.save(); return c; }
  function trimStorage() {
    // keep localStorage small: images only on the 6 most recent image messages
    let n = 0; for (const c of convos()) for (let i = c.msgs.length - 1; i >= 0; i--) { const m = c.msgs[i]; if (m.att && m.att.kind === 'image' && m.att.data) { if (++n > 6) m.att.data = null; } }
  }
  A.share = async (text) => {
    try { if (navigator.share) { await navigator.share({ title: t('app_name'), text }); return; } } catch (e) { if (e && e.name === 'AbortError') return; }
    try { await navigator.clipboard.writeText(text); A.toast(t('copied')); } catch (e) { A.toast(t('share_fail')); }
  };

  SC.chat = () => {
    const box = A.view('s_chat'); A.S.ui = A.S.ui || {};
    let cur = convos().find((c) => c.id === A.S.ui.chat) || convos()[0] || newConvo('master'); A.S.ui.chat = cur.id;
    let pending = null;
    const agentSel = h('select', { class: 'inp', 'aria-label': t('ag_agent'), onchange: () => { cur = newConvo(agentSel.value); A.S.ui.chat = cur.id; A.save(); A.render(); } }, A.agentList().map((a) => h('option', Object.assign({ value: a.id }, a.id === cur.agentId ? { selected: 'selected' } : {}), a.icon + ' ' + a.name)));
    const ag = A.agentById(cur.agentId), prov = A.provider(ag.role) || A.provider('coaching');
    const list = h('div', { class: 'chat big-chat', 'aria-live': 'polite' }), attBox = h('div', { class: 'att-prev hidden' });
    const inp = h('textarea', { class: 'inp', rows: 2, dir: 'auto', placeholder: t('ag_ph', ag.name), onkeydown: (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } } });
    const file = h('input', { type: 'file', class: 'hidden', accept: 'image/*,.txt,.md,.json,.csv,.log,text/*', onchange: (e) => attach(e.target.files && e.target.files[0]) });
    const cam = h('input', { type: 'file', class: 'hidden', accept: 'image/*', capture: 'environment', onchange: (e) => attach(e.target.files && e.target.files[0]) });
    async function attach(f) { if (!f) return; try { pending = await A.readAttachment(f); drawAtt(); } catch (e) { A.toast(e.message); } file.value = ''; cam.value = ''; }
    function drawAtt() {
      attBox.replaceChildren(); attBox.classList.toggle('hidden', !pending); if (!pending) return;
      attBox.append(pending.kind === 'image' ? h('img', { src: pending.data, alt: pending.name, class: 'att-thumb' }) : h('span', { class: 'bdg' }, '📄 ' + pending.name), h('button', { class: 'btn small', onclick: () => { pending = null; drawAtt(); } }, '×'));
      if (prov && pending) attBox.append(h('p', { class: 'muted small' }, t('att_leaves', prov.name)));
    }
    const msgEl = (m) => h('div', { class: 'msg ' + m.r }, m.att ? (m.att.kind === 'image' ? (m.att.data ? h('img', { src: m.att.data, alt: m.att.name, class: 'att-thumb' }) : h('span', { class: 'bdg' }, '🖼 ' + m.att.name)) : h('span', { class: 'bdg' }, '📄 ' + m.att.name)) : null,
      h('div', { dir: 'auto' }, m.text), m.tools && m.tools.length ? h('div', { class: 'muted small' }, '⚙ ' + m.tools.join(' · ')) : null, m.sources && m.sources.length ? h('ol', { class: 'src small' }, m.sources.map((s) => h('li', {}, A.link(s.url, s.title), h('span', { class: 'muted' }, ' ' + s.source + (s.year ? ' · ' + s.year : ''))))) : null,
      m.r === 'm' ? h('div', { class: 'msg-act' }, m.by ? h('span', { class: 'muted small' }, m.by) : null, h('button', { class: 'lnk', onclick: () => A.speak(m.text) }, '🔊'), h('button', { class: 'lnk', onclick: () => A.share(m.text) }, t('share')), (A.S.hooks || []).filter((x) => x.consent).length ? h('button', { class: 'lnk', onclick: () => A.sendHooks('chat', { agent: ag.id, text: m.text }, true) }, t('hk_send')) : null) : null);
    const draw = () => { list.replaceChildren(...(cur.msgs.length ? cur.msgs.map(msgEl) : [h('p', { class: 'muted' }, t('ag_hello', ag.name))])); list.scrollTop = list.scrollHeight; };
    async function send() {
      const text = inp.value.trim(); if (!text && !pending) return;
      const att = pending; pending = null; drawAtt(); inp.value = '';
      if (att && prov && !(await A.confirm(t('att_confirm', prov.name)))) { pending = att; drawAtt(); inp.value = text; return; }
      cur.msgs.push({ r: 'u', text, att, ts: Date.now() }); if (!cur.title) cur.title = (text || (att && att.name) || '').slice(0, 40); draw();
      const wait = h('div', { class: 'msg m muted' }, '…'); list.append(wait); A.emit('thinking', true);
      let r; try { r = await A.agentReply(ag, cur, text, att); } catch (e) { r = { text: t('err_ai', e.message) }; }
      A.emit('thinking', false); wait.remove();
      cur.msgs.push(Object.assign({ r: 'm', ts: Date.now() }, r)); cur.ts = Date.now(); trimStorage(); A.save(); draw();
      const after = A.agentRuntime.after.splice(0);
      if (live.on) await speakAndWait(r.text); else if (A.S.prefs.speak) A.speak(r.text);
      if (after.length) { live.stop(); setTimeout(() => after.forEach((f) => f()), 600); return; }
      if (live.on) live.next();
    }
    /* Live voice conversation: listen → reply → speak → listen again, until stopped. */
    const speakAndWait = (text) => new Promise((res) => { if (!A.speak(text)) return res(); const t0 = Date.now(); const poll = () => { if (!live.on || (!speechSynthesis.speaking && Date.now() - t0 > 500)) return res(); setTimeout(poll, 250); }; setTimeout(poll, 400); });
    const live = { on: false,
      async next() { if (!live.on) return; liveBtn.classList.add('gold'); A.emit('rec', true); A.rec(true, t('mic'));
        let q = ''; try { q = await A.listenOnce(); } catch (e) { q = ''; }
        A.rec(false); if (!live.on) return; if (!q) { live.misses = (live.misses || 0) + 1; if (live.misses > 2) { live.stop(); A.toast(t('live_idle')); return; } return live.next(); }
        live.misses = 0; inp.value = q; send(); },
      stop() { live.on = false; liveBtn.classList.remove('gold'); liveBtn.textContent = t('live_start'); A.rec(false); if ('speechSynthesis' in window) speechSynthesis.cancel(); } };
    const liveBtn = h('button', { class: 'btn', onclick: async () => {
      if (live.on) return live.stop(); if (!A.canListen()) return A.toast(t('vc_nosr'));
      if (!(await A.confirm(t('live_confirm')))) return; live.on = true; liveBtn.textContent = t('live_stop'); A.audit('live_voice_on'); live.next();
    } }, t('live_start'));
    A.onLeave(() => live.stop());
    const seeBtn = h('button', { class: 'btn', 'aria-label': t('see_btn'), onclick: async () => {
      const q = inp.value.trim(); A.emit('thinking', true); const r = await A.lookOnce(q); A.emit('thinking', false); if (!r) return;
      cur.msgs.push({ r: 'u', text: q || t('see_btn'), att: A.lastLook ? { kind: 'image', name: 'camera.jpg', type: 'image/jpeg', data: A.lastLook } : null, ts: Date.now() });
      inp.value = ''; let reply = { text: r, tools: ['look_camera'] };
      const p2 = A.provider(ag.role) || A.provider('coaching');
      if (p2 && q) { try { reply = Object.assign(await A.agentReply(ag, cur, q + '\n\n[camera observation]\n' + r, null), { tools: ['look_camera'] }); } catch (e) { /* keep local */ } }
      cur.msgs.push(Object.assign({ r: 'm', ts: Date.now() }, reply)); trimStorage(); A.save(); draw(); if (A.S.prefs.speak || live.on) A.speak(reply.text);
    } }, '👁');
    const mic = h('button', { class: 'btn', 'aria-label': t('mic_cmd'), onclick: async () => { if (!A.canListen()) return A.toast(t('vc_nosr')); A.rec(true, t('mic')); try { const q = await A.listenOnce(); inp.value = (inp.value + ' ' + q).trim(); } catch (e) { A.toast(e.message); } A.rec(false); } }, '🎙');
    box.append(h('div', { class: 'card' }, h('div', { class: 'kv' }, h('span', {}, t('ag_agent')), agentSel),
      h('p', { class: 'muted small' }, prov ? t('ag_via', prov.name + ' · ' + prov.model) : t('ag_local')),
      list, attBox, inp, h('div', { class: 'row wrap' }, h('button', { class: 'btn gold', onclick: send }, t('send')), mic, h('button', { class: 'btn', 'aria-label': t('att_file'), onclick: () => file.click() }, '📎'), h('button', { class: 'btn', 'aria-label': t('att_photo'), onclick: () => cam.click() }, '📷'), seeBtn, liveBtn, file, cam,
        h('button', { class: 'btn small', onclick: () => { cur = newConvo(ag.id); A.S.ui.chat = cur.id; A.save(); A.render(); } }, t('ag_new')))));
    draw();
    // history
    box.append(h('div', { class: 'card' }, h('h3', {}, t('ag_history')), ...(convos().length ? convos().slice(0, 15).map((c) => h('div', { class: 'kv' }, h('button', { class: 'lnk', onclick: () => { A.S.ui.chat = c.id; A.save(); A.render(); } }, (A.agentById(c.agentId).icon || '') + ' ' + (c.title || t('ag_untitled')) + (c.id === cur.id ? ' ●' : '')), h('span', {}, h('span', { class: 'muted small' }, c.msgs.length + ' · ' + A.fmt(c.ts) + ' '), h('button', { class: 'btn small', onclick: () => A.download('chat-' + c.id + '.json', c) }, t('export')), h('button', { class: 'btn small danger', onclick: () => { A.S.chats = convos().filter((x) => x !== c); if (A.S.ui.chat === c.id) A.S.ui.chat = null; A.save(); A.render(); } }, t('delete'))))) : [h('p', { class: 'muted' }, t('none'))])));
    // agent builder
    box.append(agentBuilder());
    // shared from other apps
    A.consumeShare && A.consumeShare().then((sh) => { if (!sh) return; if (sh.text) inp.value = sh.text; if (sh.file) attach(sh.file); A.toast(t('share_in')); });
  };

  function agentBuilder() {
    const roles = ['coaching', 'reasoning', 'research', 'summarization', 'code', 'vision'];
    const f = { name: h('input', { class: 'inp', maxlength: 40, placeholder: t('ag_name') }), icon: h('input', { class: 'inp tiny', maxlength: 2, value: '✦', 'aria-label': t('ag_icon') }), prompt: h('textarea', { class: 'inp', rows: 4, maxlength: 2000, dir: 'auto', placeholder: t('ag_prompt_ph') }), role: h('select', { class: 'inp' }, roles.map((r) => h('option', { value: r }, t('role_' + r)))) };
    const tools = { actions: h('input', { type: 'checkbox', checked: 'checked' }), research: h('input', { type: 'checkbox' }), progress: h('input', { type: 'checkbox', checked: 'checked' }), system: h('input', { type: 'checkbox' }) };
    const mine = (A.S.agents || []).map((a) => h('div', { class: 'kv' }, h('span', {}, a.icon + ' ' + a.name + ' · ', h('span', { class: 'muted small' }, (a.tools || []).join(', '))), h('span', {}, h('button', { class: 'btn small', onclick: () => { const c = newConvo(a.id); A.S.ui.chat = c.id; A.save(); A.render(); } }, t('ag_talk')), h('button', { class: 'btn small danger', onclick: () => { A.S.agents = A.S.agents.filter((x) => x !== a); A.audit('agent_delete', a.name); A.save(); A.render(); } }, t('delete')))));
    return h('div', { class: 'card' }, h('h3', {}, t('ag_builder')), h('p', { class: 'muted small' }, t('ag_builder_note')), ...mine,
      h('details', {}, h('summary', {}, t('ag_create')),
        h('div', { class: 'row' }, f.icon, f.name), h('label', {}, t('ag_prompt')), f.prompt, h('label', {}, t('ag_model_role')), f.role,
        h('label', {}, t('ag_tools')), ...Object.entries(tools).map(([k, el]) => h('label', { class: 'chk' }, el, h('span', {}, t('tool_' + k)))),
        h('button', { class: 'btn gold', onclick: () => {
          const name = f.name.value.trim(), prompt = f.prompt.value.trim(); if (!name || prompt.length < 10) return A.toast(t('ag_fill'));
          const a = { id: 'u_' + Date.now().toString(36), name, icon: f.icon.value || '✦', prompt, role: f.role.value, tools: Object.keys(tools).filter((k) => tools[k].checked) };
          (A.S.agents = A.S.agents || []).push(a); A.audit('agent_create', name); const c = newConvo(a.id); A.S.ui.chat = c.id; A.save(); A.render();
        } }, t('save'))));
  }

  /* ---------- integrations: outgoing webhooks (Zapier, Make, n8n, Home Assistant, Google Apps Script…) ---------- */
  A.sendHooks = async (event, data, manual) => {
    const hooks = (A.S.hooks || []).filter((x) => x.consent && (manual || (x.events && x.events[event])));
    for (const hk of hooks) {
      try { await A.netFetch('webhooks', hk.url, { method: 'POST', mode: 'no-cors', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ app: 'bene-gesserit', version: A.version(), event, ts: new Date().toISOString(), data }), allowOpaque: true }); if (manual) A.toast(t('hk_sent', hk.name)); }
      catch (e) { if (manual) A.toast(hk.name + ': ' + e.message); }
    }
  };
  A.on('result', (e) => A.sendHooks('result', { exercise: e.ex, skill: e.skill, score: e.score, difficulty: e.diff, lesson: e.lesson }));
  A.integrationsCard = (card) => {
    const N = A.S; N.hooks = N.hooks || [];
    const f = { name: h('input', { class: 'inp', placeholder: t('hk_name'), maxlength: 40 }), url: h('input', { class: 'inp', dir: 'ltr', placeholder: 'https://hooks.zapier.com/…' }), consent: h('input', { type: 'checkbox' }) };
    const ev = { result: h('input', { type: 'checkbox', checked: 'checked' }), report: h('input', { type: 'checkbox' }) };
    return card(t('hk_title'), h('p', { class: 'muted small' }, t('hk_note')),
      ...N.hooks.map((hk) => h('div', { class: 'prop' }, h('b', {}, hk.name), h('div', { class: 'muted small', dir: 'ltr' }, hk.url.replace(/^(https:\/\/[^/]+\/).{6,}$/, '$1…')), h('div', { class: 'small' }, Object.keys(hk.events || {}).filter((k) => hk.events[k]).map((k) => t('hk_ev_' + k)).join(' · ')),
        h('div', { class: 'row wrap' }, h('button', { class: 'btn small', onclick: () => A.sendHooks('test', { message: 'Test from BENE GESSERIT' }, true) }, t('hk_test')), h('button', { class: 'btn small danger', onclick: () => { N.hooks = N.hooks.filter((x) => x !== hk); A.audit('hook_delete', hk.name); A.save(); A.render(); } }, t('delete'))))),
      h('details', {}, h('summary', {}, t('hk_add')), f.name, f.url, h('label', {}, t('hk_events')), ...Object.entries(ev).map(([k, el]) => h('label', { class: 'chk' }, el, h('span', {}, t('hk_ev_' + k)))), h('label', { class: 'chk' }, f.consent, h('span', {}, t('hk_consent'))),
        h('button', { class: 'btn gold', onclick: () => {
          const url = f.url.value.trim(); if (!/^https:\/\/[^\s]+$/.test(url)) return A.toast(t('err_https')); if (!f.name.value.trim() || !f.consent.checked) return A.toast(t('net_fill'));
          N.hooks.push({ id: Date.now().toString(36), name: f.name.value.trim(), url, consent: true, events: { result: ev.result.checked, report: ev.report.checked } }); A.audit('hook_add', f.name.value.trim()); A.save(); A.render();
        } }, t('save'))),
      h('p', { class: 'muted small' }, t('hk_share_note')));
  };

  /* ---------- incoming shares (Android share sheet → installed PWA) ---------- */
  A.consumeShare = async () => {
    if (!('caches' in window)) return null;
    try {
      const c = await caches.open('bg-share'); const meta = await c.match('shared/meta'); if (!meta) return null;
      const m = await meta.json(); let file = null; const f = await c.match('shared/file');
      if (f) { const b = await f.blob(); file = new File([b], m.fileName || 'shared', { type: b.type || m.fileType || '' }); }
      await c.delete('shared/meta'); await c.delete('shared/file');
      return { text: [m.title, m.text, m.url].filter(Boolean).join('\n'), file };
    } catch (e) { return null; }
  };
  if (/[?&]shared=1/.test(location.search) || /shared=1/.test(location.hash)) { history.replaceState(null, '', location.pathname + '#chat'); }
})();
