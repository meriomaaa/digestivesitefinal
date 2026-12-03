  /* =====================================================================
     PHASE 6 – PWA / offline
     service-worker.js caches the app + CDN assets. This block:
       • registers the worker (HTTPS or localhost only)
       • runs the "Download for Offline Use" button (progress comes from the worker)
       • shows the offline strip and toasts when the connection drops / returns
     ===================================================================== */
  const OFF = { state: 'idle', prev: 'idle', done: 0, total: 0, wd: 0 };   // idle | busy | ready
  const swOk = 'serviceWorker' in navigator &&
    (location.protocol === 'https:' || ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname));

  function paintOffline() {
    const b = $('#offline-btn'), ico = $('#offline-ico'), lbl = $('#offline-lbl');
    if (!b || !ico || !lbl) return;
    const d = I18N[lang];
    b.classList.toggle('is-busy', OFF.state === 'busy');
    b.classList.toggle('is-ready', OFF.state === 'ready');
    b.setAttribute('aria-busy', OFF.state === 'busy' ? 'true' : 'false');
    let text, tip;
    if (OFF.state === 'busy') {
      ico.textContent = '⏳'; text = d.offlineBusy(OFF.done, OFF.total); tip = text;
      b.style.setProperty('--op', OFF.total ? Math.round(OFF.done / OFF.total * 100) : 0);
    } else if (OFF.state === 'ready') {
      ico.textContent = '✅'; text = d.offlineReadyLbl; tip = d.offlineReady;
    } else {
      ico.textContent = '📥'; text = d.offline; tip = d.offlineAria;
    }
    lbl.textContent = text;
    b.setAttribute('aria-label', tip); b.setAttribute('title', tip);
  }

  function setOff(state) { OFF.state = state; paintOffline(); }

  function onSwMessage(e) {
    const m = e.data || {};
    if (m.type === 'STATUS') { if (OFF.state !== 'busy') setOff(m.ready ? 'ready' : 'idle'); }
    else if (m.type === 'ACTIVATED') askStatus();
    else if (m.type === 'PROGRESS' && OFF.state === 'busy') { OFF.done = m.done; OFF.total = m.total; paintOffline(); }
    else if (m.type === 'DONE' && OFF.state === 'busy') {
      clearTimeout(OFF.wd);
      if (m.ok) { setOff('ready'); toast(I18N[lang].offlineReady); announce(I18N[lang].offlineReady); }
      else { setOff(OFF.prev === 'ready' ? 'ready' : 'idle'); toast(I18N[lang].offlineFail); }
    }
  }

  function askStatus() {
    navigator.serviceWorker.ready.then(reg => { if (reg.active) reg.active.postMessage({ type: 'GET_STATUS' }); }).catch(() => {});
  }

  if (swOk) {
    const hadController = !!navigator.serviceWorker.controller;
    navigator.serviceWorker.addEventListener('message', onSwMessage);
    // a new version took over while the site was open -> tell the user it applies on next open (no forced reload mid-exam)
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (hadController) toast(I18N[lang].swUpdated); });
    const reg = () => navigator.serviceWorker.register('service-worker.js').then(askStatus).catch(() => {});
    if (document.readyState === 'complete') reg(); else window.addEventListener('load', reg);
  }

  document.addEventListener('click', e => {
    if (!e.target.closest('#offline-btn')) return;
    const d = I18N[lang];
    if (!swOk) return toast(d.offlineUnsupported);
    if (OFF.state === 'busy') return;
    if (!navigator.onLine) return toast(OFF.state === 'ready' ? d.offlineReady : d.offlineNeedNet);
    navigator.serviceWorker.ready.then(reg => {
      if (!reg.active) throw new Error('no active worker');
      OFF.prev = OFF.state; OFF.done = 0; OFF.total = 0; setOff('busy');
      reg.active.postMessage({ type: 'CACHE_ALL' });
      clearTimeout(OFF.wd);                                        // safety net: never stay "busy" forever
      OFF.wd = setTimeout(() => { if (OFF.state === 'busy') { setOff(OFF.prev === 'ready' ? 'ready' : 'idle'); toast(I18N[lang].offlineFail); } }, 180000);
    }).catch(() => toast(I18N[lang].offlineFail));
  });

  function netUi(initial) {
    const off = !navigator.onLine, bar = $('#offline-bar');
    if (bar) bar.hidden = !off;
    if (!initial) { const m = off ? I18N[lang].wentOffline : I18N[lang].backOnline; toast(m); announce(m); }
  }
  window.addEventListener('offline', () => netUi());
  window.addEventListener('online', () => netUi());
  netUi(true);


  /* =====================================================================
     PHASE 7 – Challenge a Friend (pass & play) • Stats dashboard • Settings / reset
     Storage keys: dsu_stats, dsu_stats_v7, dsu_challenge_cfg, dsu_challenges
     (every key starts with "dsu_", which is how "Reset all data" finds them)
     ===================================================================== */
  const Q = () => P7[lang];
  const K7 = { stats: 'dsu_stats', mig: 'dsu_stats_v7', cfg: 'dsu_challenge_cfg', hist: 'dsu_challenges' };
  const CH_MAX = 40;                    // most questions in one challenge
  const CH = { view: null, cfg: null };  // view: null | 'setup' | 'game' | 'result'
  let G = null;                          // the game in progress

  // ---- Lifetime answer statistics (exams + review sessions) ----
  const STAT = (() => {
    let d = rdo(K7.stats);
    const sj = d.subj && typeof d.subj === 'object' ? d.subj : {};
    d = { subj: {}, bestFull: d.bestFull || null };
    SUBJ.forEach(s => { const v = sj[s] || {}; d.subj[s] = { n: +v.n || 0, c: +v.c || 0 }; });
    const save = () => wr(K7.stats, d);
    let migrated = true;
    try { migrated = !!localStorage.getItem(K7.mig); } catch (e) {}
    if (!migrated) {                     // one-time import of the exam history saved by Phases 3-6
      const addRec = r => SUBJ.forEach(s => { const v = r.subj && r.subj[s]; if (v) { d.subj[s].n += (v.a ?? v.n) | 0; d.subj[s].c += v.c | 0; } });
      SUBJ.forEach(s => rd(hkey(s)).forEach(addRec));
      rd(hkey('full')).forEach(r => {
        addRec(r);
        if (!d.bestFull || r.pct > d.bestFull.pct) d.bestFull = { pct: r.pct, score: r.score, total: r.total, t: r.t };
      });
      save();
      try { localStorage.setItem(K7.mig, '1'); } catch (e) {}
    }
    const ensure = s => { if (!d.subj[s]) d.subj[s] = { n: 0, c: 0 }; };   // Phase 8: uploaded subjects appear / disappear at runtime
    const add = (s, n, c) => { ensure(s); d.subj[s].n += n; d.subj[s].c += c; save(); };
    const exam = e => {
      Object.entries(e.subj).forEach(([s, v]) => { ensure(s); d.subj[s].n += v.a || 0; d.subj[s].c += v.c || 0; });
      if (e.kind === 'full' && !e.custom && (!d.bestFull || e.pct > d.bestFull.pct)) d.bestFull = { pct: e.pct, score: e.score, total: e.total, t: e.end };
      save();
    };
    const totals = () => {
      let n = 0, c = 0;
      SUBJ.forEach(s => { ensure(s); n += d.subj[s].n; c += d.subj[s].c; });
      return { n, c, pct: n ? Math.round(c / n * 100) : null };
    };
    return { add, exam, totals, subj: s => { ensure(s); return d.subj[s]; }, best: () => d.bestFull };
  })();

  // ---- Stats dashboard (home page) ----
  function renderStats() {
    const box = $('#home-stats');
    if (!box) return;
    const t = Q(), tot = STAT.totals(), best = STAT.best();
    const fh = rd(hkey('full')), last = fh[fh.length - 1];
    const wrongBy = {};
    SUBJ.forEach(s => { wrongBy[s] = SR.list([s]).length; });
    const wrongAll = SUBJ.reduce((n, s) => n + wrongBy[s], 0);
    const tile = (cls, ico, val, label, sub) =>
      `<div class="stat ${cls}"><i class="fa-solid fa-${ico}" aria-hidden="true"></i><b>${val}</b><span>${esc(label)}</span>${sub ? `<small>${esc(sub)}</small>` : ''}</div>`;
    const rows = SUBJ.map(s => {
      const v = STAT.subj(s), p = v.n ? Math.round(v.c / v.n * 100) : null;
      return `<li class="st-row" style="--c:${COLOR[s]}"><span class="nm" dir="auto"><i class="fa-solid fa-circle" aria-hidden="true"></i>${esc(sn(s))}</span>
        <span data-l="${esc(t.colAns)}">${v.n}</span>
        <span class="acc" data-l="${esc(t.colAcc)}"><b>${p == null ? '—' : p + '%'}</b><span class="mini"><i style="--w:${p || 0}%"></i></span></span>
        <span data-l="${esc(t.colWrong)}">${wrongBy[s]}</span></li>`;
    }).join('');
    const nCh = rd(K7.hist).length;
    box.innerHTML = `<h2 id="stats-h">${t.stTitle}</h2>
      ${tot.n ? '' : `<p class="st-empty">${esc(t.stEmpty)}</p>`}
      <div class="stats-grid">
        ${tile('s-ans', 'circle-question', tot.n, t.stAns)}
        ${tile('s-acc', 'bullseye', tot.pct == null ? '—' : tot.pct + '%', t.stAcc)}
        ${tile('s-best', 'medal', best ? best.pct + '%' : '—', t.stBest, best ? `${best.score}/${best.total}` : t.stNoExam)}
        ${tile('s-fc', 'layer-group', FC.list().length, t.stFc)}
        ${tile('s-wrong', 'circle-xmark', wrongAll, t.stWrong)}
        ${tile('s-last', 'calendar-check', last ? `${last.score}/${last.total}` : '—', t.stLast, last ? fdate(last.t) : t.stNoExam)}
      </div>
      <div class="st-subj-h" aria-hidden="true"><span>${esc(t.stBySubj)}</span><span>${esc(t.colAns)}</span><span>${esc(t.colAcc)}</span><span>${esc(t.colWrong)}</span></div>
      <ul class="st-subj" aria-label="${esc(t.stBySubj)}">${rows}</ul>
      ${nCh ? `<p class="st-note">${esc(t.stChal(nCh))}</p>` : ''}`;
  }

  // ---- Settings + reset ----
  function openSettings() {
    const t = Q();
    openModal(`<h3>${t.setTitle}</h3>
      <section class="set-sec"><h4><i class="fa-solid fa-database" aria-hidden="true"></i> ${esc(t.resetHead)}</h4><p>${esc(t.resetDesc)}</p>
        <button class="btn danger" data-m="reset"><i class="fa-solid fa-trash"></i> ${esc(t.resetBtn)}</button></section>
      <div class="modal-actions"><button class="btn" data-m="cancel">${esc(t.close)}</button></div>`,
      'set-modal', { reset: openResetConfirm });
  }
  function openResetConfirm() {
    const t = Q();
    openModal(`<h3>⚠️ ${esc(t.resetAsk)}</h3><p>${esc(t.resetWarn)}</p>
      <ul>${t.resetList.map(x => `<li>${esc(x)}</li>`).join('')}</ul>
      <div class="modal-actions"><button class="btn gold" data-m="cancel">${esc(t.cancel)}</button>
        <button class="btn danger" data-m="yes"><i class="fa-solid fa-trash"></i> ${esc(t.resetYes)}</button></div>`,
      'confirm-modal', { yes: resetAll });
  }
  function resetAll() {
    const t = Q();
    clearExam(); G = null; CH.view = null;           // no "leave page?" prompt while reloading
    try { Object.keys(localStorage).filter(k => k.startsWith('dsu_')).forEach(k => localStorage.removeItem(k)); } catch (e) {}
    closeModal(); toast(t.resetDone); announce(t.resetDone);
    setTimeout(() => location.reload(), 900);        // reload = every in-memory store starts empty
  }
  document.addEventListener('click', e => { if (e.target.closest('[data-settings]')) openSettings(); });

  // ---- Challenge: confetti ----
  function confetti() {
    const old = $('#confetti'); if (old) old.remove();
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const cv = document.createElement('canvas');
    cv.id = 'confetti'; cv.setAttribute('aria-hidden', 'true'); document.body.appendChild(cv);
    const ctx = cv.getContext('2d'), dpr = Math.min(2, window.devicePixelRatio || 1);
    const W = cv.width = innerWidth * dpr, H = cv.height = innerHeight * dpr;
    const cols = ['#FFD700', '#FF4757', '#2ED3B7', '#ffffff', '#A855F7', '#50AAFF'];
    const ps = Array.from({ length: 170 }, (_, k) => ({
      x: Math.random() * W, y: -Math.random() * H * 0.6 - 20 * dpr,
      w: (6 + Math.random() * 7) * dpr, h: (8 + Math.random() * 10) * dpr,
      vx: (Math.random() - .5) * 4 * dpr, vy: (2 + Math.random() * 4) * dpr,
      r: Math.random() * 6.28, vr: (Math.random() - .5) * .35, c: cols[k % cols.length]
    }));
    const t0 = performance.now(), DUR = 4200;
    (function frame(now) {
      const el = now - t0;
      ctx.clearRect(0, 0, W, H);
      ps.forEach(p => {
        p.x += p.vx; p.y += p.vy; p.vy += .04 * dpr; p.r += p.vr;
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.r);
        ctx.globalAlpha = Math.max(0, Math.min(1, (DUR - el) / 900));
        ctx.fillStyle = p.c; ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h); ctx.restore();
      });
      if (el < DUR && document.body.contains(cv)) requestAnimationFrame(frame); else cv.remove();
    })(t0);
  }

  // ---- Challenge: setup ----
  const loadCfg = () => {
    const c = rdo(K7.cfg);
    return { n1: String(c.n1 || ''), n2: String(c.n2 || ''), subj: (c.subj === 'all' || SUBJ.includes(c.subj)) ? c.subj : 'all', n: +c.n >= 2 ? +c.n : 10 };
  };
  const chPoolSize = sj => sj === 'all' ? SUBJ.reduce((n, s) => n + pool(s).length, 0) : pool(sj).length;
  const chMax = sj => Math.max(2, Math.min(CH_MAX, chPoolSize(sj)) & ~1);
  const evenClamp = (v, max) => Math.max(2, Math.min(max, Math.round((+v || 10) / 2) * 2));
  const ini = s => (Array.from(String(s).trim())[0] || '?').toUpperCase();
  const chSubj = () => { const r = $('input[name="chsubj"]:checked', host); return r ? r.dataset.chs : CH.cfg.subj; };

  function drawSetup() {
    const t = Q(), c = CH.cfg || (CH.cfg = loadCfg()), max = chMax(c.subj);
    c.n = evenClamp(c.n, max);
    const opts = ['all', ...SUBJ].map(v => `<label class="seg-opt"><input type="radio" name="chsubj" data-chs="${v}"${c.subj === v ? ' checked' : ''}><span>${v === 'all' ? esc(t.allSubj) : esc(sn(v))}</span></label>`).join('');
    show(`<div class="qwrap ch-wrap">
      <header class="sr-head"><h1>${t.chTitle}</h1><p>${esc(t.chSub)}</p></header>
      <section class="panel ch-setup">
        <div class="ch-names">
          <label class="ch-field p0"><span>${esc(t.p1Lbl)}</span><input id="ch-n1" type="text" maxlength="20" autocomplete="off" dir="auto" placeholder="${esc(t.p1Ph)}" value="${esc(c.n1)}"></label>
          <div class="ch-vs" aria-hidden="true">VS</div>
          <label class="ch-field p1"><span>${esc(t.p2Lbl)}</span><input id="ch-n2" type="text" maxlength="20" autocomplete="off" dir="auto" placeholder="${esc(t.p2Ph)}" value="${esc(c.n2)}"></label>
        </div>
        <div class="ctl"><h3 class="ctl-title"><i class="fa-solid fa-book-medical" aria-hidden="true"></i> ${esc(t.subjLbl)}</h3>
          <div class="seg" role="radiogroup" aria-label="${esc(t.subjLbl)}">${opts}</div></div>
        <div class="ctl"><h3 class="ctl-title"><i class="fa-solid fa-list-ol" aria-hidden="true"></i> ${esc(t.numLbl)}</h3>
          <div class="ch-num"><button class="btn" type="button" data-ch="dec" aria-label="${esc(t.minus)}">−</button>
            <input id="ch-num" type="number" inputmode="numeric" min="2" max="${max}" step="2" value="${c.n}" aria-label="${esc(t.numLbl)}">
            <button class="btn" type="button" data-ch="inc" aria-label="${esc(t.plus)}">+</button></div>
          <p class="ctl-note" id="ch-hint">${esc(t.numHint(max))}</p></div>
        <div class="res-actions"><button class="btn gold big" data-ch="start"><i class="fa-solid fa-play"></i> ${esc(t.startCh)}</button>
          <button class="btn big" data-go="home"><i class="fa-solid fa-arrow-left flip"></i> ${esc(t.back)}</button></div>
      </section></div>`);
  }
  function syncSetup() {
    if (CH.view !== 'setup' || !CH.cfg) return;
    const c = CH.cfg, a = $('#ch-n1'), b = $('#ch-n2'), n = $('#ch-num');
    if (a) c.n1 = a.value;
    if (b) c.n2 = b.value;
    if (n) c.n = +n.value || c.n;
    c.subj = chSubj();
  }

  // ---- Challenge: game ----
  function chStart() {
    syncSetup();
    const t = Q(), c = CH.cfg, max = chMax(c.subj), n = evenClamp(c.n, max);
    let n1 = c.n1.trim() || t.defP1, n2 = c.n2.trim() || t.defP2;
    if (n1.toLowerCase() === n2.toLowerCase()) n2 += ' (2)';
    if ((c.subj === 'all' ? SUBJ.flatMap(s => pool(s)) : pool(c.subj)).length < n) return toast(t.notEnough);
    c.n = n;
    wr(K7.cfg, { n1: c.n1.trim(), n2: c.n2.trim(), subj: c.subj, n });
    startGame(n1, n2, c.subj, n);
  }
  function startGame(n1, n2, subj, n) {
    const src = subj === 'all' ? SUBJ.flatMap(s => pool(s)) : pool(subj);
    G = { names: [n1, n2], subj, n, qs: shuffle(src).slice(0, n), i: 0, sc: [0, 0],
      st: [0, 1].map(() => ({ c: 0, n: 0, cur: 0, best: 0 })), sel: [], checked: false, ok: false, done: false, bump: -1 };
    const cf = $('#confetti'); if (cf) cf.remove();
    CH.view = 'game'; drawGame(); top(); announce(Q().turn(n1));
  }

  function drawGame() {
    const t = Q(), tx = T(), g = G, i = g.i, n = g.n, it = g.qs[i], q = it.q, who = i % 2, right = rightOf(q), last = i === n - 1;
    const pl = k => `<div class="ch-pl p${k}${who === k ? ' on' : ''}"${who === k ? ' aria-current="true"' : ''}>
      <span class="ch-av" aria-hidden="true">${esc(ini(g.names[k]))}</span>
      <span class="ch-nm"><b dir="auto">${esc(g.names[k])}</b><small>${g.st[k].c}/${g.st[k].n}</small></span>
      <span class="ch-pts${g.bump === k ? ' bump' : ''}" aria-label="${g.sc[k]} ${esc(t.pts)}">${g.sc[k]}</span></div>`;
    const opts = optsOf(q).map((o, k) => {
      const isR = right.includes(k), on = g.sel.includes(k);
      const cls = g.checked ? (isR ? 'ok' : on ? 'no' : '') : (on ? 'sel' : '');
      const em = g.checked ? (isR ? (on ? '✅' : '⚠️') : on ? '❌' : '') : '';
      return `<button class="opt ${cls}" data-co="${k}"${g.checked ? ' disabled' : ''} aria-pressed="${on}"><b>${letter(k)}</b><span dir="auto">${esc(o)}</span><em>${em}</em></button>`;
    }).join('');
    const nextLbl = last ? t.seeRes : t.pass(g.names[(i + 1) % 2]);
    show(`<div class="qwrap" style="--accent:${COLOR[it.s]}">
      <div class="ch-score" role="group" aria-label="${esc(t.chTitle)}">${pl(0)}<span class="ch-mid" aria-hidden="true">VS</span>${pl(1)}</div>
      <div class="qtop"><span>${esc(t.qOf(i + 1, n))}</span>${tagHtml(it.s)}</div>
      <div class="bar"><i style="width:${(i + (g.checked ? 1 : 0)) / n * 100}%"></i></div>
      <p class="ch-turn p${who}">🎯 <span dir="auto">${esc(t.turn(g.names[who]))}</span></p>
      ${tu(q, it.l)}<div class="qbox" dir="auto">${esc(pick(q, 'question'))}</div>
      ${q.correctIndices ? `<p class="hint">${tx.multi}</p>` : ''}
      <div class="opts">${opts}</div>
      ${g.checked ? `<div class="fb ${g.ok ? 'good' : 'bad'}" role="status">${g.ok ? t.okMsg : t.noMsg}</div>${whyHtml(q, g.ok)}` : ''}
      <div class="qnav"><button class="btn" data-ch="quit"><i class="fa-solid fa-xmark"></i> ${esc(t.quit)}</button>
        ${g.checked ? `<button class="btn gold" data-ch="next">${esc(nextLbl)} <i class="fa-solid fa-chevron-right flip"></i></button>`
          : `<button class="btn gold" data-ch="check"${g.sel.length ? '' : ' disabled'}><i class="fa-solid fa-check"></i> ${esc(t.check)}</button>`}</div></div>`);
  }
  function chChoose(k) {
    const g = G;
    if (!g || g.checked) return;
    const q = g.qs[g.i].q;
    g.sel = q.correctIndices ? (g.sel.includes(k) ? g.sel.filter(x => x !== k) : [...g.sel, k]) : (g.sel.includes(k) ? [] : [k]);
    redraw(drawGame);
  }
  function chCheck() {
    const g = G;
    if (!g || g.checked || !g.sel.length) return;
    const right = rightOf(g.qs[g.i].q), who = g.i % 2, p = g.st[who];
    g.ok = g.sel.length === right.length && g.sel.every(x => right.includes(x));
    g.checked = true; p.n++;
    if (g.ok) { p.c++; p.cur++; p.best = Math.max(p.best, p.cur); g.sc[who]++; g.bump = who; } else p.cur = 0;
    redraw(drawGame);
  }
  function chNext() {
    const g = G;
    if (!g || !g.checked) return;
    g.i++; g.bump = -1;
    if (g.i >= g.n) return chFinish();
    g.sel = []; g.checked = false; g.ok = false;
    drawGame(); top(); announce(Q().turn(g.names[g.i % 2]));
  }
  function chFinish() {
    const g = G, t = Q();
    g.done = true; CH.view = 'result';
    wr(K7.hist, [...rd(K7.hist), { t: Date.now(), p1: g.names[0], p2: g.names[1], s1: g.sc[0], s2: g.sc[1], n: g.n, subj: g.subj }].slice(-30));
    drawChResult(); top();
    const [a, b] = g.sc;
    announce(a === b ? t.tie : t.winner(g.names[a > b ? 0 : 1]));
    if (a !== b) confetti();
  }
  function drawChResult() {
    const t = Q(), g = G, [a, b] = g.sc, win = a === b ? -1 : a > b ? 0 : 1;
    const card = k => {
      const p = g.st[k], acc = p.n ? Math.round(p.c / p.n * 100) : 0;
      return `<article class="ch-card p${k}${win === k ? ' win' : ''}">${win === k ? '<span class="crown" aria-hidden="true">👑</span>' : ''}
        <span class="ch-av" aria-hidden="true">${esc(ini(g.names[k]))}</span><h3 dir="auto">${esc(g.names[k])}</h3><span class="big">${g.sc[k]}</span>
        <dl><div><dt>${esc(t.correctL)}</dt><dd>${p.c}/${p.n}</dd></div><div><dt>${esc(t.accL)}</dt><dd>${acc}%</dd></div><div><dt>${esc(t.streakL)}</dt><dd>${p.best}</dd></div></dl></article>`;
    };
    show(`<div class="qwrap ch-wrap">
      <header class="ch-hero"><div class="ch-trophy" aria-hidden="true">${win < 0 ? '🤝' : '🏆'}</div>
        <h1 dir="auto">${win < 0 ? esc(t.tie) : esc(t.winner(g.names[win]))}</h1>
        <p>${win < 0 ? esc(t.tieSub) : `${esc(t.finalScore)}: ${a} – ${b}`}</p></header>
      <div class="ch-cards">${card(0)}${card(1)}</div>
      <div class="res-actions"><button class="btn gold big" data-ch="again"><i class="fa-solid fa-rotate-right"></i> ${esc(t.again)}</button>
        <button class="btn big" data-ch="setup"><i class="fa-solid fa-sliders"></i> ${esc(t.changeSet)}</button>
        <button class="btn big" data-go="home"><i class="fa-solid fa-house"></i> ${esc(t.home)}</button></div></div>`);
  }

  // ---- Challenge: events ----
  host.addEventListener('click', e => {
    if (!CH.view) return;
    const o = e.target.closest('[data-co]'), b = e.target.closest('[data-ch]');
    if (o && CH.view === 'game') return chChoose(+o.dataset.co);
    if (!b) return;
    switch (b.dataset.ch) {
      case 'dec': case 'inc': {
        const inp = $('#ch-num');
        if (inp) inp.value = evenClamp((+inp.value || 10) + (b.dataset.ch === 'inc' ? 2 : -2), chMax(chSubj()));
        break;
      }
      case 'start': chStart(); break;
      case 'check': chCheck(); break;
      case 'next': chNext(); break;
      case 'quit': if (confirm(Q().leave)) { G = null; CH.view = 'setup'; drawSetup(); top(); } break;
      case 'again': startGame(G.names[0], G.names[1], G.subj, G.n); break;
      case 'setup': { const cf = $('#confetti'); if (cf) cf.remove(); } G = null; CH.view = 'setup'; CH.cfg = loadCfg(); drawSetup(); top(); break;
    }
  });
  host.addEventListener('change', e => {
    if (CH.view !== 'setup') return;
    const inp = $('#ch-num'), hint = $('#ch-hint');
    if (!inp) return;
    if (e.target.matches('[data-chs], #ch-num')) {
      const max = chMax(chSubj());
      inp.max = max; inp.value = evenClamp(inp.value, max);
      if (hint) hint.textContent = Q().numHint(max);
    }
  });
  // leaving a game in progress asks first; closing the tab too
  document.addEventListener('click', e => {
    if (!(G && !G.done && CH.view === 'game')) return;
    if (!e.target.closest('[data-go]')) return;
    if (!confirm(Q().leave)) { e.preventDefault(); e.stopPropagation(); }
  }, true);
  window.addEventListener('beforeunload', e => {
    if (G && !G.done && CH.view === 'game') { e.preventDefault(); e.returnValue = ''; }
  });

  window.addEventListener('navigate', e => {
    const v = e.detail.view;
    if (v === 'challenge') {
      clearExam(); P.view = null; P.rev = null;
      G = null; CH.view = 'setup'; CH.cfg = loadCfg(); drawSetup(); top();
      e.detail.handled = true; return;
    }
    if (v === 'full-exam') return;                       // the exam modal opens over the current page
    CH.view = null; G = null;
    const cf = $('#confetti'); if (cf) cf.remove();
    if (v === 'home') {                                  // one reliable way back to the home page from any view
      if (home.hidden) { host.hidden = true; host.innerHTML = ''; home.hidden = false; top(); }
      renderStats(); refreshBadges();
      e.detail.handled = true;
    }
  });
  window.addEventListener('langchange', () => {
    renderStats();
    if (!CH.view) return;
    const y = window.scrollY;
    if (CH.view === 'setup') { syncSetup(); drawSetup(); } else if (CH.view === 'game') drawGame(); else drawChResult();
    window.scrollTo(0, y);
  });
  document.addEventListener('visibilitychange', () => { if (!document.hidden && !home.hidden) renderStats(); });


  /* =====================================================================
     PHASE 8 – UI: "Upload Your Own Lesson" modal (JSON + manual), "My Uploaded Lessons",
     edit / delete / export, subject page + practice for ANY subject, Custom Unit Exam.
     NOTE: the subject page and lesson practice below serve built-in AND uploaded subjects
     (the cards on the home page call go('anatomy') … go('u_xxx')).
     ===================================================================== */
  const ICON8 = { anatomy: 'bone', histology: 'microscope', physiology: 'heart-pulse', biochemistry: 'flask' };
  const subjIcon = s => ICON8[s] || ICON8[(UP.get(s) || {}).base] || 'folder-open';
  const fmtSize = b => b < 1024 ? b + ' B' : b < 1048576 ? (b / 1024).toFixed(1) + ' KB' : (b / 1048576).toFixed(1) + ' MB';
  const qText8 = q => q.question || q.questionFr || q.questionEn || '';

  function downloadJSON(name, obj) {
    const blob = new Blob([JSON.stringify(obj, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob), a = document.createElement('a');
    a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  }
  const stamp8 = () => { const d = new Date(), z = n => String(n).padStart(2, '0'); return `${d.getFullYear()}${z(d.getMonth() + 1)}${z(d.getDate())}`; };

  // Called after ANY change to the uploaded data: rebuild lookups and repaint what is on screen.
  function p8Refresh(newKeys) {
    Object.keys(QMAP).forEach(k => { delete QMAP[k]; }); qmapReady = false;
    if (newKeys && newKeys.length) {                               // new subjects are ticked in the saved Review filter
      try {
        const v = JSON.parse(localStorage.getItem('dsu_sr_filter'));
        if (Array.isArray(v)) { newKeys.forEach(k => { if (!v.includes(k)) v.push(k); }); wr('dsu_sr_filter', v); }
      } catch (e) {}
    }
    if (PR && !DATA[PR.s]) PR = null;
    renderMine(); renderStats(); refreshBadges();
    if (CUR && !host.hidden && !PR) { if (DATA[CUR.s]) drawSubject(CUR.s); else { CUR = null; go('home'); } }
  }
  const purge = ids => ids.forEach(id => { SR.remove(id); FC.remove(id); });
  const idsOfRec = r => r ? r.lessons.flatMap(l => l.questions.map(q => q.id)) : [];

  // ---------- Home: "My Uploaded Lessons" ----------
  function renderMine() {
    const box = $('#my-uploads'), grid = $('#my-uploads-grid');
    if (!box || !grid) return;
    const list = UP.list(), p = P8();
    box.hidden = !list.length;
    if (!list.length) { grid.innerHTML = ''; return; }
    grid.innerHTML = list.map((r, i) => {
      const c = UP.counts(r);
      return `<article class="card mine" style="--accent:${r.color};--i:${i}">
        <button class="mine-open" type="button" data-go="${r.id}"><span class="ico"><i class="fa-solid fa-${subjIcon(r.id)}" aria-hidden="true"></i></span>
          <h2 dir="auto">${esc(sn(r.id))}</h2><p class="count">${esc(p.meta(c.l, c.q))}</p><span class="mine-tag">📤 ${esc(p.mineTag)}</span></button>
        <div class="mine-actions">
          <button class="icon-btn" type="button" data-mine="edit" data-id="${r.id}">✏️ ${esc(p.edit)}</button>
          <button class="icon-btn del" type="button" data-mine="del" data-id="${r.id}">🗑️ ${esc(p.del)}</button></div></article>`;
    }).join('');
  }
  document.addEventListener('click', e => {
    const m = e.target.closest('[data-mine]');
    if (m) { if (m.dataset.mine === 'edit') openManage(m.dataset.id); else openDeleteSubject(m.dataset.id); return; }
    if (e.target.closest('#mine-export')) exportAll();
  });
  function exportAll() {
    const p = P8(), d = UP.exportData();
    const n = d.subjects.reduce((a, s) => a + s.lessons.reduce((b, l) => b + l.questions.length, 0), 0);
    if (!n) return toast(p.exportNone);
    downloadJSON(`my-uploads-${stamp8()}.json`, d);
    toast(p.exportDone(n));
  }
  function openDeleteSubject(sid) {
    const r = UP.get(sid); if (!r) return;
    const p = P8(), c = UP.counts(r), ids = idsOfRec(r);
    openModal(`<h3 dir="auto">⚠️ ${esc(p.delAsk(sn(sid)))}</h3><p>${esc(p.delWarn(c.l, c.q))}</p>
      <div class="modal-actions"><button class="btn gold" data-m="cancel">${esc(p.cancel)}</button>
        <button class="btn danger" data-m="yes">🗑️ ${esc(p.delYes)}</button></div>`,
      'confirm-modal mine-del', { yes: () => {
        purge(ids);
        const ok = UP.removeSubject(sid);
        closeModal();
        if (!ok) return toast(p.saveFail);
        if (CUR && CUR.s === sid) CUR = null;
        p8Refresh(); toast(p.delDone);
      } });
  }

  // ---------- Manage / edit an uploaded subject ----------
  const titleInputs = (pfx, o) => {
    const p = P8();
    return `<div class="u-lang-grid">
      <label class="u-field"><span>${esc(p.langAr)}</span><input type="text" id="${pfx}-ar" dir="auto" maxlength="300" value="${esc(o ? o.title : '')}"></label>
      <label class="u-field"><span>${esc(p.langFr)}</span><input type="text" id="${pfx}-fr" dir="auto" maxlength="300" value="${esc(o ? o.titleFr : '')}"></label>
      <label class="u-field"><span>${esc(p.langEn)}</span><input type="text" id="${pfx}-en" dir="auto" maxlength="300" value="${esc(o ? o.titleEn : '')}"></label></div>`;
  };
  const readTitles = (root, pfx) => {
    const g = k => ((root.querySelector(`#${pfx}-${k}`) || {}).value || '').trim().slice(0, 300);
    return { title: g('ar'), titleFr: g('fr'), titleEn: g('en') };
  };
  const hasT = t => !!(t.title || t.titleFr || t.titleEn);

  function openManage(sid) {
    const r = UP.get(sid); if (!r) return;
    const p = P8();
    openModal(`<h3 dir="auto">✏️ ${esc(p.manageTitle)} – ${esc(sn(sid))}</h3>
      <div class="u-form">
        ${r.base ? '' : `<fieldset class="u-fs"><legend>${esc(p.subjTitles)} <small>(${esc(p.atLeastOne)})</small></legend>${titleInputs('ms', r)}</fieldset>`}
        ${r.lessons.map((l, i) => `<fieldset class="u-fs"><legend dir="auto">${esc(lt(l))}</legend>
          <details><summary>${esc(p.lessonTitles)}</summary>${titleInputs('ml' + i, l)}</details>
          <div class="u-prev-list" style="max-height:none;margin-top:10px">${l.questions.map(q => `<div class="u-prev-item">
            <p dir="auto">${esc(qText8(q))}</p>
            <div class="mine-actions" style="justify-content:flex-start;border:0;margin-top:6px;padding:0">
              <button class="icon-btn" type="button" data-u="edq" data-l="${l.id}" data-q="${q.id}">✏️ ${esc(p.edit)}</button>
              <button class="icon-btn del" type="button" data-u="delq" data-l="${l.id}" data-q="${q.id}">🗑️ ${esc(p.delQ)}</button></div></div>`).join('')}</div>
          <div class="u-actions"><button class="btn sm teal" type="button" data-u="addq" data-l="${l.id}">${esc(p.addQ)}</button>
            <button class="btn sm danger" type="button" data-u="dell" data-l="${l.id}">🗑️ ${esc(p.delLesson)}</button></div></fieldset>`).join('')}
      </div>
      <div class="modal-actions"><button class="btn" data-m="cancel">${esc(p.close)}</button>
        <button class="btn gold" type="button" data-u="savet">${esc(p.saveTitles)}</button></div>`, 'upload-modal');
    const root = M.m;
    root.addEventListener('click', ev => {
      const b = ev.target.closest('[data-u]'); if (!b) return;
      const a = b.dataset.u, rec = UP.get(sid); if (!rec) return;
      if (a === 'savet') {
        const st = rec.base ? null : readTitles(root, 'ms');
        const lt3 = {}; let okT = !st || hasT(st);
        rec.lessons.forEach((l, i) => { const t = readTitles(root, 'ml' + i); lt3[l.id] = t; if (!hasT(t)) okT = false; });
        if (!okT) return toast(p.vTitle);
        if (!UP.rename(sid, st, lt3)) return toast(p.saveFail);
        p8Refresh(); toast(p.titlesSaved); openManage(sid);
      } else if (a === 'edq') openUploadModal('manual', { edit: { sid, lid: b.dataset.l, qid: b.dataset.q }, back: sid });
      else if (a === 'addq') openUploadModal('manual', { subject: sid, lesson: b.dataset.l, back: sid });
      else if (a === 'delq') {
        if (!confirm(p.delQAsk)) return;
        const qid = b.dataset.q;
        if (!UP.removeQ(sid, b.dataset.l, qid)) return toast(p.saveFail);
        purge([qid]); p8Refresh(); toast(p.delDone);
        if (UP.get(sid)) openManage(sid); else closeModal();
      } else if (a === 'dell') {
        if (!confirm(p.delLAsk)) return;
        const l = rec.lessons.find(x => x.id === b.dataset.l), ids = l ? l.questions.map(q => q.id) : [];
        if (!UP.removeLesson(sid, b.dataset.l)) return toast(p.saveFail);
        purge(ids); p8Refresh(); toast(p.delDone);
        if (UP.get(sid)) openManage(sid); else closeModal();
      }
    });
  }

  // ---------- The upload modal ----------
  function jsonPaneHtml() {
    const p = P8();
    return `<p class="u-note">${esc(p.jsonNote)}</p>
      <label class="u-drop" id="u-drop"><input type="file" id="u-file" accept=".json,application/json"><span class="big-ico" aria-hidden="true">📄</span>
        <b>${esc(p.chooseFile)}</b><small>${esc(p.dropHint)}</small></label>
      <p class="u-fname" id="u-fname" dir="auto" hidden></p>
      <div class="u-msg" id="u-msg" role="status" hidden></div>
      <div class="u-prev" id="u-prev" hidden></div>
      <div class="u-actions"><button class="btn" type="button" data-u="tpl">${esc(p.tplBtn)}</button>
        <button class="btn teal" type="button" data-u="upload" id="u-upload" disabled>${esc(p.uploadBtn)}</button></div>`;
  }
  function manualHtml(U) {
    const p = P8(), ed = U.edit, pre = U.pre;
    const opt = k => `<div class="u-opt"><label class="u-opt-radio" title="${esc(p.fCorrect)}"><input type="radio" name="m-correct" value="${k}" aria-label="${esc(p.fCorrect)} ${letter(k)}"><span>${letter(k)}</span></label>
      <input type="text" id="m-o-${k}" dir="auto" maxlength="1000" placeholder="${esc(p.optLbl)} ${letter(k)}"></div>`;
    const tr = (pfx, lbl) => [0, 1, 2, 3].map(k => `<input type="text" id="${pfx}-${k}" dir="auto" maxlength="1000" placeholder="${esc(lbl)} – ${esc(p.optLbl)} ${letter(k)}">`).join('');
    return `<div class="u-form">
      <div class="u-row">
        <label class="u-field"><span>${esc(p.fSubject)}</span><select id="m-subj"${ed ? ' disabled' : ''}></select></label>
        <label class="u-field"><span>${esc(p.fLesson)}</span><select id="m-les"${ed ? ' disabled' : ''}></select></label></div>
      <fieldset class="u-fs u-newrow" id="m-newsub" hidden><legend>${esc(p.fSubjTitle)} <small>(${esc(p.atLeastOne)})</small></legend>${titleInputs('m-st', null)}</fieldset>
      <fieldset class="u-fs u-newrow" id="m-newles" hidden><legend>${esc(p.fLessonTitle)} <small>(${esc(p.atLeastOne)})</small></legend>${titleInputs('m-ls', null)}</fieldset>
      <label class="u-field"><span>${esc(p.fQuestion)} – ${esc(p.langAr)}</span><textarea id="m-q-ar" dir="auto" rows="3"></textarea></label>
      <label class="u-field"><span>${esc(p.fQuestion)} – ${esc(p.langFr)} <small>(${esc(p.fQOptional)})</small></span><textarea id="m-q-fr" dir="auto" rows="2"></textarea></label>
      <label class="u-field"><span>${esc(p.fQuestion)} – ${esc(p.langEn)} <small>(${esc(p.fQOptional)})</small></span><textarea id="m-q-en" dir="auto" rows="2"></textarea></label>
      <fieldset class="u-fs"><legend>${esc(p.fOptions)}</legend>
        ${[0, 1, 2, 3].map(opt).join('')}
        <p class="u-hint">${esc(p.fCorrect)}</p>
        <details style="margin-top:8px"><summary>${esc(p.optTr)}</summary><div class="u-lang-grid" style="margin-top:8px">${tr('m-of', p.langFr)}${tr('m-oe', p.langEn)}</div></details></fieldset>
      <label class="u-field"><span>${esc(p.fExpl)} – ${esc(p.langAr)}</span><textarea id="m-e-ar" dir="auto" rows="2"></textarea></label>
      <details><summary>${esc(p.explTr)}</summary><div class="u-lang-grid" style="margin-top:8px">
        <label class="u-field"><span>${esc(p.langFr)}</span><textarea id="m-e-fr" dir="auto" rows="2"></textarea></label>
        <label class="u-field"><span>${esc(p.langEn)}</span><textarea id="m-e-en" dir="auto" rows="2"></textarea></label></div></details>
      <div class="u-row">
        <label class="u-field"><span>${esc(p.fPage)}</span><input type="text" id="m-page" maxlength="40"></label>
        <label class="u-field"><span>${esc(p.fQuote)}</span><textarea id="m-quote" dir="auto" rows="2"></textarea></label></div>
      <div class="u-msg err" id="m-err" role="alert" hidden></div>
      <div class="u-actions">
        ${ed ? `<button class="btn teal" type="button" data-u="save">${esc(p.saveChanges)}</button>`
             : `<button class="btn teal" type="button" data-u="save">${esc(p.saveQ)}</button><button class="btn" type="button" data-u="saveadd">${esc(p.saveAdd)}</button>`}
        <button class="btn" type="button" data-m="cancel">${esc(p.cancel)}</button></div></div>`;
  }

  function openUploadModal(tab, opts = {}) {
    const p = P8();
    const U = { tab: opts.edit ? 'manual' : (tab || 'json'), parsed: null, dirty: false, edit: opts.edit || null, pre: opts };
    openModal(`<h3 dir="auto">${U.edit ? '✏️ ' + esc(p.edit) : esc(p.upTitle)}</h3>
      ${U.edit ? '' : `<div class="u-tabs" role="tablist">
        <button class="u-tab" type="button" role="tab" data-u="tab" data-t="json" aria-selected="${U.tab === 'json'}">${esc(p.tabJson)}</button>
        <button class="u-tab" type="button" role="tab" data-u="tab" data-t="manual" aria-selected="${U.tab === 'manual'}">${esc(p.tabManual)}</button></div>`}
      ${U.edit ? '' : `<div class="u-pane" data-pane="json"${U.tab === 'json' ? '' : ' hidden'}>${jsonPaneHtml()}</div>`}
      <div class="u-pane" data-pane="manual"${U.tab === 'manual' ? '' : ' hidden'}>${manualHtml(U)}</div>`,
      'upload-modal', { cancel: () => { if (U.dirty && !confirm(p.discard)) return; closeModal(); } });
    const root = M.m, $r = s => root.querySelector(s);
    // clicking the dark backdrop must not silently throw away typed text
    root.addEventListener('click', ev => { if (ev.target === root && U.dirty && !confirm(p.discard)) ev.stopImmediatePropagation(); }, true);

    /* ----- JSON tab ----- */
    const msg = $r('#u-msg'), prev = $r('#u-prev'), upBtn = $r('#u-upload'), nameEl = $r('#u-fname'), fileIn = $r('#u-file');
    const showMsg = (kind, text) => { if (!msg) return; msg.className = 'u-msg ' + kind; msg.textContent = text; msg.hidden = false; };
    const itemText = x => { const f = p.msg[x.c]; return f ? f(x.loc, x.x ?? x.k) : x.c; };
    const clearJson = () => { U.parsed = null; if (upBtn) upBtn.disabled = true; if (prev) { prev.hidden = true; prev.innerHTML = ''; } if (msg) msg.hidden = true; };

    function processText(text, size) {
      const r = UP.parse(text, false);
      U.parsed = r;
      if (r.fatal) return showMsg('err', itemText(r.fatal));
      const probs = [...r.errs, ...r.warns];
      const probHtml = probs.length ? `<details><summary>${esc(p.problems)} (${probs.length})</summary><ul class="u-errs">${probs.slice(0, 30).map(x => `<li dir="auto">${esc(itemText(x))}</li>`).join('')}${probs.length > 30 ? `<li>${esc(p.moreProblems(probs.length - 30))}</li>` : ''}</ul></details>` : '';
      if (!r.nQ) { showMsg('err', p.noneValid); prev.innerHTML = probHtml; prev.hidden = !probHtml; return; }
      const sum = UP.preview(r.subjects);
      U.sum = sum;
      const bigNote = size > UP.BIG ? ' ' + p.bigWarn((size / 1048576).toFixed(1)) : '';
      if (!sum.qAdd) showMsg('warn', p.nothingNew + bigNote);
      else if (r.errs.length) showMsg('warn', p.skipped(r.errs.length) + ' ' + p.okValid(r.nQ) + bigNote);
      else showMsg(bigNote ? 'warn' : 'ok', p.okValid(r.nQ) + bigNote);
      const nLess = r.subjects.reduce((n, s) => n + s.lessons.length, 0);
      const chips = [[p.pvSubj(r.subjects.length), '#14B8A6'], [p.pvLess(nLess), '#22D3EE'], [p.pvQ(r.nQ), '#FFD700']];
      if (sum.subjNew) chips.push([p.pvNew(sum.subjNew), '#2ecc71']);
      if (sum.subjMerged) chips.push([p.pvMerge(sum.subjMerged), '#FFA502']);
      if (sum.qDup) chips.push([p.pvDup(sum.qDup), '#ff4757']);
      const items = r.subjects.flatMap(s => s.lessons.flatMap(l => l.questions.map(q => ({ s, l, q })))).slice(0, 6);
      const sname = s => s.base ? snBase(s.base) : (CHAIN[lang].map(L => ({ ar: s.title, fr: s.titleFr, en: s.titleEn })[L]).find(Boolean) || '');
      prev.innerHTML = `<div class="u-prev-sum">${chips.map(([t, c]) => `<span class="chip" style="--c:${c}">${esc(t)}</span>`).join('')}</div>
        <h4 class="hist-title" style="margin:6px 0 0">${esc(p.pvList)}</h4>
        <div class="u-prev-list">${items.map(x => `<div class="u-prev-item"><h5 dir="auto">${esc(sname(x.s))} • ${esc(x.l.title || x.l.titleFr || x.l.titleEn)}</h5><p dir="auto">${esc(qText8(x.q))}</p></div>`).join('')}</div>${probHtml}`;
      prev.hidden = false;
      upBtn.disabled = !sum.qAdd;
    }
    function handleFile(file) {
      clearJson();
      if (!file) { if (nameEl) nameEl.hidden = true; return; }
      nameEl.hidden = false; nameEl.textContent = `${file.name} (${fmtSize(file.size)})`;
      if (!/\.json$/i.test(file.name) && !/json/i.test(file.type)) return showMsg('err', p.notJson);
      if (file.size > UP.BIG && !confirm(p.bigConfirm((file.size / 1048576).toFixed(1)))) { nameEl.hidden = true; fileIn.value = ''; return; }
      const fr = new FileReader();
      fr.onerror = () => showMsg('err', p.readFail);
      fr.onload = () => processText(String(fr.result), file.size);
      fr.readAsText(file);
    }
    if (fileIn) {
      fileIn.addEventListener('change', () => handleFile(fileIn.files && fileIn.files[0]));
      const dz = $r('#u-drop');
      ['dragenter', 'dragover'].forEach(n => dz.addEventListener(n, ev => { ev.preventDefault(); dz.classList.add('drag'); }));
      ['dragleave', 'drop'].forEach(n => dz.addEventListener(n, ev => { ev.preventDefault(); dz.classList.remove('drag'); }));
      dz.addEventListener('drop', ev => { const f = ev.dataTransfer && ev.dataTransfer.files && ev.dataTransfer.files[0]; if (f) handleFile(f); });
    }
    function doUpload() {
      if (!U.parsed || U.parsed.fatal || !U.parsed.nQ) return toast(p.noFile);
      const before = new Set(SUBJ);
      const res = UP.addFile(U.parsed.subjects);
      if (!res.ok) return showMsg('err', p.saveFail);
      closeModal();
      p8Refresh(SUBJ.filter(k => !before.has(k)));
      toast(p.savedN(res.sum.qAdd)); announce(p.savedN(res.sum.qAdd));
    }

    /* ----- Manual tab ----- */
    const sSel = $r('#m-subj'), lSel = $r('#m-les'), errBox = $r('#m-err');
    const recOf = v => v.startsWith('b:') ? UP.list().find(r => r.base === v.slice(2)) || null : v.startsWith('s:') ? UP.get(v.slice(2)) : null;
    function fillSubjects(sel) {
      const mine = UP.list().filter(r => !r.base);
      sSel.innerHTML = `<optgroup label="${esc(p.builtGroup)}">${SUBJ_BASE.map(b => `<option value="b:${b}">${esc(snBase(b))}</option>`).join('')}</optgroup>
        ${mine.length ? `<optgroup label="${esc(p.myGroup)}">${mine.map(r => `<option value="s:${r.id}">${esc(sn(r.id))}</option>`).join('')}</optgroup>` : ''}
        <option value="new">${esc(p.newSubject)}</option>`;
      sSel.value = sel;
      if (sSel.value !== sel) sSel.value = 'new';
    }
    function fillLessons(selLesson) {
      const rec = recOf(sSel.value);
      lSel.innerHTML = (rec ? rec.lessons.map(l => `<option value="l:${l.id}">${esc(lt(l))}</option>`).join('') : '') + `<option value="new">${esc(p.newLesson)}</option>`;
      lSel.value = selLesson ? 'l:' + selLesson : (rec && rec.lessons.length ? 'l:' + rec.lessons[rec.lessons.length - 1].id : 'new');
      if (lSel.value !== 'l:' + selLesson && selLesson) lSel.value = 'new';
      toggleNew();
    }
    function toggleNew() {
      $r('#m-newsub').hidden = sSel.value !== 'new';
      $r('#m-newles').hidden = lSel.value !== 'new';
    }
    const setV = (id, v) => { const el = $r('#' + id); if (el) el.value = v == null ? '' : v; };
    function clearQuestion() {
      ['m-q-ar', 'm-q-fr', 'm-q-en', 'm-e-ar', 'm-e-fr', 'm-e-en', 'm-page', 'm-quote'].forEach(id => setV(id, ''));
      for (let k = 0; k < 4; k++) { setV('m-o-' + k, ''); setV('m-of-' + k, ''); setV('m-oe-' + k, ''); }
      root.querySelectorAll('input[name="m-correct"]').forEach(r => { r.checked = false; });
      errBox.hidden = true; root.querySelectorAll('.invalid').forEach(x => x.classList.remove('invalid'));
    }
    if (sSel) {
      if (U.edit) {
        const r = UP.get(U.edit.sid), l = r && r.lessons.find(x => x.id === U.edit.lid), q = l && l.questions.find(x => x.id === U.edit.qid);
        if (!q) { closeModal(); return; }
        fillSubjects(r.base ? 'b:' + r.base : 's:' + r.id); fillLessons(l.id);
        setV('m-q-ar', q.question); setV('m-q-fr', q.questionFr); setV('m-q-en', q.questionEn);
        const mainOpts = q.options.length ? q.options : q.optionsFr.length ? q.optionsFr : q.optionsEn;
        mainOpts.forEach((o, k) => { if (k < 4) setV('m-o-' + k, o); });
        q.optionsFr.forEach((o, k) => { if (k < 4) setV('m-of-' + k, o); });
        q.optionsEn.forEach((o, k) => { if (k < 4) setV('m-oe-' + k, o); });
        if (!q.options.length) { for (let k = 0; k < 4; k++) setV('m-o-' + k, mainOpts[k] || ''); }
        const rc = root.querySelector(`input[name="m-correct"][value="${q.correctIndex}"]`); if (rc) rc.checked = true;
        if (q.correctIndices) root.querySelectorAll('input[name="m-correct"]').forEach(r => { r.type = 'checkbox'; r.checked = q.correctIndices.includes(+r.value); });   // keep multi-answer questions multi-answer
        setV('m-e-ar', q.explanation); setV('m-e-fr', q.explanationFr); setV('m-e-en', q.explanationEn);
        setV('m-page', q.pageNumber); setV('m-quote', q.lessonQuote);
        U.editMulti = !!q.correctIndices; U.editQ = q;
      } else {
        const ps = opts.subject, pr = ps && UP.get(ps);
        const mineList = UP.list().filter(r => !r.base);
        const def = SUBJ_BASE.includes(ps) ? 'b:' + ps : pr ? (pr.base ? 'b:' + pr.base : 's:' + pr.id) : mineList.length ? 's:' + mineList[mineList.length - 1].id : 'new';
        fillSubjects(def); fillLessons(opts.lesson || null);
      }
      sSel.addEventListener('change', () => { fillLessons(null); });
      lSel.addEventListener('change', toggleNew);
    }
    const fail = (text, sel) => {
      errBox.textContent = text; errBox.hidden = false;
      const el = sel && $r(sel); if (el) { el.classList.add('invalid'); el.focus(); }
    };
    function saveManual(another) {
      root.querySelectorAll('.invalid').forEach(x => x.classList.remove('invalid')); errBox.hidden = true;
      const v = id => ((root.querySelector('#' + id) || {}).value || '');
      let sub = null, les = null;
      if (!U.edit) {
        const sv = sSel.value, lv = lSel.value;
        if (sv === 'new') { const t = readTitles(root, 'm-st'); if (!hasT(t)) return fail(p.vSubj, '#m-st-ar'); sub = { titles: t }; }
        else sub = sv.startsWith('b:') ? { base: sv.slice(2) } : { id: sv.slice(2) };
        if (lv === 'new') { const t = readTitles(root, 'm-ls'); if (!hasT(t)) return fail(p.vLesson, '#m-ls-ar'); les = { titles: t }; }
        else les = { id: lv.slice(2) };
      }
      const oA = [0, 1, 2, 3].map(k => v('m-o-' + k).trim()), oF = [0, 1, 2, 3].map(k => v('m-of-' + k).trim()), oE = [0, 1, 2, 3].map(k => v('m-oe-' + k).trim());
      const keep = oA.map((x, i) => x ? i : -1).filter(i => i >= 0);
      if (v('m-q-ar').trim() + v('m-q-fr').trim() + v('m-q-en').trim() === '') return fail(p.vQText, '#m-q-ar');
      if (keep.length < 2) return fail(p.vOpts, '#m-o-0');
      const checked = [...root.querySelectorAll('input[name="m-correct"]:checked')].map(r => +r.value);
      const multi = !!U.editMulti;
      if (multi ? (!checked.length || !checked.every(i => keep.includes(i))) : !(checked.length === 1 && keep.includes(checked[0]))) return fail(p.vCorrect, '#m-o-0');
      const sub2 = (arr, lbl) => { const a = keep.map(i => arr[i]); if (a.every(Boolean)) return a; if (a.some(Boolean)) { fail(p.vOptTr(lbl), '#m-of-0'); return null; } return []; };
      const oFr = sub2(oF, p.langFr); if (!oFr) return;
      const oEn = sub2(oE, p.langEn); if (!oEn) return;
      const pg = v('m-page').trim();
      const raw = {
        question: v('m-q-ar'), questionFr: v('m-q-fr'), questionEn: v('m-q-en'),
        options: keep.map(i => oA[i]), optionsFr: oFr, optionsEn: oEn,
        explanation: v('m-e-ar'), explanationFr: v('m-e-fr'), explanationEn: v('m-e-en'),
        pageNumber: pg === '' ? null : (/^\d+$/.test(pg) ? +pg : pg), lessonQuote: v('m-quote')
      };
      if (U.edit && U.editQ && U.editQ.wrongExplanations && U.editQ.wrongExplanations.length === keep.length) raw.wrongExplanations = U.editQ.wrongExplanations;
      if (multi) raw.correctIndices = checked.map(i => keep.indexOf(i)); else raw.correctIndex = keep.indexOf(checked[0]);
      const errs = [], warns = [], q = UP.normQ(raw, '', errs, warns, false);
      if (!q) { const c = errs[0] && errs[0].c; return fail(c === 'qText' ? p.vQText : c === 'qOpts' ? p.vOpts : c === 'qLong' ? p.msg.qLong('') : p.vCorrect); }
      if (U.edit) {
        if (!UP.updateQ(U.edit.sid, U.edit.lid, U.edit.qid, q)) return fail(p.saveFail);
        U.dirty = false; closeModal(); p8Refresh(); toast(p.qUpdated);
        if (opts.back && UP.get(opts.back)) openManage(opts.back);
        return;
      }
      const before = new Set(SUBJ);
      const res = UP.addManual(sub, les, q);
      if (!res.ok) return fail(p.saveFail);
      p8Refresh(SUBJ.filter(k => !before.has(k)));
      U.dirty = false;
      if (!another) { closeModal(); toast(p.qSaved); announce(p.qSaved); if (opts.back && UP.get(opts.back)) openManage(opts.back); return; }
      const rec = UP.get(res.sid), lesRec = rec && rec.lessons.find(l => l.questions.some(x => x.id === res.id));
      fillSubjects(rec ? (rec.base ? 'b:' + rec.base : 's:' + rec.id) : 'new'); fillLessons(lesRec ? lesRec.id : null);
      ['m-st-ar', 'm-st-fr', 'm-st-en', 'm-ls-ar', 'm-ls-fr', 'm-ls-en'].forEach(id => setV(id, ''));
      clearQuestion(); toast(p.qSavedMore); announce(p.qSavedMore);
      const f = $r('#m-q-ar'); if (f) f.focus();
    }

    /* ----- shared events ----- */
    root.addEventListener('input', ev => {
      if (ev.target.closest('[data-pane="manual"]')) U.dirty = true;
      if (ev.target.classList) ev.target.classList.remove('invalid');
    });
    root.addEventListener('change', ev => { if (ev.target.closest('[data-pane="manual"]')) U.dirty = true; });
    root.addEventListener('click', ev => {
      const b = ev.target.closest('[data-u]'); if (!b) return;
      const a = b.dataset.u;
      if (a === 'tab') {
        U.tab = b.dataset.t;
        root.querySelectorAll('.u-tab').forEach(t => t.setAttribute('aria-selected', String(t.dataset.t === U.tab)));
        root.querySelectorAll('.u-pane').forEach(pn => { pn.hidden = pn.dataset.pane !== U.tab; });
      } else if (a === 'tpl') { downloadJSON('lesson-template.json', UP.template()); toast('📥 lesson-template.json'); }
      else if (a === 'upload') doUpload();
      else if (a === 'save') saveManual(false);
      else if (a === 'saveadd') saveManual(true);
    });
  }

  // ---------- Custom Unit Exam (built-in + uploaded questions) ----------
  function openCustomExam() {
    const t = T(), p = P8();
    const total = SUBJ.reduce((n, s) => n + pool(s).length, 0);
    if (!total) return;
    const mins = Math.ceil(Math.max(LIMIT, total * 90) / 60);
    const chips = SUBJ.map(s => `<span class="chip" style="--c:${COLOR[s]}">${esc(sn(s))}: ${pool(s).length}</span>`).join('');
    openModal(`<h3 dir="auto">${esc(p.ceTitle)}</h3>
      <ul class="rules">
        <li><div>${esc(p.ceRule1(total))}<div class="sub-counts">${chips}</div></div></li>
        <li><div><b>${esc(p.ceRule2(mins))}</b></div></li><li>${esc(p.ceRule3)}</li><li>${esc(p.ceRule4)}</li>
      </ul>
      <h4 class="hist-title"><i class="fa-solid fa-clock-rotate-left"></i> ${t.last5}</h4>${histHtml(rd(hkey('custom')))}
      <div class="modal-actions"><button class="btn" data-m="cancel">${t.cancel}</button><button class="btn gold" data-m="start"><i class="fa-solid fa-play"></i> ${t.start}</button></div>`,
      'exam-modal', { start: () => { closeModal(); startExam('custom'); } });
  }

  // ---------- Subject page (built-in AND uploaded) ----------
  function drawSubject(s) {
    const d = DATA[s];
    if (!d) return go('home');
    CUR = { s }; PR = null;
    const p = P8(), ls = d.lessons || [], total = pool(s).length, mine = UP.isUp(s), color = COLOR[s];
    const cards = ls.map((l, ln) => `<button class="card${mine ? ' mine-l' : ''}" type="button" style="--accent:${color};--i:${ln + 1}" data-pr="${ln}">
      <span class="ico"><i class="fa-solid fa-book-open" aria-hidden="true"></i></span><h2 dir="auto">${esc(lt(l))}</h2><p class="count">${esc(p.qCount(l.questions.length))}</p></button>`).join('');
    show(`<div class="sub-wrap" style="--accent:${color}">
      <header class="hero sub-head"><h1 class="title" dir="auto">${esc(sn(s))}</h1><p class="subtitle">${esc(p.meta(ls.length, total))}</p>
        ${mine ? `<div class="mine-tools" style="justify-content:center;margin-top:12px"><button class="btn sm teal" type="button" data-sub="add">${esc(p.addQSub)}</button><button class="btn sm" type="button" data-sub="edit">✏️ ${esc(p.edit)}</button></div>` : ''}</header>
      ${total ? '' : `<p class="st-empty">${esc(p.subjEmpty)}</p>`}
      <section class="lgrid">
        <button class="card all" type="button" style="--i:0" data-pr="all"><span class="ico"><i class="fa-solid fa-layer-group" aria-hidden="true"></i></span><h2>${esc(p.allQ)}</h2><p class="count">${esc(p.qCount(total))}</p></button>
        ${cards}
        <button class="card exam" type="button" style="--i:${ls.length + 1}" data-pr="exam"><span class="ico"><i class="fa-solid fa-stopwatch" aria-hidden="true"></i></span><h2>${esc(p.subjExam)}</h2><p class="count">${esc(p.qCount(Math.min(cnt(s), total)))}</p></button>
      </section>
      <div class="back-row"><button class="btn big" type="button" data-go="home"><i class="fa-solid fa-house"></i> ${esc(p.home)}</button></div></div>`);
  }

  // ---------- Lesson practice ----------
  function startPractice(s, which, items) {
    const list = items || pool(s).filter(it => which === 'all' || it.ln === +which);
    if (!list.length) return toast(P8().subjEmpty);
    PR = { s, which, qs: which === 'all' || items ? shuffle(list) : list, i: 0, sel: [], checked: false, ok: false, res: [], done: false };
    drawPractice(); top();
  }
  function drawPractice() {
    const t = T(), p = P8(), it = PR.qs[PR.i], q = it.q, n = PR.qs.length, last = PR.i === n - 1, right = rightOf(q);
    const opts = optsOf(q).map((o, k) => {
      const cls = PR.checked ? (right.includes(k) ? 'ok' : PR.sel.includes(k) ? 'no' : '') : (PR.sel.includes(k) ? 'sel' : '');
      return `<button class="opt ${cls}" type="button" data-pro="${k}"${PR.checked ? ' disabled' : ''} aria-pressed="${PR.sel.includes(k)}"><b>${letter(k)}</b><span dir="auto">${esc(o)}</span></button>`;
    }).join('');
    show(`<div class="qwrap" style="--accent:${COLOR[PR.s]}">
      <div class="qtop"><span dir="auto">${esc(sn(PR.s))} • ${esc(lt(it.l))}</span><span>${t.q} ${PR.i + 1} / ${n}</span></div>
      <div class="bar"><i style="width:${(PR.i + (PR.checked ? 1 : 0)) / n * 100}%"></i></div>
      ${ANN.slot(q.id)}${tu(q, it.l)}<div class="qbox" dir="auto" data-ann-q="${esc(q.id)}">${esc(pick(q, 'question'))}</div>
      ${q.correctIndices ? `<p class="hint">${t.multi}</p>` : ''}
      <div class="opts">${opts}</div>
      ${PR.checked ? `<div class="fb ${PR.ok ? 'good' : 'bad'}">${PR.ok ? '✅ ' + t.correct : '❌ ' + t.wrongS}</div>${whyHtml(q, PR.ok)}<div class="fc-row">${FC.btn(q.id)}</div>` : ''}
      ${ANN.row(q.id)}
      <div class="qnav"><button class="btn" type="button" data-prx="back"><i class="fa-solid fa-arrow-left flip"></i> ${esc(p.backSubj)}</button>
        ${PR.checked ? `<button class="btn gold" type="button" data-prx="next">${esc(last ? p.finishP : p.next)} <i class="fa-solid fa-chevron-right flip"></i></button>`
                     : `<button class="btn gold" type="button" data-prx="check"${PR.sel.length ? '' : ' disabled'}><i class="fa-solid fa-check"></i> ${esc(p.check)}</button>`}</div></div>`);
  }
  function drawPracticeDone() {
    const t = T(), p = P8(), res = PR.res, n = res.length, ok = res.filter(x => x.ok).length, pct = n ? Math.round(ok / n * 100) : 0, wrong = res.filter(x => !x.ok);
    PR.done = true;
    show(`<div class="qwrap" style="max-width:760px;--accent:${COLOR[PR.s]}">
      <header class="sr-head"><h1>${esc(p.doneTitle)}</h1><p dir="auto">${esc(sn(PR.s))}</p></header>
      <div class="sr-sum">
        <div class="stat mastered"><i class="fa-solid fa-check"></i><b>${ok}/${n}</b><span>${esc(p.scoreLbl)}</span></div>
        <div class="stat total"><i class="fa-solid fa-xmark"></i><b>${n - ok}</b><span>${esc(t.wrongS)}</span></div>
        <div class="stat due"><i class="fa-solid fa-percent"></i><b>${pct}%</b><span>${esc(Q().stAcc)}</span></div></div>
      <section class="panel"><ul class="sr-list-mini">${res.map(x => `<li class="${x.ok ? 'ok' : 'no'}" dir="auto">${x.ok ? '✅' : '❌'} ${esc(pick(x.it.q, 'question'))}</li>`).join('')}</ul>
        ${wrong.length ? `<p class="cmp-note" style="margin:12px 0 0">${esc(p.pracNote)}</p>` : ''}</section>
      <div class="res-actions">
        ${wrong.length ? `<button class="btn gold big" type="button" data-prx="wrong"><i class="fa-solid fa-rotate-right"></i> ${esc(p.wrongOnly)} (${wrong.length})</button>` : ''}
        <button class="btn big" type="button" data-prx="again"><i class="fa-solid fa-shuffle"></i> ${esc(p.againP)}</button>
        <button class="btn big" type="button" data-prx="back"><i class="fa-solid fa-arrow-left flip"></i> ${esc(p.backSubj)}</button>
        <button class="btn big" type="button" data-go="home"><i class="fa-solid fa-house"></i> ${esc(p.home)}</button></div></div>`);
  }
  host.addEventListener('click', e => {
    const p = P8();
    const sb = e.target.closest('[data-sub]');
    if (sb && CUR && !PR) { if (sb.dataset.sub === 'add') openUploadModal('manual', { subject: CUR.s }); else openManage(CUR.s); return; }
    const a = e.target.closest('[data-pr]');
    if (a && CUR && !PR && !E) {
      const k = a.dataset.pr;
      if (k === 'exam') { if (!pool(CUR.s).length) return toast(p.subjEmpty); openSubjectExam(CUR.s); } else startPractice(CUR.s, k);
      return;
    }
    if (!PR) return;
    const o = e.target.closest('[data-pro]');
    if (o) {
      if (PR.checked) return;
      const k = +o.dataset.pro, q = PR.qs[PR.i].q, cur = PR.sel;
      PR.sel = q.correctIndices ? (cur.includes(k) ? cur.filter(x => x !== k) : [...cur, k]) : (cur.includes(k) ? [] : [k]);
      redraw(drawPractice); return;
    }
    const x = e.target.closest('[data-prx]');
    if (!x) return;
    const act = x.dataset.prx;
    if (act === 'check') {
      if (PR.checked || !PR.sel.length) return;
      const it = PR.qs[PR.i], right = rightOf(it.q);
      PR.ok = PR.sel.length === right.length && PR.sel.every(v => right.includes(v));
      PR.checked = true; PR.res.push({ it, ok: PR.ok });
      if (!PR.ok) SR.record(it.q.id, false);
      STAT.add(it.s, 1, PR.ok ? 1 : 0);
      refreshBadges(); redraw(drawPractice);
    } else if (act === 'next') {
      if (PR.i >= PR.qs.length - 1) { drawPracticeDone(); top(); return; }
      PR.i++; PR.sel = []; PR.checked = false; PR.ok = false; drawPractice(); top();
    } else if (act === 'back') { const s = PR.s; PR = null; drawSubject(s); top(); }
    else if (act === 'again') startPractice(PR.s, PR.which);
    else if (act === 'wrong') startPractice(PR.s, PR.which, PR.res.filter(r => !r.ok).map(r => r.it));
  });

  // ---------- Navigation + language ----------
  window.addEventListener('navigate', e => {
    const v = e.detail.view;
    if (v === 'upload') { openUploadModal('json'); e.detail.handled = true; return; }
    if (v === 'custom-exam') { openCustomExam(); e.detail.handled = true; return; }
    if (DATA[v]) { clearExam(); CH.view = null; G = null; drawSubject(v); top(); e.detail.handled = true; return; }
    CUR = null; PR = null;
    if (v === 'home') renderMine();
  });
  window.addEventListener('langchange', () => {
    renderMine();
    if (E && E.view) return;
    if (PR) { const y = window.scrollY; if (PR.done) drawPracticeDone(); else drawPractice(); window.scrollTo(0, y); }
    else if (CUR && !host.hidden && DATA[CUR.s] && !P.view && !CH.view) { const y = window.scrollY; drawSubject(CUR.s); window.scrollTo(0, y); }
  });
  renderMine();

  buildParticles();
  applyLang(lang);
  refreshBadges();
  renderStats();

  window.App = {
    COUNTS, TOTAL, I18N, applyLang, toast, go, getLang: () => lang,
    openSubjectExam, openFullExam, examActive: () => !!(E && E.view),
    SR, FC, openReview, openFlashcards, ANN, PDF,
    STAT, openSettings, renderStats, nextLang, pickInfo, PWA: { state: () => OFF.state, supported: swOk },
    UP, openUpload: openUploadModal, openCustomExam, drawSubject
  };
})();