/* Hardware-facing labs: voice, shadowing, camera, balance, device diagnostics. */
(function () {
  'use strict';
  const A = window.A, BG = window.BG, h = A.h, t = A.t;
  const SC = ['confidence', 'calm', 'instruct', 'story', 'negotiate', 'public'];
  A.SCENARIOS = SC;

  /* ---------- Voice laboratory ---------- */
  A.ex.voicelab = (box, o, fin) => {
    let sc = (o.opts && o.opts.sc) || 'confidence'; const SR = A.SR();
    const consent = h('input', { type: 'checkbox', id: 'vc-consent' });
    const sel = h('select', { class: 'inp', 'aria-label': t('vc_situation') }, SC.map((k) => h('option', Object.assign({ value: k }, k === sc ? { selected: 'selected' } : {}), t('vs_' + k))));
    const prompt = h('p', { class: 'quote' }, t('vp_' + sc)); sel.onchange = () => { sc = sel.value; prompt.textContent = t('vp_' + sc); };
    const start = h('button', { class: 'btn gold', disabled: 'disabled', onclick: begin }, t('rec_start'));
    consent.onchange = () => { if (consent.checked) start.removeAttribute('disabled'); else start.setAttribute('disabled', 'disabled'); };
    const lvl = h('i'), meter = h('div', { class: 'meter' }, lvl), clock = h('b', { dir: 'ltr' }, '0:00'), tx = h('p', { class: 'muted', dir: 'auto' });
    const manual = SR ? null : h('textarea', { class: 'inp', rows: 3, placeholder: t('vc_manual'), dir: 'auto' });
    const stopBtn = h('button', { class: 'btn danger hidden', onclick: () => stop(true) }, t('rec_stop'));
    box.append(h('div', { class: 'stage' }, h('label', { class: 'chk' }, consent, h('span', {}, t('vc_consent'))), h('label', {}, t('vc_situation')), sel, prompt, h('div', { class: 'row' }, start, stopBtn), meter, h('div', { class: 'center' }, clock), tx, manual, h('p', { class: 'muted small' }, SR ? t('vc_sr_note') : t('vc_nosr'))));
    let stream, ctx, rec, running = false, finalT = '', t0 = 0; const vols = [], pits = []; let longP = 0, silentSince = null, spoke = false;
    function stopAll() {
      running = false; try { if (rec) rec.stop(); } catch (e) { /* ignore */ }
      if (stream) stream.getTracks().forEach((x) => x.stop()); try { if (ctx) ctx.close(); } catch (e) { /* ignore */ }
      stream = null; A.rec(false); A.audit('rec_off', 'mic');
    }
    A.onLeave(() => { if (running) stopAll(); });
    async function begin() {
      try { stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } }); }
      catch (e) { A.toast(t('perm_mic_denied')); A.audit('mic_denied'); return; }
      A.audit('mic_granted'); A.rec(true, t('mic')); running = true; t0 = Date.now();
      const AC = window.AudioContext || window.webkitAudioContext; ctx = new AC(); const src = ctx.createMediaStreamSource(stream), an = ctx.createAnalyser(); an.fftSize = 2048; src.connect(an); const buf = new Float32Array(an.fftSize);
      if (SR) {
        rec = new SR(); rec.lang = A.tag(); rec.continuous = true; rec.interimResults = true;
        rec.onresult = (e) => { let interim = ''; for (let i = e.resultIndex; i < e.results.length; i++) { const r = e.results[i]; if (r.isFinal) finalT += r[0].transcript + ' '; else interim += r[0].transcript; } tx.textContent = finalT + interim; };
        rec.onend = () => { if (running) { try { rec.start(); } catch (e) { /* ignore */ } } }; rec.onerror = () => {};
        try { rec.start(); } catch (e) { /* ignore */ }
      }
      start.classList.add('hidden'); stopBtn.classList.remove('hidden'); consent.disabled = true; sel.disabled = true;
      A.every(() => {
        an.getFloatTimeDomainData(buf); const r = BG.rms(buf); lvl.style.width = Math.min(100, r * 400) + '%';
        if (r > 0.02) { if (spoke && silentSince && Date.now() - silentSince > 1200) longP++; silentSince = null; spoke = true; vols.push(r); const p = BG.pitch(buf, ctx.sampleRate); if (p) pits.push(p); }
        else if (spoke && !silentSince) silentSince = Date.now();
        const s = Math.floor((Date.now() - t0) / 1000); clock.textContent = Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
      }, 100);
    }
    function stop() {
      const dur = (Date.now() - t0) / 1000; if (dur < 5) { A.toast(t('vc_short')); return; }
      const text = SR ? finalT : (manual ? manual.value : ''); stopAll(); A.clearTimers();
      const r = BG.speechReport({ transcript: text, durSec: dur, longPauses: longP, volumes: vols, pitches: pits, lang: A.S.lang, strict: A.S.flags.strictFillers });
      const extra = h('div', {}, h('h3', {}, t('vc_breakdown')), h('ul', {}, r.parts.map((p) => h('li', {}, t('vcrit_' + p.k) + ': ' + Math.round(p.pts) + '/' + p.max))), h('p', { class: 'muted small' }, t('vc_disclaimer')));
      fin({ score: r.score, mistakes: r.mistakes, detail: t('vc_res', r.wpm == null ? '–' : r.wpm, r.fillers == null ? '–' : r.fillers, r.longPauses), extra });
    }
  };

  /* ---------- Voice learning: shadowing (Master speaks, you repeat) ---------- */
  A.labs.shadow = (box) => {
    const SR = A.SR(); let idx = 0;
    const phrase = h('p', { class: 'quote', dir: 'auto' }), heard = h('p', { class: 'muted', dir: 'auto' }), score = h('p', { class: 'big' }, '');
    const show = () => { phrase.textContent = t('shadow_' + (idx % 3 + 1)); heard.textContent = ''; score.textContent = ''; };
    show();
    const listen = h('button', { class: 'btn', onclick: () => { if (!A.speak(phrase.textContent)) A.toast(t('no_tts')); } }, t('shadow_listen'));
    const repeat = h('button', { class: 'btn gold', onclick: async () => {
      if (!SR) return A.toast(t('vc_nosr'));
      if (!(await A.confirm(t('shadow_confirm')))) return;
      const r = new SR(); r.lang = A.tag(); r.interimResults = false; r.maxAlternatives = 1; A.rec(true, t('mic')); A.audit('mic_on', 'shadow');
      const end = () => A.rec(false);
      r.onresult = (e) => { const said = e.results[0][0].transcript; heard.textContent = said; const sim = Math.round(BG.similarity(phrase.textContent, said) * 100); score.textContent = sim + '%'; A.record('shadow', null, { score: sim, mistakes: sim < 70 ? [{ k: 'pron', n: 100 - sim }] : [] }, 1); };
      r.onerror = () => { end(); A.toast(t('perm_mic_denied')); }; r.onend = end; try { r.start(); } catch (e) { end(); }
    } }, t('shadow_repeat'));
    box.append(h('div', { class: 'stage' }, phrase, h('div', { class: 'row wrap' }, listen, repeat, h('button', { class: 'btn', onclick: () => { idx++; show(); } }, t('next'))), heard, score));
  };

  /* ---------- Camera lab ---------- */
  A.labs.camera = (box) => {
    const consent = h('input', { type: 'checkbox' }), facing = h('select', { class: 'inp', 'aria-label': t('cam_facing') }, h('option', { value: 'user' }, t('cam_front')), h('option', { value: 'environment' }, t('cam_rear')));
    const start = h('button', { class: 'btn gold', disabled: 'disabled', onclick: begin }, t('cam_start')), stopB = h('button', { class: 'btn danger hidden', onclick: () => finish() }, t('rec_stop'));
    consent.onchange = () => { if (consent.checked) start.removeAttribute('disabled'); else start.setAttribute('disabled', 'disabled'); };
    const video = h('video', { playsinline: 'true', muted: 'true', autoplay: 'true', class: 'cam hidden' }), hud = h('div', { class: 'hud' }), out = h('div');
    video.muted = true;
    const FD = 'FaceDetector' in window;
    box.append(h('div', { class: 'stage' }, h('p', { class: 'muted' }, t('cam_note', FD ? t('cam_fd_yes') : t('cam_fd_no'))), h('label', { class: 'chk' }, consent, h('span', {}, t('cam_consent'))), facing, h('div', { class: 'row' }, start, stopB), video, hud, out));
    let stream, running = false, fd, t0 = 0; const stills = [], path = []; let centered = 0, faceN = 0, last = null, base = [], busy = false, prevG = null, drops = 0, frames = 0;
    const cv = document.createElement('canvas'); cv.width = 64; cv.height = 48; const cx = cv.getContext('2d', { willReadFrequently: true });
    function stopAll() { running = false; if (stream) stream.getTracks().forEach((x) => x.stop()); stream = null; A.rec(false); A.audit('rec_off', 'camera'); video.classList.add('hidden'); }
    A.onLeave(() => { if (running) stopAll(); });
    async function begin() {
      try { stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: facing.value, width: { ideal: 640 }, height: { ideal: 480 } }, audio: false }); }
      catch (e) { A.toast(t('perm_cam_denied')); A.audit('cam_denied'); return; }
      A.audit('cam_granted'); A.rec(true, t('camera')); running = true; t0 = Date.now(); video.srcObject = stream; video.classList.remove('hidden'); video.style.transform = facing.value === 'user' ? 'scaleX(-1)' : 'none';
      try { await video.play(); } catch (e) { /* autoplay */ }
      if (FD) { try { fd = new window.FaceDetector({ fastMode: true, maxDetectedFaces: 1 }); } catch (e) { fd = null; } }
      start.classList.add('hidden'); stopB.classList.remove('hidden'); consent.disabled = true; facing.disabled = true;
      A.every(tick, 200);
    }
    async function tick() {
      if (!running || !video.videoWidth) return; frames++;
      cx.drawImage(video, 0, 0, 64, 48); const d = cx.getImageData(0, 0, 64, 48).data; const g = new Uint8Array(64 * 48);
      for (let i = 0; i < g.length; i++) g[i] = (d[i * 4] + d[i * 4 + 1] + d[i * 4 + 2]) / 3;
      if (prevG) { let s = 0; for (let i = 0; i < g.length; i++) s += Math.abs(g[i] - prevG[i]); stills.push(BG.clamp(100 - (s / g.length / 255 * 100) * 8, 0, 100)); } prevG = g;
      const hints = [];
      if (fd && !busy) {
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
      hud.replaceChildren(h('div', {}, t('cam_still') + ': ' + still + '%'), ...hints.map((x) => h('div', { class: 'warn' }, x)));
    }
    function finish() {
      const dur = Math.round((Date.now() - t0) / 1000); stopAll(); A.clearTimers(); hud.replaceChildren();
      if (stills.length < 5) { out.replaceChildren(h('p', { class: 'warn' }, t('vc_short'))); start.classList.remove('hidden'); stopB.classList.add('hidden'); consent.disabled = false; facing.disabled = false; return; }
      const still = BG.mean(stills), cen = faceN ? centered / faceN * 100 : null; const score = Math.round(cen == null ? still : (still + cen) / 2);
      const mk = []; if (still < 70) mk.push({ k: 'fidget', n: Math.round(100 - still) }); if (cen != null && cen < 70) mk.push({ k: 'offcenter', n: Math.round(100 - cen) }); if (drops > 5) mk.push({ k: 'headlow', n: drops });
      const e = A.record('camera', null, { score, mistakes: mk }, 1);
      out.replaceChildren(h('div', { class: 'result' }, h('div', { class: 'ring' }, h('b', {}, e.score), h('span', {}, '/100')), h('p', {}, t('cam_res', dur, Math.round(still), cen == null ? '–' : Math.round(cen), Math.round(BG.mean(path) * 1000) / 10 || 0)), h('p', { class: 'muted small' }, t('cam_limits')), mk.length ? h('ul', {}, mk.map((m) => h('li', {}, t('mk_' + m.k, m.n)))) : h('p', { class: 'good' }, t('no_mistakes'))));
      start.classList.remove('hidden'); stopB.classList.add('hidden'); consent.disabled = false; facing.disabled = false;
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
      R.vib = { st: 'vibrate' in navigator ? 'ok' : 'no' };
      let gl = false; try { gl = !!document.createElement('canvas').getContext('webgl2'); } catch (e) { /* ignore */ } R.gl = { st: gl ? 'ok' : 'no' };
      const perm = { cam: await permState('camera'), mic: await permState('microphone'), gps: await permState('geolocation') };
      const lc = (l) => A.voicesFor(l).length;
      const rows = [['hw_secure', 'secure'], ['hw_cam_front', 'cam_front'], ['hw_cam_rear', 'cam_rear'], ['hw_mic', 'mic'], ['hw_acc', 'acc'], ['hw_gyro', 'gyro'], ['hw_mag', 'mag'], ['hw_light', 'light'], ['hw_motion', 'motion'], ['hw_orient', 'orient'], ['hw_prox', 'prox'], ['hw_gps', 'gps'], ['hw_face', 'face'], ['hw_sr', 'sr'], ['hw_tts', 'tts'], ['hw_vib', 'vib'], ['hw_gl', 'gl']];
      const badge = (s) => h('span', { class: 'bdg ' + s }, t('st_' + s));
      const feat = (ok, partial) => badge(ok ? 'ok' : partial ? 'partial' : 'no');
      const F = [['f_cam', R.cam_front.st === 'ok' || R.cam_rear.st === 'ok'], ['f_face', R.face.st === 'ok', R.cam_front.st === 'ok'], ['f_gaze', false], ['f_voice', R.mic.st === 'ok'], ['f_transcribe', R.sr.st === 'ok'], ['f_speak', R.tts.st === 'ok'], ['f_balance', R.motion.st === 'ok' || R.acc.st === 'ok'], ['f_env', R.light.st === 'ok']];
      out.replaceChildren(
        h('h3', {}, t('hw_sensors')), h('table', { class: 'tbl' }, h('tbody', {}, rows.map(([k, id]) => h('tr', {}, h('td', {}, t(k)), h('td', {}, badge(R[id].st)), h('td', { class: 'muted small' }, R[id].note || ''))))),
        h('h3', {}, t('hw_perms')), h('p', {}, t('s_camera') + ': ' + perm.cam + ' · ' + t('mic') + ': ' + perm.mic + ' · GPS: ' + perm.gps),
        h('h3', {}, t('hw_voices')), h('p', {}, 'AR: ' + lc('ar') + ' · EN: ' + lc('en') + ' · FR: ' + lc('fr') + (lc(A.S.lang) ? '' : ' · ' + t('hw_novoice'))),
        h('h3', {}, t('hw_features')), h('table', { class: 'tbl' }, h('tbody', {}, F.map(([k, ok, part]) => h('tr', {}, h('td', {}, t(k)), h('td', {}, feat(ok, part)))))),
        h('h3', {}, t('hw_limits')), h('ul', { class: 'small' }, ['hwl_1', 'hwl_2', 'hwl_3', 'hwl_4'].map((k) => h('li', {}, t(k)))),
        h('div', { class: 'row wrap' }, h('button', { class: 'btn', onclick: gps }, t('hw_gps_test')), h('button', { class: 'btn', onclick: run }, t('retry'))));
      btn.disabled = false; A.S.lastHw = { ts: Date.now(), R: Object.fromEntries(Object.entries(R).map(([k, v]) => [k, v.st])) }; A.save();
      function gps() { if (!navigator.geolocation) return; A.confirm(t('hw_gps_confirm')).then((y) => { if (y) navigator.geolocation.getCurrentPosition((p) => A.toast('GPS ±' + Math.round(p.coords.accuracy) + ' m'), () => A.toast(t('perm_denied')), { timeout: 8000, maximumAge: 0 }); }); }
    }
  };
})();
