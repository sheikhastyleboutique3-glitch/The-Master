/* Screens and wiring for THE BRAIN (7 kingdoms of the mind) and SEVEN KINGDOMS (the strategy game). */
(function () {
  'use strict';
  const A = window.A, BG = window.BG, D = window.BGDATA, B = window.BGBRAIN, K = window.BGKINGDOMS, h = A.h, t = A.t, SC = A.screens;
  const card = (title, ...c) => h('div', { class: 'card' }, title ? h('h3', {}, title) : null, ...c);
  const kv = (k, v) => h('div', { class: 'kv' }, h('span', { class: 'muted' }, k), h('b', {}, v));

  /* ================= THE BRAIN ================= */
  A.brain = () => { if (!A.S.brain || A.S.brain.v !== 1) { A.S.brain = B.rebuild(A.S.history, 7); A.save(); } return A.S.brain; };
  A.on('result', (e) => {
    const b = A.brain(), H = A.S.history, prior = H[H.length - 1] === e ? H.slice(0, -1) : H.filter((x) => x !== e);
    const o = B.learn(b, e, prior); A.save();
    if (o && o.predicted != null && A.companionSay && b.k[o.kingdom].n >= 5) setTimeout(() => A.companionSay(t('bn_said', o.predicted, o.actual, t('bk_' + o.kingdom))), 2600);
  });
  /* Brain-chosen difficulty (when the user enabled it): the level forecast to give ~75 % success. */
  A.brainDiff = (ex) => {
    if (!A.S.flags.brainDifficulty) return null;
    const sk = D.SKILL_OF[ex], k = B.KOF[sk]; if (!k) return null;
    const ctx = B.baseCtx(A.brain(), k, A.S.history); ctx.subIdx = Math.max(0, (B.SUBS[k] || []).indexOf(sk));
    const r = B.recommendDifficulty(A.brain(), k, ctx); return r ? r.diff : null;
  };
  A.brainSummary = () => {
    const b = A.brain(), ins = B.insights(b, A.S.history), pl = B.plan(b, A.S.history).slice(0, 3);
    return { sessionsLearned: b.samples, plan: pl.map((p) => ({ kingdom: p.kingdom, reason: p.reason, avg: p.avg })), kingdoms: ins.map((x) => ({ kingdom: x.kingdom, sessions: x.n, average: x.avg, trend: x.trend, forecastError: x.mae, nextForecast: x.next, recommendedDifficulty: x.diff && x.diff.diff, bestHour: x.hour && x.hour.hour })) };
  };
  const GO = { mind: 'cognitive', memory: 'cognitive', voice: 'voice', observation: 'observe', strategy: 'kingdoms', calm: 'cognitive', mastery: 'academy' };
  const ICON = { mind: '✧', memory: '◇', voice: '♪', observation: '◎', strategy: '♞', calm: '☾', mastery: '♛' };

  function brainMap(ins, sel, onPick) {
    const s = A.svg('svg', { viewBox: '0 0 200 200', class: 'brainmap', role: 'img', 'aria-label': t('s_brain') });
    s.append(A.svg('circle', { cx: 100, cy: 100, r: 22, class: 'bm-core' }));
    const core = A.svg('text', { x: 100, y: 104, 'text-anchor': 'middle', class: 'bm-core-t' }); core.textContent = String(A.brain().samples); s.append(core);
    ins.forEach((x, i) => {
      const a = -Math.PI / 2 + (i * 2 * Math.PI) / 7, cx = 100 + 72 * Math.cos(a), cy = 100 + 72 * Math.sin(a);
      const conf = x.mae == null ? 0.15 : BG.clamp(1 - x.mae / 30, 0.15, 1), r = 10 + Math.min(x.n, 40) / 4;
      s.append(A.svg('line', { x1: 100, y1: 100, x2: cx, y2: cy, class: 'bm-link', 'stroke-opacity': (0.15 + conf * 0.7).toFixed(2), 'stroke-width': (1 + conf * 2.5).toFixed(1) }));
      const g = A.svg('g', { class: 'bm-node' + (sel === x.kingdom ? ' on' : ''), tabindex: 0, role: 'button', 'aria-label': t('bk_' + x.kingdom) });
      g.append(A.svg('circle', { cx, cy, r: r.toFixed(1), 'fill-opacity': (0.2 + conf * 0.6).toFixed(2) }));
      const ic = A.svg('text', { x: cx, y: cy + 4, 'text-anchor': 'middle', class: 'bm-ic' }); ic.textContent = ICON[x.kingdom]; g.append(ic);
      const lb = A.svg('text', { x: cx, y: cy + r + 9, 'text-anchor': 'middle', class: 'bm-lb' }); lb.textContent = t('bk_' + x.kingdom); g.append(lb);
      g.addEventListener('click', () => onPick(x.kingdom)); g.addEventListener('keydown', (e) => { if (e.key === 'Enter') onPick(x.kingdom); });
      s.append(g);
    });
    return s;
  }
  function bars(vals, mark) {
    const s = A.svg('svg', { viewBox: '0 0 150 50', class: 'bm-bars' });
    vals.forEach((v, i) => { const hgt = (v / 100) * 40; s.append(A.svg('rect', { x: 6 + i * 29, y: 44 - hgt, width: 20, height: hgt, rx: 3, class: i + 1 === mark ? 'on' : '' })); const tx = A.svg('text', { x: 16 + i * 29, y: 50, 'text-anchor': 'middle' }); tx.textContent = i + 1; s.append(tx); });
    const ln = A.svg('line', { x1: 0, x2: 150, y1: 44 - 30, y2: 44 - 30, class: 'bm-target' }); s.append(ln); return s;
  }
  function spark(errs) {
    const s = A.svg('svg', { viewBox: '0 0 150 36', class: 'bm-spark' }); if (errs.length < 2) return s;
    const mx = Math.max(10, ...errs), pts = errs.map((e, i) => [4 + (i * 142) / (errs.length - 1), 32 - (e / mx) * 28]);
    s.append(A.svg('polyline', { points: pts.map((p) => p.map((v) => v.toFixed(1)).join(',')).join(' '), fill: 'none', stroke: '#c9a24b', 'stroke-width': 1.6 })); return s;
  }

  SC.brain = () => {
    const box = A.view('s_brain'), b = A.brain(), ins = B.insights(b, A.S.history), plan = B.plan(b, A.S.history);
    A.S.ui = A.S.ui || {}; let sel = A.S.ui.brainSel || plan[0].kingdom;
    const detail = h('div');
    const pick = (k) => { sel = k; A.S.ui.brainSel = k; draw(); };
    const mapBox = h('div', { class: 'center' });
    function draw() {
      mapBox.replaceChildren(brainMap(ins, sel, pick));
      const x = ins.find((i) => i.kingdom === sel);
      detail.replaceChildren(card(ICON[sel] + ' ' + t('bk_' + sel),
        h('p', { class: 'muted small' }, t('bkd_' + sel)),
        kv(t('bn_sessions'), x.n), kv(t('bn_avg'), x.avg == null ? '–' : x.avg), kv(t('bn_trend'), x.n ? (x.trend > 0 ? '▲ +' : x.trend < 0 ? '▼ ' : '■ ') + x.trend : '–'),
        kv(t('bn_next'), x.next == null ? t('bn_need', 3 - Math.min(3, x.n)) : x.next + ' / 100'),
        kv(t('bn_error'), x.mae == null ? '–' : '± ' + x.mae), x.lastPred ? kv(t('bn_last'), t('bn_last_v', x.lastPred.pred, x.lastPred.actual)) : null,
        x.errs.length >= 2 ? h('div', {}, h('div', { class: 'muted small' }, t('bn_curve')), spark(x.errs)) : null,
        h('h4', {}, t('bn_diff')), x.diff ? h('div', {}, bars(x.diff.preds, x.diff.diff), h('p', { class: 'small' }, t('bn_diff_v', x.diff.diff))) : h('p', { class: 'muted small' }, t('bn_need', 8 - Math.min(8, x.n))),
        h('h4', {}, t('bn_hour')), h('p', { class: 'small' }, x.hour ? t('bn_hour_v', String(x.hour.hour).padStart(2, '0') + ':00', x.hour.pred) : t('bn_hour_need')),
        h('button', { class: 'btn gold', onclick: () => A.go(GO[sel]) }, t('bn_train', t('bk_' + sel)))));
    }
    draw();
    const P = h('ol', { class: 'small' }, plan.slice(0, 3).map((p) => h('li', {}, h('b', {}, ICON[p.kingdom] + ' ' + t('bk_' + p.kingdom)), ' — ', t('bp_' + p.reason, p.avg, p.days == null ? '–' : p.days), ' ', h('button', { class: 'lnk', onclick: () => A.go(GO[p.kingdom]) }, '→'))));
    const tg = h('label', { class: 'chk' }, h('input', Object.assign({ type: 'checkbox', onchange: (e) => {
      A.S.flags.brainDifficulty = e.target.checked; const ver = BG.nextVersion(A.version());
      A.S.evo.versions.push({ ver, ts: Date.now(), proposal: 'brainDifficulty', note: t(e.target.checked ? 'bn_ctl_on' : 'bn_ctl_off'), config: { flags: BG.clone(A.S.flags) } });
      A.audit('brain_difficulty', String(e.target.checked)); A.save(); A.toast(t('evo_applied', ver));
    } }, A.S.flags.brainDifficulty ? { checked: 'checked' } : {})), h('span', {}, t('bn_ctl')));
    box.append(card(null, h('p', {}, t('bn_intro')), h('p', { class: 'muted small' }, t('bn_learned', b.samples))), mapBox, detail,
      card(t('bn_plan'), P, h('p', { class: 'muted small' }, t('bn_plan_note'))),
      card(t('bn_control'), tg, h('p', { class: 'muted small' }, t('bn_ctl_note')), h('div', { class: 'row wrap' },
        h('button', { class: 'btn small', onclick: () => { A.S.brain = B.rebuild(A.S.history, 7); A.save(); A.toast(t('bn_rebuilt', A.S.brain.samples)); A.render(); } }, t('bn_rebuild')),
        h('button', { class: 'btn small', onclick: () => A.download('brain.json', A.S.brain) }, t('export')),
        h('button', { class: 'btn small danger', onclick: async () => { if (await A.confirm(t('bn_reset_q'))) { A.S.brain = B.create(Date.now() % 1e6); A.save(); A.render(); } } }, t('bn_reset')))),
      card(t('bn_how'), h('p', { class: 'small' }, t('bn_how_1')), h('p', { class: 'small' }, t('bn_how_2')), h('p', { class: 'warn small' }, t('bn_limits'))));
  };

  /* ================= SEVEN KINGDOMS ================= */
  const R = () => (A.S.realm = A.S.realm || { L: null, game: null, games: [] });
  const kname = (k) => t('kg_' + K.IDS[k]);
  const rname = (id) => { const r = K.MAP.regions[id]; return kname(r.home) + ' ' + ['I', 'II', 'III'][r.sub]; };
  const ARGS = { lg_recruit: 'kr', lg_fortify: 'kr', lg_move: 'knrr', lg_conquer: 'krk', lg_fall: 'kk', lg_repelled: 'kkr', lg_betray: 'kk', lg_ally_yes: 'k', lg_ally_no: 'k', lg_ally_end: 'k', lg_won: 'kn', lg_lost: 'kn', lg_time: 'kn' };
  const fmtLog = (e) => t(e.k, ...(ARGS[e.k] || '').split('').map((ty, i) => (ty === 'k' ? kname(e.a[i]) : ty === 'r' ? rname(e.a[i]) : e.a[i])));
  function odds(att, def) { let w = 0; for (let i = 0; i < 400; i++) if (att * (0.8 + Math.random() * 0.4) > def * (0.8 + Math.random() * 0.4)) w++; return Math.round(w / 4); }
  A.realmLearner = () => { const S = R(); if (!S.L) { S.L = K.newLearner(); K.selfPlay(S.L, 400, 11); S.L.selfPlay = 400; A.save(); } return S.L; };

  function setup(box) {
    const S = R(); let player = 1, level = 'adept';
    const pickRow = h('div', { class: 'kg-pick' });
    const drawPick = () => pickRow.replaceChildren(...K.IDS.map((id, k) => k === 0 ? null : h('button', { class: 'kg-chip' + (k === player ? ' on' : ''), style: '--c:' + K.COLORS[k], onclick: () => { player = k; drawPick(); } }, h('i'), kname(k))));
    drawPick();
    const lv = h('div', { class: 'row wrap' }, ['novice', 'adept', 'master'].map((x) => h('label', { class: 'chk' }, h('input', Object.assign({ type: 'radio', name: 'kglv', onchange: () => { level = x; } }, x === level ? { checked: 'checked' } : {})), h('span', {}, t('kgl_' + x)))));
    const L = S.L;
    box.append(card(null, h('p', {}, t('kg_intro')), h('p', { class: 'muted small' }, t('kg_rules'))),
      card(t('kg_choose'), pickRow, h('p', { class: 'muted small' }, t('kg_center'))), card(t('kg_level'), lv, h('p', { class: 'muted small' }, t('kg_level_note'))),
      L ? card(t('kg_mind'), mindInfo(L)) : null,
      h('button', { class: 'btn gold wide', onclick: (ev) => {
        ev.target.disabled = true; ev.target.textContent = S.L ? t('loading') : t('kg_training');
        setTimeout(() => { A.realmLearner(); S.game = K.newGame((Date.now() % 2147483647) >>> 0, player, level); A.audit('kingdoms_new', K.IDS[player] + '/' + level); A.save(); A.render(); }, 30);
      } }, t('kg_found')),
      S.games.length ? card(t('kg_history'), h('ul', { class: 'small' }, S.games.slice(-8).reverse().map((g) => h('li', {}, A.fmt(g.ts) + ' · ' + kname(g.player) + ' · ' + t('kgl_' + g.level) + ' · ' + t(g.won ? 'kg_won' : 'kg_lost_s') + ' · ' + g.score)))) : null);
  }
  function mindInfo(L) {
    const les = K.lessons(L).filter((x) => !['w_size'].includes(x.key)).slice(0, 4);
    return h('div', {}, kv(t('kg_trained'), t('kg_trained_v', L.selfPlay || 0, L.games - (L.selfPlay || 0))), kv(t('kg_record'), t('kg_record_v', L.record.player, L.record.ai)),
      h('ul', { class: 'small' }, les.map((x) => h('li', {}, t(x.key) + ': ' + t(x.shift >= 0 ? 'kg_more' : 'kg_less') + ' (' + (x.shift >= 0 ? '+' : '') + x.shift + ')'))),
      h('p', { class: 'muted small' }, t('kg_mind_note')));
  }

  SC.kingdoms = () => {
    const box = A.view('s_kingdoms'), S = R(); const G = S.game;
    if (!G) return setup(box);
    const L = A.realmLearner(), me = G.player, regs = G.regions;
    A.S.ui = A.S.ui || {}; let sel = A.S.ui.kgSel != null && regs[A.S.ui.kgSel] && regs[A.S.ui.kgSel].k === me ? A.S.ui.kgSel : null;
    const save = () => { A.save(); A.render(); };
    const act = (a) => { const r = K.playerAct(G, a, L); if (!r.ok) A.toast(t('kg_bad')); else A.buzz(25); afterMove(); };
    function afterMove() { if (G.over && !G.recorded) { G.recorded = true; const res = G.result; A.record('kingdoms', null, { score: res.score, skill: 'strategy', mistakes: [] }, { novice: 2, adept: 3, master: 5 }[G.level]); S.games.push({ ts: Date.now(), player: me, level: G.level, won: res.won, score: res.score, regions: res.regions }); S.games = S.games.slice(-50); } save(); }
    const mine = K.regionsOf(G, me).length, gold = G.kingdoms[me].gold;
    const prevTurn = G.turn - 1, changed = new Set(G.log.filter((e) => e.turn >= prevTurn && e.k === 'lg_conquer').map((e) => e.a[1]));
    // map
    const svg = A.svg('svg', { viewBox: '0 0 100 100', class: 'kg-map', role: 'img', 'aria-label': t('s_kingdoms') });
    K.MAP.nb.forEach((ns, a) => ns.forEach((b) => { if (b > a) svg.append(A.svg('line', { x1: K.MAP.regions[a].x, y1: K.MAP.regions[a].y, x2: K.MAP.regions[b].x, y2: K.MAP.regions[b].y, class: 'kg-road' + (sel != null && (a === sel || b === sel) ? ' on' : '') })); }));
    const targets = sel == null ? new Set() : new Set(K.MAP.nb[sel]);
    K.MAP.regions.forEach((m) => {
      const r = regs[m.id], g = A.svg('g', { class: 'kg-reg' + (r.k === me ? ' mine' : '') + (m.id === sel ? ' sel' : '') + (targets.has(m.id) ? (r.k === me ? ' tgt-move' : ' tgt-atk') : '') + (changed.has(m.id) ? ' changed' : ''), tabindex: 0, role: 'button', 'aria-label': rname(m.id) + ', ' + kname(r.k) + ', ' + r.troops });
      g.append(A.svg('circle', { cx: m.x, cy: m.y, r: 4.3, fill: K.COLORS[r.k] }));
      const tx = A.svg('text', { x: m.x, y: m.y + 1.4, 'text-anchor': 'middle', class: 'kg-n' }); tx.textContent = r.troops; g.append(tx);
      if (r.fort) { const f = A.svg('text', { x: m.x, y: m.y - 5.2, 'text-anchor': 'middle', class: 'kg-fort' }); f.textContent = '★'.repeat(r.fort); g.append(f); }
      if (G.kingdoms[r.k].allyUntil >= G.turn && r.k !== me) g.append(A.svg('circle', { cx: m.x, cy: m.y, r: 5.4, class: 'kg-ally' }));
      g.addEventListener('click', () => tap(m.id)); svg.append(g);
    });
    K.IDS.forEach((id, k) => { const rs = K.MAP.regions.filter((m) => m.home === k), cx = rs.reduce((s, m) => s + m.x, 0) / 3, cy = rs.reduce((s, m) => s + m.y, 0) / 3; const tx = A.svg('text', { x: cx, y: k === 0 ? cy + 1 : cy + (cy > 50 ? 9 : -7.5), 'text-anchor': 'middle', class: 'kg-label' + (k === me ? ' me' : '') }); tx.textContent = kname(k); svg.append(tx); });
    async function tap(id) {
      if (G.over) return; const r = regs[id];
      if (sel == null || !K.MAP.nb[sel].includes(id)) { if (r.k === me) { A.S.ui.kgSel = id; } else A.toast(t('kg_tap_own')); return save(); }
      if (r.k === me) { if (regs[sel].troops < 2) return A.toast(t('kg_no_troops')); act({ t: 'move', from: sel, to: id }); return; }
      const att = regs[sel].troops - 1; if (att < 1) return A.toast(t('kg_no_troops'));
      const pct = odds(att, K.defense(r)), ally = K.allied(G, me, r.k);
      if (!(await A.confirm((ally ? t('kg_betray_q', kname(r.k)) + ' ' : '') + t('kg_attack_q', att, rname(id), r.troops, r.fort, pct)))) return;
      A.S.ui.kgSel = id; act({ t: 'attack', from: sel, to: id }); if (regs[id].k !== me) A.S.ui.kgSel = sel;
    }
    const dots = '●'.repeat(G.ap) + '○'.repeat(Math.max(0, G.apMax - G.ap));
    const head = h('div', { class: 'kg-head' }, h('span', {}, t('kg_turn', G.turn, G.maxTurn)), h('span', { 'aria-label': t('kg_ap') }, dots), h('span', {}, '⛁ ' + gold), h('span', {}, t('kg_held', mine, K.MAJORITY)));
    const selR = sel == null ? null : regs[sel];
    const adv = G.over ? null : K.advise(G, me);
    const ctrl = G.over ? null : h('div', {}, h('p', { class: 'muted small' }, selR ? t('kg_sel', rname(sel), selR.troops, selR.fort) : t('kg_hint')),
      h('div', { class: 'row wrap' },
        h('button', { class: 'btn', disabled: !selR || gold < K.RECRUIT_COST || G.ap < 1 ? 'disabled' : false, onclick: () => act({ t: 'recruit', r: sel }) }, t('kg_recruit', K.RECRUIT_TROOPS, K.RECRUIT_COST)),
        h('button', { class: 'btn', disabled: !selR || gold < K.FORT_COST || G.ap < 1 || (selR && selR.fort >= 3) ? 'disabled' : false, onclick: () => act({ t: 'fortify', r: sel }) }, t('kg_fortify', K.FORT_COST)),
        h('button', { class: 'btn', onclick: () => { const a = adv.a; A.toast(a.t === 'pass' ? t('adv_pass') : t(adv.why, a.r != null ? rname(a.r) : a.to != null ? rname(a.to) : '', a.from != null ? rname(a.from) : '')); if (a.r != null || a.from != null) { A.S.ui.kgSel = a.r != null ? a.r : a.from; save(); } } }, '💡 ' + t('kg_advice')),
        h('button', { class: 'btn gold', onclick: () => { A.S.ui.kgSel = null; K.endTurn(G, L); afterMove(); } }, t('kg_end'))));
    const dip = h('details', {}, h('summary', {}, t('kg_diplomacy')), ...K.IDS.map((id, k) => {
      if (k === me) return null; const Kk = G.kingdoms[k], tr = L.trust[id];
      return h('div', { class: 'kv' + (Kk.alive ? '' : ' dead') }, h('span', {}, h('i', { class: 'kg-dot', style: 'background:' + K.COLORS[k] }), ' ', kname(k), h('span', { class: 'muted small' }, ' · ' + K.regionsOf(G, k).length + ' · ⚔' + K.troopsOf(G, k) + ' · ' + t('kg_trust') + ' ' + (tr >= 0 ? '+' : '') + tr.toFixed(2))),
        !Kk.alive ? h('span', { class: 'muted small' }, t('kg_fallen')) : Kk.allyUntil >= G.turn ? h('span', { class: 'bdg ok' }, t('kg_ally_until', Kk.allyUntil)) : h('button', { class: 'btn small', disabled: G.over || G.ap < 1 || G.turn - Kk.lastAsk < 3 ? 'disabled' : false, onclick: () => { const r = K.propose(G, k, L); A.toast(r.ok ? t(r.accepted ? 'kg_yes' : 'kg_no', kname(k)) : t('kg_bad')); save(); } }, t('kg_propose')));
    }), h('p', { class: 'muted small' }, t('kg_dip_note')));
    const log = h('div', { class: 'kg-log small' }, ...G.log.filter((e) => e.a[0] === me || !['lg_recruit', 'lg_fortify', 'lg_move'].includes(e.k)).slice(-10).reverse().map((e) => h('div', { class: e.a[0] === me ? 'mine' : '' }, t('kg_t', e.turn) + ' ' + fmtLog(e))));
    const over = G.over ? card(t(G.result.won ? 'kg_victory' : G.result.how === 'lose' ? 'kg_defeat' : 'kg_timeup'), h('div', { class: 'ring' }, h('b', {}, G.result.score), h('span', {}, '/100')), h('p', { class: 'center' }, t('kg_result', G.result.regions, G.result.rank)), h('p', { class: 'muted small' }, t('kg_score_note')), h('button', { class: 'btn gold wide', onclick: () => { S.game = null; A.S.ui.kgSel = null; save(); } }, t('kg_again'))) : null;
    box.append(head, over, h('div', { class: 'kg-wrap' }, svg), ctrl, card(null, dip), card(t('kg_chronicle'), log), card(t('kg_mind'), mindInfo(L)),
      G.over ? null : h('button', { class: 'btn small danger', onclick: async () => { if (await A.confirm(t('kg_abandon_q'))) { G.turn = G.maxTurn + 1; K.endTurn(G, L); if (!G.over) { G.over = true; G.result = { how: 'lose', won: false, regions: mine, rank: 7, score: 0 }; } afterMove(); } } }, t('kg_abandon')));
  };
})();
