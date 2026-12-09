/* Hardware-facing labs: voice, shadowing, camera, balance, device diagnostics. */
(function () {
  'use strict';
  const A = window.A, BG = window.BG, h = A.h, t = A.t;
  const SC = ['confidence', 'calm', 'instruct', 'story', 'negotiate', 'public'];
  A.SCENARIOS = SC;

  /* ---------- Voice laboratory ---------- */
  A.ex.voicelab = (box, o, fin) => {
    let sc = (o.opts && o.opts.sc) || 'confidence'; const SR = A.SR(), NSR = A.nativeSR(), aiOK = !!A.provider('speech');
    const consent = h('input', { type: 'checkbox', id: 'vc-consent' });
    const aiChk = aiOK ? h('input', Object.assign({ type: 'checkbox', onchange: (e) => { A.S.prefs.aiSpeech = e.target.checked; A.save(); setNote(); } }, A.S.prefs.aiSpeech ? { checked: 'checked' } : {})) : null;
    const sel = h('select', { class: 'inp', 'aria-label': t('vc_situation') }, SC.map((k) => h('option', Object.assign({ value: k }, k === sc ? { selected: 'selected' } : {}), t('vs_' + k))));
    const prompt = h('p', { class: 'quote' }, t('vp_' + sc)); sel.onchange = () => { sc = sel.value; prompt.textContent = t('vp_' + sc); };
    const start = h('button', { class: 'btn gold', disabled: 'disabled', onclick: begin }, t('rec_start'));
    consent.onchange = () => { if (consent.checked) start.removeAttribute('disabled'); else start.setAttribute('disabled', 'disabled'); };
    const lvl = h('i'), meter = h('div', { class: 'meter' }, lvl), clock = h('b', { dir: 'ltr' }, '0:00'), tx = h('p', { class: 'muted', dir: 'auto' }), note = h('p', { class: 'muted small' });
    const mode = () => (aiOK && A.S.prefs.aiSpeech ? 'ai' : SR ? 'web' : NSR ? 'native' : 'manual');
    const manual = h('textarea', { class: 'inp', rows: 3, placeholder: t('vc_manual'), dir: 'auto' });
    function setNote() { const m = mode(); note.textContent = t('vc_mode_' + m); manual.classList.toggle('hidden', m !== 'manual'); }
    const stopBtn = h('button', { class: 'btn danger hidden', onclick: () => stop() }, t('rec_stop'));
    box.append(h('div', { class: 'stage' }, h('label', { class: 'chk' }, consent, h('span', {}, t('vc_consent'))), aiChk ? h('label', { class: 'chk' }, aiChk, h('span', {}, t('vc_ai_consent'))) : null, h('label', {}, t('vc_situation')), sel, prompt, h('div', { class: 'row' }, start, stopBtn), meter, h('div', { class: 'center' }, clock), tx, manual, note));
    setNote();
    let stream, ctx, rec, mr, chunks = [], nl = [], running = false, finalT = '', cur = '', t0 = 0, m0 = 'manual'; const vols = [], pits = []; let longP = 0, silentSince = null, spoke = false, voiced = 0, total = 0;
    const nOpts = () => ({ language: A.tag(), maxResults: 1, partialResults: true, popup: false });
    function stopAll() {
      running = false; try { if (rec) rec.stop(); } catch (e) { /* ignore */ }
      if (m0 === 'native' && NSR) { finalT += cur + ' '; cur = ''; try { NSR.stop(); } catch (e) { /* ignore */ } nl.forEach((x) => x.then((hd) => hd && hd.remove && hd.remove()).catch(() => {})); nl = []; }
      if (stream) stream.getTracks().forEach((x) => x.stop()); try { if (ctx) ctx.close(); } catch (e) { /* ignore */ }
      stream = null; A.rec(false); A.audit('rec_off', 'mic');
    }
    A.onLeave(() => { if (running) { try { if (mr && mr.state !== 'inactive') mr.stop(); } catch (e) { /* ignore */ } stopAll(); } });
    async function begin() {
      m0 = mode();
      try { stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } }); }
      catch (e) { A.toast(t('perm_mic_denied')); A.audit('mic_denied'); return; }
      A.audit('mic_granted', m0); A.rec(true, t('mic')); running = true; t0 = Date.now();
      const AC = window.AudioContext || window.webkitAudioContext; ctx = new AC(); const src = ctx.createMediaStreamSource(stream), an = ctx.createAnalyser(); an.fftSize = 2048; src.connect(an); const buf = new Float32Array(an.fftSize);
      if (m0 === 'web') {
        rec = new SR(); rec.lang = A.tag(); rec.continuous = true; rec.interimResults = true;
        rec.onresult = (e) => { let interim = ''; for (let i = e.resultIndex; i < e.results.length; i++) { const r = e.results[i]; if (r.isFinal) finalT += r[0].transcript + ' '; else interim += r[0].transcript; } tx.textContent = finalT + interim; };
        rec.onend = () => { if (running) { try { rec.start(); } catch (e) { /* ignore */ } } }; rec.onerror = () => {};
        try { rec.start(); } catch (e) { /* ignore */ }
      } else if (m0 === 'native') {
        try {
          await NSR.requestPermissions();
          nl.push(Promise.resolve(NSR.addListener('partialResults', (d) => { cur = (d && d.matches && d.matches[0]) || cur; tx.textContent = finalT + cur; })));
          nl.push(Promise.resolve(NSR.addListener('listeningState', (d) => { if (d && d.status === 'stopped') { finalT += cur + ' '; cur = ''; if (running) Promise.resolve(NSR.start(nOpts())).catch(() => {}); } })));
          await NSR.start(nOpts());
        } catch (e) { note.textContent = t('vc_native_fail'); }
      } else if (m0 === 'ai' && window.MediaRecorder) {
        chunks = []; try { mr = new MediaRecorder(stream); mr.ondataavailable = (e) => e.data && e.data.size && chunks.push(e.data); mr.start(1000); } catch (e) { mr = null; }
      }
      start.classList.add('hidden'); stopBtn.classList.remove('hidden'); consent.disabled = true; sel.disabled = true; if (aiChk) aiChk.disabled = true;
      A.every(() => {
        an.getFloatTimeDomainData(buf); const r = BG.rms(buf); lvl.style.width = Math.min(100, r * 400) + '%';
        if (spoke) total++;
        if (r > 0.02) { if (spoke && silentSince && Date.now() - silentSince > 1200) longP++; silentSince = null; spoke = true; voiced++; vols.push(r); const p = BG.pitch(buf, ctx.sampleRate); if (p) pits.push(p); }
        else if (spoke && !silentSince) silentSince = Date.now();
        const s = Math.floor((Date.now() - t0) / 1000); clock.textContent = Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
      }, 100);
    }
    async function stop() {
      const dur = (Date.now() - t0) / 1000; if (dur < 5) { A.toast(t('vc_short')); return; }
      stopBtn.disabled = true; let text = '';
      if (m0 === 'ai' && mr) {
        const done = new Promise((r) => { mr.onstop = r; }); try { mr.stop(); } catch (e) { /* ignore */ } await done; stopAll(); A.clearTimers();
        note.textContent = t('loading');
        try { text = await A.aiTranscribe(new Blob(chunks, { type: mr.mimeType || 'audio/webm' })); tx.textContent = text; A.audit('audio_sent', A.provider('speech').name); } catch (e) { A.toast(e.message); }
      } else { stopAll(); A.clearTimers(); text = m0 === 'manual' ? manual.value : finalT; }
      const r = BG.speechReport({ transcript: text, durSec: dur, longPauses: longP, volumes: vols, pitches: pits, voicedFrames: voiced, totalFrames: total, lang: A.S.lang, strict: A.S.flags.strictFillers });
      const desc = [[t('vc_median'), r.medianHz == null ? '–' : r.medianHz + ' Hz'], [t('vc_range'), r.range == null ? '–' : r.range + ' st'], [t('vc_talk'), r.talk == null ? '–' : r.talk + '%']];
      const extra = h('div', {}, h('h3', {}, t('vc_breakdown')), h('ul', {}, r.parts.map((p) => h('li', {}, t('vcrit_' + p.k) + ': ' + Math.round(p.pts) + '/' + p.max))), h('h3', {}, t('vc_desc')), h('ul', { class: 'small' }, desc.map(([k, v]) => h('li', {}, k + ': ', h('span', { dir: 'ltr' }, v)))), h('p', { class: 'muted small' }, t('vc_disclaimer')));
      fin({ score: r.score, mistakes: r.mistakes, detail: t('vc_res', r.wpm == null ? '–' : r.wpm, r.fillers == null ? '–' : r.fillers, r.longPauses), extra });
    }
  };

  /* ---------- Voice learning: shadowing (Master speaks, you repeat) ---------- */
  A.labs.shadow = (box) => {
    let idx = 0;
    const phrase = h('p', { class: 'quote', dir: 'auto' }), heard = h('p', { class: 'muted', dir: 'auto' }), score = h('p', { class: 'big' }, '');
    const show = () => { phrase.textContent = t('shadow_' + (idx % 6 + 1)); heard.textContent = ''; score.textContent = ''; };
    show();
    const listen = h('button', { class: 'btn', onclick: () => { if (!A.speak(phrase.textContent)) A.toast(t('no_tts')); } }, t('shadow_listen'));
    const repeat = h('button', { class: 'btn gold', onclick: async () => {
      if (!A.canListen()) return A.toast(t('vc_nosr'));
      if (!(await A.confirm(t('shadow_confirm')))) return;
      A.rec(true, t('mic')); A.audit('mic_on', 'shadow');
      try {
        const said = await A.listenOnce(); heard.textContent = said || '–';
        const sim = Math.round(BG.similarity(phrase.textContent, said) * 100); score.textContent = sim + '%';
        A.record('shadow', null, { score: sim, mistakes: sim < 70 ? [{ k: 'pron', n: 100 - sim }] : [] }, 1);
      } catch (e) { A.toast(e.message || t('perm_mic_denied')); }
      A.rec(false);
    } }, t('shadow_repeat'));
    box.append(h('div', { class: 'stage' }, phrase, h('div', { class: 'row wrap' }, listen, repeat, h('button', { class: 'btn', onclick: () => { idx++; show(); } }, t('next'))), heard, score));
  };

  /* ---------- Camera lab ---------- */
  A.labs.camera = (box) => {
    const consent = h('input', { type: 'checkbox' }), facing = h('select', { class: 'inp', 'aria-label': t('cam_facing') }, h('option', { value: 'user' }, t('cam_front')), h('option', { value: 'environment' }, t('cam_rear')));
    const start = h('button', { class: 'btn gold', disabled: 'disabled', onclick: begin }, t('cam_start')), stopB = h('button', { class: 'btn danger hidden', onclick: () => finish() }, t('rec_stop'));
    consent.onchange = () => { if (consent.checked) start.removeAttribute('disabled'); else start.setAttribute('disabled', 'disabled'); };
    const wrap = h('div', { class: 'camwrap hidden' }), video = h('video', { playsinline: 'true', muted: 'true', autoplay: 'true', class: 'cam' }), overlay = h('canvas', { class: 'camov' });
    wrap.append(video, overlay); video.muted = true;
    const hud = h('div', { class: 'hud', 'aria-live': 'polite' }), out = h('div');
    const FD = 'FaceDetector' in window, V = A.vision || {};
    const visState = h('p', { class: 'muted small' }), visBtn = h('button', { class: 'btn small' });
    async function drawVis() {
      if (V.ready) { visState.textContent = t('vis_ready'); visBtn.classList.add('hidden'); return; }
      const src = A.visionSource ? await A.visionSource() : 'cdn';
      visState.textContent = src === 'local' ? t('vis_local') : t('vis_cdn', V.sizeMB || 24); visBtn.textContent = t('vis_load'); visBtn.classList.remove('hidden');
    }
    visBtn.onclick = async () => {
      const src = await A.visionSource(); if (src !== 'local' && !(await A.confirm(t('vis_confirm', V.sizeMB || 24)))) return;
      visBtn.disabled = true;
      try { await A.loadVision((m) => (visState.textContent = m)); A.toast(t('vis_ready')); } catch (e) { visState.textContent = t('vis_fail', e.message || e); A.S.errors.push({ ts: Date.now(), m: 'vision: ' + String(e.message || e).slice(0, 160) }); A.save(); }
      visBtn.disabled = false; drawVis();
    };
    if (A.loadVision) drawVis(); else visState.textContent = '';
    const aiBtn = A.provider('vision') ? h('button', { class: 'btn small hidden', onclick: aiFrame }, t('vis_ai')) : null;
    box.append(h('div', { class: 'stage' }, h('p', { class: 'muted' }, t('cam_note', FD ? t('cam_fd_yes') : t('cam_fd_no'))), visState, A.loadVision ? visBtn : null,
      h('label', { class: 'chk' }, consent, h('span', {}, t('cam_consent'))), facing, h('div', { class: 'row wrap' }, start, stopB, aiBtn), wrap, hud, out));
    let stream, running = false, fd, t0 = 0, sess = null; const stills = []; let centered = 0, faceN = 0, last = null, base = [], busy = false, prevG = null, drops = 0, path = [];
    const cv = document.createElement('canvas'); cv.width = 64; cv.height = 48; const cx = cv.getContext('2d', { willReadFrequently: true });
    function stopAll() { running = false; if (stream) stream.getTracks().forEach((x) => x.stop()); stream = null; A.rec(false); A.audit('rec_off', 'camera'); wrap.classList.add('hidden'); if (aiBtn) aiBtn.classList.add('hidden'); }
    A.onLeave(() => { if (running) stopAll(); });
    async function begin() {
      try { stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: facing.value, width: { ideal: 640 }, height: { ideal: 480 } }, audio: false }); }
      catch (e) { A.toast(t('perm_cam_denied')); A.audit('cam_denied'); return; }
      A.audit('cam_granted'); A.rec(true, t('camera')); running = true; t0 = Date.now(); video.srcObject = stream; wrap.classList.remove('hidden');
      const mirror = facing.value === 'user' ? 'scaleX(-1)' : 'none'; video.style.transform = mirror; overlay.style.transform = mirror;
      try { await video.play(); } catch (e) { /* autoplay */ }
      sess = V.ready ? A.visionSession() : null;
      if (!sess && FD) { try { fd = new window.FaceDetector({ fastMode: true, maxDetectedFaces: 1 }); } catch (e) { fd = null; } }
      start.classList.add('hidden'); stopB.classList.remove('hidden'); if (aiBtn) aiBtn.classList.remove('hidden'); consent.disabled = true; facing.disabled = true; out.replaceChildren();
      A.every(tick, sess ? 100 : 200);
    }
    function draw(lm) {
      const w = overlay.width = video.clientWidth, hh = overlay.height = video.clientHeight, g = overlay.getContext && overlay.getContext('2d'); if (!g) return;
      g.clearRect(0, 0, w, hh); if (!lm) return; g.fillStyle = 'rgba(201,162,75,.85)';
      for (let i = 0; i < lm.length; i += 6) g.fillRect(lm[i].x * w - 1, lm[i].y * hh - 1, 2, 2);
      g.fillStyle = '#f2ead8'; for (let i = 468; i < Math.min(478, lm.length); i++) g.fillRect(lm[i].x * w - 1.5, lm[i].y * hh - 1.5, 3, 3);
    }
    async function tick() {
      if (!running || !video.videoWidth) return;
      cx.drawImage(video, 0, 0, 64, 48); const d = cx.getImageData(0, 0, 64, 48).data; const g = new Uint8Array(64 * 48);
      for (let i = 0; i < g.length; i++) g[i] = (d[i * 4] + d[i * 4 + 1] + d[i * 4 + 2]) / 3;
      if (prevG) { let s = 0; for (let i = 0; i < g.length; i++) s += Math.abs(g[i] - prevG[i]); stills.push(BG.clamp(100 - (s / g.length / 255 * 100) * 8, 0, 100)); } prevG = g;
      const hints = [], lines = [];
      if (sess) {
        const r = sess.frame(video, performance.now());
        if (r && r.face) {
          faceN++; draw(r.lm); const n = r.lm[1]; const ok = Math.abs(n.x - 0.5) < 0.15 && Math.abs(n.y - 0.48) < 0.2; if (ok) centered++; else hints.push(t('cam_center'));
          if (r.pose) { lines.push(t('vis_head', r.pose.yaw, r.pose.pitch, r.pose.roll)); if (Math.abs(r.pose.yaw) > 25) hints.push(t('vis_turned')); if (r.pose.pitch < -15 || r.pose.pitch > 20) hints.push(t('cam_head_low')); }
          if (r.gaze) lines.push(t('vis_gaze', Math.abs(r.gaze.h) < 0.25 && Math.abs(r.gaze.v) < 0.35 ? t('vis_center') : t('vis_away')) + ' · ' + t('vis_blinks', r.blinks || 0));
          if (r.posture) { lines.push(t('vis_tilt', r.posture.shoulderTilt)); if (r.posture.shoulderTilt > 8) hints.push(t('vis_level')); }
        } else if (r) { draw(null); hints.push(t('cam_noface')); }
      } else if (fd && !busy) {
        busy = true;
        try {
          const faces = await fd.detect(video);
          if (faces.length) {
            const b = faces[0].boundingBox, fx = (b.x + b.width / 2) / video.videoWidth, fy = (b.y + b.height / 2) / video.videoHeight, fw = b.width / video.videoWidth; faceN++;
            if (last) path.push(Math.abs(fx - last.x) + Math.abs(fy - last.y)); last = { x: fx, y: fy };
            if (base.length < 15) base.push(fy);
            const ok = Math.abs(fx - 0.5) < 0.15 && Math.abs(fy - 0.45) < 0.2; if (ok) centered++;
            if (!ok) hints.push(t('cam_center')); if (fw < 0.2) hints.push(t('cam_closer')); if (fw > 0.55) hints.push(t('cam_back'));
            if (base.length >= 15 && fy - BG.mean(base) > 0.1) { drops++; hints.push(t('cam_head_low')); }
          } else hints.push(t('cam_noface'));
        } catch (e) { fd = null; } busy = false;
      }
      const still = stills.length ? Math.round(BG.mean(stills.slice(-10))) : 0;
      hud.replaceChildren(h('div', {}, t('cam_still') + ': ' + still + '%'), ...lines.map((x) => h('div', { class: 'small' }, x)), ...hints.map((x) => h('div', { class: 'warn' }, x)));
    }
    async function aiFrame() {
      if (!video.videoWidth) return; if (!(await A.confirm(t('vis_ai_confirm')))) return;
      const c = document.createElement('canvas'); c.width = 320; c.height = Math.round(320 * video.videoHeight / video.videoWidth); c.getContext('2d').drawImage(video, 0, 0, c.width, c.height);
      const url = c.toDataURL('image/jpeg', 0.7); A.audit('vision_frame_sent');
      try {
        const r = await A.aiCall('vision', [{ role: 'system', content: 'You are a posture and on-camera presence coach. Describe only framing, lighting, posture and head position. Never infer emotions, intentions, honesty or personality. Reply in ' + { ar: 'Arabic', en: 'English', fr: 'French' }[A.S.lang] + ', 3 short bullet points.' }, { role: 'user', content: [{ type: 'text', text: 'Give presence feedback for this frame.' }, { type: 'image_url', image_url: { url } }] }]);
        out.append(h('div', { class: 'card' }, h('h3', {}, t('vis_ai')), h('p', { dir: 'auto' }, r || '–'), h('p', { class: 'muted small' }, t('rs_ai_note'))));
      } catch (e) { A.toast(e.message); }
    }
    function finish() {
      const dur = Math.round((Date.now() - t0) / 1000); stopAll(); A.clearTimers(); hud.replaceChildren(); draw(null);
      const reset = () => { start.classList.remove('hidden'); stopB.classList.add('hidden'); consent.disabled = false; facing.disabled = false; };
      if (stills.length < 5) { out.replaceChildren(h('p', { class: 'warn' }, t('vc_short'))); return reset(); }
      const still = BG.mean(stills), cen = faceN ? centered / faceN * 100 : null; const mk = []; let score, details;
      if (sess) {
        const S = sess.summary(dur);
        const parts = [still, cen, S.headSteady, S.contact].filter((x) => x != null); score = Math.round(BG.mean(parts));
        if (still < 70) mk.push({ k: 'fidget', n: Math.round(100 - still) }); if (cen != null && cen < 70) mk.push({ k: 'offcenter', n: Math.round(100 - cen) });
        if (S.contact != null && S.contact < 60) mk.push({ k: 'gazeaway', n: 100 - S.contact }); if (S.tilt != null && S.tilt > 6) mk.push({ k: 'tilt', n: S.tilt }); if (S.headDrop != null && S.headDrop > 0.08) mk.push({ k: 'headlow', n: S.headDrop });
        details = h('table', { class: 'tbl small' }, h('tbody', {}, [[t('cam_still'), Math.round(still) + '%'], [t('vis_centered'), cen == null ? '–' : Math.round(cen) + '%'], [t('vis_headsteady'), S.headSteady == null ? '–' : Math.round(S.headSteady) + '% (σ yaw ' + S.yawSd + '°)'], [t('vis_contact'), S.contact == null ? '–' : S.contact + '%'], [t('vis_blinkrate'), S.blinksPerMin == null ? '–' : S.blinksPerMin + '/min'], [t('vis_tiltavg'), S.tilt == null ? '–' : S.tilt + '°'], [t('vis_facerate'), Math.round(S.faceRate * 100) + '%']].map(([a, b]) => h('tr', {}, h('td', {}, a), h('td', { dir: 'ltr' }, b)))));
      } else {
        score = Math.round(cen == null ? still : (still + cen) / 2);
        if (still < 70) mk.push({ k: 'fidget', n: Math.round(100 - still) }); if (cen != null && cen < 70) mk.push({ k: 'offcenter', n: Math.round(100 - cen) }); if (drops > 5) mk.push({ k: 'headlow', n: drops });
        details = h('p', {}, t('cam_res', dur, Math.round(still), cen == null ? '–' : Math.round(cen), Math.round(BG.mean(path) * 1000) / 10 || 0));
      }
      const e = A.record('camera', null, { score, mistakes: mk }, 1);
      out.replaceChildren(h('div', { class: 'result' }, h('div', { class: 'ring' }, h('b', {}, e.score), h('span', {}, '/100')), details, h('p', { class: 'muted small' }, sess ? t('vis_crit') : t('cam_limits')), h('p', { class: 'warn small' }, t('vis_nolabel')), mk.length ? h('ul', {}, mk.map((m) => h('li', {}, t('mk_' + m.k, m.n) + ' — ' + t('rec_' + m.k)))) : h('p', { class: 'good' }, t('no_mistakes'))));
      reset();
    }
  };

  /* ---------- Balance (motion sensors) ---------- */
  A.ex.balance = (box, o, fin) => {
    const info = h('p', {}, t('bal_wait')), clock = h('div', { class: 'big', dir: 'ltr' }, '12'); box.append(h('div', { class: 'stage center' }, info, clock));
    const mags = []; let t0 = null, got = false;
    const onM = (e) => { const a = e.accelerationIncludingGravity; if (!a || a.x == null) return; got = true; if (t0 == null) { t0 = Date.now(); info.textContent = t('bal_hold'); } mags.push(Math.sqrt(a.x * a.x + a.y * a.y + a.z * a.z)); };
    const go = () => { window.addEventListener('devicemotion', onM); A.onLeave(() => window.removeEventListener('devicemotion', onM)); };
    if (window.DeviceMotionEvent && typeof DeviceMotionEvent.requestPermission === 'function') DeviceMotionEvent.requestPermission().then((s) => { if (s === 'granted') go(); else info.textContent = t('perm_sensor_denied'); }); else go();
    A.after(() => { if (!got) { window.removeEventListener('devicemotion', onM); info.textContent = t('unsupported_sensor'); box.append(h('p', { class: 'muted' }, t('graceful'))); } }, 2500);
    A.every(() => { if (t0 == null) return; const left = 12 - Math.floor((Date.now() - t0) / 1000); clock.textContent = Math.max(0, left);
      if (left <= 0) { window.removeEventListener('devicemotion', onM); A.clearTimers(); const sd = BG.std(mags); fin({ score: 100 * BG.clamp(1 - (sd - 0.03) / 0.4, 0, 1), mistakes: sd > 0.2 ? [{ k: 'sway', n: Math.round(sd * 100) / 100 }] : [], detail: t('bal_res', sd.toFixed(3)) }); } }, 250);
  };

  /* ---------- Hardware diagnostics ---------- */
  function trySensor(name) {
    return new Promise((res) => {
      if (!(name in window)) return res({ st: 'no', note: 'api' });
      let s, done = false; const end = (r) => { if (done) return; done = true; try { s.stop(); } catch (e) { /* ignore */ } res(r); };
      try { s = new window[name]({ frequency: 10 }); s.addEventListener('reading', () => end({ st: 'ok' })); s.addEventListener('error', (e) => end({ st: e.error && e.error.name === 'NotAllowedError' ? 'denied' : 'no', note: e.error && e.error.name })); s.start(); setTimeout(() => end({ st: 'no', note: 'timeout' }), 1500); }
      catch (e) { res({ st: e.name === 'SecurityError' ? 'denied' : 'no', note: e.name }); }
    });
  }
  const evt = (name, ms) => new Promise((res) => { let ok = false; const f = () => { ok = true; window.removeEventListener(name, f); res({ st: 'ok' }); }; window.addEventListener(name, f); setTimeout(() => { if (!ok) { window.removeEventListener(name, f); res({ st: 'no', note: 'no events' }); } }, ms); });
  async function permState(name) { try { return (await navigator.permissions.query({ name })).state; } catch (e) { return 'unknown'; } }
  async function camTest(mode) {
    try { const s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { exact: mode } } }); s.getTracks().forEach((x) => x.stop()); return { st: 'ok' }; }
    catch (e) { return { st: e.name === 'NotAllowedError' ? 'denied' : 'no', note: e.name }; }
  }
  A.capsQuick = () => ({
    cam: !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia), mic: !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia), acc: 'Accelerometer' in window, gyro: 'Gyroscope' in window, mag: 'Magnetometer' in window, light: 'AmbientLightSensor' in window,
    motion: 'DeviceMotionEvent' in window, face: 'FaceDetector' in window, sr: !!A.SR(), tts: 'speechSynthesis' in window, gps: 'geolocation' in navigator,
  });
  /* Live readouts from the native Android sensor bridge (APK only). Listening stops when you leave the screen. */
  function liveBox(NS, list) {
    const types = [[8, 'hw_prox', 'cm'], [5, 'hw_light', 'lx'], [4, 'hw_gyro', 'rad/s'], [2, 'hw_mag', 'µT'], [6, 'hw_pressure', 'hPa']].filter(([ty]) => list.some((x) => x.type === ty));
    const cells = {}; let on = false, handle = null;
    const tbl = h('table', { class: 'tbl small' }, h('tbody', {}, types.map(([ty, k, u]) => h('tr', {}, h('td', {}, t(k)), (cells[ty] = h('td', { dir: 'ltr' }, '–')), h('td', { class: 'muted' }, u)))));
    const stop = () => { on = false; try { NS.stop({}); } catch (e) { /* ignore */ } if (handle) Promise.resolve(handle).then((x) => x && x.remove && x.remove()).catch(() => {}); handle = null; btn.textContent = t('hw_live_start'); };
    const btn = h('button', { class: 'btn small', onclick: async () => {
      if (on) return stop(); on = true; btn.textContent = t('rec_stop');
      handle = NS.addListener('reading', (r) => { const c = cells[r.type]; if (c) c.textContent = (r.values || []).slice(0, 3).map((v) => Math.round(v * 100) / 100).join(' , '); });
      for (const [ty] of types) { try { await NS.start({ type: ty }); } catch (e) { cells[ty].textContent = t('st_no'); } }
    } }, t('hw_live_start'));
    A.onLeave(stop);
    return h('div', {}, h('h3', {}, t('hw_live')), types.length ? tbl : h('p', { class: 'muted' }, t('none')), types.length ? btn : null);
  }
  A.labs.hardware = (box) => {
    const out = h('div'), btn = h('button', { class: 'btn gold', onclick: run }, t('hw_run'));
    box.append(h('p', { class: 'muted' }, t('hw_note')), btn, out);
    async function run() {
      btn.disabled = true; out.replaceChildren(h('p', {}, t('loading'))); const R = {};
      R.secure = { st: window.isSecureContext ? 'ok' : 'no', note: 'HTTPS' };
      let n = 0; try { n = (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === 'videoinput').length; } catch (e) { /* ignore */ }
      R.cam_front = await camTest('user'); R.cam_rear = await camTest('environment'); R.cam_front.note = (R.cam_front.note || '') + ' (' + n + ')';
      try { const s = await navigator.mediaDevices.getUserMedia({ audio: true }); s.getTracks().forEach((x) => x.stop()); R.mic = { st: 'ok' }; } catch (e) { R.mic = { st: e.name === 'NotAllowedError' ? 'denied' : 'no', note: e.name }; }
      R.acc = await trySensor('Accelerometer'); R.gyro = await trySensor('Gyroscope'); R.mag = await trySensor('Magnetometer'); R.light = await trySensor('AmbientLightSensor');
      R.motion = await evt('devicemotion', 1500); R.orient = await evt('deviceorientation', 1500);
      R.prox = { st: 'ProximitySensor' in window ? 'ok' : 'no', note: 'Chrome does not expose it' };
      R.gps = { st: 'geolocation' in navigator ? (await permState('geolocation') === 'denied' ? 'denied' : 'ask') : 'no' };
      R.face = { st: 'FaceDetector' in window ? 'ok' : 'no' }; R.sr = { st: A.SR() ? 'ok' : 'no' }; R.tts = { st: 'speechSynthesis' in window ? 'ok' : 'no' };
      R.vib = { st: 'vibrate' in navigator || A.plugin('Haptics') ? 'ok' : 'no' };
      const NS = A.plugin('DeviceSensors'); let native = null;
      if (NS) { try { native = (await NS.list()).sensors || []; } catch (e) { native = null; } }
      if (native) {
        const has = (ty) => native.some((x) => x.type === ty); const mark = (k, ty) => { if (has(ty)) R[k] = { st: 'ok', note: t('hw_native') }; else if (R[k].st !== 'ok') R[k] = { st: 'no', note: t('hw_native_none') }; };
        mark('acc', 1); mark('mag', 2); mark('gyro', 4); mark('light', 5); mark('prox', 8);
      }
      if (A.nativeSR()) R.sr = { st: 'ok', note: t('hw_native') };
      let gl = false; try { gl = !!document.createElement('canvas').getContext('webgl2'); } catch (e) { /* ignore */ } R.gl = { st: gl ? 'ok' : 'no' };
      const perm = { cam: await permState('camera'), mic: await permState('microphone'), gps: await permState('geolocation') };
      const lc = (l) => A.voicesFor(l).length;
      const rows = [['hw_secure', 'secure'], ['hw_cam_front', 'cam_front'], ['hw_cam_rear', 'cam_rear'], ['hw_mic', 'mic'], ['hw_acc', 'acc'], ['hw_gyro', 'gyro'], ['hw_mag', 'mag'], ['hw_light', 'light'], ['hw_motion', 'motion'], ['hw_orient', 'orient'], ['hw_prox', 'prox'], ['hw_gps', 'gps'], ['hw_face', 'face'], ['hw_sr', 'sr'], ['hw_tts', 'tts'], ['hw_vib', 'vib'], ['hw_gl', 'gl']];
      const badge = (s) => h('span', { class: 'bdg ' + s }, t('st_' + s));
      const feat = (ok, partial) => badge(ok ? 'ok' : partial ? 'partial' : 'no');
      const F = [['f_cam', R.cam_front.st === 'ok' || R.cam_rear.st === 'ok'], ['f_face', R.face.st === 'ok' || !!(A.vision && A.vision.ready), R.cam_front.st === 'ok'], ['f_gaze', !!(A.vision && A.vision.ready), R.cam_front.st === 'ok' && !!A.loadVision], ['f_voice', R.mic.st === 'ok'], ['f_transcribe', R.sr.st === 'ok'], ['f_speak', R.tts.st === 'ok'], ['f_balance', R.motion.st === 'ok' || R.acc.st === 'ok'], ['f_env', R.light.st === 'ok'], ['f_prox', R.prox.st === 'ok']];
      out.replaceChildren(
        h('h3', {}, t('hw_sensors')), h('table', { class: 'tbl' }, h('tbody', {}, rows.map(([k, id]) => h('tr', {}, h('td', {}, t(k)), h('td', {}, badge(R[id].st)), h('td', { class: 'muted small' }, R[id].note || ''))))),
        h('h3', {}, t('hw_perms')), h('p', {}, t('s_camera') + ': ' + perm.cam + ' · ' + t('mic') + ': ' + perm.mic + ' · GPS: ' + perm.gps),
        h('h3', {}, t('hw_voices')), h('p', {}, 'AR: ' + lc('ar') + ' · EN: ' + lc('en') + ' · FR: ' + lc('fr') + (lc(A.S.lang) ? '' : ' · ' + t('hw_novoice'))),
        h('h3', {}, t('hw_features')), h('table', { class: 'tbl' }, h('tbody', {}, F.map(([k, ok, part]) => h('tr', {}, h('td', {}, t(k)), h('td', {}, feat(ok, part)))))),
        native ? h('h3', {}, t('hw_native_list', native.length)) : null,
        native ? h('details', {}, h('summary', {}, t('hw_show')), h('table', { class: 'tbl small', dir: 'ltr' }, h('tbody', {}, native.map((x) => h('tr', {}, h('td', {}, x.name), h('td', {}, String(x.stringType || x.type).replace('android.sensor.', '')), h('td', {}, x.vendor || '')))))) : null,
        native ? liveBox(NS, native) : null,
        h('h3', {}, t('hw_limits')), h('ul', { class: 'small' }, ['hwl_1', 'hwl_2', 'hwl_3', 'hwl_4'].map((k) => h('li', {}, t(k)))),
        h('div', { class: 'row wrap' }, h('button', { class: 'btn', onclick: gps }, t('hw_gps_test')), h('button', { class: 'btn', onclick: run }, t('retry'))));
      btn.disabled = false; A.S.lastHw = { ts: Date.now(), R: Object.fromEntries(Object.entries(R).map(([k, v]) => [k, v.st])) }; A.save();
      function gps() { if (!navigator.geolocation) return; A.confirm(t('hw_gps_confirm')).then((y) => { if (y) navigator.geolocation.getCurrentPosition((p) => A.toast('GPS ±' + Math.round(p.coords.accuracy) + ' m'), () => A.toast(t('perm_denied')), { timeout: 8000, maximumAge: 0 }); }); }
    }
  };
})();
