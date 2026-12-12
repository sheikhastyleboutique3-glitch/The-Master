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
for (const f of ['i18n', 'core', 'brain', 'kingdoms', 'data', 'ui', 'exercises', 'labs', 'vision', 'screens', 'agents', 'companion', 'voicedata', 'tutor', 'realms']) w.eval(fs.readFileSync(path.join(root, 'js', f + '.js'), 'utf8'));
const A = w.A, BG = w.BG, D = w.BGDATA; let n = 0;
const ok = (m) => { n++; console.log('ok  ', m); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const $$ = (s, el) => [...(el || w.document).querySelectorAll(s)];
A.confirm = async () => true; A.ask = async () => 'correct horse battery';
A.S.onboarded = true; A.S.name = 'Test';
const SCREENS = ['welcome', 'command', 'tutor', 'chat', 'brain', 'kingdoms', 'academy', 'camera', 'voice', 'observe', 'cognitive', 'strategy', 'research', 'evolution', 'analytics', 'hardware', 'network', 'security', 'settings'];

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
  ok('all 19 screens render in ar/en/fr with no errors and no missing translations');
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
  A.S.evo.proposals.push({ id: 'evil', kind: 'flag', title: 'evil', why: 'test', patch: { net: { enabled: { ai: false } } }, status: 'new', test: null }); const evil = A.S.evo.proposals.at(-1); evil.test = BG.sandbox(A.S, evil); assert.equal(evil.test.pass, false); ok('a proposal touching network/security settings fails the sandbox');
  A.render(); $$('button', w.document.getElementById('view')).filter((b) => b.textContent === A.t('evo_rollback'))[0].click(); await sleep(30); assert.equal(A.S.flags.adaptive2, false); ok('rollback restores the previous configuration and logs a new version: ' + A.version());
  assert.ok(A.S.audit.some((a) => a.a === 'evo_apply') && A.S.audit.some((a) => a.a === 'evo_rollback')); ok('permission/action audit log records apply and rollback');

  // data controls
  A.S.memory.push({ id: 1, kind: 'note', text: 'x', ts: 1 }); w.location.hash = '#settings'; A.render(); assert.ok(w.document.getElementById('view').textContent.includes(A.t('memory')));
  $$('button.danger', w.document.getElementById('view')).find((b) => b.textContent === A.t('reset_profile')).click(); await sleep(20); assert.equal(A.S.history.length, 0); assert.equal(A.S.memory.length, 0); assert.equal(A.S.providers.length, 1); ok('reset profile clears training data but keeps configuration');
  // retention
  A.S.prefs.retentionDays = 7; A.S.history = [{ ts: Date.now() - 30 * 864e5, skill: 'memory', score: 1, ex: 'digitspan', mistakes: [] }]; w.localStorage.setItem('bg.state.v1', JSON.stringify(A.S));

  // ===== v1.1 =====
  A.S.lang = 'en'; A.buildShell();
  // companion robot
  w.location.hash = '#command'; A.render(); await sleep(10);
  const bot = w.document.querySelector('svg.bot'), fab = w.document.querySelector('.c-fab');
  assert.ok(bot && fab && !fab.classList.contains('hidden')); assert.ok(bot.getAttribute('data-mood'));
  A.record('stroop', null, { score: 95, mistakes: [] }, 1); assert.equal(bot.getAttribute('data-mood'), 'happy'); assert.ok(w.document.querySelector('.c-bubble .c-text').textContent.includes('95'));
  A.record('stroop', null, { score: 20, mistakes: [] }, 1); assert.equal(bot.getAttribute('data-mood'), 'concerned'); ok('companion robot on every screen reacts with expressions (happy / concerned)');
  fab.click(); assert.ok(w.document.querySelector('.companion').classList.contains('hidden')); A.record('stroop', null, { score: 90, mistakes: [] }, 1); assert.ok(!w.document.querySelector('.c-dot').classList.contains('hidden')); fab.click(); assert.ok(!w.document.querySelector('.companion').classList.contains('hidden'));
  ok('hidden robot keeps working in the background and shows an unread dot');
  w.location.hash = '#welcome'; A.render(); assert.ok(fab.classList.contains('hidden')); w.location.hash = '#command'; A.render(); assert.ok(!fab.classList.contains('hidden')); ok('robot hidden on welcome and lock screens');

  // chat: local intents and attachments
  A.S.providers = []; A.S.roles = {}; A.keys = {};
  w.location.hash = '#chat'; A.render(); let view = w.document.getElementById('view');
  const ta = view.querySelector('textarea'); ta.value = 'open voice laboratory'; $$('button.gold', view).find((b) => b.textContent === A.t('send')).click(); await sleep(700);
  assert.equal(w.location.hash, '#voice'); ok('local agent understands "open voice laboratory" and opens the screen');
  w.location.hash = '#chat'; A.render(); view = w.document.getElementById('view');
  const file = new w.File(['hello world from a file'], 'notes.txt', { type: 'text/plain' }); if (!file.text) file.text = async () => 'hello world from a file';
  const att = await A.readAttachment(file); assert.equal(att.kind, 'text'); await assert.rejects(() => A.readAttachment(new w.File(['x'], 'a.pdf', { type: 'application/pdf' })), /PDF/);
  ok('attachments: text files accepted, PDF rejected with guidance');

  // agent with provider + Kiro-style tool call
  const enc2 = await BG.encryptString('sk-agent', 'correct horse battery'); A.S.providers = [{ id: 'p2', name: 'MockAI', baseUrl: 'https://api.mock.test/v1', model: 'm2', enc: enc2, consent: true }]; A.S.roles = { coaching: 'p2', reasoning: 'p2', research: 'p2', vision: 'p2' }; A.keys = {};
  let calls = 0, sawTools = false; const sent = [];
  w.fetch = async (url, init) => { sent.push({ url, init }); if (/chat\/completions/.test(url)) { const b = JSON.parse(init.body); calls++; if (b.tools) sawTools = true;
    if (calls === 1) return { ok: true, status: 200, json: async () => ({ choices: [{ message: { content: null, tool_calls: [{ id: 'c1', type: 'function', function: { name: 'add_memory', arguments: JSON.stringify({ text: 'Prefers morning drills' }) } }, { id: 'c2', type: 'function', function: { name: 'open_screen', arguments: JSON.stringify({ screen: 'analytics' }) } }] } }] }) };
    assert.ok(b.messages.some((m) => m.role === 'tool' && /Saved/.test(m.content))); return { ok: true, status: 200, json: async () => ({ choices: [{ message: { content: 'Noted. Opening analytics.' } }] }) }; }
    return { ok: true, status: 200, type: 'basic', json: async () => ({}) }; };
  w.location.hash = '#chat'; A.render(); view = w.document.getElementById('view'); assert.ok(view.textContent.includes('MockAI'));
  view.querySelector('textarea').value = 'remember I like mornings and show my analytics'; $$('button.gold', view).find((b) => b.textContent === A.t('send')).click(); await sleep(900);
  assert.ok(sawTools && calls === 2); assert.ok(A.S.memory.some((m) => m.text === 'Prefers morning drills')); assert.equal(w.location.hash, '#analytics');
  const lastChat = A.S.chats.find((c) => c.msgs.some((m) => m.text === 'Noted. Opening analytics.')); assert.ok(lastChat.msgs.at(-1).tools.join() === 'add_memory,open_screen');
  ok('agent tool loop: model calls add_memory + open_screen, results fed back, final reply shown, screen opened');
  // agent builder
  w.location.hash = '#chat'; A.render(); view = w.document.getElementById('view');
  const det = $$('details', view).find((d) => d.textContent.includes(A.t('ag_create'))); $$('input.inp', det)[1].value = 'Arabic Coach'; det.querySelector('textarea').value = 'You coach Arabic public speaking every day.'; $$('button.gold', det)[0].click();
  assert.ok(A.S.agents.length === 1 && A.S.agents[0].tools.includes('actions')); assert.ok(A.agentList().length === 8); ok('custom agent created with instructions, model role and tools');
  // vision role: attachment image path sends image_url
  calls = 5; const conv = { msgs: [{ r: 'u', text: 'what is this' }] }; w.fetch = async (url, init) => { const b = JSON.parse(init.body); const last = b.messages.at(-1); assert.ok(Array.isArray(last.content) && last.content[1].type === 'image_url'); return { ok: true, status: 200, json: async () => ({ choices: [{ message: { content: 'A desk.' } }] }) }; };
  const rr = await A.agentReply(A.agentById('master'), conv, 'what is this', { kind: 'image', name: 'x.jpg', data: 'data:image/jpeg;base64,AAAA' }); assert.equal(rr.text, 'A desk.'); ok('image attachments are sent to the model as image_url');

  // webhooks
  const hits = []; w.fetch = async (url, init) => { hits.push({ url, init }); return { ok: false, status: 0, type: 'opaque', json: async () => ({}) }; };
  A.S.hooks = [{ id: 'h1', name: 'Sheet', url: 'https://hooks.example.com/abc', consent: true, events: { result: true, report: false } }];
  A.record('digitspan', null, { score: 70, mistakes: [] }, 1); await sleep(20);
  assert.equal(hits.length, 1); assert.equal(hits[0].init.mode, 'no-cors'); const pl = JSON.parse(hits[0].init.body); assert.equal(pl.event, 'result'); assert.equal(pl.data.score, 70); assert.ok(!hits[0].init.body.includes('sk-'));
  A.S.hooks[0].consent = false; A.record('digitspan', null, { score: 71, mistakes: [] }, 1); await sleep(20); assert.equal(hits.length, 1); A.S.hooks = [];
  ok('webhook integration posts results (no keys), and only with consent');

  // spaced review
  A.S.srs = {}; A.record('schulte', 'attention', { score: 92, mistakes: [] }, 1); assert.ok(A.S.srs.attention && A.S.srs.attention.interval === 1); A.S.srs.attention.due = Date.now() - 1; assert.ok(A.dueLessons().some((l) => l.id === 'attention'));
  A.S.flags.spacedReview = true; assert.equal(A.nextLesson().id, 'attention'); A.S.flags.spacedReview = false; ok('spaced review schedules lessons and surfaces due reviews');

  // native Android plugin paths (mocked Capacitor bridge)
  const scheduled = []; let haptic = 0;
  w.Capacitor = { isNativePlatform: () => true, Plugins: {
    SpeechRecognition: { requestPermissions: async () => ({ speechRecognition: 'granted' }), start: async (o) => { assert.equal(o.language, 'en-US'); return { matches: ['native words'] }; }, stop: async () => {}, addListener: () => Promise.resolve({ remove() {} }) },
    DeviceSensors: { list: async () => ({ sensors: [{ type: 8, name: 'Proximity', stringType: 'android.sensor.proximity' }, { type: 5, name: 'Light', stringType: 'android.sensor.light' }, { type: 4, name: 'Gyro' }] }), start: async () => {}, stop: async () => {}, addListener: () => Promise.resolve({ remove() {} }) },
    Haptics: { vibrate: () => { haptic++; } },
    LocalNotifications: { cancel: async () => {}, requestPermissions: async () => ({ display: 'granted' }), schedule: async (o) => { scheduled.push(o); } } } };
  delete w.SpeechRecognition; delete w.webkitSpeechRecognition;
  assert.equal(await A.listenOnce(), 'native words'); ok('APK: native Android speech recognition used when the browser has none');
  A.buzz(30); assert.equal(haptic, 1); A.S.prefs.haptics = false; A.buzz(30); assert.equal(haptic, 1); A.S.prefs.haptics = true; ok('haptics via native plugin, respects the setting');
  A.S.prefs.companion.hour = 7; assert.equal(await A.scheduleReminder(true), true); assert.equal(scheduled[0].notifications[0].schedule.on.hour, 7); ok('daily background reminder scheduled as a local notification');
  w.location.hash = '#hardware'; A.render(); $$('button.gold', w.document.getElementById('view'))[0].click(); await sleep(2600);
  const hwt = w.document.getElementById('view').textContent; assert.ok(hwt.includes(A.t('hw_native_list', 3)) && hwt.includes(A.t('hw_live'))); ok('APK: diagnostics list native sensors and offer live proximity/light readings');
  delete w.Capacitor;

  // vault
  const plainBefore = JSON.stringify(A.S); A.S.memory.push({ id: 9, kind: 'note', text: 'VERY-PRIVATE-NOTE', ts: 1 });
  await A.enableVault('vault-pass-123'); await A.flush(); const stored = w.localStorage.getItem('bg.state.v1');
  assert.ok(!stored.includes('VERY-PRIVATE-NOTE') && !stored.includes('history') && JSON.parse(stored).vault.box.ct); ok('vault: everything is encrypted at rest');
  A.locked = JSON.parse(stored).vault; await assert.rejects(() => A.unlockVault('wrong-pass')); assert.ok(A.locked);
  w.location.hash = '#settings'; A.render(); assert.ok(w.document.body.classList.contains('locked') && w.document.getElementById('view').textContent.includes(A.t('vault_locked')));
  await A.unlockVault('vault-pass-123'); assert.ok(!A.locked && A.S.memory.some((m) => m.text === 'VERY-PRIVATE-NOTE')); ok('vault: lock screen, wrong passphrase refused, right passphrase restores data');
  await A.disableVault(); assert.ok(w.localStorage.getItem('bg.state.v1').includes('VERY-PRIVATE-NOTE')); ok('vault can be turned off');

  // ===== v1.2 Live Master =====
  A.S.lang = 'en'; A.buildShell();
  const P = A.tutorParse;
  assert.equal(P.toDigits('٤ ٧ ٢'), '472'); assert.equal(P.toDigits('four seven two'), '472'); assert.equal(P.toDigits('اربعه سبعه اثنين'), '472'); assert.equal(P.toDigits('quatre sept deux'), '472');
  assert.equal(P.toNumber('it is 32'), 32); assert.equal(P.toNumber('٦٤'), 64); assert.equal(P.toNumber('five'), 5); assert.equal(P.toNumber('خمسه'), 5);
  assert.equal(P.yesNo('صحيح'), true); assert.equal(P.yesNo('faux'), false); assert.equal(P.yesNo('I think it is true'), true); assert.equal(P.choice('the second one'), 2); assert.equal(P.choice('الخيار الثالث'), 3);
  assert.equal(P.colorOf('أزرق'), 'blue'); assert.equal(P.colorOf('rouge'), 'red'); assert.equal(P.intent('أعد من فضلك'), 'repeat'); assert.equal(P.intent('arrête'), 'stop');
  ok('spoken answers understood in Arabic, English and French (digits, numbers, true/false, choices, colours, commands)');

  const spoken = []; w.SpeechSynthesisUtterance = function (text) { this.text = text; };
  w.speechSynthesis = { speaking: false, cancel() {}, getVoices: () => [], speak(u) { spoken.push(u.text); realST(() => { u.onstart && u.onstart(); u.onend && u.onend(); }, 2); } };
  A.S.providers = []; A.S.roles = {}; A.keys = {}; delete w.SpeechRecognition; delete w.webkitSpeechRecognition;
  assert.equal(A.tutorEngine().kind, 'offline');
  // offline teacher: full spoken lesson driven by answer buttons / typed answers
  A.S.history = []; w.location.hash = '#tutor'; A.render(); let tv = w.document.getElementById('view');
  assert.ok(tv.querySelector('svg.bot-xl') && tv.textContent.includes(A.t('lt_e_offline')));
  tv.querySelector('.lt-go').click(); let guard2 = 0;
  while (!A.S.history.some((x) => x.ex === 'tutor') && guard2++ < 600) {
    const btn = $$('.lt-choices button', tv)[0];
    if (btn) btn.click(); else if (/Listening/.test(tv.querySelector('.lt-state').textContent)) { const ti = $$('input.inp', tv).find((x) => x.placeholder === A.t('lt_type_ph')); ti.value = '3'; $$('button', tv).find((b) => b.textContent === A.t('send')).click(); }
    await sleep(8);
  }
  const tr = A.S.history.find((x) => x.ex === 'tutor'); assert.ok(tr && D.SKILLS.includes(tr.skill), 'tutor result');
  assert.ok(spoken.some((x) => x.includes(A.t('lt_lesson_intro', D.LESSONS[0].t.en))) && spoken.some((x) => x.startsWith(A.t('lt_tf'))));
  ok('offline teacher speaks the lesson, asks true/false questions, runs a spoken drill and records a score (' + tr.skill + ' ' + tr.score + ')');
  tv.querySelector('.lt-go').click(); await sleep(20); assert.ok(w.document.getElementById('rec').classList.contains('hidden')); assert.ok(A.S.chats[0].title.includes(A.t('lt_title')));
  ok('ending the session stops listening and saves the spoken transcript to Conversations');

  // --- Gemini Live engine with mocked WebSocket + Web Audio ---
  let proc = null; const ctxs = [];
  w.AudioContext = function (o) { ctxs.push(this); this.sampleRate = (o && o.sampleRate) || 48000; Object.defineProperty(this, 'currentTime', { get: () => w.performance.now() / 1000 }); this.destination = {};
    this.createMediaStreamSource = () => ({ connect() {}, disconnect() {} }); this.createScriptProcessor = () => (proc = { connect() {}, disconnect() {}, onaudioprocess: null });
    this.createGain = () => ({ gain: { value: 1 }, connect() {} }); this.createAnalyser = () => ({ fftSize: 512, connect() {}, getByteTimeDomainData(d) { d.fill(140); } });
    this.createBuffer = (c, n, r) => ({ duration: n / r, getChannelData: () => new Float32Array(n) }); this.createBufferSource = () => ({ connect() {}, start() {}, stop() {}, onended: null });
    this.resume = async () => {}; this.close = () => {}; };
  let tracksStopped = 0;
  Object.defineProperty(w.navigator, 'mediaDevices', { configurable: true, value: { getUserMedia: async () => ({ getTracks: () => [{ stop: () => tracksStopped++ }] }) } });
  class MockWS { constructor(u) { this.url = u; this.sent = []; this.readyState = 1; MockWS.last = this; realST(() => this.onopen && this.onopen(), 1); } send(d) { this.sent.push(JSON.parse(d)); } close(c) { this.readyState = 3; this.closedWith = c; } }
  w.WebSocket = MockWS;
  const gEnc = await BG.encryptString('AIza-test-key', 'correct horse battery');
  A.S.providers = [{ id: 'g1', kind: 'gemini-live', name: 'Gemini Live', baseUrl: 'https://generativelanguage.googleapis.com', model: 'gemini-4-live', voice: 'Charon', enc: gEnc, consent: true }]; A.S.roles = { live: 'g1' }; A.keys = {};
  assert.equal(A.tutorEngine().kind, 'gemini');
  w.location.hash = '#tutor'; A.render(); tv = w.document.getElementById('view'); assert.ok(tv.textContent.includes(A.t('lt_e_gemini')));
  tv.querySelector('.lt-go').click(); await sleep(60);
  const ws = MockWS.last; assert.ok(ws && ws.url.startsWith('wss://generativelanguage.googleapis.com/') && ws.url.endsWith('key=AIza-test-key'));
  const setup = ws.sent[0].setup; assert.equal(setup.model, 'models/gemini-4-live'); assert.deepEqual(setup.generationConfig.responseModalities, ['AUDIO']); assert.equal(setup.generationConfig.speechConfig.voiceConfig.prebuiltVoiceConfig.voiceName, 'Charon');
  const rr2 = setup.tools[0].functionDeclarations.find((d) => d.name === 'record_result'); assert.equal(rr2.parameters.type, 'OBJECT'); assert.equal(rr2.parameters.properties.score.type, 'NUMBER');
  assert.ok(setup.systemInstruction.parts[0].text.includes('THE MASTER') && setup.inputAudioTranscription && setup.outputAudioTranscription);
  ok('Gemini Live: WebSocket opened with your key, native-audio setup, voice, system brief and app tools');
  assert.ok(!JSON.stringify(A.S.net.log).includes('AIza')); ok('Gemini key never written to the network log');
  const msg = (o) => ws.onmessage({ data: JSON.stringify(o) });
  msg({ setupComplete: {} }); await sleep(20);
  assert.ok(ws.sent.some((x) => x.realtimeInput && x.realtimeInput.text)); proc.onaudioprocess({ inputBuffer: { getChannelData: () => new Float32Array(4096).fill(0.1) } });
  const au = ws.sent.find((x) => x.realtimeInput && x.realtimeInput.audio); assert.equal(au.realtimeInput.audio.mimeType, 'audio/pcm;rate=16000'); assert.equal(atob(au.realtimeInput.audio.data).length, 8192); // 4096 samples x 16-bit at 16 kHz
  ok('microphone streams 16 kHz PCM to Gemini after setup');
  assert.ok(!w.document.getElementById('rec').classList.contains('hidden')); ok('recording indicator visible for the whole live session');
  const pcm = btoa(String.fromCharCode(...new Uint8Array(new Int16Array(2400).fill(1000).buffer)));
  msg({ serverContent: { modelTurn: { parts: [{ inlineData: { mimeType: 'audio/pcm;rate=24000', data: pcm } }] }, outputTranscription: { text: 'Welcome, learner.' } } }); await sleep(10);
  assert.ok(tv.querySelector('.lt-captions').textContent.includes('Welcome, learner.')); assert.equal(tv.querySelector('svg.bot-xl').getAttribute('data-mood'), 'speaking');
  ok('Gemini speech is played, captioned, and the robot face switches to speaking');
  msg({ serverContent: { inputTranscription: { text: 'teach me memory' } } }); await sleep(5); assert.ok(tv.querySelector('.lt-captions').textContent.includes('teach me memory'));
  A.S.history = []; msg({ toolCall: { functionCalls: [{ id: 'f1', name: 'record_result', args: { skill: 'memory', score: 82 } }, { id: 'f2', name: 'get_lesson_content', args: { lesson_id: 'memory' } }] } }); await sleep(30);
  const resp = ws.sent.find((x) => x.toolResponse); assert.deepEqual(resp.toolResponse.functionResponses.map((r) => r.id), ['f1', 'f2']); assert.ok(/Recorded 82/.test(resp.toolResponse.functionResponses[0].response.result)); assert.ok(JSON.parse(resp.toolResponse.functionResponses[1].response.result).objective);
  assert.ok(A.S.history.some((x) => x.ex === 'tutor' && x.skill === 'memory' && x.score === 82));
  ok('Gemini tool calls run in the app (score recorded, lesson content returned) and results are sent back');
  msg({ serverContent: { interrupted: true } }); await sleep(5); assert.equal(tv.querySelector('svg.bot-xl').getAttribute('data-mood'), 'listening'); ok('barge-in: playback stops when the learner interrupts');
  msg({ toolCall: { functionCalls: [{ id: 'f3', name: 'end_session', args: {} }] } }); await sleep(10); msg({ serverContent: { turnComplete: true } }); await sleep(120);
  assert.equal(ws.closedWith, 1000); assert.ok(tracksStopped >= 1); assert.ok(w.document.getElementById('rec').classList.contains('hidden'));
  ok('end_session closes the socket cleanly, stops the microphone and hides the indicator');

  // --- OpenAI Realtime engine with mocked WebRTC ---
  const oEnc = await BG.encryptString('sk-live-test', 'correct horse battery');
  A.S.providers = [{ id: 'o1', kind: 'openai-realtime', name: 'OpenAI Realtime', baseUrl: 'https://api.openai.com/v1', model: 'gpt-realtime-2.1', voice: 'marin', enc: oEnc, consent: true }]; A.S.roles = { live: 'o1' }; A.keys = {};
  const ofetch = []; w.fetch = async (url, init) => { ofetch.push({ url, init }); if (/client_secrets/.test(url)) return { ok: true, status: 200, json: async () => ({ value: 'ek_123' }) }; if (/realtime\/calls/.test(url)) return { ok: true, status: 201, text: async () => 'v=0 answer' }; return { ok: false, status: 404, json: async () => ({}) }; };
  let dc = null, remote = null;
  w.RTCPeerConnection = function () { this.addTrack = () => {}; this.createDataChannel = (l) => (dc = { label: l, readyState: 'open', sent: [], send(d) { this.sent.push(JSON.parse(d)); }, close() { this.readyState = 'closed'; } }); this.createOffer = async () => ({ type: 'offer', sdp: 'v=0 offer' }); this.setLocalDescription = async () => {}; this.setRemoteDescription = async (d) => { remote = d; }; this.close = () => { this.closed = true; }; };
  w.location.hash = '#tutor'; A.render(); tv = w.document.getElementById('view'); tv.querySelector('.lt-go').click(); await sleep(80);
  const csec = ofetch.find((x) => /client_secrets/.test(x.url)); assert.equal(csec.init.headers.Authorization, 'Bearer sk-live-test'); const csb = JSON.parse(csec.init.body); assert.equal(csb.session.type, 'realtime'); assert.equal(csb.session.model, 'gpt-realtime-2.1'); assert.equal(csb.session.audio.output.voice, 'marin');
  const call = ofetch.find((x) => /realtime\/calls/.test(x.url)); assert.equal(call.init.headers.Authorization, 'Bearer ek_123'); assert.equal(call.init.headers['Content-Type'], 'application/sdp'); assert.equal(remote.sdp, 'v=0 answer'); assert.equal(dc.label, 'oai-events');
  ok('OpenAI Realtime: short-lived client secret minted, WebRTC SDP exchanged with the ephemeral key only');
  dc.onopen(); const su = dc.sent.find((x) => x.type === 'session.update' && x.session.tools); assert.ok(su.session.tools.some((x) => x.type === 'function' && x.name === 'record_result')); assert.ok(dc.sent.some((x) => x.type === 'response.create'));
  const om = (o) => dc.onmessage({ data: JSON.stringify(o) });
  om({ type: 'response.output_audio_transcript.delta', delta: 'Hello ' }); om({ type: 'response.output_audio_transcript.delta', delta: 'student.' }); await sleep(5); assert.ok(tv.querySelector('.lt-captions').textContent.includes('Hello student.'));
  om({ type: 'conversation.item.input_audio_transcription.completed', transcript: 'remember I train at night' }); await sleep(5); assert.ok(tv.querySelector('.lt-captions').textContent.includes('remember I train at night'));
  A.S.memory = []; om({ type: 'response.done', response: { output: [{ type: 'function_call', call_id: 'c9', name: 'add_memory', arguments: JSON.stringify({ text: 'Trains at night' }) }] } }); await sleep(30);
  assert.ok(dc.sent.some((x) => x.type === 'conversation.item.create' && x.item.type === 'function_call_output' && x.item.call_id === 'c9')); assert.ok(A.S.memory.some((m) => m.text === 'Trains at night')); assert.equal(dc.sent.filter((x) => x.type === 'response.create').length, 2);
  ok('OpenAI Realtime: captions both ways, tool call executed and answered, model asked to continue');
  $$('button', tv).find((b) => b.textContent.includes(A.t('lt_interrupt'))).click(); assert.ok(dc.sent.some((x) => x.type === 'response.cancel') && dc.sent.some((x) => x.type === 'output_audio_buffer.clear')); ok('interrupt cancels the spoken reply');
  tv.querySelector('.lt-go').click(); await sleep(10); assert.ok(w.document.getElementById('rec').classList.contains('hidden'));

  // --- Pipeline engine: any chat model + phone voice, streamed sentence by sentence ---
  const RS = globalThis.ReadableStream, tenc = new TextEncoder();
  const sse = (parts) => new RS({ start(c) { parts.forEach((p) => c.enqueue(tenc.encode(p))); c.close(); } });
  const pEnc = await BG.encryptString('sk-chat', 'correct horse battery');
  A.S.providers = [{ id: 'c1', kind: 'chat', name: 'MockChat', baseUrl: 'https://api.mock.test/v1', model: 'm', enc: pEnc, consent: true }]; A.S.roles = { coaching: 'c1' }; A.keys = {};
  assert.equal(A.tutorEngine().kind, 'pipeline');
  let streamCalls = 0;
  w.fetch = async (url, init) => { const b = JSON.parse(init.body); assert.equal(b.stream, true); streamCalls++;
    if (streamCalls === 1) return { ok: true, status: 200, body: sse(['data: {"choices":[{"delta":{"tool_calls":[{"index":0,"id":"t1","function":{"name":"record_","arguments":"{\\"skill\\":\\"voice\\","}}]}}]}\n\n', 'data: {"choices":[{"delta":{"tool_calls":[{"index":0,"function":{"name":"result","arguments":"\\"score\\":70}"}}]}}]}\n\n', 'data: [DONE]\n\n']) };
    assert.ok(b.messages.some((m) => m.role === 'tool' && /Recorded 70/.test(m.content)));
    return { ok: true, status: 200, body: sse(['data: {"choices":[{"delta":{"content":"Good work today. "}}]}\n\n', 'data: {"choices":[{"delta":{"content":"Now tell me your next goal?"}}]}\n\n', 'data: [DONE]\n\n']) }; };
  spoken.length = 0; A.S.history = [];
  w.location.hash = '#tutor'; A.render(); tv = w.document.getElementById('view'); tv.querySelector('.lt-go').click(); await sleep(150);
  assert.equal(streamCalls, 2); assert.ok(A.S.history.some((x) => x.ex === 'tutor' && x.skill === 'voice' && x.score === 70));
  assert.ok(spoken.includes('Good work today.') && spoken.includes('Now tell me your next goal?'), JSON.stringify(spoken));
  ok('pipeline: streamed reply spoken sentence by sentence; streamed tool call assembled, executed and fed back');
  tv.querySelector('.lt-go').click(); await sleep(10);
  // provider presets in Network
  w.location.hash = '#network'; A.render(); const nv = w.document.getElementById('view');
  $$('button', nv).find((b) => b.textContent === 'Gemini Live').click(); const kindSel = $$('select', nv).find((x) => x.querySelector('option[value="gemini-live"]')); assert.equal(kindSel.value, 'gemini-live');
  ok('one-tap presets fill the Gemini Live / OpenAI Realtime setup');
  A.S.providers = []; A.S.roles = {};

  // ===== v1.3 The Brain + Seven Kingdoms =====
  A.S.lang = 'en'; A.buildShell(); A.S.history = []; A.S.brain = null; A.S.flags.brainDifficulty = false;
  for (let i = 0; i < 12; i++) { A.S.history.push({ ts: Date.now() - (12 - i) * 864e5, ex: 'digitspan', skill: 'memory', lesson: null, score: 40 + i * 3, diff: 1 + (i % 5), mistakes: [] }); }
  A.S.brain = null; const br = A.brain(); assert.equal(br.k.memory.n, 12); assert.equal(br.samples, 12); ok('brain warm-starts by learning from existing history');
  A.record('digitspan', null, { score: 80, mistakes: [] }, 3); assert.equal(A.brain().k.memory.n, 13); assert.ok(A.brain().k.memory.lastPred && A.brain().k.memory.lastPred.actual === 80); ok('every finished session trains the brain; forecast made before learning is kept');
  w.location.hash = '#brain'; A.render(); let bv = w.document.getElementById('view');
  assert.ok(bv.querySelectorAll('.bm-node').length === 7 && bv.textContent.includes(A.t('bk_memory')) && bv.textContent.includes(A.t('bn_plan')));
  $$('.bm-node', bv)[1].dispatchEvent(new w.Event('click')); bv = w.document.getElementById('view'); assert.ok(bv.textContent.includes(A.t('bn_diff')) && bv.querySelector('.bm-bars')); ok('brain screen: 7 kingdoms map, memory kingdom shows forecast, difficulty curve and plan');
  const bv0 = A.version(), cb = $$('input[type=checkbox]', bv).find((x) => x.parentNode.textContent.includes(A.t('bn_ctl'))); cb.checked = true; cb.dispatchEvent(new w.Event('change'));
  assert.equal(A.S.flags.brainDifficulty, true); assert.notEqual(A.version(), bv0); const bd = A.brainDiff('digitspan'); assert.ok(bd >= 1 && bd <= 5 && A.diffFor('digitspan', 0) === bd); assert.equal(A.brainDiff('voicelab'), null);
  ok('brain-controlled difficulty: versioned (rollback-able), used only where it has 8+ sessions');
  A.S.flags.brainDifficulty = false;
  const gb = JSON.parse(await A.runAgentTool('get_brain', {})); assert.ok(gb.plan.length === 3 && gb.kingdoms.length === 7 && gb.kingdoms.find((k) => k.kingdom === 'memory').sessions === 13);
  assert.ok(A.agentTools().some((x) => x.name === 'get_brain') && A.progressContext().includes('Learning brain')); ok('agents and the Live Master can read the brain (get_brain tool + context)');
  A.S.flags.brainDifficulty = false; const made2 = A.selfAudit(); assert.ok(A.S.evo.proposals.some((p) => p.id === 'brainDifficulty')); ok('Evolution Engine proposes brain-controlled difficulty once the brain has enough data');

  // Seven Kingdoms
  A.S.realm = null; w.location.hash = '#kingdoms'; A.render(); let kv2 = w.document.getElementById('view');
  assert.ok($$('.kg-chip', kv2).length === 6 && kv2.textContent.includes(A.t('kg_intro')));
  $$('.kg-chip', kv2)[2].click(); kv2 = w.document.getElementById('view'); $$('button.gold', kv2).find((b) => b.textContent === A.t('kg_found')).click(); await sleep(2500);
  kv2 = w.document.getElementById('view'); const S = A.S.realm; assert.ok(S && S.L && S.L.selfPlay === 400 && S.game && S.game.player === 3, 'game founded'); assert.equal($$('.kg-reg', kv2).length, 21);
  ok('Seven Kingdoms: AI rulers pre-train on 400 games, map of 21 lands renders, player kingdom chosen');
  const G = S.game, me = G.player, own = G.regions.find((r) => r.k === me && K2().MAP.nb[r.id].some((n) => G.regions[n].k !== me));
  function K2() { return w.BGKINGDOMS; }
  $$('.kg-reg', kv2)[own.id].dispatchEvent(new w.Event('click')); kv2 = w.document.getElementById('view'); assert.equal(A.S.ui.kgSel, own.id); assert.ok($$('.kg-reg.tgt-atk', kv2).length >= 1);
  const gold0 = G.kingdoms[me].gold, tr0 = own.troops; $$('button', kv2).find((b) => b.textContent.startsWith(A.t('kg_recruit', 5, 10).slice(0, 5))).click();
  assert.equal(G.regions[own.id].troops, tr0 + 5); assert.equal(G.kingdoms[me].gold, gold0 - 10); ok('select a land and raise troops (gold spent, troops added, action used)');
  G.regions[own.id].troops = 40; const enemy = K2().MAP.nb[own.id].find((n) => G.regions[n].k !== me); G.regions[enemy].troops = 1; G.regions[enemy].fort = 0;
  kv2 = w.document.getElementById('view'); $$('.kg-reg', kv2)[enemy].dispatchEvent(new w.Event('click')); await sleep(20);
  assert.equal(G.regions[enemy].k, me); assert.ok(G.log.some((e) => e.k === 'lg_conquer' && e.a[0] === me)); ok('tap an enemy neighbour to attack (odds shown, conquest logged in the chronicle)');
  kv2 = w.document.getElementById('view'); const t0 = G.turn; $$('button', kv2).find((b) => b.textContent === A.t('kg_end')).click(); assert.equal(G.turn, t0 + 1); assert.equal(G.ap, G.apMax); ok('end turn: six AI rulers move, income paid, actions refilled');
  kv2 = w.document.getElementById('view'); const dipBtn = $$('button', kv2).find((b) => b.textContent === A.t('kg_propose') && !b.disabled); dipBtn.click(); assert.ok(G.log.some((e) => e.k === 'lg_ally_yes' || e.k === 'lg_ally_no')); ok('diplomacy: alliance proposal answered by the learned trust model');
  const h0 = A.S.history.length, games0 = S.L.games; kv2 = w.document.getElementById('view'); $$('button', kv2).find((b) => b.textContent === A.t('kg_abandon')).click(); await sleep(20);
  assert.ok(G.over && G.recorded && S.L.games === games0 + 1); assert.equal(A.S.history.length, h0 + 1); assert.equal(A.S.history.at(-1).skill, 'strategy'); assert.equal(A.brain().k.strategy.n >= 1, true);
  kv2 = w.document.getElementById('view'); assert.ok(kv2.textContent.includes(A.t('kg_again'))); ok('game over: AI learns from the game, score saved to the Kingdom of Strategy and fed to the brain');
  $$('button', kv2).find((b) => b.textContent === A.t('kg_again')).click(); assert.equal(A.S.realm.game, null); assert.ok(S.games.length === 1);
  assert.equal(A.S.errors.length, 0, JSON.stringify(A.S.errors)); assert.deepEqual([...(A.missing || [])], []); ok('no runtime errors and no missing translations after all flows');
  console.log(n + ' smoke checks passed'); process.exit(0);
})().catch((e) => { console.error('SMOKE FAIL', e); process.exit(1); });
