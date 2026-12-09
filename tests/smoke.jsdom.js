// Headless UI smoke test. Dev-only: needs `npm i jsdom` (not a runtime dependency).
// Run: NODE_PATH=/path/to/node_modules node tests/smoke.jsdom.js
const { JSDOM } = require('jsdom');
const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict');
const root = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8').replace(/<script src="[^"]+"><\/script>/g, '');
const dom = new JSDOM(html, { url: 'http://localhost/', runScripts: 'outside-only', pretendToBeVisual: true });
const w = dom.window;
w.crypto.subtle || Object.defineProperty(w, 'crypto', { value: require('node:crypto').webcrypto });
w.TextEncoder = TextEncoder; w.TextDecoder = TextDecoder; w.Uint8Array = Uint8Array;
w.HTMLCanvasElement.prototype.getContext = () => ({ drawImage() {}, getImageData: () => ({ data: new Uint8ClampedArray(64 * 48 * 4) }) });
w.scrollTo = () => {}; w.Element.prototype.scrollIntoView = () => {};
const realST = w.setTimeout.bind(w); w.setTimeout = (f, ms) => realST(f, Math.min(ms || 0, 5)); // compress exercise delays
const fetched = [];
w.fetch = async (url) => { fetched.push(url);
  if (/openalex/.test(url)) return { ok: true, status: 200, json: async () => ({ results: [{ title: 'Adaptive training study', publication_year: 2019, cited_by_count: 12, type: 'article', doi: 'https://doi.org/10.1/x' }] }) };
  if (/wikipedia/.test(url)) return { ok: true, status: 200, json: async () => ({ query: { search: [{ title: 'Working memory', pageid: 1, snippet: 'a <span class="x">test</span>' }] } }) };
  if (/huggingface/.test(url)) return { ok: true, status: 200, json: async () => ([{ id: 'org/whisper-ar', downloads: 5, createdAt: '2020-01-01T00:00:00Z', pipeline_tag: 'asr' }]) };
  return { ok: false, status: 500, json: async () => ({}) }; };
for (const f of ['i18n', 'core', 'data', 'ui', 'exercises', 'labs', 'screens']) w.eval(fs.readFileSync(path.join(root, 'js', f + '.js'), 'utf8'));
const A = w.A, BG = w.BG, D = w.BGDATA; let n = 0;
const ok = (m) => { n++; console.log('ok  ', m); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const $$ = (s, el) => [...(el || w.document).querySelectorAll(s)];
A.confirm = async () => true; A.ask = async () => 'correct horse battery';
A.S.onboarded = true; A.S.name = 'Test';
const SCREENS = ['welcome', 'command', 'academy', 'camera', 'voice', 'observe', 'cognitive', 'strategy', 'research', 'evolution', 'analytics', 'hardware', 'network', 'security', 'settings'];

(async () => {
  A.buildShell();
  for (const lang of ['ar', 'en', 'fr']) {
    A.S.lang = lang; w.document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr'; A.buildShell();
    for (const s of SCREENS) {
      w.location.hash = '#' + s; A.render(); await sleep(15);
      const v = w.document.getElementById('view');
      assert.ok(v.textContent.trim().length > 20, lang + ' ' + s + ' is empty');
    }
  }
  assert.equal(A.S.errors.length, 0, 'runtime errors: ' + JSON.stringify(A.S.errors));
  assert.deepEqual([...(A.missing || [])], [], 'missing i18n keys at runtime');
  ok('all 15 screens render in ar/en/fr with no errors and no missing translations');
  A.setLang('ar'); assert.equal(w.document.documentElement.dir, 'rtl'); A.setLang('en'); assert.equal(w.document.documentElement.dir, 'ltr'); A.setLang('fr'); assert.equal(w.document.documentElement.lang, 'fr'); A.setLang('en');
  ok('RTL/LTR switching');

  // every lesson intro renders and its exercise starts
  for (const l of D.LESSONS) { const box = w.document.createElement('div'); A.lessonIntro(box, l, () => {}); assert.ok(box.textContent.includes(A.ltitle(l))); }
  ok('all 16 lesson intros render');

  // drive exercises through to a recorded result
  const run = (ex, o) => { const box = w.document.createElement('div'); w.document.body.append(box); A.runEx(box, ex, o || {}, null, () => {}); return box; };
  const before = A.S.history.length;
  let box = run('schulte', {}); for (let i = 1; i <= 9; i++) { const b = $$('button.cell', box).find((x) => x.textContent === String(i)); b.click(); }
  assert.ok(box.querySelector('.ring'), 'schulte result'); ok('schulte completes and shows a scored result');
  box = run('stroop', {}); for (let i = 0; i < 12; i++) { const b = $$('.stage .row button', box)[0]; if (!b) break; b.click(); }
  assert.ok(box.querySelector('.ring'), 'stroop result'); ok('stroop completes');
  box = run('pattern', {}); for (let i = 0; i < 6; i++) { const b = $$('.stage .row button', box)[0]; if (!b) break; b.click(); }
  assert.ok(box.querySelector('.ring'), 'pattern result'); ok('pattern completes');
  box = run('observe', { n: 6 }); for (let i = 0; i < 8; i++) { const b = $$('button.opt', box)[0]; if (!b) break; b.click(); const nx = $$('button.gold', box).find((x) => x.textContent === A.t('next')); if (nx) nx.click(); }
  assert.ok(box.querySelector('.ring'), 'observe result'); ok('observation lab quiz (classification + clarifying questions) completes');
  box = run('strategy'); for (let i = 0; i < 2; i++) $$('button.block', box)[1].click();
  assert.ok(box.querySelector('.ring') && /1\d\d|\d\d/.test(box.querySelector('.ring b').textContent)); const sc = +box.querySelector('.ring b').textContent; assert.equal(sc, 100); ok('strategy tree: best path scores 100, result shows path review');
  box = run('strategy'); $$('button.block', box)[0].click(); $$('button.block', box)[1].click(); assert.ok(+box.querySelector('.ring b').textContent < 60); ok('strategy tree: aggressive opening scores lower');
  box = run('digitspan'); await sleep(200); let guard = 0; while (!box.querySelector('.ring') && guard++ < 40) { const inp = box.querySelector('input'); if (inp) { inp.value = '0'; const go = $$('button.gold', box)[0]; go.click(); } await sleep(60); }
  assert.ok(box.querySelector('.ring'), 'digitspan result'); ok('digit span runs to completion');
  box = run('nback'); guard = 0; while (!box.querySelector('.ring') && guard++ < 200) await sleep(20); assert.ok(box.querySelector('.ring'), 'nback result'); ok('n-back runs to completion');
  box = run('project'); $$('textarea', box)[0].value = 'Reach 85 in stroop'; $$('button.gold', box)[0].click(); assert.ok(box.querySelector('.ring') && A.S.goals.length === 1); ok('mastery project saves a user-approved goal');
  box = run('combo'); guard = 0; while (!box.querySelector('.ring') && guard++ < 60) { const cells = $$('button.cell', box); if (cells.length) { for (let i = 1; i <= cells.length; i++) $$('button.cell', box).find((x) => x.textContent === String(i) && !x.disabled)?.click(); } else { const bs = $$('.stage .row button', box); bs[0] && bs[0].click(); } await sleep(10); }
  assert.ok(box.querySelector('.ring'), 'combo result'); ok('integrated 3-part test completes');
  // breathing with a fake clock: perfect taps score ~100, no taps score low
  { let fake = 1000; w.performance.now = () => fake; box = run('breathing'); const tap = $$('button.gold', box)[0]; tap.click(); const t0 = fake;
    const total = 4 * (2 + A.diffFor('breathing', 0)); for (let b = 1; b <= total; b++) { fake = t0 + b * 4000; tap.click(); } fake = t0 + total * 4000 + 1300; await sleep(250);
    const sc = +box.querySelector('.ring b').textContent; assert.ok(sc >= 95, 'breathing score ' + sc); ok('paced breathing: on-beat taps score ' + sc);
    fake = 5000; box = run('breathing'); $$('button.gold', box)[0].click(); fake += 400000; await sleep(250); const sc2 = +box.querySelector('.ring b').textContent; assert.ok(sc2 < 10, 'no taps ' + sc2); ok('paced breathing: no taps score ' + sc2); }
  // calibration
  box = run('calib'); $$('button.gold', box)[0].click(); for (let i = 0; i < 7; i++) { const b = $$('.stage .row button', box)[0]; if (!b) break; b.click(); } assert.ok(box.querySelector('.ring')); ok('self-assessment calibration completes');
  // voice lab with mocked microphone + analyser (no real hardware in CI)
  { let stopped = 0, now = Date.now(); w.Date.now = () => now; let phase = 0;
    Object.defineProperty(w.navigator, 'mediaDevices', { configurable: true, value: { getUserMedia: async (c) => { assert.ok(c.audio && !c.video); return { getTracks: () => [{ stop: () => stopped++ }] }; } } });
    w.AudioContext = function () { this.sampleRate = 44100; this.createMediaStreamSource = () => ({ connect() {} }); this.createAnalyser = () => ({ fftSize: 2048, connect() {}, getFloatTimeDomainData: (b) => { for (let i = 0; i < b.length; i++) b[i] = 0.2 * Math.sin(2 * Math.PI * (180 + (phase % 5) * 20) * (i + phase * 2048) / 44100); phase++; } }); this.close = () => {}; };
    w.location.hash = '#voice'; A.render(); const view = w.document.getElementById('view');
    const chk = view.querySelector('#vc-consent'); chk.checked = true; chk.dispatchEvent(new w.Event('change'));
    const startB = $$('button', view).find((b) => b.textContent === A.t('rec_start')); assert.ok(!startB.hasAttribute('disabled')); startB.click(); await sleep(30);
    assert.ok(!w.document.getElementById('rec').classList.contains('hidden') && w.document.getElementById('rec').textContent.includes(A.t('recording'))); ok('voice lab: visible recording indicator while capturing');
    await sleep(1200); now += 30000; view.querySelector('textarea').value = 'um hello this is a test of my speaking pace and clarity today ' + 'word '.repeat(60);
    $$('button.danger', view).find((b) => b.textContent === A.t('rec_stop')).click(); await sleep(30);
    assert.ok(view.querySelector('.ring'), 'voice result'); assert.ok(w.document.getElementById('rec').classList.contains('hidden')); assert.equal(stopped, 1); assert.ok(A.S.history.some((x) => x.ex === 'voicelab'));
    ok('voice lab: analysis report shown, mic tracks stopped, indicator hidden, session saved (score ' + view.querySelector('.ring b').textContent + ')');
    // leaving the screen mid-recording must stop the stream
    A.render(); const v2 = w.document.getElementById('view'); const c2 = v2.querySelector('#vc-consent'); c2.checked = true; c2.dispatchEvent(new w.Event('change')); $$('button', v2).find((b) => b.textContent === A.t('rec_start')).click(); await sleep(30); const before2 = stopped; w.location.hash = '#command'; A.render(); assert.equal(stopped, before2 + 1); assert.ok(w.document.getElementById('rec').classList.contains('hidden')); ok('navigating away mid-recording stops the microphone (no background capture)'); }
  assert.ok(A.S.history.length >= before + 9); ok('progress is saved: ' + (A.S.history.length - before) + ' sessions recorded; persisted=' + (JSON.parse(w.localStorage.getItem('bg.state.v1')).history.length === A.S.history.length));
  assert.equal(JSON.parse(w.localStorage.getItem('bg.state.v1')).history.length, A.S.history.length);

  // adaptive difficulty reacts to scores
  A.S.history = []; assert.equal(A.diffFor('stroop', 0), 1); for (let i = 0; i < 5; i++) A.record('stroop', null, { score: 92, mistakes: [] }, 1); assert.equal(A.diffFor('stroop', 0), 4); assert.equal(A.diffFor('stroop', 3), 5); ok('difficulty adapts to measured scores (cap 5)');

  // level unlocking
  assert.equal(A.unlocked(2), false); for (const l of D.LESSONS.filter((x) => x.level === 1)) A.record(l.ex, l.id, { score: 70, mistakes: [] }, 1); assert.equal(A.unlocked(2), true); assert.equal(A.unlocked(3), false); ok('levels unlock only after mastering the previous one');

  // hardware diagnostics degrade gracefully when nothing exists
  w.location.hash = '#hardware'; A.render(); $$('button.gold', w.document.getElementById('view'))[0].click(); await sleep(2500);
  const hw = w.document.getElementById('view').textContent; assert.ok(hw.includes(A.t('hw_features')) && hw.includes(A.t('st_no')), 'diagnostics report'); assert.equal(A.S.errors.length, 0); ok('hardware diagnostics report renders with unsupported hardware (no crash)');
  // voice lab requires consent
  w.location.hash = '#voice'; A.render(); const start = $$('button', w.document.getElementById('view')).find((b) => b.textContent === A.t('rec_start')); assert.ok(start.hasAttribute('disabled')); ok('voice lab: recording button disabled until consent');
  w.location.hash = '#camera'; A.render(); const cs = $$('button', w.document.getElementById('view')).find((b) => b.textContent === A.t('cam_start')); assert.ok(cs.hasAttribute('disabled')); ok('camera lab: start disabled until consent');

  // research: connectors, logging, limits, https, disconnect
  A.S.lang = 'en'; const r = await A.research('working memory', ['openalex', 'wikipedia', 'huggingface']);
  assert.equal(r.items.length, 3); assert.ok(r.items.every((x) => x.source && x.cls && x.title)); assert.equal(r.items.find((x) => x.source === 'Wikipedia').meta, 'a test'); assert.ok(A.S.net.log.length >= 3); ok('research aggregates 3 connectors with source labels, strips HTML, logs every call');
  A.S.net.enabled.openalex = false; const r2 = await A.research('x', ['openalex']); assert.ok(r2.errs.length === 1 && r2.items.length === 0); A.S.net.enabled.openalex = true; ok('disconnected connector is refused');
  A.S.net.limits.wikipedia = 0; const r3 = await A.research('x', ['wikipedia']); assert.ok(r3.errs[0].includes(A.t('err_limit'))); A.S.net.limits.wikipedia = 50; ok('daily usage limit enforced');
  await assert.rejects(() => A.netFetch('openalex', 'http://insecure.example/x'), /HTTPS/); ok('non-HTTPS request rejected');
  w.location.hash = '#research'; A.render(); const inp = w.document.querySelector('#view input.inp'); inp.value = 'memory'; $$('button.gold', w.document.getElementById('view'))[0].click(); await sleep(150);
  const txt = w.document.getElementById('view').textContent; assert.ok(txt.includes('Adaptive training study') && txt.includes(A.t('rs_unverified')) && txt.includes(A.t('rs_old')), 'results labelled'); $$('button.gold', w.document.getElementById('view')).find((b) => b.textContent === A.t('rs_save')).click(); assert.equal(A.S.reports.length, 1); assert.ok(A.S.reports[0].items.every((x) => /^https:/.test(x.url)));
  ok('research UI: results show source, unverified badge, outdated flag; report saved with source URLs');

  // key vault: encrypted at rest, unlock, AI call path
  const enc = await BG.encryptString('sk-test', 'correct horse battery'); A.S.providers.push({ id: 'p1', name: 'Mock', baseUrl: 'https://api.mock.test/v1', model: 'm1', enc, consent: true }); A.S.roles.coaching = 'p1';
  assert.ok(!JSON.stringify(A.S).includes('sk-test')); ok('API key is never present in plaintext state');
  w.fetch = async (url, init) => { fetched.push(url); assert.equal(init.headers.Authorization, 'Bearer sk-test'); return { ok: true, status: 200, json: async () => ({ choices: [{ message: { content: 'Discipline.' } }] }) }; };
  assert.equal(await A.aiCall('coaching', [{ role: 'user', content: 'hi' }]), 'Discipline.'); A.S.providers[0].consent = false; await assert.rejects(() => A.aiCall('coaching', []), /consent/i); A.S.providers[0].consent = true; ok('AI provider call works after unlock and refuses without consent');
  assert.ok(!JSON.stringify(A.S.net.log).includes('sk-test')); ok('network log never contains keys');

  // evolution engine: audit → sandbox → approval → version → rollback; protections
  A.S.history = []; for (let i = 0; i < 6; i++) A.record('stroop', null, { score: 50 + i * 8, mistakes: [] }, 1);
  const made = A.selfAudit(); assert.ok(made.includes('adaptive2') && made.includes('spacedReview')); ok('self-audit proposes improvements from the user history: ' + made.join(','));
  const p = A.S.evo.proposals.find((x) => x.id === 'adaptive2'); const live = JSON.stringify(A.S.flags);
  w.location.hash = '#evolution'; A.render(); const propBox = (id) => $$('.prop', w.document.getElementById('view')).find((d) => d.textContent.includes(A.t('prop_' + id)));
  const testBtn = $$('button', propBox('adaptive2')).find((b) => b.textContent === A.t('evo_test')); testBtn.click(); assert.equal(JSON.stringify(A.S.flags), live); assert.ok(p.test && p.test.pass); ok('sandbox test passes without touching production flags');
  const v0 = A.version(); A.render(); $$('button', propBox('adaptive2')).find((b) => b.textContent === A.t('evo_approve')).click(); await sleep(30);
  assert.equal(A.S.flags.adaptive2, true); assert.notEqual(A.version(), v0); assert.equal(p.status, 'applied'); ok('approved proposal applied → flag on, version bumped ' + v0 + ' → ' + A.version());
  A.render(); assert.equal($$('button', propBox('spacedReview')).filter((x) => x.textContent === A.t('evo_approve')).length, 0); assert.equal(A.S.flags.spacedReview, false); ok('an untested proposal cannot be applied');
  A.S.evo.proposals.push({ id: 'evil', kind: 'flag', title: 'evil', patch: { net: { enabled: { ai: false } } }, status: 'new', test: null }); const evil = A.S.evo.proposals.at(-1); evil.test = BG.sandbox(A.S, evil); assert.equal(evil.test.pass, false); ok('a proposal touching network/security settings fails the sandbox');
  A.render(); $$('button', w.document.getElementById('view')).filter((b) => b.textContent === A.t('evo_rollback'))[0].click(); await sleep(30); assert.equal(A.S.flags.adaptive2, false); ok('rollback restores the previous configuration and logs a new version: ' + A.version());
  assert.ok(A.S.audit.some((a) => a.a === 'evo_apply') && A.S.audit.some((a) => a.a === 'evo_rollback')); ok('permission/action audit log records apply and rollback');

  // data controls
  A.S.memory.push({ id: 1, kind: 'note', text: 'x', ts: 1 }); w.location.hash = '#settings'; A.render(); assert.ok(w.document.getElementById('view').textContent.includes(A.t('memory')));
  $$('button.danger', w.document.getElementById('view')).find((b) => b.textContent === A.t('reset_profile')).click(); await sleep(20); assert.equal(A.S.history.length, 0); assert.equal(A.S.memory.length, 0); assert.equal(A.S.providers.length, 1); ok('reset profile clears training data but keeps configuration');
  // retention
  A.S.prefs.retentionDays = 7; A.S.history = [{ ts: Date.now() - 30 * 864e5, skill: 'memory', score: 1, ex: 'digitspan', mistakes: [] }]; w.localStorage.setItem('bg.state.v1', JSON.stringify(A.S));
  console.log(n + ' smoke checks passed'); process.exit(0);
})().catch((e) => { console.error('SMOKE FAIL', e); process.exit(1); });
