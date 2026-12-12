// Run: node tests/core.test.js
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const BG = require('../js/core.js');
let n = 0; const T = async (name, fn) => { try { await fn(); n++; console.log('ok  ', name); } catch (e) { console.error('FAIL', name, '\n', e.message); process.exitCode = 1; } };
const win = { }; vm.createContext(win); win.window = win;
for (const f of ['i18n', 'data']) vm.runInContext(fs.readFileSync(path.join(__dirname, '../js/' + f + '.js'), 'utf8'), win);
const I = win.I18N, D = win.BGDATA;

(async () => {
  await T('normalize strips Arabic diacritics and French accents', () => { assert.equal(BG.normalize('Voilà, أَهْلاً!'), 'voila اهلا'); });
  await T('levenshtein / similarity', () => { assert.equal(BG.levenshtein('kitten', 'sitting'), 3); assert.equal(BG.similarity('Hello World', 'hello world!'), 1); assert.ok(BG.similarity('abc', 'xyz') < 0.1); });
  await T('filler counting en/ar/fr', () => {
    assert.equal(BG.countFillers('um I think like you know it works', 'en'), 3);
    assert.equal(BG.countFillers('يعني هذا طيب جيد', 'ar'), 2);
    assert.equal(BG.countFillers('euh du coup voilà', 'fr'), 3);
    assert.ok(BG.countFillers('so well right', 'en', true) > BG.countFillers('so well right', 'en', false));
  });
  await T('pitch detection recovers a 220 Hz sine', () => {
    const sr = 44100, buf = new Float32Array(2048); for (let i = 0; i < buf.length; i++) buf[i] = 0.3 * Math.sin(2 * Math.PI * 220 * i / sr);
    const p = BG.pitch(buf, sr); assert.ok(Math.abs(p - 220) < 6, 'got ' + p);
    assert.equal(BG.pitch(new Float32Array(2048), sr), null);
  });
  await T('speech report scoring is bounded and rewards good delivery', () => {
    const good = BG.speechReport({ transcript: Array(60).fill('word').join(' '), durSec: 30, longPauses: 0, volumes: Array(50).fill(0.1).map((v, i) => v + (i % 2) * 0.01), pitches: Array(50).fill(0).map((_, i) => 150 + (i % 10) * 12), lang: 'en' });
    const bad = BG.speechReport({ transcript: Array(60).fill('um uh like').join(' '), durSec: 10, longPauses: 8, volumes: Array(50).fill(0).map((_, i) => (i % 2 ? 0.02 : 0.3)), pitches: Array(50).fill(150), lang: 'en' });
    assert.ok(good.score > bad.score + 30, good.score + ' vs ' + bad.score); assert.ok(good.score <= 100 && bad.score >= 0);
    const nt = BG.speechReport({ transcript: '', durSec: 20, longPauses: 0, volumes: Array(20).fill(0.1), pitches: [], lang: 'ar' }); assert.ok(nt.wpm === null && nt.score >= 0 && nt.score <= 100);
  });
  await T('difficulty is monotone and bounded (both modes)', () => {
    for (const flags of [{}, { adaptive2: true }]) { let prev = 0; for (let s = 0; s <= 100; s += 5) { const d = BG.difficulty([s], flags); assert.ok(d >= prev && d >= 1 && d <= 5); prev = d; } }
    assert.equal(BG.difficulty([], {}), 1);
  });
  await T('patches are whitelisted and prototype-safe', () => {
    const S = { flags: {}, net: { enabled: { ai: true } } };
    assert.throws(() => BG.applyPatch(S, { net: { enabled: { ai: false } } }), /not allowed/);
    assert.throws(() => BG.applyPatch(S, { providers: [] }), /not allowed/);
    assert.throws(() => BG.applyPatch(S, { flags: { x: 'yes' } }), /bad flag/);
    BG.applyPatch(S, { flags: { adaptive2: true } }); assert.equal(S.flags.adaptive2, true);
    BG.deepMerge({}, JSON.parse('{"__proto__":{"polluted":1}}')); assert.equal({}.polluted, undefined);
  });
  await T('sandbox never mutates live state and detects bad proposals', () => {
    const S = { lang: 'en', flags: { adaptive2: false }, history: [{ skill: 'memory', score: 40 }, { skill: 'memory', score: 60 }, { skill: 'memory', score: 90 }], evo: { versions: [] }, net: { enabled: {} } };
    const before = JSON.stringify(S);
    const ok = BG.sandbox(S, { patch: { flags: { adaptive2: true } } }); assert.equal(JSON.stringify(S), before); assert.ok(ok.pass, JSON.stringify(ok.checks));
    const bad = BG.sandbox(S, { patch: { net: { enabled: { ai: true } } } }); assert.equal(bad.pass, false); assert.equal(JSON.stringify(S), before);
  });
  await T('YIN pitch recovers 110/220/300 Hz with harmonics', () => {
    for (const f of [110, 220, 300]) { const sr = 44100, b = new Float32Array(2048); for (let i = 0; i < b.length; i++) b[i] = 0.3 * Math.sin(2 * Math.PI * f * i / sr) + 0.1 * Math.sin(4 * Math.PI * f * i / sr); assert.ok(Math.abs(BG.pitch(b, sr) - f) < 2, f + ' → ' + BG.pitch(b, sr)); }
  });
  await T('speech report adds descriptive pitch range and speaking time', () => {
    const r = BG.speechReport({ transcript: 'one two three four five six seven eight nine ten', durSec: 10, longPauses: 0, volumes: Array(20).fill(0.1), pitches: Array(40).fill(0).map((_, i) => 100 * Math.pow(2, (i % 13) / 12)), voicedFrames: 60, totalFrames: 100, lang: 'en' });
    assert.equal(r.talk, 60); assert.ok(r.range > 9 && r.range <= 12, 'range ' + r.range); assert.ok(r.medianHz > 100);
  });
  await T('head pose: identity is 0°, 30° yaw rotation is recovered', () => {
    assert.deepEqual(BG.headPose([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]), { yaw: 0, pitch: 0, roll: 0 });
    const a = Math.PI / 6, m = [Math.cos(a), 0, -Math.sin(a), 0, 0, 1, 0, 0, Math.sin(a), 0, Math.cos(a), 0, 0, 0, 0, 1];
    assert.equal(Math.abs(BG.headPose(m).yaw), 30); assert.equal(BG.headPose(null), null);
  });
  await T('gaze: centred iris ≈ 0, shifted iris moves h', () => {
    const lm = Array.from({ length: 478 }, () => ({ x: 0.5, y: 0.5 }));
    const set = (i, x, y) => (lm[i] = { x, y });
    set(33, 0.30, 0.5); set(133, 0.40, 0.5); set(159, 0.35, 0.47); set(145, 0.35, 0.53); set(263, 0.70, 0.5); set(362, 0.60, 0.5); set(386, 0.65, 0.47); set(374, 0.65, 0.53);
    for (let i = 468; i < 473; i++) set(i, 0.35, 0.5); for (let i = 473; i < 478; i++) set(i, 0.65, 0.5);
    const g = BG.gaze(lm); assert.ok(Math.abs(g.h) < 0.01 && Math.abs(g.v) < 0.01 && g.open > 0.5);
    for (let i = 468; i < 473; i++) set(i, 0.38, 0.5); for (let i = 473; i < 478; i++) set(i, 0.68, 0.5); // both irises shift the same way
    assert.ok(Math.abs(BG.gaze(lm).h - 0.6) < 0.01, 'h ' + BG.gaze(lm).h);
    for (let i = 468; i < 473; i++) set(i, 0.38, 0.5); for (let i = 473; i < 478; i++) set(i, 0.62, 0.5); // convergence cancels
    assert.ok(Math.abs(BG.gaze(lm).h) < 0.01); assert.equal(BG.gaze([]), null);
  });
  await T('posture and blink counter', () => {
    const pl = Array.from({ length: 33 }, () => ({ x: 0.5, y: 0.5, visibility: 1 })); pl[11] = { x: 0.4, y: 0.6, visibility: 1 }; pl[12] = { x: 0.6, y: 0.6, visibility: 1 }; pl[7] = { x: 0.45, y: 0.4 }; pl[8] = { x: 0.55, y: 0.4 };
    const p = BG.posture(pl); assert.equal(p.shoulderTilt, 0); assert.ok(p.headHeight > 0.9);
    pl[12] = { x: 0.6, y: 0.65, visibility: 1 }; assert.ok(BG.posture(pl).shoulderTilt >= 13);
    const b = BG.blinkCounter(0.12); [0.3, 0.05, 0.3, 0.3, 0.04, 0.06, 0.3].forEach((v) => b.push(v)); assert.equal(b.count, 2);
  });
  await T('spaced review intervals grow on success and reset on failure', () => {
    let c; const iv = []; for (const s of [95, 95, 95]) { c = BG.schedule(c, s, 0); iv.push(c.interval); } assert.deepEqual(iv, [1, 3, 8]);
    c = BG.schedule(c, 20, 0); assert.equal(c.interval, 1); assert.equal(c.reps, 0); assert.ok(c.ease >= 1.3 && c.ease <= 2.8); assert.equal(c.due, 864e5);
  });
  await T('vault seal/open round-trips; wrong key fails', async () => {
    const k = await BG.vaultKey('passphrase-1'), obj = { history: [{ score: 77 }], memory: ['secret note'] };
    const box = await BG.seal(k.key, obj); assert.ok(!JSON.stringify(box).includes('secret'));
    const k2 = await BG.vaultKey('passphrase-1', k.salt); assert.deepEqual(await BG.open(k2.key, box), obj);
    const bad = await BG.vaultKey('wrong', k.salt); await assert.rejects(() => BG.open(bad.key, box));
  });
  await T('spoken lesson content complete in ar/en/fr for every skill', () => {
    const vm2 = require('node:vm'); const w2 = {}; vm2.createContext(w2); w2.window = w2; vm2.runInContext(fs.readFileSync(path.join(__dirname, '../js/voicedata.js'), 'utf8'), w2);
    const V = w2.BGVOICE; for (const sk of D.SKILLS) { assert.ok(V.TF[sk] && V.TF[sk].length >= 2, sk); for (const [st, tr, ex] of V.TF[sk]) { assert.equal(typeof tr, 'boolean'); for (const lg of ['ar', 'en', 'fr']) { assert.ok(st[lg] && ex[lg], sk + lg); } } }
    for (const it of V.TALK) for (const lg of ['ar', 'en', 'fr']) assert.ok(it[lg]);
  });
  await T('brain: forecasts improve as it learns a simulated learner (honest out-of-sample error)', () => {
    const Bn = require('../js/brain.js'), r = Bn.rng(42), b = Bn.create(3), H = [], errs = []; let day = Date.UTC(2026, 0, 1);
    for (let i = 0; i < 160; i++) { const diff = 1 + Math.floor(r() * 5), hour = [9, 13, 21, 17][Math.floor(r() * 4)]; day += 864e5; const e = { ts: day + hour * 36e5, skill: 'memory', score: Math.max(0, Math.min(100, Math.round(96 - 13 * diff - (hour === 21 ? 18 : hour === 9 ? -6 : 0) + (r() - 0.5) * 10))), diff }; const o = Bn.learn(b, e, H); H.push(e); if (o.predicted != null) errs.push(Math.abs(o.predicted - e.score)); }
    const m = (a) => a.reduce((x, y) => x + y, 0) / a.length, early = m(errs.slice(0, 20)), late = m(errs.slice(-20));
    assert.ok(late < early * 0.6 && late < 6, 'error ' + early + ' -> ' + late);
    const ins = Bn.insights(b, H).find((x) => x.kingdom === 'memory'); const p = ins.diff.preds; for (let i = 1; i < 5; i++) assert.ok(p[i] < p[i - 1], 'forecast falls with difficulty ' + p);
    assert.ok(Math.abs(p[ins.diff.diff - 1] - 75) <= Math.min(...p.map((x) => Math.abs(x - 75))) + 0.01);
    const ctx = { diff: 3, daysSince: 1, recent: 60, today: 0, count: 60, subIdx: 0, lesson: false }; assert.equal(Bn.bestHour(b, 'memory', ctx).hour, 9);
    assert.ok(Bn.predict(b, 'memory', Object.assign({}, ctx, { hour: 21 })) < Bn.predict(b, 'memory', Object.assign({}, ctx, { hour: 13 })));
    assert.ok(JSON.stringify(b).length < 60000);
  });
  await T('brain: plan explores unknown kingdoms, rebuild reproduces learning, untouched kingdoms stay neutral', () => {
    const Bn = require('../js/brain.js'), H = []; for (let i = 0; i < 12; i++) H.push({ ts: Date.UTC(2026, 0, 1 + i, 9), skill: 'attention', score: 40 + i, diff: 2 });
    const b = Bn.rebuild(H, 7); assert.equal(b.k.mind.n, 12); assert.equal(b.samples, 12); assert.equal(b.k.voice.n, 0);
    const pl = Bn.plan(b, H, Date.UTC(2026, 0, 13, 9)); assert.notEqual(pl[0].kingdom, 'mind'); assert.equal(pl.find((x) => x.kingdom === 'voice').reason, 'explore');
    assert.deepEqual(Bn.rebuild(H, 7), b);
  });
  await T('seven kingdoms: connected map, every outer kingdom borders the centre and both neighbours', () => {
    const Kg = require('../js/kingdoms.js'), nb = Kg.MAP.nb, seen = new Set([0]), st = [0]; while (st.length) { const x = st.pop(); for (const y of nb[x]) if (!seen.has(y)) { seen.add(y); st.push(y); } }
    assert.equal(seen.size, 21); for (const [a, ns] of nb.entries()) for (const b of ns) assert.ok(nb[b].includes(a));
    for (let k = 1; k <= 6; k++) { const s2 = new Set(); for (let j = 0; j < 3; j++) for (const y of nb[k * 3 + j]) s2.add(Math.floor(y / 3)); assert.ok(s2.has(0) && s2.has(k === 1 ? 6 : k - 1) && s2.has(k === 6 ? 1 : k + 1), 'kingdom ' + k); }
  });
  await T('seven kingdoms: rules — conquest, elimination, alliances, betrayal memory, invariants over full games', () => {
    const Kg = require('../js/kingdoms.js'), L = Kg.newLearner(), G = Kg.newGame(123, 1, 'adept');
    const from = 3, to = Kg.MAP.nb[from].find((n) => G.regions[n].k !== 1); G.regions[from].troops = 60; G.regions[to].troops = 1; G.regions[to].fort = 0; const dk = G.regions[to].k;
    assert.ok(Kg.playerAct(G, { t: 'attack', from, to }, L).ok); assert.equal(G.regions[to].k, 1); assert.equal(G.ap, 2);
    assert.equal(Kg.playerAct(G, { t: 'attack', from: to, to: to }, L).ok, false);
    G.kingdoms[2].allyUntil = G.turn + 5; assert.ok(Kg.allied(G, 1, 2) && Kg.allied(G, 2, 1));
    assert.ok(Kg.legal(G, 2).every((a) => a.t !== 'attack' || G.regions[a.to].k !== 1), 'allies never attack the player');
    const ally = G.regions.find((r) => r.k === 2 && Kg.MAP.nb[r.id].some((n) => G.regions[n].k === 1)); const myAdj = Kg.MAP.nb[ally.id].find((n) => G.regions[n].k === 1); G.regions[myAdj].troops = 30;
    const before = L.trust.iron; Kg.playerAct(G, { t: 'attack', from: myAdj, to: ally.id }, L); assert.ok(L.trust.iron < before && G.kingdoms[2].allyUntil === 0, 'betrayal remembered');
    for (let g = 0; g < 25; g++) { const H = Kg.newGame(1000 + g, 1 + (g % 6), ['novice', 'adept', 'master'][g % 3]); while (!H.over) { for (let ap = 0; ap < H.apMax && !H.over; ap++) { const m = Kg.advise(H, H.player).a; if (m.t === 'pass') { H.ap = 0; break; } Kg.playerAct(H, m, L); } Kg.endTurn(H, L); }
      assert.equal(H.regions.length, 21); assert.ok(H.regions.every((r) => r.troops >= 0 && r.fort >= 0 && r.fort <= 3)); assert.ok(H.kingdoms.every((k, i) => k.alive === Kg.regionsOf(H, i).length > 0 || !k.alive)); assert.ok(H.result && H.result.score >= 0 && H.result.score <= 100); assert.ok(H.turn <= H.maxTurn + 1); }
    assert.ok(L.w.every((x) => Math.abs(x) <= 5) && L.games === 25 && L.updates > 0);
    const a = Kg.newGame(77, 2, 'adept'), b = Kg.newGame(77, 2, 'adept'); Kg.endTurn(a, Kg.newLearner()); Kg.endTurn(b, Kg.newLearner()); assert.deepEqual(a, b, 'deterministic given the seed');
  });
  await T('seven kingdoms: reinforcement learning makes the AI rulers measurably stronger', () => {
    const Kg = require('../js/kingdoms.js');
    const evalAI = (L0, level) => { let wins = 0, reg = 0; for (let g = 0; g < 90; g++) { const L = JSON.parse(JSON.stringify(L0)), G = Kg.newGame(9000 + g * 7, 1 + (g % 6), level); while (!G.over) { for (let ap = 0; ap < G.apMax && !G.over; ap++) { const m = Kg.advise(G, G.player).a; if (m.t === 'pass') { G.ap = 0; break; } Kg.playerAct(G, m, null); } Kg.endTurn(G, L, { frozen: true }); } wins += G.result.won ? 1 : 0; reg += G.result.regions; } return { wins, reg }; };
    const U = Kg.newLearner(), T2 = Kg.newLearner(); Kg.selfPlay(T2, 400, 1);
    const u = evalAI(U, 'adept'), tr = evalAI(T2, 'adept');
    assert.ok(tr.wins < u.wins && tr.reg < u.reg, 'opponent wins ' + u.wins + ' -> ' + tr.wins + ', lands ' + u.reg + ' -> ' + tr.reg);
    const nov = evalAI(T2, 'novice'); assert.ok(nov.wins > 45, 'novice stays beatable: ' + nov.wins + '/90');
  });
  await T('versioning', () => { assert.equal(BG.nextVersion('1.0.0'), '1.0.1'); assert.equal(BG.nextVersion('1.2.9'), '1.2.10'); });
  await T('vault encrypts and decrypts; wrong passphrase fails', async () => {
    const box = await BG.encryptString('sk-secret-123', 'correct horse'); assert.ok(!JSON.stringify(box).includes('secret'));
    assert.equal(await BG.decryptString(box, 'correct horse'), 'sk-secret-123');
    await assert.rejects(() => BG.decryptString(box, 'wrong pass'));
  });
  await T('i18n: ar/en/fr have identical key sets and placeholders', () => {
    const ke = Object.keys(I.en).sort(); assert.deepEqual(Object.keys(I.ar).sort(), ke); assert.deepEqual(Object.keys(I.fr).sort(), ke);
    for (const key of ke) { const ph = (s) => (s.match(/\{\d\}/g) || []).sort().join(); assert.equal(ph(I.ar[key]), ph(I.en[key]), key + ' ar'); assert.equal(ph(I.fr[key]), ph(I.en[key]), key + ' fr'); assert.ok(I.en[key].length && I.ar[key].length && I.fr[key].length, key); }
  });
  await T('i18n: every key referenced in code exists', () => {
    const src = ['ui', 'exercises', 'labs', 'screens', 'vision', 'agents', 'companion', 'tutor', 'realms'].map((f) => fs.readFileSync(path.join(__dirname, '../js/' + f + '.js'), 'utf8')).join('\n');
    const keys = new Set([...src.matchAll(/\bt\('([a-zA-Z0-9_]+)'(?!\s*\+)/g)].map((m) => m[1]));
    for (const m of src.matchAll(/'((?:pp|hwl)_\d)'/g)) keys.add(m[1]);
    const dyn = {
      s_: ['welcome', 'command', 'tutor', 'chat', 'brain', 'kingdoms', 'lock', 'academy', 'camera', 'voice', 'observe', 'cognitive', 'strategy', 'research', 'evolution', 'analytics', 'hardware', 'network', 'security', 'settings'],
      ex_: Object.keys(D.SKILL_OF).concat(['balance']), sk_: D.SKILLS, lv_: [1, 2, 3, 4], col_: D.COLORS.map((c) => c.id), cls_: ['obs', 'int'], risk_: ['high', 'med', 'low'],
      vs_: ['confidence', 'calm', 'instruct', 'story', 'negotiate', 'public'], vp_: ['confidence', 'calm', 'instruct', 'story', 'negotiate', 'public'], shadow_: [1, 2, 3, 4, 5, 6], vc_mode_: ['web', 'native', 'ai', 'manual'],
      ag_: ['master', 'neuro', 'observer', 'voice', 'strategist', 'researcher', 'evolution'], tool_: ['actions', 'research', 'progress', 'system'], hk_ev_: ['result', 'report'], rm_: ['done', 'partial', 'todo'], lt_m_: ['lesson', 'conversation', 'drill', 'language'], lt_e_: ['gemini', 'openai', 'pipeline', 'offline'], lt_how_: ['gemini', 'openai', 'pipeline', 'offline'], lt_s_: ['idle', 'listening', 'speaking', 'thinking'], pk2_: ['chat', 'gemini-live', 'openai-realtime'], lt_confirm_: ['live', 'local'], lt_up_: ['offline', 'pipeline'],
      tip_: ['generic', 'tutor', 'brain', 'kingdoms', 'command', 'chat', 'academy', 'camera', 'voice', 'observe', 'cognitive', 'strategy', 'research', 'evolution', 'analytics', 'hardware', 'network', 'security', 'settings'],
      mk_: ['errors', 'slow', 'wrong_seq', 'stroop_err', 'pattern_err', 'timeout', 'nback_miss', 'nback_fa', 'late', 'early', 'missed', 'misread', 'jump', 'escalate', 'concede', 'overconf', 'underconf', 'pace', 'fillers', 'pauses', 'volume', 'pitchvar', 'pron', 'fidget', 'offcenter', 'headlow', 'sway', 'gazeaway', 'tilt', 'reco', 'note'],
      rec_: ['errors', 'slow', 'wrong_seq', 'stroop_err', 'pattern_err', 'timeout', 'nback_miss', 'nback_fa', 'late', 'early', 'missed', 'misread', 'jump', 'escalate', 'concede', 'overconf', 'underconf', 'pace', 'fillers', 'pauses', 'volume', 'pitchvar', 'pron', 'fidget', 'offcenter', 'headlow', 'sway', 'gazeaway', 'tilt', 'band_low', 'band_mid', 'band_high'],
      vcrit_: ['pace', 'fillers', 'pauses', 'volume', 'pitchvar'], chk_: ['patch', 'health', 'monotone', 'deterministic', 'speed', 'isolation'], pk_: ['flag', 'manual', 'research'], ps_: ['new', 'tested', 'applied', 'rejected', 'failed', 'noted'],
      prop_: ['adaptive2', 'strictFillers', 'spacedReview', 'brainDifficulty', 'landmarks', 'nativeasr', 'bugs'], propd_: ['adaptive2', 'strictFillers', 'spacedReview', 'brainDifficulty', 'landmarks', 'nativeasr', 'bugs'],
      bk_: require('../js/brain.js').KINGDOMS, bkd_: require('../js/brain.js').KINGDOMS, bp_: ['need', 'decay', 'gain', 'explore'], kgl_: ['novice', 'adept', 'master'], kg_: require('../js/kingdoms.js').IDS,
      w_: ['attack', 'recruit', 'fortify', 'move', 'pass', 'odds', 'player', 'forts', 'gold', 'threat', 'size', 'leader'], adv_: ['pass', 'attack', 'recruit', 'fortify', 'move'],
      lg_: ['recruit', 'fortify', 'move', 'conquer', 'fall', 'repelled', 'betray', 'ally_yes', 'ally_no', 'ally_end', 'won', 'lost', 'time'], rel_: ['scholarly', 'encyclopedic', 'community'],
      role_: ['live', 'reasoning', 'coaching', 'vision', 'speech', 'research', 'summarization', 'code'], st_: ['ok', 'no', 'denied', 'ask', 'partial'],
      hw_: ['pressure', 'secure', 'cam_front', 'cam_rear', 'mic', 'acc', 'gyro', 'mag', 'light', 'motion', 'orient', 'prox', 'gps', 'face', 'sr', 'tts', 'vib', 'gl'], f_: ['cam', 'face', 'gaze', 'voice', 'transcribe', 'speak', 'balance', 'env', 'prox'],
    };
    for (const [p, ids] of Object.entries(dyn)) for (const id of ids) keys.add(p + id);
    keys.add('obs_is_obs'); keys.add('obs_is_int');
    const missing = [...keys].filter((k) => I.en[k] == null); assert.deepEqual(missing, []);
  });
  await T('curriculum: lessons reference real exercises; 4 levels; EXINFO complete in 3 languages', () => {
    assert.deepEqual([...new Set(D.LESSONS.map((l) => l.level))], [1, 2, 3, 4]);
    for (const l of D.LESSONS) { assert.ok(D.EXINFO[l.ex], l.id); for (const lg of ['ar', 'en', 'fr']) assert.ok(l.t[lg]); }
    for (const [ex, v] of Object.entries(D.EXINFO)) for (const lg of ['ar', 'en', 'fr']) { assert.equal(v[lg].length, 4, ex + lg); v[lg].forEach((s) => assert.ok(s.length > 5)); }
    for (const o of D.OBS) for (const lg of ['ar', 'en', 'fr']) assert.ok(o.s[lg]);
    for (const nd of Object.values(D.SCEN.nodes)) for (const lg of ['ar', 'en', 'fr']) { assert.ok(nd.q[lg]); nd.o.forEach((o) => assert.ok(o.t[lg])); }
  });
  console.log(n + ' checks passed'); if (process.exitCode) process.exit(1);
})();
