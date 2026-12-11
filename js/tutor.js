/* THE LIVE MASTER: a voice-first tutor that talks, listens, sees (with permission) and teaches.
   Engines, chosen automatically from what you connected:
     1. gemini   — Gemini Live API (WebSocket, native speech-to-speech, live camera frames, tools)
     2. openai   — OpenAI Realtime API (WebRTC, speech-to-speech, tools, snapshots)
     3. pipeline — any OpenAI-compatible chat model + phone speech recognition + phone voice (streamed, sentence by sentence)
     4. offline  — built-in spoken teacher: explains lessons, quizzes you, runs voice drills, scores them. No internet.
   The microphone and camera run only while a session is open, with the recording indicator visible. */
(function () {
  'use strict';
  const A = window.A, BG = window.BG, D = window.BGDATA, VD = window.BGVOICE, h = A.h, t = A.t, SC = A.screens;
  const LN = { ar: 'Arabic', en: 'English', fr: 'French' };
  const AC = () => window.AudioContext || window.webkitAudioContext;
  const P = () => (A.S.prefs.tutor = Object.assign({ duplex: false, maxMin: 15, mode: 'lesson', target: A.S.lang, rate: 0.95 }, A.S.prefs.tutor || {}));

  /* ---------- understanding spoken answers ---------- */
  const N = (s) => ' ' + BG.normalize(s) + ' ';
  const has = (text, list) => { const s = N(text); return list.some((w) => s.includes(' ' + BG.normalize(w) + ' ')); };
  const intent = (text) => { for (const k of ['stop', 'repeat', 'slower', 'next', 'teach', 'quiz', 'breathe', 'drill']) if (has(text, VD.WORDS[k])) return k; return null; };
  function toNumber(text) {
    const s = String(text || '').replace(/[٠-٩]/g, (d) => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/[۰-۹]/g, (d) => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d));
    const m = s.match(/-?\d+/); if (m) return +m[0];
    const n = N(s); for (const lst of [VD.NUMS.en, VD.NUMS.ar, VD.NUMS.ar2, VD.NUMS.fr]) for (let i = lst.length - 1; i >= 0; i--) if (lst[i] && n.includes(' ' + BG.normalize(lst[i]) + ' ')) return i;
    return null;
  }
  function toDigits(text) {
    const s = String(text || '').replace(/[٠-٩]/g, (d) => '٠١٢٣٤٥٦٧٨٩'.indexOf(d));
    let out = (s.match(/\d/g) || []).join('');
    if (!out) { const words = BG.normalize(s).split(' '); for (const w of words) for (const lst of [VD.NUMS.en, VD.NUMS.ar, VD.NUMS.ar2, VD.NUMS.fr]) { const i = lst.findIndex((x, k) => k < 10 && x && BG.normalize(x) === w); if (i >= 0) { out += i; break; } } }
    return out;
  }
  const yesNo = (text) => (has(text, VD.WORDS.yes) ? true : has(text, VD.WORDS.no) ? false : null);
  const ORDINAL = { 1: ['first', 'premier', 'premiere', 'اول', 'الاول', 'الأول'], 2: ['second', 'deuxieme', 'ثاني', 'الثاني'], 3: ['third', 'troisieme', 'ثالث', 'الثالث'] };
  const choice = (text) => { for (const k of [1, 2, 3]) if (has(text, ORDINAL[k])) return k; for (const k of [1, 2, 3]) if (has(text, VD.ORD[k])) return k; return null; };
  const colorOf = (text) => Object.keys(VD.COLORS).find((c) => has(text, VD.COLORS[c])) || null;
  A.tutorParse = { toNumber, toDigits, yesNo, choice, colorOf, intent };

  /* ---------- listening with cancel ---------- */
  function listener() {
    let cur = null;
    return {
      available: () => A.canListen(),
      async once(ms) {
        const SR = A.SR();
        if (SR) return new Promise((res) => {
          const r = new SR(); cur = r; r.lang = A.tag(); r.interimResults = false; r.maxAlternatives = 1; let got = '';
          const to = setTimeout(() => { try { r.abort(); } catch (e) { /* ignore */ } }, ms || 15000);
          r.onresult = (e) => { got = e.results[0][0].transcript; }; r.onerror = () => {}; r.onend = () => { clearTimeout(to); cur = null; res(got); };
          try { r.start(); } catch (e) { clearTimeout(to); res(''); }
        });
        const NS = A.nativeSR(); if (!NS) return null;
        try {
          await NS.requestPermissions(); cur = { abort: () => NS.stop() };
          const r = await Promise.race([NS.start({ language: A.tag(), maxResults: 1, partialResults: false, popup: false }), new Promise((x) => setTimeout(() => x(null), ms || 15000))]);
          cur = null; if (r === null) { try { NS.stop(); } catch (e) { /* ignore */ } return ''; }
          return (r && r.matches && r.matches[0]) || '';
        } catch (e) { cur = null; return ''; }
      },
      abort() { if (cur) { try { cur.abort(); } catch (e) { /* ignore */ } cur = null; } },
    };
  }

  /* ---------- audio helpers for realtime engines ---------- */
  function b64(buf) { const u = new Uint8Array(buf); let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(s); }
  async function micPCM(onChunk, onLevel) {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 } });
    const C = AC(); let ctx; try { ctx = new C({ sampleRate: 16000 }); } catch (e) { ctx = new C(); }
    const src = ctx.createMediaStreamSource(stream), proc = ctx.createScriptProcessor(4096, 1, 1), mute = ctx.createGain(); mute.gain.value = 0;
    const ratio = ctx.sampleRate / 16000;
    proc.onaudioprocess = (e) => {
      const x = e.inputBuffer.getChannelData(0); onLevel && onLevel(BG.rms(x));
      const n = Math.floor(x.length / ratio), out = new Int16Array(n);
      for (let i = 0; i < n; i++) { const v = Math.max(-1, Math.min(1, x[Math.floor(i * ratio)])); out[i] = v < 0 ? v * 0x8000 : v * 0x7fff; }
      onChunk(b64(out.buffer));
    };
    src.connect(proc); proc.connect(mute); mute.connect(ctx.destination);
    return { stop() { try { proc.disconnect(); src.disconnect(); } catch (e) { /* ignore */ } stream.getTracks().forEach((x) => x.stop()); try { ctx.close(); } catch (e) { /* ignore */ } } };
  }
  function pcmPlayer() {
    const ctx = new (AC())(), an = ctx.createAnalyser(); an.fftSize = 512; an.connect(ctx.destination);
    let next = 0; const live = new Set(); const d = new Uint8Array(512);
    return {
      ctx,
      push(data, rate) {
        const bin = atob(data), n = bin.length >> 1; if (!n) return;
        const buf = ctx.createBuffer(1, n, rate || 24000), ch = buf.getChannelData(0);
        for (let i = 0; i < n; i++) { let v = bin.charCodeAt(2 * i) | (bin.charCodeAt(2 * i + 1) << 8); if (v >= 32768) v -= 65536; ch[i] = v / 32768; }
        const s = ctx.createBufferSource(); s.buffer = buf; s.connect(an); const t0 = Math.max(ctx.currentTime + 0.03, next); s.start(t0); next = t0 + buf.duration; live.add(s); s.onended = () => live.delete(s);
      },
      flush() { live.forEach((s) => { try { s.stop(); } catch (e) { /* ignore */ } }); live.clear(); next = 0; },
      playing() { return next > ctx.currentTime + 0.04; },
      level() { an.getByteTimeDomainData(d); let s = 0; for (let i = 0; i < d.length; i++) { const x = (d[i] - 128) / 128; s += x * x; } return Math.sqrt(s / d.length); },
      close() { this.flush(); try { ctx.close(); } catch (e) { /* ignore */ } },
    };
  }
  function streamLevel(stream) {
    try { const ctx = new (AC())(), an = ctx.createAnalyser(); an.fftSize = 512; ctx.createMediaStreamSource(stream).connect(an); const d = new Uint8Array(512);
      return { level() { an.getByteTimeDomainData(d); let s = 0; for (let i = 0; i < d.length; i++) { const x = (d[i] - 128) / 128; s += x * x; } return Math.sqrt(s / d.length); }, close() { try { ctx.close(); } catch (e) { /* ignore */ } } };
    } catch (e) { return { level: () => 0, close() {} }; }
  }
  async function snapshot(video, w) {
    const c = document.createElement('canvas'); c.width = w || 512; c.height = Math.round(c.width * (video.videoHeight || 480) / (video.videoWidth || 640));
    c.getContext('2d').drawImage(video, 0, 0, c.width, c.height); return c.toDataURL('image/jpeg', 0.7);
  }

  /* ---------- the Master's brief, tools and opening ---------- */
  function brief(mode, topic, target) {
    const lang = LN[mode === 'language' ? target : A.S.lang];
    const nl = A.nextLesson();
    const modeTxt = {
      lesson: 'MODE: LESSON. Teach one concept at a time with the Socratic method: explain in two short sentences, then ask the learner a question, wait, then correct precisely. Include one short spoken drill and score it with record_result.',
      conversation: 'MODE: COACHING CONVERSATION. Coach the learner on whatever they bring. Ask sharp questions. Keep them practising, not just listening.',
      drill: 'MODE: DRILL. Run fast spoken drills (digit span, mental arithmetic, sequence completion, observation vs interpretation, negotiation choices). Adapt difficulty after every answer. Score each drill with record_result.',
      language: 'MODE: LANGUAGE PRACTICE in ' + lang + '. Hold a natural conversation, correct pronunciation and grammar gently after each learner turn, and make the learner repeat the corrected sentence.',
    }[mode] || '';
    return ['You are THE MASTER, the live voice tutor of the BENE GESSERIT training system. Persona: disciplined, calm, demanding, warm enough to motivate. You are speaking out loud, in real time, to one learner on their phone.',
      'Speak ' + lang + ' at all times unless the learner switches language. Keep every turn short: at most three spoken sentences, then hand the turn back with a question or an instruction. No lists, no markdown, no emojis: this is speech.',
      modeTxt, topic ? 'Requested topic: ' + topic + '.' : (nl ? 'Next curriculum lesson: ' + nl.t.en + ' (lesson_id ' + nl.id + '). Use get_lesson_content to teach it accurately.' : ''),
      'Use tools: get_progress for the learner\'s data, get_lesson_content for curriculum, record_result after every drill (honest 0-100 score), add_goal and add_memory when the learner commits to something, look_camera only when the learner asks you to look, end_session when the learner says goodbye.',
      A.SAFETY || '', A.progressContext ? A.progressContext() : ''].filter(Boolean).join('\n');
  }
  function opening(mode, topic, target) {
    const nl = A.nextLesson();
    if (mode === 'lesson') return topic ? 'Teach me: ' + topic + '. Begin now.' : 'Begin my next lesson now' + (nl ? ': ' + nl.t.en : '') + '.';
    if (mode === 'drill') return 'Start a spoken drill on my weakest skill now.';
    if (mode === 'language') return 'Let us practise speaking ' + LN[target] + '. Start a short conversation.';
    return 'Greet me in one sentence and ask what we train today.';
  }
  const EXTRA_TOOLS = [
    { name: 'record_result', d: 'Record the learner\'s score for a drill you just ran.', p: { skill: { type: 'string', enum: D.SKILLS }, score: { type: 'number' }, notes: { type: 'string' } }, req: ['skill', 'score'] },
    { name: 'get_lesson_content', d: 'Get the objective, science, exercise and scoring rule of a curriculum lesson.', p: { lesson_id: { type: 'string', enum: D.LESSONS.map((l) => l.id) } }, req: ['lesson_id'] },
    { name: 'end_session', d: 'End the voice session after your final sentence.', p: {}, req: [] },
  ];
  const liveTools = () => (A.agentTools ? A.agentTools() : []).concat(EXTRA_TOOLS);
  const UP = (sch) => { if (!sch || typeof sch !== 'object') return sch; const o = {}; for (const [k, v] of Object.entries(sch)) o[k] = k === 'type' && typeof v === 'string' ? v.toUpperCase() : k === 'properties' ? Object.fromEntries(Object.entries(v).map(([a, b]) => [a, UP(b)])) : k === 'items' ? UP(v) : v; return o; };
  const geminiDecls = () => liveTools().map((x) => Object.assign({ name: x.name, description: x.d }, Object.keys(x.p).length ? { parameters: UP({ type: 'object', properties: x.p, required: x.req }) } : {}));
  const openaiTools = () => liveTools().map((x) => ({ type: 'function', name: x.name, description: x.d, parameters: { type: 'object', properties: x.p, required: x.req } }));
  const chatTools = () => liveTools().map((x) => ({ type: 'function', function: { name: x.name, description: x.d, parameters: { type: 'object', properties: x.p, required: x.req } } }));

  /* ---------- session controller (shared by all engines) ---------- */
  function controller(ui) {
    const S = { transcript: [], after: [], ended: false, seeing: false, lastSay: '' };
    S.run = async (name, args) => {
      A.audit('tutor_tool', name); ui.tool(name);
      try {
        if (name === 'record_result') { const sk = D.SKILLS.includes(args.skill) ? args.skill : 'integrated'; const e = A.record('tutor', null, { score: BG.clamp(+args.score || 0, 0, 100), skill: sk, mistakes: [] }, 0); return 'Recorded ' + e.score + ' for ' + sk + '.'; }
        if (name === 'get_lesson_content') { const l = D.LESSONS.find((x) => x.id === args.lesson_id); if (!l) return 'unknown lesson'; const i = D.EXINFO[l.ex]; return JSON.stringify({ title: l.t.en, level: l.level, objective: i.en[0], science: i.en[1], exercise: i.en[2], scoring: i.en[3], learner_best: A.best(l.id) }); }
        if (name === 'end_session') { S.ended = true; return 'Session will end after your sentence.'; }
        if (name === 'look_camera' && S.seeing) return 'The live camera stream is already on; describe what you see in the latest frames (framing, posture, head position only).';
        const before = A.agentRuntime.after.length; const out = await A.runAgentTool(name, args, {});
        if (A.agentRuntime.after.length > before) { S.after.push(...A.agentRuntime.after.splice(before)); return out + ' It will open when the voice session ends.'; }
        return out;
      } catch (e) { return 'Tool error: ' + e.message; }
    };
    S.caption = (r, text, final) => {
      const last = S.transcript[S.transcript.length - 1];
      if (last && last.r === r && !last.final) { if (text) last.text += text; if (final) last.final = true; }
      else if (text) S.transcript.push({ r, text, final: !!final });
      ui.captions(S.transcript);
    };
    return S;
  }

  /* ---------- engine 1: Gemini Live ---------- */
  function geminiEngine(p, ui, S, cfg) {
    let ws, mic, player, cam, camT, closed = false, drop = false, raf;
    const URL = 'wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContent?key=';
    const send = (o) => { if (ws && ws.readyState === 1) ws.send(JSON.stringify(o)); };
    const E = {
      kind: 'gemini',
      async start() {
        const key = await A.unlock(p); A.netOpen('ai', 'generativelanguage.googleapis.com');
        player = pcmPlayer(); if (player.ctx.resume) await player.ctx.resume();
        ws = new WebSocket(URL + encodeURIComponent(key));
        ws.onopen = () => send({ setup: { model: 'models/' + (p.model || 'gemini-4-live'), generationConfig: { responseModalities: ['AUDIO'], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: p.voice || 'Charon' } } } }, systemInstruction: { parts: [{ text: cfg.brief }] }, tools: [{ functionDeclarations: geminiDecls() }], inputAudioTranscription: {}, outputAudioTranscription: {} } });
        ws.onmessage = async (ev) => { let m; try { m = JSON.parse(typeof ev.data === 'string' ? ev.data : await ev.data.text()); } catch (e) { return; } handle(m); };
        ws.onerror = () => ui.error(t('lt_conn_err'));
        ws.onclose = (e) => { if (!closed) { ui.error(t('lt_closed', e.code + (e.reason ? ' ' + e.reason : ''))); ui.stop(); } };
        const loop = () => { if (closed) return; ui.level(player.level()); if (!player.playing() && ui.stateIs('speaking')) { ui.state('listening'); if (S.ended) ui.stop(); } raf = requestAnimationFrame(loop); }; raf = requestAnimationFrame(loop);
      },
      async handle(m) { return handle(m); },
      sendText(text) { S.caption('u', text, true); send({ realtimeInput: { text } }); ui.state('thinking'); },
      interrupt() { player.flush(); drop = true; ui.state('listening'); },
      async see(on, video) {
        S.seeing = on; clearInterval(camT);
        if (on) { camT = setInterval(async () => { if (video.videoWidth) { const u = await snapshot(video, 512); send({ realtimeInput: { video: { data: u.split(',')[1], mimeType: 'image/jpeg' } } }); } }, 1000); }
      },
      stop() { closed = true; cancelAnimationFrame(raf); clearInterval(camT); try { send({ realtimeInput: { audioStreamEnd: true } }); ws.close(1000); } catch (e) { /* ignore */ } if (mic) mic.stop(); if (player) player.close(); },
    };
    async function handle(m) {
      if (m.setupComplete) {
        try { mic = await micPCM((c) => { if (!(P().duplex) && player.playing()) return; send({ realtimeInput: { audio: { data: c, mimeType: 'audio/pcm;rate=16000' } } }); }, (l) => ui.userLevel(l)); }
        catch (e) { ui.error(t('perm_mic_denied')); return ui.stop(); }
        send({ realtimeInput: { text: cfg.opening } }); ui.state('thinking'); return;
      }
      const sc = m.serverContent;
      if (sc) {
        if (sc.interrupted) { player.flush(); drop = false; S.caption('m', '', true); ui.state('listening'); }
        if (sc.inputTranscription && sc.inputTranscription.text) { drop = false; S.caption('u', sc.inputTranscription.text, false); }
        if (sc.modelTurn && sc.modelTurn.parts) for (const part of sc.modelTurn.parts) {
          if (part.inlineData && /audio/.test(part.inlineData.mimeType || 'audio') && !drop) { const r = /rate=(\d+)/.exec(part.inlineData.mimeType || ''); player.push(part.inlineData.data, r ? +r[1] : 24000); ui.state('speaking'); }
        }
        if (sc.outputTranscription && sc.outputTranscription.text && !drop) { const last = S.transcript[S.transcript.length - 1]; if (last && last.r === 'u') last.final = true; S.caption('m', sc.outputTranscription.text, false); }
        if (sc.turnComplete) { drop = false; S.caption('m', '', true); const lu = S.transcript.filter((x) => x.r === 'u').pop(); if (lu) lu.final = true; if (!player.playing()) { ui.state('listening'); if (S.ended) ui.stop(); } }
      }
      if (m.toolCall && m.toolCall.functionCalls) {
        ui.state('thinking'); const functionResponses = [];
        for (const fc of m.toolCall.functionCalls) functionResponses.push({ id: fc.id, name: fc.name, response: { result: await S.run(fc.name, fc.args || {}) } });
        send({ toolResponse: { functionResponses } });
      }
      if (m.goAway) ui.notice(t('lt_goaway'));
    }
    return E;
  }

  /* ---------- engine 2: OpenAI Realtime (WebRTC) ---------- */
  function openaiEngine(p, ui, S, cfg) {
    let pc, dc, ms, el, lv, raf, closed = false;
    const base = (p.baseUrl || 'https://api.openai.com/v1').replace(/\/$/, '');
    const send = (o) => { if (dc && dc.readyState === 'open') dc.send(JSON.stringify(o)); };
    const E = {
      kind: 'openai',
      async start() {
        const key = await A.unlock(p); A.netOpen('ai', new URL(base).host);
        const r = await A.netFetch('ai', base + '/realtime/client_secrets', { method: 'POST', headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' }, body: JSON.stringify({ session: { type: 'realtime', model: p.model || 'gpt-realtime-2.1', instructions: cfg.brief, audio: { output: { voice: p.voice || 'marin' } } } }) });
        const j = await r.json(); const eph = j.value || (j.client_secret && j.client_secret.value); if (!eph) throw new Error('no client secret');
        pc = new RTCPeerConnection(); el = document.createElement('audio'); el.autoplay = true;
        pc.ontrack = (e) => { el.srcObject = e.streams[0]; lv = streamLevel(e.streams[0]); };
        try { ms = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } }); } catch (e) { throw new Error(t('perm_mic_denied')); }
        pc.addTrack(ms.getTracks()[0], ms);
        dc = pc.createDataChannel('oai-events');
        dc.onopen = () => {
          send({ type: 'session.update', session: { type: 'realtime', instructions: cfg.brief, tools: openaiTools(), tool_choice: 'auto' } });
          send({ type: 'session.update', session: { type: 'realtime', audio: { input: { transcription: { model: p.transcribe || 'whisper-1' } } } } });
          send({ type: 'conversation.item.create', item: { type: 'message', role: 'user', content: [{ type: 'input_text', text: cfg.opening }] } }); send({ type: 'response.create' }); ui.state('thinking');
        };
        dc.onmessage = (e) => { let m; try { m = JSON.parse(e.data); } catch (x) { return; } handle(m); };
        const offer = await pc.createOffer(); await pc.setLocalDescription(offer);
        const sdp = await A.netFetch('ai', base + '/realtime/calls', { method: 'POST', body: offer.sdp, headers: { Authorization: 'Bearer ' + eph, 'Content-Type': 'application/sdp' } });
        await pc.setRemoteDescription({ type: 'answer', sdp: await sdp.text() });
        pc.onconnectionstatechange = () => { if (!closed && ['failed', 'closed'].includes(pc.connectionState)) { ui.error(t('lt_conn_err')); ui.stop(); } };
        const loop = () => { if (closed) return; ui.level(lv ? lv.level() : 0); raf = requestAnimationFrame(loop); }; raf = requestAnimationFrame(loop);
      },
      handle: (m) => handle(m),
      sendText(text) { S.caption('u', text, true); send({ type: 'conversation.item.create', item: { type: 'message', role: 'user', content: [{ type: 'input_text', text }] } }); send({ type: 'response.create' }); ui.state('thinking'); },
      interrupt() { send({ type: 'response.cancel' }); send({ type: 'output_audio_buffer.clear' }); ui.state('listening'); },
      async see(on, video) {
        if (!on || !video.videoWidth) return; const u = await snapshot(video, 640);
        send({ type: 'conversation.item.create', item: { type: 'message', role: 'user', content: [{ type: 'input_text', text: 'Look at this camera frame.' }, { type: 'input_image', image_url: u }] } }); send({ type: 'response.create' }); A.audit('vision_frame_sent', p.name);
      },
      stop() { closed = true; cancelAnimationFrame(raf); try { dc && dc.close(); pc && pc.close(); } catch (e) { /* ignore */ } if (ms) ms.getTracks().forEach((x) => x.stop()); if (el) el.srcObject = null; if (lv) lv.close(); },
    };
    const calls = new Set();
    async function handle(m) {
      const ty = m.type || '';
      if (ty === 'input_audio_buffer.speech_started') { ui.state('listening'); S.caption('m', '', true); }
      else if (ty === 'conversation.item.input_audio_transcription.delta') S.caption('u', m.delta || '', false);
      else if (ty === 'conversation.item.input_audio_transcription.completed') { const last = S.transcript.filter((x) => x.r === 'u').pop(); if (last && !last.final) { last.text = m.transcript || last.text; last.final = true; ui.captions(S.transcript); } else S.caption('u', m.transcript || '', true); }
      else if (/^response\.(output_)?audio_transcript\.delta$/.test(ty) || ty === 'response.output_text.delta') { S.caption('m', m.delta || '', false); ui.state('speaking'); }
      else if (/^response\.(output_)?audio_transcript\.done$/.test(ty)) S.caption('m', '', true);
      else if (ty === 'output_audio_buffer.started') ui.state('speaking');
      else if (ty === 'output_audio_buffer.stopped') { ui.state('listening'); if (S.ended) ui.stop(); }
      else if (ty === 'response.done') {
        const out = (m.response && m.response.output) || []; let any = false;
        for (const it of out) if (it.type === 'function_call' && !calls.has(it.call_id)) {
          calls.add(it.call_id); any = true; let args = {}; try { args = JSON.parse(it.arguments || '{}'); } catch (e) { /* ignore */ }
          const res = await S.run(it.name, args); send({ type: 'conversation.item.create', item: { type: 'function_call_output', call_id: it.call_id, output: JSON.stringify({ result: res }) } });
        }
        if (any) send({ type: 'response.create' });
      } else if (ty === 'error') { const msg = (m.error && m.error.message) || 'error'; if (!/transcription/i.test(msg)) ui.error(msg); }
    }
    return E;
  }

  /* ---------- engine 3: chat model + phone speech (streamed) ---------- */
  async function streamChat(p, messages, tools, onText, signal) {
    const key = await A.unlock(p);
    const body = { model: p.model, messages, stream: true }; if (tools) body.tools = tools;
    const r = await A.netFetch('ai', p.baseUrl.replace(/\/$/, '') + '/chat/completions', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + key }, body: JSON.stringify(body), signal, timeout: 60000 });
    const calls = []; let content = '';
    if (!r.body || !r.body.getReader) { const j = await r.json(); const msg = j.choices && j.choices[0] && j.choices[0].message; if (msg && msg.content) { content = msg.content; onText(content); } return { content, toolCalls: (msg && msg.tool_calls) || [] }; }
    const rd = r.body.getReader(), dec = new TextDecoder(); let buf = '';
    for (;;) {
      const { value, done } = await rd.read(); if (done) break; buf += dec.decode(value, { stream: true });
      let i; while ((i = buf.indexOf('\n')) >= 0) {
        const line = buf.slice(0, i).trim(); buf = buf.slice(i + 1); if (!line.startsWith('data:')) continue;
        const data = line.slice(5).trim(); if (data === '[DONE]') continue; let j; try { j = JSON.parse(data); } catch (e) { continue; }
        const dlt = j.choices && j.choices[0] && j.choices[0].delta; if (!dlt) continue;
        if (dlt.content) { content += dlt.content; onText(dlt.content); }
        if (dlt.tool_calls) for (const tc of dlt.tool_calls) { const k = tc.index || 0; calls[k] = calls[k] || { id: '', type: 'function', function: { name: '', arguments: '' } }; if (tc.id) calls[k].id = tc.id; if (tc.function) { if (tc.function.name) calls[k].function.name += tc.function.name; if (tc.function.arguments) calls[k].function.arguments += tc.function.arguments; } }
      }
    }
    return { content, toolCalls: calls.filter(Boolean) };
  }
  A.tutorStreamChat = streamChat;

  function speaker(ui) {
    let pend = 0, buf = '', stopped = false, waiters = [];
    const flushW = () => { if (pend === 0) { waiters.forEach((f) => f()); waiters = []; } };
    const out = (txt) => { const s = txt.trim(); if (!s || stopped) return; pend++; ui.state('speaking'); if (!A.speak(s, null, { queue: true, rate: P().rate, onboundary: () => ui.pulse(), onend: () => { pend = Math.max(0, pend - 1); flushW(); } })) { pend--; } };
    return {
      push(delta) { buf += delta; let m; while ((m = /^([\s\S]*?[.!?؟…:\n])(\s+|$)/.exec(buf)) && m[1].length > 12) { out(m[1]); buf = buf.slice(m[0].length); } },
      end() { out(buf); buf = ''; },
      done() { return new Promise((res) => { if (pend === 0) return res(); waiters.push(res); setTimeout(() => { pend = 0; flushW(); }, 60000); }); },
      cancel() { stopped = true; buf = ''; pend = 0; if ('speechSynthesis' in window) speechSynthesis.cancel(); flushW(); },
      reset() { stopped = false; },
    };
  }
  function pipelineEngine(p, ui, S, cfg) {
    const ear = listener(), mouth = speaker(ui); let stopped = false, ctl = null, inbox = null, typed = null;
    const msgs = [{ role: 'system', content: cfg.brief + '\nYour words are read aloud by a phone voice.' }];
    async function think(text) {
      msgs.push({ role: 'user', content: text }); ui.state('thinking'); mouth.reset();
      for (let step = 0; step < 4 && !stopped; step++) {
        ctl = new AbortController(); let res;
        try { res = await streamChat(p, msgs.slice(-24), chatTools(), (d) => { S.caption('m', d, false); mouth.push(d); }, ctl.signal); }
        catch (e) { if (stopped || ctl.signal.aborted) return; if (step === 0 && /HTTP 4\d\d/.test(e.message)) { try { res = await streamChat(p, msgs.slice(-24), null, (d) => { S.caption('m', d, false); mouth.push(d); }, ctl.signal); } catch (x) { ui.error(x.message); return; } } else { ui.error(e.message); return; } }
        mouth.end();
        if (res.toolCalls.length) {
          msgs.push({ role: 'assistant', content: res.content || null, tool_calls: res.toolCalls });
          for (const tc of res.toolCalls) { let args = {}; try { args = JSON.parse(tc.function.arguments || '{}'); } catch (e) { /* ignore */ } msgs.push({ role: 'tool', tool_call_id: tc.id, content: String(await S.run(tc.function.name, args)).slice(0, 6000) }); }
          continue;
        }
        msgs.push({ role: 'assistant', content: res.content }); S.caption('m', '', true); S.lastSay = res.content; break;
      }
      await mouth.done();
    }
    async function hear() {
      if (typed != null) { const x = typed; typed = null; return x; }
      ui.state('listening');
      const typedP = new Promise((res) => { inbox = res; });
      if (!ear.available()) return typedP;
      A.rec(true, t('mic')); const v = await Promise.race([ear.once(15000), typedP]); A.rec(false); ear.abort(); inbox = null; return v;
    }
    const E = {
      kind: 'pipeline',
      async start() {
        await think(cfg.opening); let misses = 0;
        while (!stopped && !S.ended) {
          const q = await hear(); if (stopped) break;
          if (!q) { if (++misses >= 3) { ui.notice(t('live_idle')); break; } continue; } misses = 0;
          if (q !== '\u0000') S.caption('u', q, true);
          if (intent(q) === 'stop') { await A.say(t('lt_bye'), null, { rate: P().rate }); break; }
          await think(q);
        }
        if (!stopped) ui.stop();
      },
      sendText(text) { if (inbox) { inbox(text); inbox = null; ear.abort(); } else { typed = text; E.interrupt(); } },
      interrupt() { if (ctl) ctl.abort(); mouth.cancel(); ui.state('listening'); },
      async see(on, video) { if (!on) return; const r = await A.lookOnce(''); if (r) E.sendText('[camera] ' + r); },
      stop() { stopped = true; if (ctl) ctl.abort(); mouth.cancel(); ear.abort(); if (inbox) inbox(''); A.rec(false); },
    };
    return E;
  }

  /* ---------- engine 4: offline spoken teacher ---------- */
  function offlineEngine(ui, S) {
    const ear = listener(); let stopped = false, quit = false, inbox = null, rate = P().rate, choiceRes = null;
    const L = () => A.S.lang;
    const say = async (text) => { if (stopped) return; S.caption('m', text, true); S.lastSay = text; ui.state('speaking'); await A.say(text, null, { rate, onboundary: () => ui.pulse() }); };
    async function ask(prompt, opts) {
      opts = opts || {}; if (prompt) await say(prompt); if (stopped) return '';
      for (let tries = 0; tries < 3 && !stopped; tries++) {
        ui.state('listening'); ui.choices(opts.choices || [], (v) => { if (choiceRes) choiceRes(v); });
        const typedP = new Promise((res) => { inbox = res; }); const tapP = new Promise((res) => { choiceRes = res; });
        let ans;
        if (ear.available()) { A.rec(true, t('mic')); ans = await Promise.race([ear.once(opts.ms || 12000), typedP, tapP]); A.rec(false); ear.abort(); }
        else ans = await Promise.race([typedP, tapP]);
        inbox = null; choiceRes = null; ui.choices([]);
        if (stopped) return '';
        if (ans && typeof ans === 'object') { S.caption('u', ans.label, true); return ans.value; }
        if (ans) {
          S.caption('u', ans, true); const it = intent(ans);
          if (it === 'stop') { quit = true; stopped = true; return ''; }
          if (it === 'repeat') { await say(S.lastSay); continue; }
          if (it === 'slower') { rate = Math.max(0.6, rate - 0.15); await say(t('lt_slower')); continue; }
          return ans;
        }
        if (tries < 2) await say(t('lt_didnt_hear'));
      }
      return '';
    }
    const TFc = () => [{ label: t('lt_true'), value: 'true' }, { label: t('lt_false'), value: 'false' }];
    async function tfQuiz(skill, n) {
      const pool = A.shuffle(VD.TF[skill] || VD.TF.reasoning).slice(0, n || 2); let ok = 0;
      for (const [st, truth, ex] of pool) {
        if (stopped) break; const a = await ask(t('lt_tf') + ' ' + st[L()], { choices: TFc() }); if (stopped) break;
        const v = a === 'true' ? true : a === 'false' ? false : yesNo(a);
        if (v === truth) { ok++; await say(t('lt_right') + ' ' + ex[L()]); } else await say((v == null ? t('lt_unclear') : t('lt_not_quite')) + ' ' + ex[L()]);
      }
      return pool.length ? ok / pool.length : 0;
    }
    const drills = {
      async memory() { let len = 3, best = 0, fails = 0; while (fails < 2 && len <= 9 && !stopped) { const seq = Array.from({ length: len }, () => A.ri(0, 9)); await say(t('lt_ds_listen', len)); ui.state('speaking'); await A.say(seq.join(', '), null, { rate: Math.min(rate, 0.8) }); const a = await ask(t('lt_ds_repeat'), { ms: 14000 }); if (stopped) break; if (toDigits(a) === seq.join('')) { best = len; len++; await say(t('lt_right')); } else { fails++; await say(t('lt_ds_was', seq.join(' '))); } } return BG.clamp((best - 2) / 6, 0, 1); },
      async attention() { const target = A.ri(1, 9); const seq = Array.from({ length: 12 }, () => (Math.random() < 0.3 ? target : A.ri(0, 9))); const n = seq.filter((x) => x === target).length; await say(t('lt_count', target)); await A.say(seq.join(', '), null, { rate: Math.min(rate, 0.85) }); const a = await ask(t('lt_count_q', target)); const v = toNumber(a); await say(v === n ? t('lt_right') + ' ' + n + '.' : t('lt_count_was', n)); return v === n ? 1 : v != null && Math.abs(v - n) === 1 ? 0.5 : 0; },
      async reasoning() { let ok = 0; for (let i = 0; i < 3 && !stopped; i++) { const a0 = A.ri(1, 6), s = A.ri(2, 5), k = A.ri(0, 2); const q = k === 0 ? [0, 1, 2, 3].map((j) => a0 + j * s) : k === 1 ? [0, 1, 2, 3].map((j) => a0 * Math.pow(2, j)) : [0, 1, 2, 3].map((j) => j * j + a0); const ans = k === 0 ? a0 + 4 * s : k === 1 ? a0 * 16 : 16 + a0; const v = toNumber(await ask(t('lt_seq', q.join(', ')))); if (stopped) break; if (v === ans) { ok++; await say(t('lt_right')); } else await say(t('lt_seq_was', ans)); } return ok / 3; },
      async observation() { let ok = 0; const items = A.shuffle(D.OBS).slice(0, 3); const ch = [{ label: t('cls_obs'), value: 'obs' }, { label: t('cls_int'), value: 'int' }]; for (const it of items) { if (stopped) break; const a = await ask(t('lt_obs') + ' ' + it.s[L()], { choices: ch }); if (stopped) break; const v = a === 'obs' || a === 'int' ? a : has(a, VD.WORDS.obs) ? 'obs' : has(a, VD.WORDS.int) ? 'int' : null; if (v === it.kind) { ok++; await say(t('lt_right') + ' ' + t(it.kind === 'obs' ? 'obs_is_obs' : 'obs_is_int')); } else await say(t('lt_not_quite') + ' ' + t(it.kind === 'obs' ? 'obs_is_obs' : 'obs_is_int')); } return ok / items.length; },
      async flexibility() { let ok = 0; for (let i = 0; i < 4 && !stopped; i++) { const w = D.COLORS[A.ri(0, 3)], ink = A.shuffle(D.COLORS.filter((c) => c.id !== w.id))[0]; ui.stroop(t('col_' + w.id), ink.hex); const a = await ask(i ? '' : t('lt_stroop'), { choices: D.COLORS.map((c) => ({ label: t('col_' + c.id), value: 'c:' + c.id })), ms: 8000 }); ui.stroop(null); if (stopped) break; const v = /^c:/.test(a) ? a.slice(2) : colorOf(a); if (v === ink.id) { ok++; await say(t('lt_right')); } else await say(t('lt_ink_was', t('col_' + ink.id))); } return ok / 4; },
      async regulation() { await say(t('lt_breath_intro')); for (let c = 0; c < 3 && !stopped; c++) for (const k of ['br_in', 'br_hold', 'br_out', 'br_hold']) { if (stopped) break; ui.state('speaking'); await A.say(t(k), null, { rate: 0.8 }); A.buzz(k === 'br_in' ? 120 : 40); await new Promise((r) => setTimeout(r, 3000)); } await say(t('lt_breath_done')); return null; },
      async voice() { const topic = VD.TALK[A.ri(0, VD.TALK.length - 1)][L()]; const a = await ask(t('lt_talk') + ' ' + topic, { ms: 20000 }); if (stopped || !a) return 0; const words = BG.wordCount(a), fil = BG.countFillers(a, L(), A.S.flags.strictFillers); await say(t('lt_talk_fb', words, fil)); return BG.clamp(Math.min(words, 30) / 30 - fil * 0.15, 0, 1); },
      async strategy() { let node = D.SCEN.nodes[D.SCEN.start], pts = 0; while (node && !stopped) { const opts = node.o.map((o, i) => ({ label: (i + 1) + '. ' + o.t[L()], value: 'o' + (i + 1) })); const a = await ask(node.q[L()] + ' ' + node.o.map((o, i) => t('lt_option', i + 1) + ' ' + o.t[L()]).join(' '), { choices: opts, ms: 15000 }); if (stopped) break; const k = /^o\d$/.test(a) ? +a.slice(1) : choice(a); if (!k) { await say(t('lt_unclear')); continue; } const o = node.o[k - 1]; pts += o.pts; await say(o.tag === 'escalate' ? t('rec_escalate') : o.tag === 'concede' ? t('rec_concede') : t('lt_good_move')); node = o.next ? D.SCEN.nodes[o.next] : null; } return pts / 100; },
      async mastery() { const a = await ask(t('lt_goal_q'), { ms: 20000 }); if (a && a.length > 8) { A.S.memory.push({ id: Date.now(), kind: 'note', text: a.slice(0, 300), ts: Date.now() }); A.save(); await say(t('lt_goal_saved')); return 1; } return 0; },
    };
    drills.integrated = drills.reasoning; drills.selfawareness = drills.reasoning; drills.nonverbal = drills.observation; drills.balance = drills.regulation;
    async function lesson(l) {
      const info = D.EXINFO[l.ex][L()], skill = D.SKILL_OF[l.ex];
      await say(t('lt_lesson_intro', l.t[L()])); await say(info[0]); await say(info[1]);
      const q = await tfQuiz(skill, 2); if (stopped) return;
      await say(t('lt_drill_now'));
      const d = await (drills[skill] || drills.reasoning)(); if (stopped) return;
      const parts = [q].concat(d == null ? [] : [d]); const score = Math.round(BG.mean(parts) * 100);
      A.record('tutor', null, { score, skill, mistakes: [] }, 0);
      await say(t('lt_score', score) + ' ' + t(score >= 85 ? 'rec_band_high' : score >= 60 ? 'rec_band_mid' : 'rec_band_low'));
      const nl = A.nextLesson(); const a = await ask(nl ? t('lt_next_q', nl.t[L()]) : t('lt_more_q'), { choices: TFc().map((c, i) => ({ label: i ? t('no') : t('yes'), value: i ? 'false' : 'true' })) });
      if (!stopped && (a === 'true' || yesNo(a) === true || intent(a) === 'next')) await lesson(nl || l);
    }
    const E = {
      kind: 'offline',
      async start(cfg) {
        const w = A.weakest(), nl = A.nextLesson();
        if (cfg.mode === 'lesson') await lesson(cfg.lessonObj || nl || D.LESSONS[0]);
        else if (cfg.mode === 'drill') { const sk = (w && w.skill) || 'memory'; await say(t('lt_drill_on', t('sk_' + sk))); const d = await (drills[sk] || drills.memory)(); if (d != null && !stopped) { const sc = Math.round(d * 100); A.record('tutor', null, { score: sc, skill: sk, mistakes: [] }, 0); await say(t('lt_score', sc)); } }
        await say(t('lt_menu'));
        while (!stopped) {
          const a = await ask('', { choices: [{ label: t('lt_c_lesson'), value: 'teach' }, { label: t('lt_c_quiz'), value: 'quiz' }, { label: t('lt_c_drill'), value: 'drill' }, { label: t('lt_c_breathe'), value: 'breathe' }, { label: t('lt_c_stop'), value: 'stop' }], ms: 15000 });
          if (stopped || !a) break; const it = ['teach', 'quiz', 'drill', 'breathe', 'stop'].includes(a) ? a : intent(a);
          if (it === 'stop') break;
          if (it === 'teach') await lesson(A.nextLesson() || D.LESSONS[0]);
          else if (it === 'quiz') { const sk = A.shuffle(Object.keys(VD.TF))[0]; const s = await tfQuiz(sk, 3); if (!stopped) { A.record('tutor', null, { score: Math.round(s * 100), skill: sk, mistakes: [] }, 0); await say(t('lt_score', Math.round(s * 100))); } }
          else if (it === 'drill') { const sk = (A.weakest() && A.weakest().skill) || 'memory'; await say(t('lt_drill_on', t('sk_' + sk))); const d = await (drills[sk] || drills.memory)(); if (d != null && !stopped) { A.record('tutor', null, { score: Math.round(d * 100), skill: sk, mistakes: [] }, 0); await say(t('lt_score', Math.round(d * 100))); } }
          else if (it === 'breathe') await drills.regulation();
          else { await say(A.localMaster ? A.localMaster(a) : t('m_default')); }
          if (!stopped) await say(t('lt_menu_short'));
        }
        if (quit || !stopped) { stopped = false; await say(t('lt_bye')); ui.stop(); }
      },
      sendText(text) { if (inbox) { inbox(text); inbox = null; ear.abort(); } },
      interrupt() { if ('speechSynthesis' in window) speechSynthesis.cancel(); },
      async see(on) { if (!on) return; const r = await A.lookOnce(''); if (r) await say(r.replace(/^Local measurements: /, '')); },
      stop() { stopped = true; if ('speechSynthesis' in window) speechSynthesis.cancel(); ear.abort(); if (inbox) inbox(''); if (choiceRes) choiceRes(''); A.rec(false); },
    };
    E.drills = drills; E.lesson = lesson;
    return E;
  }

  /* ---------- engine choice ---------- */
  A.tutorEngine = () => {
    const live = A.provider('live');
    if (live && live.kind === 'gemini-live') return { kind: 'gemini', p: live };
    if (live && live.kind === 'openai-realtime') return { kind: 'openai', p: live };
    const chat = A.provider('coaching') || A.provider('reasoning');
    if (chat && (!chat.kind || chat.kind === 'chat')) return { kind: 'pipeline', p: chat };
    return { kind: 'offline', p: null };
  };

  /* ---------- screen ---------- */
  SC.tutor = () => {
    const box = A.view('s_tutor'), pr = P(), eng = A.tutorEngine();
    const face = A.botFace ? A.botFace() : h('div'); face.classList.add('bot-xl'); face.setAttribute('data-mood', 'idle');
    const stateL = h('div', { class: 'lt-state', 'aria-live': 'polite' }, t('lt_ready'));
    const capBox = h('div', { class: 'lt-captions', 'aria-live': 'polite' }), chBox = h('div', { class: 'row wrap lt-choices' }), stroop = h('div', { class: 'stroopword hidden center' }), toolL = h('div', { class: 'muted small center' }), timer = h('span', { class: 'muted small', dir: 'ltr' });
    const video = h('video', { playsinline: 'true', muted: 'true', autoplay: 'true', class: 'lt-cam hidden' }); video.muted = true;
    const mode = h('select', { class: 'inp', 'aria-label': t('lt_mode') }, ['lesson', 'conversation', 'drill', 'language'].map((m) => h('option', Object.assign({ value: m }, pr.mode === m ? { selected: 'selected' } : {}), t('lt_m_' + m))));
    const target = h('select', { class: 'inp' + (pr.mode === 'language' ? '' : ' hidden'), 'aria-label': t('lang') }, ['ar', 'en', 'fr'].map((l) => h('option', Object.assign({ value: l }, pr.target === l ? { selected: 'selected' } : {}), { ar: 'العربية', en: 'English', fr: 'Français' }[l])));
    mode.onchange = () => { pr.mode = mode.value; target.classList.toggle('hidden', mode.value !== 'language'); A.save(); };
    target.onchange = () => { pr.target = target.value; A.save(); };
    const topic = h('input', { class: 'inp', dir: 'auto', placeholder: t('lt_topic_ph'), maxlength: 200 });
    const txt = h('input', { class: 'inp', dir: 'auto', placeholder: t('lt_type_ph'), onkeydown: (e) => { if (e.key === 'Enter') sendTyped(); } });
    const startB = h('button', { class: 'btn gold wide lt-go', onclick: () => (sess ? stopSession() : startSession()) }, '▶ ' + t('lt_start'));
    const intB = h('button', { class: 'btn', disabled: 'disabled', onclick: () => sess && sess.E.interrupt() }, '✋ ' + t('lt_interrupt'));
    const seeB = h('button', { class: 'btn', disabled: 'disabled', onclick: toggleSee }, '👁 ' + t('lt_see'));
    const duplex = h('label', { class: 'chk small' }, h('input', Object.assign({ type: 'checkbox', onchange: (e) => { pr.duplex = e.target.checked; A.save(); } }, pr.duplex ? { checked: 'checked' } : {})), h('span', {}, t('lt_duplex')));
    const badge = h('span', { class: 'bdg ' + (eng.kind === 'gemini' || eng.kind === 'openai' ? 'ok' : eng.kind === 'pipeline' ? 'partial' : '') }, t('lt_e_' + eng.kind) + (eng.p ? ' · ' + eng.p.name : ''));
    face.addEventListener('click', () => { if (!sess) return startSession(); sess.E.interrupt(); });
    let sess = null, curState = 'idle', tick = null, camStream = null, seeing = false;
    const ui = {
      state(s) { curState = s; face.setAttribute('data-mood', { listening: 'listening', speaking: 'speaking', thinking: 'thinking', idle: 'idle' }[s] || 'idle'); stateL.textContent = t('lt_s_' + s); stateL.className = 'lt-state s-' + s; },
      stateIs: (s) => curState === s,
      level(l) { face.style.setProperty('--lvl', Math.min(1, l * 5).toFixed(2)); face.classList.toggle('lip', l > 0.004); },
      userLevel(l) { stateL.style.setProperty('--u', Math.min(1, l * 8).toFixed(2)); },
      pulse() { face.classList.add('lip'); face.style.setProperty('--lvl', (0.4 + Math.random() * 0.6).toFixed(2)); setTimeout(() => face.classList.remove('lip'), 180); },
      captions(list) { capBox.replaceChildren(...list.slice(-12).map((x) => h('div', { class: 'msg ' + x.r, dir: 'auto' }, x.text))); capBox.scrollTop = capBox.scrollHeight; },
      choices(list, cb) { chBox.replaceChildren(...list.map((c) => h('button', { class: 'btn small', onclick: () => cb(c) }, c.label))); },
      stroop(word, hex) { if (!word) return stroop.classList.add('hidden'); stroop.textContent = word; stroop.style.color = hex; stroop.classList.remove('hidden'); },
      tool(name) { toolL.textContent = '⚙ ' + name; setTimeout(() => (toolL.textContent = ''), 4000); },
      error(m) { A.toast(m); S0 && S0.caption('m', '⚠ ' + m, true); },
      notice(m) { A.toast(m); },
      stop: () => stopSession(),
    };
    let S0 = null;
    async function startSession() {
      if (!(await A.confirm(t(eng.kind === 'offline' || eng.kind === 'pipeline' ? 'lt_confirm_local' : 'lt_confirm_live', eng.p ? eng.p.name : '')))) return;
      const S = controller(ui); S0 = S; const cfg = { brief: brief(mode.value, topic.value.trim(), target.value), opening: opening(mode.value, topic.value.trim(), target.value), mode: mode.value };
      const E = eng.kind === 'gemini' ? geminiEngine(eng.p, ui, S, cfg) : eng.kind === 'openai' ? openaiEngine(eng.p, ui, S, cfg) : eng.kind === 'pipeline' ? pipelineEngine(eng.p, ui, S, cfg) : offlineEngine(ui, S);
      sess = { E, S, t0: Date.now() }; A.audit('tutor_start', eng.kind);
      startB.textContent = '■ ' + t('lt_stop'); startB.classList.remove('gold'); startB.classList.add('danger'); intB.removeAttribute('disabled'); seeB.removeAttribute('disabled'); mode.disabled = true; target.disabled = true; topic.disabled = true;
      if (eng.kind === 'gemini' || eng.kind === 'openai') A.rec(true, t('lt_live'));
      tick = setInterval(() => { const s = Math.floor((Date.now() - sess.t0) / 1000); timer.textContent = Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0') + ' / ' + pr.maxMin + ':00'; if (s >= pr.maxMin * 60) { A.toast(t('lt_timeout', pr.maxMin)); stopSession(); } }, 1000);
      ui.state('thinking');
      try { await E.start(cfg); } catch (e) { ui.error(e.message || String(e)); stopSession(); }
    }
    function stopSession() {
      if (!sess) return; const { E, S } = sess; sess = null; clearInterval(tick);
      try { E.stop(); } catch (e) { /* ignore */ } stopCam(); A.rec(false); ui.state('idle'); ui.choices([]); ui.stroop(null);
      startB.textContent = '▶ ' + t('lt_start'); startB.classList.add('gold'); startB.classList.remove('danger'); intB.setAttribute('disabled', 'disabled'); seeB.setAttribute('disabled', 'disabled'); mode.disabled = false; target.disabled = false; topic.disabled = false;
      const msgs = S.transcript.filter((x) => x.text && x.text.trim());
      if (msgs.length >= 2) { (A.S.chats = A.S.chats || []).unshift({ id: Date.now().toString(36), agentId: 'master', title: '🎧 ' + t('lt_title') + ' · ' + new Date().toLocaleDateString(), ts: Date.now(), msgs: msgs.slice(-60).map((x) => ({ r: x.r, text: x.text, ts: Date.now() })) }); A.S.chats = A.S.chats.slice(0, 40); A.save(); A.toast(t('lt_saved')); }
      A.audit('tutor_stop', E.kind);
      if (S.after.length) setTimeout(() => S.after.forEach((f) => f()), 300);
    }
    function sendTyped() { const v = txt.value.trim(); if (!v || !sess) return; txt.value = ''; if (sess.E.kind === 'offline' || sess.E.kind === 'pipeline') sess.E.sendText(v); else sess.E.sendText(v); }
    async function toggleSee() {
      if (!sess) return;
      if (seeing) { stopCam(); sess.E.see(false, video); return; }
      if (sess.E.kind === 'gemini') {
        if (!(await A.confirm(t('lt_see_q_stream')))) return;
        try { camStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 640 } }, audio: false }); } catch (e) { return A.toast(t('perm_cam_denied')); }
        video.srcObject = camStream; video.classList.remove('hidden'); try { await video.play(); } catch (e) { /* ignore */ } seeing = true; seeB.classList.add('gold'); A.rec(true, t('lt_live') + ' + ' + t('camera')); A.audit('tutor_camera_on'); sess.E.see(true, video);
      } else if (sess.E.kind === 'openai') {
        if (!(await A.confirm(t('vis_ai_confirm')))) return;
        try { camStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' }, audio: false }); video.srcObject = camStream; await video.play(); await new Promise((r) => setTimeout(r, 600)); await sess.E.see(true, video); } catch (e) { A.toast(t('perm_cam_denied')); } stopCam();
      } else sess.E.see(true, video);
    }
    function stopCam() { seeing = false; seeB.classList.remove('gold'); if (camStream) camStream.getTracks().forEach((x) => x.stop()); camStream = null; video.srcObject = null; video.classList.add('hidden'); if (sess && (sess.E.kind === 'gemini' || sess.E.kind === 'openai')) A.rec(true, t('lt_live')); }
    A.onLeave(() => stopSession());
    const upgrade = eng.kind === 'gemini' || eng.kind === 'openai' ? null : h('div', { class: 'card' }, h('h3', {}, t('lt_up_title')), h('p', { class: 'small' }, t(eng.kind === 'offline' ? 'lt_up_offline' : 'lt_up_pipeline')), h('button', { class: 'btn small gold', onclick: () => A.go('network') }, t('lt_up_btn')));
    box.append(h('div', { class: 'lt-stage' }, h('div', { class: 'row wrap lt-top' }, badge, timer), face, stateL, stroop, toolL, video,
      h('div', { class: 'row wrap center lt-ctrl' }, intB, seeB), startB, chBox, capBox, h('div', { class: 'row' }, txt, h('button', { class: 'btn', onclick: sendTyped }, t('send')))),
      h('div', { class: 'card' }, h('div', { class: 'kv' }, h('span', {}, t('lt_mode')), mode), target, topic, eng.kind === 'gemini' ? duplex : null, h('p', { class: 'muted small' }, t('lt_how_' + eng.kind))), upgrade);
  };
})();
