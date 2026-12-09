/* Cognitive exercises, lesson runner and result analysis. */
(function () {
  'use strict';
  const A = window.A, BG = window.BG, D = window.BGDATA, h = A.h, t = A.t;
  const f = (arr) => arr.filter(Boolean);

  /* ---------- Schulte (attention) ---------- */
  A.ex.schulte = (box, o, fin) => {
    const n = [3, 4, 4, 5, 5][o.diff - 1], N = n * n; let next = 1, err = 0; const t0 = performance.now();
    const info = h('div', { class: 'muted center', 'aria-live': 'polite' }, t('ex_schulte_go', 1));
    const g = h('div', { class: 'grid', style: 'grid-template-columns:repeat(' + n + ',1fr)' });
    A.shuffle([...Array(N)].map((_, i) => i + 1)).forEach((v) => {
      const b = h('button', { class: 'cell', dir: 'ltr', onclick: () => {
        if (v === next) { b.classList.add('ok'); b.disabled = true; next++; if (next > N) end(); else info.textContent = t('ex_schulte_go', next); }
        else { err++; b.classList.add('bad'); A.after(() => b.classList.remove('bad'), 200); }
      } }, String(v));
      g.append(b);
    });
    function end() {
      const sec = (performance.now() - t0) / 1000, per = sec / N;
      const score = BG.clamp(BG.clamp((3 - per) / 1.8, 0, 1) * 100 - 5 * err, 0, 100);
      fin({ score, mistakes: f([err && { k: 'errors', n: err }, per > 2.2 && { k: 'slow', n: Math.round(per * 10) / 10 }]), detail: t('ex_schulte_res', sec.toFixed(1), err) });
    }
    box.append(info, g);
  };

  /* ---------- Digit span (working memory) ---------- */
  A.ex.digitspan = (box, o, fin) => {
    let len = 2 + o.diff, fails = 0, best = 0, wrong = 0; const stage = h('div', { class: 'stage center' }); box.append(stage); round();
    function round() {
      const seq = Array.from({ length: len }, () => A.ri(0, 9));
      const big = h('div', { class: 'big', dir: 'ltr' }, '…');
      stage.replaceChildren(big, h('div', { class: 'muted' }, t('ex_ds_watch', len)));
      let i = 0;
      const show = () => { if (i < seq.length) { big.textContent = seq[i++]; A.after(() => { big.textContent = ''; A.after(show, 250); }, 700); } else ask(seq); };
      A.after(show, 600);
    }
    function ask(seq) {
      const inp = h('input', { class: 'inp big', inputmode: 'numeric', autocomplete: 'off', maxlength: len, dir: 'ltr', 'aria-label': t('ex_ds_enter') });
      const go = () => {
        if (inp.value.trim() === seq.join('')) { best = Math.max(best, len); len++; fails = 0; } else { fails++; wrong++; }
        if (fails >= 2 || len > 10) end(); else round();
      };
      inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') go(); });
      stage.replaceChildren(h('div', {}, t('ex_ds_enter')), inp, h('button', { class: 'btn gold', onclick: go }, t('ok'))); inp.focus();
    }
    function end() { fin({ score: BG.clamp((best - 1) / 8 * 100, 0, 100), mistakes: wrong ? [{ k: 'wrong_seq', n: wrong }] : [], detail: t('ex_ds_res', best) }); }
  };

  /* ---------- Stroop (flexibility / inhibition) ---------- */
  A.ex.stroop = (box, o, fin) => {
    const C = D.COLORS, trials = 10 + 2 * o.diff; let i = 0, ok = 0, errs = 0, t0; const rts = []; const stage = h('div', { class: 'stage center' }); box.append(stage); next();
    function next() {
      if (i >= trials) return end(); i++;
      const w = C[A.ri(0, 3)], congr = Math.random() < 0.35, ink = congr ? w : A.shuffle(C.filter((c) => c.id !== w.id))[0];
      const word = h('div', { class: 'stroopword' }, t('col_' + w.id)); word.style.color = ink.hex;
      const btns = h('div', { class: 'row wrap' }, C.map((c) => h('button', { class: 'btn', onclick: () => { rts.push(performance.now() - t0); if (c.id === ink.id) ok++; else errs++; next(); } }, t('col_' + c.id))));
      stage.replaceChildren(h('div', { class: 'muted' }, t('ex_stroop_q', i, trials)), word, btns); t0 = performance.now();
    }
    function end() {
      const mean = BG.mean(rts), speed = BG.clamp((2000 - mean) / 1100, 0, 1), acc = ok / trials;
      fin({ score: acc * 70 + speed * 30, mistakes: f([errs && { k: 'stroop_err', n: errs }, mean > 1400 && { k: 'slow', n: Math.round(mean / 100) / 10 }]), detail: t('ex_stroop_res', Math.round(acc * 100), Math.round(mean)) });
    }
  };

  /* ---------- Pattern completion (reasoning; optional time pressure) ---------- */
  function genSeq(d) {
    const kinds = d >= 3 ? 5 : 3, k = A.ri(0, kinds - 1), a = A.ri(2, 9), s = A.ri(2, 6); const q = [];
    if (k === 0) for (let i = 0; i < 6; i++) q.push(a + i * s);
    else if (k === 1) { const b = A.ri(1, 3); for (let i = 0; i < 6; i++) q.push(b * Math.pow(2, i)); }
    else if (k === 2) for (let i = 0; i < 6; i++) q.push(i * i + a);
    else if (k === 3) { q.push(a, s); for (let i = 2; i < 6; i++) q.push(q[i - 1] + q[i - 2]); }
    else for (let i = 0; i < 6; i++) q.push(i % 2 ? q[i - 1] + s : (i ? q[i - 1] - 1 : a));
    return q;
  }
  A.ex.pattern = (box, o, fin) => {
    const trials = 5 + o.diff, press = !!(o.opts && o.opts.pressure); let i = 0, ok = 0, miss = 0, slow = 0; const stage = h('div', { class: 'stage center' }); box.append(stage); next();
    function next() {
      if (i >= trials) return end(); i++;
      let q = genSeq(o.diff); const ans = q[5]; q = q.slice(0, 5);
      const opts = A.shuffle([...new Set([ans, ans + 1, ans - 1, ans + A.ri(2, 5), ans * 2])]).slice(0, 4); if (!opts.includes(ans)) opts[0] = ans;
      let done = false; let tid;
      const pick = (v, timeout) => { if (done) return; done = true; clearTimeout(tid); if (timeout) slow++; if (v === ans) ok++; else miss++; next(); };
      stage.replaceChildren(h('div', { class: 'muted' }, t('ex_pat_q', i, trials)), h('div', { class: 'seq', dir: 'ltr' }, q.join('  ,  '), '  ,  ?'), h('div', { class: 'row wrap' }, A.shuffle(opts).map((v) => h('button', { class: 'btn', dir: 'ltr', onclick: () => pick(v) }, String(v)))));
      if (press) { tid = setTimeout(() => pick(null, true), 10000); A.timers.push(['t', tid]); }
    }
    function end() { fin({ score: ok / trials * 100, mistakes: f([miss && { k: 'pattern_err', n: miss }, slow && { k: 'timeout', n: slow }]), detail: t('ex_pat_res', ok, trials), ok, trials }); }
  };

  /* ---------- n-back (working memory under load) ---------- */
  A.ex.nback = (box, o, fin) => {
    const n = o.diff >= 3 ? 2 : 1, len = 16 + 4 * o.diff, ms = 2200 - 150 * o.diff;
    const seq = []; for (let i = 0; i < len; i++) seq.push(i >= n && Math.random() < 0.3 ? seq[i - n] : A.ri(1, 9));
    const isT = (i) => i >= n && seq[i] === seq[i - n]; const targets = seq.filter((_, i) => isT(i)).length || 1, nons = Math.max(1, len - n - targets);
    let i = -1, pressed = false, hit = 0, fa = 0, miss = 0;
    const big = h('div', { class: 'big', dir: 'ltr' }, ''), btn = h('button', { class: 'btn gold wide', onclick: () => { pressed = true; btn.classList.add('ok'); } }, t('ex_nb_match'));
    box.append(h('div', { class: 'stage center' }, h('div', { class: 'muted' }, t('ex_nb_rule', n)), big, btn));
    function tick() {
      if (i >= 0) { if (isT(i)) { if (pressed) hit++; else miss++; } else if (pressed && i >= n) fa++; }
      i++; pressed = false; btn.classList.remove('ok');
      if (i >= len) { const s = BG.clamp(hit / targets - fa / nons, 0, 1) * 100; return fin({ score: s, mistakes: f([miss && { k: 'nback_miss', n: miss }, fa && { k: 'nback_fa', n: fa }]), detail: t('ex_nb_res', hit, targets, fa) }); }
      big.textContent = ''; A.after(() => { big.textContent = seq[i]; }, 150); A.after(tick, ms);
    }
    A.after(tick, 800);
  };

  /* ---------- Breathing (regulation) ---------- */
  A.ex.breathing = (box, o, fin) => {
    const cycles = 2 + o.diff, PH = 4000, total = cycles * 4, names = ['br_in', 'br_hold', 'br_out', 'br_hold'];
    const circle = h('div', { class: 'breath' }), label = h('div', { class: 'big', 'aria-live': 'polite' }, t('br_ready')), seen = new Set(), devs = []; let start = null, early = 0, late = 0, lastP = -1;
    const tap = h('button', { class: 'btn gold wide', onclick: () => {
      if (start == null) { start = performance.now(); A.every(loop, 100); return; }
      const ms = performance.now() - start, b = Math.round(ms / PH); if (b < 1 || b > total || seen.has(b)) return;
      seen.add(b); const d = (ms - b * PH) / 1000; devs.push(Math.abs(d)); if (d > 0.7) late++; else if (d < -0.7) early++; tap.classList.add('ok'); A.after(() => tap.classList.remove('ok'), 150);
    } }, t('br_tap'));
    box.append(h('div', { class: 'stage center' }, circle, label, h('div', { class: 'muted' }, t('br_hint')), A.S.prefs.haptics ? h('div', { class: 'muted small' }, t('br_haptic')) : null, tap));
    function loop() {
      const ms = performance.now() - start, p = Math.floor(ms / PH);
      if (ms >= total * PH + 1200) { A.clearTimers(); const missed = total - seen.size; const all = devs.concat(Array(missed).fill(2)); const score = BG.mean(all.map((d) => Math.max(0, 1 - d / 1.5))) * 100; return fin({ score, mistakes: f([late && { k: 'late', n: late }, early && { k: 'early', n: early }, missed && { k: 'missed', n: missed }]), detail: t('br_res', seen.size, total) }); }
      if (p !== lastP) { lastP = p; if (p < total) A.buzz(p % 4 === 0 ? 120 : p % 4 === 2 ? 60 : 25); }
      const ph = p % 4; label.textContent = ms < total * PH ? t(names[ph]) : t('br_done'); circle.className = 'breath s' + ph;
    }
  };

  /* ---------- Observation quiz ---------- */
  A.ex.observe = (box, o, fin) => {
    const n = (o.opts && o.opts.n) || 4, L = A.S.lang; const items = A.shuffle(D.OBS).slice(0, n).map((x) => ({ type: 'cls', x }));
    if (n >= 6) A.shuffle(D.CLARIFY).slice(0, 2).forEach((x) => items.push({ type: 'clr', x }));
    let i = 0, ok = 0, misread = 0, jump = 0; const stage = h('div', { class: 'stage' }); box.append(stage); next();
    function feedback(good, msg) { stage.append(h('p', { class: good ? 'good' : 'warn' }, msg), h('button', { class: 'btn gold', onclick: next }, t('next'))); stage.querySelectorAll('button.opt').forEach((b) => (b.disabled = true)); }
    function next() {
      if (i >= items.length) return fin({ score: ok / items.length * 100, mistakes: f([misread && { k: 'misread', n: misread }, jump && { k: 'jump', n: jump }]), detail: t('ex_obs_res', ok, items.length) });
      const it = items[i++]; stage.replaceChildren(h('div', { class: 'muted' }, i + ' / ' + items.length));
      if (it.type === 'cls') {
        stage.append(h('blockquote', { class: 'quote' }, it.x.s[L]), h('div', { class: 'row' }, ['obs', 'int'].map((k) => h('button', { class: 'btn opt', onclick: () => {
          const good = k === it.x.kind; if (good) ok++; else if (k === 'obs') misread++;
          feedback(good, (good ? t('right') : t('wrong')) + ' ' + t(it.x.kind === 'obs' ? 'obs_is_obs' : 'obs_is_int')); } }, t('cls_' + k)))));
      } else {
        stage.append(h('blockquote', { class: 'quote' }, it.x.q[L]), ...it.x.o.map((op, idx) => h('button', { class: 'btn opt block', onclick: () => {
          const good = idx === it.x.ok; if (good) ok++; else jump++; feedback(good, good ? t('right') + ' ' + t('obs_clarify') : t('wrong') + ' ' + t('obs_clarify')); } }, op[L])));
      }
    }
  };

  /* ---------- Strategy decision tree ---------- */
  A.ex.strategy = (box, o, fin) => {
    const L = A.S.lang, path = []; let node = D.SCEN.nodes[D.SCEN.start], key = D.SCEN.start; const stage = h('div', { class: 'stage' }); box.append(stage); step();
    function step() {
      stage.replaceChildren(h('div', { class: 'muted' }, t('st_step', path.length + 1)), h('blockquote', { class: 'quote' }, node.q[L]), ...node.o.map((op) => h('button', { class: 'btn block', onclick: () => {
        path.push({ key, op, best: Math.max(...node.o.map((x) => x.pts)) });
        if (op.next) { key = op.next; node = D.SCEN.nodes[key]; step(); } else end();
      } }, op.t[L])));
    }
    function end() {
      const score = path.reduce((s, p) => s + p.op.pts, 0), tags = path.map((p) => p.op.tag).filter(Boolean);
      const risk = score < 40 ? 'high' : score < 75 ? 'med' : 'low';
      const counts = {}; tags.forEach((g) => (counts[g] = (counts[g] || 0) + 1));
      const review = h('div', {}, h('h3', {}, t('st_review')), ...path.map((p, i) => h('p', {}, (i + 1) + '. ' + p.op.t[L] + ' → ' + p.op.pts + '/' + p.best)), h('p', { class: risk === 'low' ? 'good' : 'warn' }, t('st_risk') + ': ' + t('risk_' + risk)));
      fin({ score, mistakes: Object.keys(counts).map((k) => ({ k, n: counts[k] })), detail: t('st_res', score), extra: review });
    }
  };

  /* ---------- Combo / calibration / project ---------- */
  A.ex.combo = (box, o, fin) => {
    const seq = ['schulte', 'pattern', 'stroop'], scores = [], mk = []; let i = 0; const arena = h('div'); box.append(h('div', { class: 'muted center', id: 'combo-i' }), arena); next();
    function next() {
      if (i >= seq.length) { A.clearTimers(); return fin({ score: BG.mean(scores), mistakes: mk, detail: t('combo_res', scores.map((s) => Math.round(s)).join(' / ')) }); }
      const ex = seq[i++]; box.querySelector('#combo-i').textContent = t('combo_step', i, seq.length, t('ex_' + ex)); arena.replaceChildren();
      A.ex[ex](arena, { diff: BG.clamp(A.diffFor(ex, o.opts && o.opts.boost), 1, 5), opts: {} }, (r) => { A.clearTimers(); scores.push(r.score); (r.mistakes || []).forEach((m) => mk.push(m)); next(); });
    }
  };
  A.ex.calib = (box, o, fin) => {
    const slider = h('input', { type: 'range', min: 0, max: 100, value: 70, class: 'rng', 'aria-label': t('cal_pred') }), val = h('b', {}, '70%');
    slider.addEventListener('input', () => (val.textContent = slider.value + '%'));
    box.append(h('div', { class: 'stage center' }, h('p', {}, t('cal_pred')), slider, val, h('div', {}, h('button', { class: 'btn gold', onclick: () => {
      const pred = +slider.value; box.replaceChildren(); const arena = h('div'); box.append(arena);
      A.ex.pattern(arena, { diff: o.diff, opts: {} }, (r) => {
        const acc = r.ok / r.trials * 100, cal = 100 - Math.abs(pred - acc);
        fin({ score: acc * 0.5 + cal * 0.5, mistakes: Math.abs(pred - acc) > 20 ? [{ k: pred > acc ? 'overconf' : 'underconf', n: Math.round(Math.abs(pred - acc)) }] : [], detail: t('cal_res', pred, Math.round(acc)) });
      });
    } }, t('begin')))));
  };
  A.ex.project = (box, o, fin) => {
    const sk = h('select', { class: 'inp' }, D.SKILLS.map((s) => h('option', { value: s }, t('sk_' + s)))), txt = h('textarea', { class: 'inp', rows: 3, maxlength: 240, placeholder: t('proj_ph') }), tg = h('input', { class: 'inp', type: 'number', min: 50, max: 100, value: 85, dir: 'ltr' });
    box.append(h('div', { class: 'stage' }, h('label', {}, t('proj_skill')), sk, h('label', {}, t('proj_goal')), txt, h('label', {}, t('proj_target')), tg, h('button', { class: 'btn gold', onclick: () => {
      const text = txt.value.trim(); if (text.length < 8) return A.toast(t('proj_short'));
      A.S.goals.push({ id: Date.now(), skill: sk.value, text, target: +tg.value, ts: Date.now(), approved: true }); A.audit('goal_add', sk.value);
      fin({ score: 100, mistakes: [], detail: t('proj_saved') });
    } }, t('save'))));
  };

  /* ---------- runner + result ---------- */
  A.runEx = (box, ex, o, lessonId, back) => {
    o = o || {}; const diff = A.diffFor(ex, o.boost); box.replaceChildren(h('div', { class: 'muted center' }, t('difficulty') + ': ' + diff + '/5'));
    const arena = h('div', { class: 'arena' }); box.append(arena);
    A.ex[ex](arena, { diff, opts: o }, (res) => { A.clearTimers(); const e = A.record(ex, lessonId, res, diff); A.showResult(box, ex, res, e, lessonId, back, o); });
  };
  A.showResult = (box, ex, res, entry, lessonId, back, o) => {
    const info = D.EXINFO[ex] || D.EXINFO.shadow, L = A.S.lang, sc = entry.score;
    const band = sc < 50 ? 'low' : sc < 75 ? 'mid' : 'high';
    const recs = res.mistakes.map((m) => t('rec_' + m.k)); recs.push(t('rec_band_' + band));
    const prev = A.S.history.filter((x) => x.ex === ex && x !== entry).slice(-1)[0];
    const nl = A.nextLesson(), weak = A.weakest();
    A.S.memory = A.S.memory.filter((m) => !(m.kind === 'reco' && m.auto)).concat([{ id: Date.now(), kind: 'reco', auto: true, text: recs.join(' '), ts: Date.now() }]); A.save();
    box.replaceChildren(h('div', { class: 'result' },
      h('div', { class: 'ring' }, h('b', {}, sc), h('span', {}, '/100')),
      prev ? h('p', { class: 'muted center' }, t('vs_prev', prev.score, (sc - prev.score >= 0 ? '+' : '') + (sc - prev.score))) : null,
      res.detail ? h('p', { class: 'center' }, res.detail) : null, res.extra || null,
      h('h3', {}, t('crit')), h('p', { class: 'muted' }, info[L][3]),
      h('h3', {}, t('mistake_analysis')), res.mistakes.length ? h('ul', {}, res.mistakes.map((m) => h('li', {}, t('mk_' + m.k, m.n)))) : h('p', { class: 'good' }, t('no_mistakes')),
      h('h3', {}, t('recommend')), h('ul', {}, recs.map((r) => h('li', {}, r))),
      h('h3', {}, t('next_challenge')), h('p', {}, nl ? A.ltitle(nl) + ' · ' + t('s_academy') : (weak ? t('next_weak', t('sk_' + weak.skill)) : t('next_free'))),
      A.provider('reasoning') ? h('div', { class: 'aibox' }, h('button', { class: 'btn small', onclick: async (ev) => {
        ev.target.disabled = true; const holder = ev.target.parentNode;
        try { const r = await A.aiCall('reasoning', [{ role: 'system', content: 'You are THE MASTER, a demanding but fair training coach. Analyse this training result in ' + { ar: 'Arabic', en: 'English', fr: 'French' }[A.S.lang] + ' in at most 5 bullet points: what went wrong, why, and one concrete drill. Never diagnose or infer personality.' }, { role: 'user', content: JSON.stringify({ exercise: ex, score: sc, difficulty: entry.diff, mistakes: res.mistakes, detail: res.detail, criteria: info.en[3] }) }]); holder.append(h('p', { dir: 'auto' }, r || '–'), h('p', { class: 'muted small' }, t('rs_ai_note'))); }
        catch (e) { A.toast(e.message); ev.target.disabled = false; }
      } }, t('ai_debrief'))) : null,
      h('div', { class: 'row wrap' }, h('button', { class: 'btn', onclick: () => A.runEx(box, ex, o, lessonId, back) }, t('retry')), nl && lessonId ? h('button', { class: 'btn gold', onclick: () => { A.pendingLesson = nl.id; A.go('academy'); } }, t('next')) : null, h('button', { class: 'btn', onclick: back || (() => A.go('command')) }, t('back')))));
    if (A.S.prefs.speak) A.speak(t('spoken_result', sc));
  };
  A.lessonIntro = (box, lesson, back) => {
    const info = D.EXINFO[lesson.ex][A.S.lang], diff = A.diffFor(lesson.ex, lesson.o.boost);
    box.replaceChildren(h('h3', {}, A.ltitle(lesson)), h('p', {}, h('b', {}, t('objective') + ': '), info[0]), h('p', {}, h('b', {}, t('science') + ': '), info[1]), h('p', {}, h('b', {}, t('exercise') + ': '), info[2]), h('p', { class: 'muted' }, t('crit') + ': ' + info[3]), h('p', { class: 'muted' }, t('difficulty') + ': ' + diff + '/5 · ' + t('feedback_rt')),
      h('div', { class: 'row' }, h('button', { class: 'btn gold', onclick: () => A.runEx(box, lesson.ex, lesson.o, lesson.id, back) }, t('begin')), h('button', { class: 'btn', onclick: back }, t('back'))));
  };
})();
