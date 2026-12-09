/* On-device vision: MediaPipe Face Landmarker (478 points, iris, blendshapes, head pose) + Pose Landmarker (lite).
   Files come from vendor/mediapipe/ when bundled (APK build), otherwise from the pinned CDN after explicit approval.
   Frames never leave the device. */
(function () {
  'use strict';
  const A = window.A, BG = window.BG;
  const VER = '1.3.0';
  const CDN = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@' + VER;
  const MODELS = {
    face: 'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task',
    pose: 'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task',
  };
  const V = (A.vision = { ready: false, local: null, face: null, pose: null, error: null, sizeMB: 24 });

  async function hasLocal() {
    if (V.local != null) return V.local;
    try { const r = await fetch('vendor/mediapipe/vision_bundle.js', { method: 'HEAD', cache: 'no-store' }); V.local = r.ok; } catch (e) { V.local = false; }
    return V.local;
  }
  A.visionSource = async () => ((await hasLocal()) ? 'local' : 'cdn');

  A.loadVision = async (onStep) => {
    if (V.ready) return V;
    const local = await hasLocal();
    if (!local) {
      if (!A.S.net.enabled.models) throw new Error(A.t('err_disconnected'));
      A.S.net.log.push({ ts: Date.now(), id: 'models', host: 'cdn.jsdelivr.net + storage.googleapis.com', status: 'download' }); A.save();
    }
    const base = local ? new URL('vendor/mediapipe', location.href).href : CDN;
    const model = (k) => (local ? base + '/models/' + k + '.task' : MODELS[k]);
    onStep && onStep(A.t('vis_step_runtime'));
    const mod = await import(base + (local ? '/vision_bundle.js' : '/vision_bundle.mjs'));
    const files = await mod.FilesetResolver.forVisionTasks(base + '/wasm');
    const make = async (Cls, k, opts) => {
      const o = (d) => Object.assign({ baseOptions: { modelAssetPath: model(k), delegate: d }, runningMode: 'VIDEO' }, opts);
      try { return await Cls.createFromOptions(files, o('GPU')); } catch (e) { return Cls.createFromOptions(files, o('CPU')); }
    };
    onStep && onStep(A.t('vis_step_face'));
    V.face = await make(mod.FaceLandmarker, 'face', { numFaces: 1, outputFaceBlendshapes: true, outputFacialTransformationMatrixes: true });
    onStep && onStep(A.t('vis_step_pose'));
    try { V.pose = await make(mod.PoseLandmarker, 'pose', { numPoses: 1 }); } catch (e) { V.pose = null; }
    V.ready = true; A.audit('vision_loaded', local ? 'bundled' : 'cdn'); return V;
  };

  /* Per-frame analysis. Returns descriptive measurements only: no emotion, intent or honesty labels. */
  A.visionSession = () => {
    const blink = BG.blinkCounter(0.12); const st = { frames: 0, faces: 0, yaw: [], pitch: [], roll: [], gazeH: [], gazeV: [], tilt: [], headH: [], move: [], last: null, lastTs: -1, poseEvery: 0 };
    return {
      st,
      frame(video, ts) {
        if (!V.face || ts <= st.lastTs) return null; st.lastTs = ts; st.frames++;
        const out = { face: false };
        let r; try { r = V.face.detectForVideo(video, ts); } catch (e) { return null; }
        if (r && r.faceLandmarks && r.faceLandmarks[0]) {
          const lm = r.faceLandmarks[0]; st.faces++; out.face = true; out.lm = lm;
          const hp = r.facialTransformationMatrixes && r.facialTransformationMatrixes[0] ? BG.headPose(r.facialTransformationMatrixes[0].data) : null;
          if (hp) { st.yaw.push(hp.yaw); st.pitch.push(hp.pitch); st.roll.push(hp.roll); out.pose = hp; }
          const g = BG.gaze(lm); if (g) { st.gazeH.push(g.h); st.gazeV.push(g.v); out.gaze = g; out.blinks = blink.push(g.open); }
          const nose = lm[1]; if (st.last) st.move.push(Math.hypot(nose.x - st.last.x, nose.y - st.last.y)); st.last = { x: nose.x, y: nose.y };
          const bs = r.faceBlendshapes && r.faceBlendshapes[0] ? r.faceBlendshapes[0].categories : [];
          out.activity = bs.length ? Math.round(BG.mean(bs.filter((c) => !/^_neutral|eyeLook|eyeBlink/.test(c.categoryName)).map((c) => c.score)) * 1000) / 10 : null;
        }
        if (V.pose && (st.poseEvery++ % 3 === 0)) {
          try { const p = V.pose.detectForVideo(video, ts); const pl = p && p.landmarks && p.landmarks[0]; const ps = BG.posture(pl); if (ps) { st.tilt.push(ps.shoulderTilt); st.headH.push(ps.headHeight); out.posture = ps; } } catch (e) { /* ignore */ }
        }
        return out;
      },
      summary(durSec) {
        const sd = BG.std, m = BG.mean;
        const contact = st.gazeH.length ? st.gazeH.filter((h, i) => Math.abs(h) < 0.25 && Math.abs(st.gazeV[i]) < 0.35).length / st.gazeH.length : null;
        const minutes = (durSec || 0) / 60;
        return {
          faceRate: st.frames ? st.faces / st.frames : 0,
          headSteady: st.yaw.length ? BG.clamp(100 - (sd(st.yaw) + sd(st.pitch)) * 4, 0, 100) : null,
          yawSd: st.yaw.length ? Math.round(sd(st.yaw) * 10) / 10 : null,
          contact: contact == null ? null : Math.round(contact * 100),
          blinksPerMin: minutes > 0.1 ? Math.round(blink.count / minutes) : null,
          tilt: st.tilt.length ? Math.round(m(st.tilt) * 10) / 10 : null,
          headDrop: st.headH.length > 10 ? Math.round((m(st.headH.slice(0, 5)) - m(st.headH.slice(-5))) * 100) / 100 : null,
          move: st.move.length ? Math.round(m(st.move) * 1000) / 10 : null,
        };
      },
    };
  };
})();
