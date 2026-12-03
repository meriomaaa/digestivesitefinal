/* Phase 8: + user-uploaded lessons (JSON upload / manual entry), My Uploaded Lessons, Custom Unit Exam, subject + practice pages (search "PHASE 8") */
(() => {
  'use strict';

  const COUNTS = { anatomy: 13, histology: 11, physiology: 9, biochemistry: 7 };
  const TOTAL = Object.values(COUNTS).reduce((a, b) => a + b, 0); // 40

  // Phase 6: every UI string now lives in translations.js (loaded before this file).
  if (!window.TR) throw new Error('translations.js must be loaded before app.js');
  const { I18N, EX, P4, AN5, P7, CONTENT_TR } = window.TR;

  let lang = 'ar';
  try { lang = localStorage.getItem('lang') || 'ar'; } catch (e) {}
  if (!I18N[lang]) lang = 'ar';

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];

  function toast(msg) {
    const el = $('#toast');
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toast.t);
    toast.t = setTimeout(() => el.classList.remove('show'), 2400);
  }

  const LANG_ORDER = ['ar', 'fr', 'en'];
  const nextLang = l => LANG_ORDER[(LANG_ORDER.indexOf(l) + 1) % LANG_ORDER.length];

  // Screen-reader announcement (the same live region the exam timer uses)
  function announce(msg) {
    const el = $('#exam-live');
    if (!el) return;
    el.textContent = '';
    setTimeout(() => { el.textContent = msg; }, 60);
  }

  function applyLang(l) {
    if (!I18N[l]) l = 'ar';
    lang = l;
    const dict = I18N[l], root = document.documentElement;
    root.lang = l;
    root.dir = l === 'ar' ? 'rtl' : 'ltr';                       // RTL for Arabic, LTR for FR / EN
    $$('[data-i18n]').forEach(el => {
      const v = dict[el.dataset.i18n];
      if (v != null) el.textContent = typeof v === 'function' ? v(TOTAL) : v;
    });
    $$('[data-i18n-aria]').forEach(el => { const v = dict[el.dataset.i18nAria]; if (v) el.setAttribute('aria-label', v); });
    $$('[data-i18n-title]').forEach(el => { const v = dict[el.dataset.i18nTitle]; if (v) el.setAttribute('title', v); });
    $$('[data-count]').forEach(el => { el.textContent = dict.count(+el.dataset.count); });
    const cur = $('#lang-cur'); if (cur) cur.textContent = l.toUpperCase();
    document.title = dict.title.replace('🩺 ', '');
    try { localStorage.setItem('lang', l); } catch (e) {}
    paintOffline();                                                // offline button text follows the language
    window.dispatchEvent(new Event('langchange'));
  }

  function buildParticles(n = 28) {
    const box = $('#particles');
    for (let i = 0; i < n; i++) {
      const p = document.createElement('span');
      p.className = 'particle';
      p.style.setProperty('--x', Math.random() * 100 + '%');
      p.style.setProperty('--s', 4 + Math.random() * 10 + 'px');
      p.style.setProperty('--d', 9 + Math.random() * 12 + 's');
      p.style.setProperty('--dl', -Math.random() * 15 + 's');
      p.style.setProperty('--dx', (Math.random() * 120 - 60) + 'px');
      box.appendChild(p);
    }
  }

  // Navigation hook: views (views.js) and exams (below) listen to the 'navigate' event.
  function go(view) {
    const detail = { view, handled: false };
    window.dispatchEvent(new CustomEvent('navigate', { detail }));
    if (!detail.handled) toast(I18N[lang].soon);
  }

  document.addEventListener('click', e => {
    const cyc = e.target.closest('[data-lang-cycle]');
    if (cyc) {                                                     // AR -> FR -> EN -> AR
      const n = nextLang(lang);
      applyLang(n);
      cyc.classList.remove('spin'); void cyc.offsetWidth; cyc.classList.add('spin');
      const msg = I18N[n].langToast(I18N[n].langNames[n]);
      toast(msg); announce(msg);
      return;
    }
    const l = e.target.closest('[data-lang]');
    if (l) return applyLang(l.dataset.lang);
    const g = e.target.closest('[data-go]');
    if (g) { e.preventDefault(); go(g.dataset.go); }
  });

  /* =====================================================================
     PHASE 3 – Subject exams + Full unit exam (timer, report, history)
     ===================================================================== */
  const SUBJ_BASE = ['anatomy', 'histology', 'physiology', 'biochemistry'];   // the 4 built-in subjects (never change)
  const SUBJ = [...SUBJ_BASE];                                              // Phase 8: built-in + uploaded subjects (filled by UP.load())
  const DATA = { anatomy: window.ANATOMY_DATA, histology: window.HISTOLOGY_DATA, physiology: window.PHYSIOLOGY_DATA, biochemistry: window.BIOCHEMISTRY_DATA };
  const COLOR = { anatomy: '#FF4757', histology: '#E056A0', physiology: '#FFA502', biochemistry: '#2ED3B7' };
  const LIMIT = 3600; // 60 minutes, in seconds


  const T = () => EX[lang];
  const snBase = s => (CONTENT_TR[lang] && CONTENT_TR[lang].subjects && CONTENT_TR[lang].subjects[s]) || I18N[lang][s];
  const sn = s => (UP.isUp(s) && UP.name(s)) || snBase(s);                    // Phase 8: uploaded subjects have their own names
  const home = $('#app'), host = $('#view');
  const cnt = s => (DATA[s] && DATA[s].examQuestionCount) || COUNTS[s];
  const fullTotal = () => SUBJ_BASE.reduce((n, s) => n + cnt(s), 0);          // Full Unit Exam = the 4 built-in subjects only
  const pool = s => ((DATA[s] && DATA[s].lessons) || []).flatMap((l, ln) => l.questions.map(q => ({ q, l, s, ln })));

  const esc = t => String(t ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const shuffle = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  /* Content language lookup (questions, options, explanations, lesson titles).
     For each field the first non-empty value wins, in this order:
       requested language -> Arabic -> the remaining language.
     Within each language the CONTENT_TR overlay (translations.js) beats the data-*.js field.
     pickInfo() also says WHICH language was used, so the UI can show "Translation unavailable". */
  const SFX = { ar: '', fr: 'Fr', en: 'En' };
  const CHAIN = { ar: ['ar', 'fr', 'en'], fr: ['fr', 'ar', 'en'], en: ['en', 'ar', 'fr'] };
  const filled = v => Array.isArray(v) ? v.length > 0 && v.every(Boolean) : !!v;   // option lists must be complete
  const fromLang = (o, f, L) => {
    const ov = CONTENT_TR[L];
    if (ov && o.id) {
      const e = ov.questions && ov.questions[o.id];
      if (e && filled(e[f])) return e[f];
      const lt0 = ov.lessons && ov.lessons[o.id];
      if (f === 'title' && lt0) { const v = typeof lt0 === 'string' ? lt0 : lt0.title; if (filled(v)) return v; }
    }
    const v = o[f + SFX[L]];
    return filled(v) ? v : null;
  };
  const pickInfo = (o, f) => {
    for (const L of CHAIN[lang]) { const v = fromLang(o, f, L); if (v != null) return { v, L }; }
    return { v: Array.isArray(o[f]) ? o[f] : '', L: null };
  };
  const pick = (o, f) => pickInfo(o, f).v;
  const notInLang = (o, f) => { const r = pickInfo(o, f); return r.L !== null && r.L !== lang; };
  const hasAny = (o, f) => pickInfo(o, f).L !== null;
  // true when anything shown for this question (text, options, explanation, lesson title) is not in the UI language
  const needsTr = (q, l) => notInLang(q, 'question') || notInLang(q, 'options') ||
    (hasAny(q, 'explanation') && notInLang(q, 'explanation')) || !!(l && notInLang(l, 'title'));
  const tu = (q, l) => needsTr(q, l)
    ? `<span class="tu-badge" title="${String(I18N[lang].tuTitle).replace(/"/g, '&quot;')}"><i class="fa-solid fa-language" aria-hidden="true"></i>${I18N[lang].tu}</span>` : '';
  const lt = l => String(pick(l, 'title') || '').replace(/_/g, ' ');
  const optsOf = q => { const o = pick(q, 'options'); return Array.isArray(o) ? o : []; };
  const letter = k => String.fromCharCode(65 + k);
  const fmt = s => { s = Math.max(0, s | 0); return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0'); };
  const fdate = t => { try { return new Date(t).toLocaleString(lang === 'ar' ? 'ar-u-nu-latn' : lang, { dateStyle: 'short', timeStyle: 'short' }); } catch (e) { return new Date(t).toLocaleString(); } };
  const top = () => window.scrollTo(0, 0);
  const show = html => { home.hidden = true; host.hidden = false; host.innerHTML = html; };

  // ---- History (localStorage) ----
  const hkey = s => s === 'full' ? 'dsu_full_exams' : `dsu_${s}_exams`;
  const rd = k => { try { const v = JSON.parse(localStorage.getItem(k)); return Array.isArray(v) ? v : []; } catch (e) { return []; } };
  const wr = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };

  /* =====================================================================
     PHASE 8 – DATA LAYER: user-uploaded lessons
     Storage key: "user_uploaded_lessons"  (deliberately NOT prefixed "dsu_", so "Reset all data" keeps your uploads)
     Shape:  [ { id:'u_xxx', base:'anatomy'|null, title, titleFr, titleEn, color,
                 lessons:[ { id, title, titleFr, titleEn, questions:[ <same fields as the built-in data-*.js questions> ] } ] } ]
     Every uploaded subject becomes a normal subject key ("u_...") in SUBJ / DATA / COLOR, so review, flashcards, stats,
     challenge, PDF and practice treat it exactly like a built-in one. The built-in DATA objects are never modified.
     "Full Unit Exam" keeps using SUBJ_BASE (the 4 built-in subjects, 40 questions).
     ===================================================================== */
  const UPK = 'user_uploaded_lessons';
  const P8 = () => window.TR.P8[lang];
  const UP = (() => {
    const BIG = 5 * 1024 * 1024;                       // warn above 5 MB
    const PALETTE = ['#14B8A6', '#22D3EE', '#84CC16', '#F59E0B', '#A78BFA', '#F472B6', '#60A5FA', '#34D399'];
    const ID_RE = /^[A-Za-z0-9_-]{1,80}$/;
    let store = [], seq = 0;

    const str = v => typeof v === 'string' ? v.trim() : (typeof v === 'number' && isFinite(v) ? String(v) : '');
    const uid = p => `${p}${Date.now().toString(36)}${(++seq).toString(36)}${Math.random().toString(36).slice(2, 5)}`;
    const slug = t => String(t || '').toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 24);
    const norm = t => String(t || '').toLowerCase().replace(/\s+/g, ' ').trim();
    const clone = o => JSON.parse(JSON.stringify(o));
    const LIM = { q: 5000, opt: 1000, ex: 8000, quote: 8000, title: 300 };

    // ---------- one question: validate + normalise (used by file import AND the manual form) ----------
    function normQ(raw, loc, errs, warns, keepId) {
      const bad = c => { errs.push({ c, loc }); return null; };
      if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return bad('notObj');
      const text = { a: str(raw.question), f: str(raw.questionFr), e: str(raw.questionEn) };
      if (!text.a && !text.f && !text.e) return bad('qText');
      if (Math.max(text.a.length, text.f.length, text.e.length) > LIM.q) return bad('qLong');
      const arr = v => Array.isArray(v) ? v.map(str) : [];
      const valid = a => a.length >= 2 && a.length <= 8 && a.every(Boolean) && a.every(x => x.length <= LIM.opt);
      const oA = arr(raw.options), oF = arr(raw.optionsFr), oE = arr(raw.optionsEn);
      const main = [oA, oF, oE].find(valid);
      if (!main) return bad('qOpts');
      const n = main.length;
      const lg = { options: ['ar', oA], optionsFr: ['fr', oF], optionsEn: ['en', oE] };
      const o = {};
      Object.entries(lg).forEach(([k, [name, a]]) => {
        if (valid(a) && a.length === n) o[k] = a;
        else { o[k] = []; if (a.some(Boolean)) warns.push({ c: 'wOptLang', loc, x: name.toUpperCase() }); }
      });
      // correct answer(s): correctIndices (several) or correctIndex (one), both 0-based
      let ci = null, cis = null;
      const toInt = v => (typeof v === 'number' || (typeof v === 'string' && v.trim() !== '')) && Number.isInteger(+v) ? +v : NaN;
      if (Array.isArray(raw.correctIndices) && raw.correctIndices.length) {
        const a = [...new Set(raw.correctIndices.map(toInt))];
        if (a.every(x => x >= 0 && x < n)) { a.sort((x, y) => x - y); if (a.length === 1) ci = a[0]; else cis = a; }
      } else {
        const v = toInt(raw.correctIndex);
        if (v >= 0 && v < n) ci = v;
      }
      if (ci == null && !cis) return bad('qCorrect');
      const ex = { a: str(raw.explanation), f: str(raw.explanationFr), e: str(raw.explanationEn) };
      const quote = str(raw.lessonQuote ?? raw.quote);
      if (Math.max(ex.a.length, ex.f.length, ex.e.length) > LIM.ex || quote.length > LIM.quote) return bad('qLong');
      let wrong = [];
      if (Array.isArray(raw.wrongExplanations)) {
        if (raw.wrongExplanations.length === n) wrong = raw.wrongExplanations.map(str);
        else if (raw.wrongExplanations.some(Boolean)) warns.push({ c: 'wWrongExp', loc });
      }
      const pg = raw.pageNumber ?? raw.page;
      const page = typeof pg === 'number' && isFinite(pg) ? pg : (str(pg) || null);
      const q = {
        id: keepId && typeof raw.id === 'string' && ID_RE.test(raw.id) ? raw.id : '',
        question: text.a, questionFr: text.f, questionEn: text.e,
        options: o.options, optionsFr: o.optionsFr, optionsEn: o.optionsEn,
        explanation: ex.a, explanationFr: ex.f, explanationEn: ex.e,
        wrongExplanations: wrong, pageNumber: page, lessonQuote: quote
      };
      if (cis) q.correctIndices = cis;
      q.correctIndex = cis ? cis[0] : ci;
      return q;
    }
    const qKey = q => norm(q.question || q.questionFr || q.questionEn) + '|' + (q.options.length ? q.options : q.optionsFr.length ? q.optionsFr : q.optionsEn).map(norm).join('¦');

    const titles = (raw, p) => ({
      title: str(raw[p === 's' ? 'subjectTitle' : 'title']).slice(0, LIM.title),
      titleFr: str(raw[p === 's' ? 'subjectTitleFr' : 'titleFr']).slice(0, LIM.title),
      titleEn: str(raw[p === 's' ? 'subjectTitleEn' : 'titleEn']).slice(0, LIM.title)
    });
    const hasTitle = t => !!(t.title || t.titleFr || t.titleEn);

    // ---------- a whole file / list of subjects ----------
    function parse(text, keepIds) {
      const errs = [], warns = [];
      let data;
      try { data = JSON.parse(String(text).replace(/^\uFEFF/, '')); }
      catch (e) { return { fatal: { c: 'json', loc: '', x: String(e.message || e).slice(0, 160) }, errs, warns, subjects: [], nQ: 0 }; }
      let list = null;
      if (Array.isArray(data)) list = data;
      else if (data && Array.isArray(data.subjects)) list = data.subjects;
      else if (data && typeof data === 'object' && (Array.isArray(data.lessons) || data.subject !== undefined || data.subjectTitle !== undefined)) list = [data];
      if (!list || !list.length) return { fatal: { c: 'shape', loc: '' }, errs, warns, subjects: [], nQ: 0 };
      const subjects = [];
      let nQ = 0;
      list.forEach((rs, si) => {
        const sl = list.length > 1 || (data && Array.isArray(data.subjects)) ? `#${si + 1}` : '';
        const sLoc = sl ? `subject ${sl}` : 'subject';
        if (!rs || typeof rs !== 'object' || Array.isArray(rs)) { errs.push({ c: 'notObj', loc: sLoc }); return; }
        const key = str(rs.subject).toLowerCase();
        const base = SUBJ_BASE.includes(key) ? key : null;
        const t = titles(rs, 's');
        if (!base && !hasTitle(t)) {
          if (key) { t.titleEn = key.replace(/[_-]+/g, ' ').slice(0, LIM.title); warns.push({ c: 'wSubjName', loc: sLoc }); }
          else { errs.push({ c: 'subjTitle', loc: sLoc }); return; }
        }
        if (!Array.isArray(rs.lessons) || !rs.lessons.length) { errs.push({ c: 'noLessons', loc: sLoc }); return; }
        const rec = { base, ...(base ? { title: '', titleFr: '', titleEn: '' } : t), lessons: [] };
        rs.lessons.forEach((rl, li) => {
          const lLoc = `${sLoc} › lesson ${li + 1}`;
          if (!rl || typeof rl !== 'object' || Array.isArray(rl)) { errs.push({ c: 'notObj', loc: lLoc }); return; }
          const lt2 = titles(rl, 'l');
          if (!hasTitle(lt2)) { lt2.titleEn = `Lesson ${li + 1}`; warns.push({ c: 'wLessonTitle', loc: lLoc, k: li + 1 }); }
          if (!Array.isArray(rl.questions) || !rl.questions.length) { errs.push({ c: 'noQs', loc: lLoc }); return; }
          const L = { ...lt2, questions: [] };
          rl.questions.forEach((rq, qi) => {
            const q = normQ(rq, `${lLoc} › question ${qi + 1}`, errs, warns, keepIds);
            if (q) { L.questions.push(q); nQ++; }
          });
          if (L.questions.length) rec.lessons.push(L);
        });
        if (rec.lessons.length) subjects.push(rec);
      });
      return { fatal: null, errs, warns, subjects, nQ };
    }

    // ---------- merge (append, never overwrite). dry = true only counts. ----------
    function findRec(arr, inc) {
      if (inc.base) return arr.find(r => r.base === inc.base);
      const k = [inc.title, inc.titleFr, inc.titleEn].map(norm).filter(Boolean);
      return arr.find(r => !r.base && [r.title, r.titleFr, r.titleEn].map(norm).some(x => x && k.includes(x)));
    }
    function newId(arr, inc) {
      const used = new Set(arr.map(r => r.id));
      let id = inc.base ? `u_${inc.base}` : `u_${slug(inc.titleEn || inc.titleFr || inc.title) || 'subject'}`;
      if (used.has(id) || !inc.base) { let k = id; while (used.has(k)) k = `${id}_${Math.random().toString(36).slice(2, 6)}`; id = k; }
      return id;
    }
    const colorFor = (arr, inc) => inc.base ? COLOR[inc.base] : PALETTE[arr.filter(r => !r.base).length % PALETTE.length];

    function mergeInto(arr, incoming, dry) {
      const sum = { subjNew: 0, subjMerged: 0, lessNew: 0, lessMerged: 0, qAdd: 0, qDup: 0 };
      incoming.forEach(inc => {
        let rec = findRec(arr, inc);
        if (rec) sum.subjMerged++;
        else {
          sum.subjNew++;
          rec = { id: newId(arr, inc), base: inc.base, title: inc.title, titleFr: inc.titleFr, titleEn: inc.titleEn, color: colorFor(arr, inc), created: Date.now(), lessons: [] };
          arr.push(rec);
        }
        inc.lessons.forEach(il => {
          const k = [il.title, il.titleFr, il.titleEn].map(norm).filter(Boolean);
          let les = rec.lessons.find(l => [l.title, l.titleFr, l.titleEn].map(norm).some(x => x && k.includes(x)));
          if (les) sum.lessMerged++;
          else { sum.lessNew++; les = { id: uid('ul_'), title: il.title, titleFr: il.titleFr, titleEn: il.titleEn, questions: [] }; rec.lessons.push(les); }
          const seen = new Set(rec.lessons.flatMap(l => l.questions.map(qKey)));
          il.questions.forEach(q => {
            const key = qKey(q);
            if (seen.has(key)) { sum.qDup++; return; }
            seen.add(key); sum.qAdd++;
            les.questions.push({ ...q, id: uid('uq_') });
          });
        });
        if (!rec.lessons.some(l => l.questions.length)) { const i = arr.indexOf(rec); if (i >= 0) arr.splice(i, 1); }
        else rec.lessons = rec.lessons.filter(l => l.questions.length);
      });
      return sum;
    }
    const preview = incoming => mergeInto(clone(store), clone(incoming), true);

    // ---------- storage ----------
    function sanitize(v) {
      if (!Array.isArray(v)) return [];
      const out = [], ids = new Set();
      v.forEach(r => {
        if (!r || typeof r !== 'object' || typeof r.id !== 'string' || !/^u_[A-Za-z0-9_]{1,60}$/.test(r.id) || ids.has(r.id) || !Array.isArray(r.lessons)) return;
        const rec = {
          id: r.id, base: SUBJ_BASE.includes(r.base) ? r.base : null,
          title: str(r.title), titleFr: str(r.titleFr), titleEn: str(r.titleEn),
          color: /^#[0-9a-fA-F]{6}$/.test(r.color) ? r.color : PALETTE[0], created: +r.created || 0, lessons: []
        };
        if (rec.base) rec.color = COLOR[rec.base];
        r.lessons.forEach(l => {
          if (!l || typeof l !== 'object' || !Array.isArray(l.questions)) return;
          const e = [], w = [], qs = [];
          const qids = new Set();
          l.questions.forEach(rq => { const q = normQ(rq, '', e, w, true); if (q) { if (!q.id || qids.has(q.id)) q.id = uid('uq_'); qids.add(q.id); qs.push(q); } });
          if (!qs.length) return;
          rec.lessons.push({ id: typeof l.id === 'string' && ID_RE.test(l.id) ? l.id : uid('ul_'), title: str(l.title), titleFr: str(l.titleFr), titleEn: str(l.titleEn), questions: qs });
        });
        if (rec.lessons.length) { ids.add(rec.id); out.push(rec); }
      });
      return out;
    }
    function load() {
      try { store = sanitize(JSON.parse(localStorage.getItem(UPK))); } catch (e) { store = []; }
      sync();
    }
    const write = () => { try { localStorage.setItem(UPK, JSON.stringify(store)); return true; } catch (e) { return false; } };

    // Put the stored subjects into SUBJ / DATA / COLOR (built-in entries are never touched).
    function sync() {
      for (let i = SUBJ.length - 1; i >= 0; i--) {
        const k = SUBJ[i];
        if (!SUBJ_BASE.includes(k)) { SUBJ.splice(i, 1); delete DATA[k]; delete COLOR[k]; }
      }
      store.forEach(r => {
        SUBJ.push(r.id); COLOR[r.id] = r.color;
        DATA[r.id] = { subject: r.id, subjectTitle: r.title, subjectTitleFr: r.titleFr, subjectTitleEn: r.titleEn, base: r.base, uploaded: true,
          examQuestionCount: r.lessons.reduce((n, l) => n + l.questions.length, 0), lessons: r.lessons };
      });
    }

    // Run a change; if the browser refuses to store it (quota), roll back and report false.
    function commit(fn) {
      const snap = JSON.stringify(store);
      const res = fn();
      if (!write()) { store = JSON.parse(snap); sync(); return false; }
      sync();
      return res === undefined ? true : res;
    }

    // ---------- public helpers ----------
    const get = id => store.find(r => r.id === id) || null;
    const counts = r => ({ l: r.lessons.length, q: r.lessons.reduce((n, l) => n + l.questions.length, 0) });
    const isUp = k => store.some(r => r.id === k);
    function name(k) {
      const r = get(k); if (!r) return null;
      const by = { ar: r.title, fr: r.titleFr, en: r.titleEn };
      if (r.base) return P8().mineOf((CONTENT_TR[lang] && CONTENT_TR[lang].subjects && CONTENT_TR[lang].subjects[r.base]) || I18N[lang][r.base]);
      const v = CHAIN[lang].map(L => by[L]).find(Boolean);
      return v || r.id;
    }
    function allIds() { return store.flatMap(r => r.lessons.flatMap(l => l.questions.map(q => q.id))); }

    function addFile(subjects) {
      const before = allIds();
      let sum;
      const ok = commit(() => { sum = mergeInto(store, subjects, false); });
      return { ok, sum, added: allIds().filter(id => !before.includes(id)) };
    }
    // manual entry. sub: {base}|{id}|{titles}   les: {id}|{titles}
    function addManual(sub, les, q) {
      let outId = null, subjId = null;
      const ok = commit(() => {
        let rec = sub.base ? store.find(r => r.base === sub.base) : sub.id ? get(sub.id) : null;
        if (!rec) {
          const inc = sub.base ? { base: sub.base, title: '', titleFr: '', titleEn: '' } : { base: null, ...sub.titles };
          const hit = sub.base ? null : findRec(store, inc);
          rec = hit || { id: newId(store, inc), base: inc.base, title: inc.title, titleFr: inc.titleFr, titleEn: inc.titleEn, color: colorFor(store, inc), created: Date.now(), lessons: [] };
          if (!hit) store.push(rec);
        }
        let l = les.id ? rec.lessons.find(x => x.id === les.id) : null;
        if (!l) { l = { id: uid('ul_'), ...les.titles, questions: [] }; rec.lessons.push(l); }
        outId = uid('uq_'); subjId = rec.id;
        l.questions.push({ ...q, id: outId });
      });
      return { ok, id: outId, sid: subjId };
    }
    function updateQ(sid, lid, qid, q) {
      return commit(() => {
        const l = (get(sid) || { lessons: [] }).lessons.find(x => x.id === lid); if (!l) return;
        const i = l.questions.findIndex(x => x.id === qid); if (i < 0) return;
        l.questions[i] = { ...q, id: qid };
      });
    }
    function removeQ(sid, lid, qid) {
      return commit(() => {
        const r = get(sid); if (!r) return;
        const l = r.lessons.find(x => x.id === lid); if (!l) return;
        l.questions = l.questions.filter(x => x.id !== qid);
        if (!l.questions.length) r.lessons = r.lessons.filter(x => x !== l);
        if (!r.lessons.length) store = store.filter(x => x !== r);
      });
    }
    function removeLesson(sid, lid) {
      return commit(() => {
        const r = get(sid); if (!r) return;
        r.lessons = r.lessons.filter(x => x.id !== lid);
        if (!r.lessons.length) store = store.filter(x => x !== r);
      });
    }
    function removeSubject(sid) { return commit(() => { store = store.filter(r => r.id !== sid); }); }
    function rename(sid, st, lt3) {
      return commit(() => {
        const r = get(sid); if (!r) return;
        if (!r.base && st) { r.title = st.title; r.titleFr = st.titleFr; r.titleEn = st.titleEn; }
        r.lessons.forEach(l => { const t = lt3 && lt3[l.id]; if (t) { l.title = t.title; l.titleFr = t.titleFr; l.titleEn = t.titleEn; } });
      });
    }
    function exportData() {
      return {
        format: 'dsu-uploads', version: 1, exported: new Date().toISOString(),
        subjects: store.map(r => ({
          ...(r.base ? { subject: r.base } : { subjectTitle: r.title, subjectTitleFr: r.titleFr, subjectTitleEn: r.titleEn }),
          lessons: r.lessons.map(l => ({
            title: l.title, titleFr: l.titleFr, titleEn: l.titleEn,
            questions: l.questions.map(({ id, ...q }) => q)
          }))
        }))
      };
    }
    const template = () => ({
      _help: 'correctIndex starts at 0 (0 = option A). For several correct answers use "correctIndices": [0, 2] instead. Fill at least ONE language for every title, question and option list; leave the other languages as empty strings (or delete them). The subject may also be one of: anatomy, histology, physiology, biochemistry (your lessons are then added next to the built-in ones, never replacing them). pageNumber, lessonQuote and the explanations are optional.',
      subject: 'my_subject',
      subjectTitle: 'عنوان المادة',
      subjectTitleFr: 'Titre de la matière',
      subjectTitleEn: 'Subject title',
      lessons: [{
        title: 'عنوان الدرس الأول', titleFr: 'Titre de la leçon 1', titleEn: 'Lesson 1 title',
        questions: [
          {
            question: 'ما هو أكبر عضو في الجهاز الهضمي؟', questionFr: 'Quel est le plus grand organe du système digestif ?', questionEn: 'Which is the largest organ of the digestive system?',
            options: ['المعدة', 'الكبد', 'الأمعاء الدقيقة', 'البنكرياس'], optionsFr: ['Estomac', 'Foie', 'Intestin grêle', 'Pancréas'], optionsEn: ['Stomach', 'Liver', 'Small intestine', 'Pancreas'],
            correctIndex: 2,
            explanation: 'الأمعاء الدقيقة هي الأطول وأكبر سطح امتصاص.', explanationFr: "L'intestin grêle est le plus long et offre la plus grande surface d'absorption.", explanationEn: 'The small intestine is the longest and has the largest absorptive surface.',
            wrongExplanations: ['', '', '', ''],
            pageNumber: 12, lessonQuote: ''
          },
          {
            question: '', questionFr: 'Quelles sont les glandes annexes du tube digestif ? (plusieurs réponses)', questionEn: 'Which are accessory glands of the digestive tract? (several answers)',
            options: [], optionsFr: ['Foie', 'Pancréas', 'Rate', 'Glandes salivaires'], optionsEn: ['Liver', 'Pancreas', 'Spleen', 'Salivary glands'],
            correctIndices: [0, 1, 3],
            explanation: '', explanationFr: 'La rate est un organe lymphoïde, pas une glande annexe.', explanationEn: '',
            wrongExplanations: [], pageNumber: null, lessonQuote: ''
          }
        ]
      }]
    });

    return { BIG, parse, normQ, preview, addFile, addManual, updateQ, removeQ, removeLesson, removeSubject, rename,
      exportData, template, load, sync, get, list: () => store, counts, isUp, name, allIds, str };
  })();
  UP.load();                                                      // fills SUBJ / DATA / COLOR before anything else reads them
  let CUR = null, PR = null;                                      // Phase 8 UI state: open subject page / practice session

  // ---- Modal manager (one modal at a time) ----
  let E = null, M = null;
  function closeModal() {
    if (!M) return;
    M.m.remove(); document.removeEventListener('keydown', M.key); M = null;
  }
  function openModal(inner, cls, acts = {}) {
    closeModal();
    const m = document.createElement('div');
    m.className = 'modal';
    m.innerHTML = `<div class="mbox ${cls || ''}" role="dialog" aria-modal="true"><button class="mx" data-m="cancel" aria-label="×">×</button>${inner}</div>`;
    const key = e => { if (e.key === 'Escape') closeModal(); };
    m.addEventListener('click', e => {
      if (e.target === m) return closeModal();
      const b = e.target.closest('[data-m]');
      if (!b) return;
      const a = b.dataset.m;
      if (acts[a]) acts[a](); else closeModal();
    });
    document.addEventListener('keydown', key);
    document.body.appendChild(m);
    M = { m, key };
    const f = m.querySelector('.btn.gold,.btn.danger,.mx');
    if (f) f.focus();
  }

  function histHtml(list) {
    const t = T();
    if (!list.length) return `<p class="hist-empty">${t.noHist}</p>`;
    return `<ul class="hist-list">${list.slice(-5).reverse().map(r =>
      `<li class="hist-row"><span class="d">${esc(fdate(r.t))}</span><span class="sc">${r.score}/${r.total}</span><span class="tm">${fmt(r.secs)}</span><span class="pc ${r.pct >= 75 ? 'hi' : r.pct < 50 ? 'lo' : ''}">${r.pct}%</span></li>`).join('')}</ul>`;
  }

  // ---- Pre-exam modals ----
  function openSubjectExam(s) {
    const t = T(), n = Math.min(cnt(s), pool(s).length || cnt(s));
    openModal(`<h3 dir="auto">${esc(t.subjTitle(sn(s)))}</h3>
      <ul class="rules">${t.subjRules(n).map(r => `<li>${esc(r)}</li>`).join('')}</ul>
      <h4 class="hist-title"><i class="fa-solid fa-clock-rotate-left"></i> ${t.last5}</h4>${histHtml(rd(hkey(s)))}
      <div class="modal-actions"><button class="btn" data-m="cancel">${t.cancel}</button><button class="btn gold" data-m="start"><i class="fa-solid fa-play"></i> ${t.start}</button></div>`,
      'exam-modal', { start: () => { closeModal(); startExam('subject', s); } });
  }
  function openFullExam() {
    const t = T();
    const chips = SUBJ_BASE.map(s => `<span class="chip" style="--c:${COLOR[s]}">${esc(sn(s))}: ${cnt(s)}</span>`).join('');
    openModal(`<h3 dir="auto">${t.fullTitle}</h3>
      <ul class="rules">
        <li><div>${t.fr1(fullTotal())}<div class="sub-counts">${chips}</div></div></li>
        <li><div><b>${t.fr2}</b></div></li><li>${t.fr3}</li><li>${t.fr4}</li>
      </ul>
      <h4 class="hist-title"><i class="fa-solid fa-clock-rotate-left"></i> ${t.last5}</h4>${histHtml(rd(hkey('full')))}
      <div class="modal-actions"><button class="btn" data-m="cancel">${t.cancel}</button><button class="btn gold" data-m="start"><i class="fa-solid fa-play"></i> ${t.start}</button></div>`,
      'exam-modal', { start: () => { closeModal(); startExam('full'); } });
  }

  // ---- Exam lifecycle ----
  function clearExam() {
    if (E) clearInterval(E.timer);
    E = null; closeModal();
  }
  function startExam(kind, s) {
    clearExam();
    P.view = null; P.rev = null; // Phase 4: leave review/flashcards views
    CUR = null; PR = null;       // Phase 8: leave the subject page / practice
    let qs;
    const custom = kind === 'custom';   // Phase 8: Custom Unit Exam = timed like the full exam, over ALL questions (built-in + uploaded)
    if (kind === 'full') qs = shuffle(SUBJ_BASE.flatMap(x => shuffle(pool(x)).slice(0, cnt(x))));
    else if (custom) qs = shuffle(SUBJ.flatMap(x => pool(x)));
    else qs = shuffle(pool(s)).slice(0, cnt(s));
    const now = Date.now(), limit = custom ? Math.max(LIMIT, Math.ceil(qs.length * 90)) : LIMIT;   // custom: 90 s per question, at least 60 min
    E = { kind: custom ? 'full' : kind, custom, s: custom ? 'custom' : kind === 'full' ? 'full' : s, qs, i: 0, ans: {}, start: now, limit, deadline: now + limit * 1000, done: false, view: true, filter: 'wrong', animated: false, said: {}, palHide: false };
    if (E.kind === 'full') E.timer = setInterval(tick, 250);
    drawExam(); top();
  }

  function tick() {
    if (!E || E.done || E.kind !== 'full') return;
    const rem = Math.max(0, Math.ceil((E.deadline - Date.now()) / 1000));
    const el = $('#xtimer');
    if (el) { el.textContent = fmt(rem); $('#xtimerbox').classList.toggle('warn', rem < 600); }
    [600, 300, 60].forEach(m => {
      if (rem <= m && !E.said[m]) { E.said[m] = 1; if (rem > 0) $('#exam-live').textContent = T().warnMsg(m / 60); }
    });
    if (rem <= 0) finish(true);
  }

  function qHtml(withTag) {
    const t = T(), it = E.qs[E.i], q = it.q, sel = E.ans[E.i] || [];
    return `${withTag ? `<div class="subj-tag" style="--c:${COLOR[it.s]}"><i class="fa-solid fa-circle"></i> ${esc(sn(it.s))}</div>` : ''}
      ${ANN.slot(q.id)}${tu(q, it.l)}<div class="qbox" dir="auto" data-ann-q="${esc(q.id)}">${esc(pick(q, 'question'))}</div>
      ${q.correctIndices ? `<p class="hint">${t.multi}</p>` : ''}
      <div class="opts">${optsOf(q).map((o, k) => `<button class="opt ${sel.includes(k) ? 'sel' : ''}" data-o="${k}" aria-pressed="${sel.includes(k)}"><b>${letter(k)}</b><span dir="auto">${esc(o)}</span></button>`).join('')}</div>${ANN.row(q.id)}`;
  }

  function drawExam() {
    const t = T(), n = E.qs.length, i = E.i, full = E.kind === 'full', ac = Object.keys(E.ans).length, last = i === n - 1;
    const nav = `<div class="qnav">
      <button class="btn" data-x="prev"${i ? '' : ' disabled'}><i class="fa-solid fa-chevron-left flip"></i> ${t.prev}</button>
      ${last ? `<button class="btn gold" data-x="submit"><i class="fa-solid fa-flag-checkered"></i> ${t.finish}</button>`
             : `<button class="btn" data-x="next">${t.next} <i class="fa-solid fa-chevron-right flip"></i></button>`}</div>`;
    if (!full) {
      show(`<div class="qwrap" style="--accent:${COLOR[E.s]}">
        <div class="qtop"><span dir="auto">${esc(t.subjTitle(sn(E.s)))}</span><span>${t.q} ${i + 1} / ${n}</span></div>
        <div class="bar"><i style="width:${(i + 1) / n * 100}%"></i></div>${qHtml(false)}${nav}</div>`);
      return;
    }
    const rem = Math.max(0, Math.ceil((E.deadline - Date.now()) / 1000));
    const pal = `<aside class="palette">
      <h4 style="display:flex;justify-content:space-between;align-items:center;gap:8px"><span>${t.palette}</span>
        <button class="btn sm palette-toggle" data-x="pal" aria-expanded="${!E.palHide}"><i class="fa-solid fa-table-cells"></i></button></h4>
      <div class="palette-grid${E.palHide ? ' collapsed' : ''}">${E.qs.map((_, k) =>
        `<button class="pbtn${E.ans[k] ? ' answered' : ''}${k === i ? ' current' : ''}" data-p="${k}" aria-label="${t.q} ${k + 1}">${k + 1}</button>`).join('')}</div>
      <div class="legend"><span><i class="l-ans"></i>${t.legAns}</span><span><i class="l-cur"></i>${t.legCur}</span><span><i class="l-un"></i>${t.legUn}</span></div></aside>`;
    show(`<div class="exam-wrap">
      <div class="exam-bar">
        <span class="ttl" dir="auto">${E.custom ? P8().ceShort : t.fullShort}</span>
        <span class="answered-count">${t.answered}: ${ac}/${n}</span>
        <span class="timer${rem < 600 ? ' warn' : ''}" id="xtimerbox"><i class="fa-solid fa-hourglass-half"></i><span id="xtimer">${fmt(rem)}</span></span>
        <button class="btn danger sm" data-x="submit"><i class="fa-solid fa-paper-plane"></i> ${t.submit}</button>
        <div class="bar"><i style="width:${ac / n * 100}%"></i></div>
      </div>
      <div class="exam-layout"><div class="exam-main">
        <div class="qtop"><span>${t.q} ${i + 1} / ${n}</span></div>${qHtml(true)}${nav}
      </div>${pal}</div></div>`);
  }

  function choose(k) {
    const q = E.qs[E.i].q;
    let a = E.ans[E.i] || [];
    a = q.correctIndices ? (a.includes(k) ? a.filter(x => x !== k) : [...a, k]) : (a.includes(k) ? [] : [k]);
    if (a.length) E.ans[E.i] = a; else delete E.ans[E.i];
    drawExam();
  }

  function trySubmit() {
    const t = T(), un = E.qs.length - Object.keys(E.ans).length;
    openModal(`<h3>⚠️</h3><p class="unans-note">${esc(un ? t.unans(un) : t.sure)}</p>
      <div class="modal-actions"><button class="btn" data-m="cancel">${t.keep}</button><button class="btn danger" data-m="yes">${t.yes}</button></div>`,
      '', { yes: () => { closeModal(); finish(false); } });
  }

  function finish(auto) {
    if (!E || E.done) return;
    E.done = true; clearInterval(E.timer); closeModal();
    E.end = Date.now();
    E.auto = !!auto;
    E.secs = E.kind === 'full' ? (auto ? E.limit : Math.min(E.limit, Math.round((E.end - E.start) / 1000))) : Math.round((E.end - E.start) / 1000);
    E.items = E.qs.map((it, i) => {
      const right = it.q.correctIndices || [it.q.correctIndex];
      const sel = E.ans[i] || [];
      const ok = sel.length === right.length && sel.every(x => right.includes(x));
      return { ...it, i, right, sel, ok, skip: !sel.length };
    });
    E.total = E.items.length;
    E.items.forEach(x => { if (!x.skip && !x.ok) SR.record(x.q.id, false); }); // Phase 4: wrong answers feed the review list
    E.score = E.items.filter(x => x.ok).length;
    E.pct = E.total ? Math.round(E.score / E.total * 100) : 0;
    E.subj = {}; E.lessons = {};
    E.items.forEach(x => {
      const a = E.subj[x.s] || (E.subj[x.s] = { c: 0, n: 0, a: 0 }); a.n++; if (x.ok) a.c++; if (!x.skip) a.a++; // a = answered (not skipped)
      const k = x.s + ':' + x.ln, b = E.lessons[k] || (E.lessons[k] = { c: 0, n: 0 }); b.n++; if (x.ok) b.c++;
    });
    const old = rd(hkey(E.s));
    E.prev = old[old.length - 1] || null;
    const rec = { t: E.end, score: E.score, total: E.total, pct: E.pct, secs: E.secs, auto: E.auto, subj: E.subj, lessons: E.lessons };
    E.hist = [...old, rec].slice(-50);
    wr(hkey(E.s), E.hist);
    STAT.exam(E);                                   // Phase 7: lifetime statistics
    drawResult(); top();
    if (auto) toast(T().timeUp);
  }

  // ---- Results ----
  function ringHtml() {
    const col = E.pct >= 75 ? '#2ecc71' : E.pct >= 50 ? '#FFD700' : '#ff4757', a = E.animated;
    return `<div class="ring" style="--v:${E.pct};--rc:${col}${a ? `;--p:${E.pct};animation:none` : ''}"><div class="ring-in">
      <div class="score-num"><span id="cnt">${a ? E.score : 0}</span><small>/${E.total}</small></div><div class="score-pct">${E.pct}%</div></div></div>`;
  }
  function countUp() {
    const el = $('#cnt');
    if (!el) return;
    const to = E.score;
    if (!to || matchMedia('(prefers-reduced-motion: reduce)').matches) { el.textContent = to; return; }
    const t0 = performance.now(), D = 1300;
    const step = now => {
      const k = Math.min(1, (now - t0) / D);
      el.textContent = Math.round(to * (1 - Math.pow(1 - k, 3)));
      if (k < 1 && document.body.contains(el)) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }
  const ansTxt = (x, ks) => ks.map(k => `${letter(k)}. ${esc(optsOf(x.q)[k] ?? '')}`).join(' ; ');

  function rvHtml(x) {
    const t = T(), cls = x.ok ? 'good' : x.skip ? 'skip' : 'bad';
    const ex = pick(x.q, 'explanation');
    const wrs = (x.q.wrongExplanations || []).map((w, k) => w && !x.right.includes(k) ? `<li><b>${letter(k)}.</b> <span dir="auto">${esc(w)}</span></li>` : '').join('');
    const oh = optsOf(x.q).map((o, k) => {
      const r = x.right.includes(k), on = x.sel.includes(k);
      const c = r ? (on ? 'ok' : 'miss') : on ? 'no' : '';
      const em = r ? (on ? '✅' : '⚠️') : on ? '❌' : '';
      return `<div class="opt ${c}"><b>${letter(k)}</b><span dir="auto">${esc(o)}</span><em>${em}</em></div>`;
    }).join('');
    return `<article class="rv ${cls}">
      <div class="rv-head"><span class="num">${t.q} ${x.i + 1}</span><span class="st">${x.ok ? '✅ ' + t.correct : x.skip ? '⚠️ ' + t.skipped : '❌ ' + t.wrongS}</span></div>
      <p class="rv-lesson" dir="auto">${esc(sn(x.s))} • ${esc(lt(x.l))}</p>
      ${tu(x.q, x.l)}${ANN.slot(x.q.id)}<p class="rv-q" dir="auto" data-ann-q="${esc(x.q.id)}">${esc(pick(x.q, 'question'))}</p>
      <div class="opts">${oh}</div>
      ${ex ? `<section class="why rv-ex"><h3>${t.why}</h3><p dir="auto">${esc(ex)}</p></section>` : ''}
      ${!x.ok && wrs ? `<section class="why"><h3>${t.whyNo}</h3><ul>${wrs}</ul></section>` : ''}
      ${x.q.pageNumber != null ? `<p class="pgline"><i class="fa-solid fa-file-lines"></i> ${t.page} ${esc(x.q.pageNumber)}</p>` : ''}
      ${x.q.lessonQuote ? `<blockquote class="quote" dir="auto">${esc(x.q.lessonQuote)}</blockquote>` : ''}
      <div class="fc-row">${FC.btn(x.q.id)}${ANN.btn(x.q.id)}</div></article>`;
  }
  const rvList = () => {
    const arr = E.filter === 'wrong' ? E.items.filter(x => !x.ok) : E.items;
    return arr.length ? arr.map(rvHtml).join('') : `<div class="review-empty">${T().allGood}</div>`;
  };

  const fillStyle = (p, c) => `--c:${c};--w:${p}%${E.animated ? `;width:${p}%;animation:none` : ''}`;

  function cmpHtml() {
    const t = T(), p = E.prev, head = `<h2><i class="fa-solid fa-code-compare"></i> ${t.cmp}</h2>`;
    if (!p) return `<section class="panel">${head}<p class="cmp-note">${t.first}</p></section>`;
    const d = E.score - p.score, dp = E.pct - p.pct, dt = E.secs - p.secs;
    const cls = d > 0 ? 'up' : d < 0 ? 'down' : 'same', ic = d > 0 ? 'arrow-up' : d < 0 ? 'arrow-down' : 'equals';
    const h = v => Math.max(3, Math.round(v * .82));
    const colStyle = v => `--h:${h(v)}%${E.animated ? `;height:${h(v)}%;animation:none` : ''}`;
    const chips = SUBJ.map(s => {
      const a = E.subj[s], b = p.subj && p.subj[s];
      if (!a || !b || !a.n || !b.n) return '';
      const x = Math.round(a.c / a.n * 100) - Math.round(b.c / b.n * 100);
      return `<span class="sd ${x > 0 ? 'up' : x < 0 ? 'down' : ''}">${esc(sn(s))} <i class="fa-solid fa-${x > 0 ? 'arrow-up' : x < 0 ? 'arrow-down' : 'equals'}"></i> ${x > 0 ? '+' : ''}${x}%</span>`;
    }).join('');
    return `<section class="panel">${head}
      <div class="cmp-head"><span class="delta ${cls}"><i class="fa-solid fa-${ic}"></i> ${d > 0 ? '+' : ''}${d} / ${E.total}</span>
        <span class="cmp-note">${dp > 0 ? '+' : ''}${dp}% • ${t.time}: ${dt > 0 ? '+' : dt < 0 ? '-' : ''}${fmt(Math.abs(dt))}</span></div>
      <div class="chart" dir="ltr">
        <div class="bcol"><span class="val">${p.score}/${p.total}</span><span class="col prev" style="${colStyle(p.pct)}"></span></div>
        <div class="bcol"><span class="val">${E.score}/${E.total}</span><span class="col ${d === 0 ? 'cur' : 'cmp-' + cls}" style="${colStyle(E.pct)}"></span></div></div>
      <div class="chart-lbl" dir="ltr"><span>${t.prevL}</span><span>${t.nowL}</span></div>
      ${chips ? `<div class="sub-delta">${chips}</div>` : ''}</section>`;
  }

  function swHtml() {
    const t = T(), agg = {};
    E.hist.forEach(r => Object.entries(r.lessons || {}).forEach(([k, v]) => { const a = agg[k] || (agg[k] = { c: 0, n: 0 }); a.c += v.c; a.n += v.n; }));
    const list = Object.entries(agg).filter(([, v]) => v.n > 0).map(([k, v]) => {
      const [s, ln] = k.split(':'), l = DATA[s] && DATA[s].lessons[+ln];
      return l ? { s, l, c: v.c, n: v.n, p: v.c / v.n } : null;
    }).filter(Boolean);
    if (!list.length) return '';
    const best = [...list].sort((a, b) => b.p - a.p || b.n - a.n).slice(0, 3);
    const worst = list.filter(x => !best.includes(x)).sort((a, b) => a.p - b.p || b.n - a.n).slice(0, 3);
    const item = x => `<li class="sw-item"><span dir="auto">${esc(sn(x.s))} – ${esc(lt(x.l))}</span><b>${Math.round(x.p * 100)}% (${x.c}/${x.n})</b></li>`;
    return `<section class="panel"><h2><i class="fa-solid fa-scale-balanced"></i> ${t.sw}</h2><div class="sw-grid">
      <div class="sw-col good"><h3><i class="fa-solid fa-thumbs-up"></i> ${t.best}</h3><ol>${best.map(item).join('')}</ol></div>
      <div class="sw-col bad"><h3><i class="fa-solid fa-triangle-exclamation"></i> ${t.worst}</h3><ol>${worst.length ? worst.map(item).join('') : '<li class="sw-item">—</li>'}</ol></div></div>
      <p class="cmp-note" style="margin:12px 0 0">${t.swNote(E.hist.length)}</p></section>`;
  }

  function drawResult() {
    const t = T(), full = E.kind === 'full';
    const pills = `<div class="res-meta"><span class="meta-pill"><i class="fa-solid fa-clock"></i> ${t.timeUsed}: ${fmt(E.secs)}${E.auto ? ' • ' + t.autoTag : ''}</span>
      <span class="meta-pill"><i class="fa-solid fa-calendar"></i> ${esc(fdate(E.end))}</span>
      ${full ? '' : `<span class="meta-pill"><i class="fa-solid fa-medal"></i> ${t.bestScore}: ${Math.max(...E.hist.map(r => r.pct))}%</span><span class="meta-pill"><i class="fa-solid fa-repeat"></i> ${t.attempts}: ${E.hist.length}</span>`}</div>`;
    const hero = `<header class="res-hero">${ringHtml()}<p class="verdict">${t.verdict(E.pct)}</p>${pills}</header>`;
    if (!full) {
      const wrong = E.items.filter(x => !x.ok);
      show(`<div class="qwrap" style="max-width:860px;--accent:${COLOR[E.s]}">${hero}
        <div class="res-actions"><button class="btn gold big" data-x="retry"><i class="fa-solid fa-rotate-right"></i> ${t.retry}</button>
          <button class="btn big pdf-btn" data-x="pdfs">${AN().pdfSubject}</button>
          <button class="btn big" data-x="backsub"><i class="fa-solid fa-arrow-left flip"></i> ${t.backSub}</button></div>
        <section class="panel"><h2><i class="fa-solid fa-circle-xmark"></i> ${t.wrongList} (${wrong.length})</h2>
          ${wrong.length ? `<div class="wrong-list">${wrong.map(x => `<div class="wl"><div class="rv-lesson" dir="auto">${esc(lt(x.l))}</div>
            ${tu(x.q, x.l)}${ANN.slot(x.q.id)}<p dir="auto" data-ann-q="${esc(x.q.id)}">${esc(pick(x.q, 'question'))}</p><div class="ans">
            <span class="yours" dir="auto">❌ ${t.yours}: ${x.skip ? t.skipped : ansTxt(x, x.sel)}</span>
            <span class="right" dir="auto">✅ ${t.right}: ${ansTxt(x, x.right)}</span></div><div class="fc-row">${FC.btn(x.q.id)}${ANN.btn(x.q.id)}</div></div>`).join('')}</div>` : `<div class="review-empty">${t.allGood}</div>`}
        </section></div>`);
    } else {
      const rows = SUBJ.map(s => {
        const a = E.subj[s]; if (!a) return '';
        const p = Math.round(a.c / a.n * 100);
        return `<div class="brow"><span class="nm" dir="auto">${esc(sn(s))} (${a.c}/${a.n})</span><span class="track"><span class="fill" style="${fillStyle(p, COLOR[s])}"></span></span><span class="sv">${p}%</span></div>`;
      }).join('');
      show(`<div class="exam-wrap">${hero}
        <div class="res-actions">
          <button class="btn gold big" data-x="again"><i class="fa-solid fa-rotate-right"></i> ${t.again}</button>
          <button class="btn big pdf-btn" data-x="pdf">${AN().pdfUnit}</button>
          <button class="btn big" data-x="home"><i class="fa-solid fa-house"></i> ${t.home}</button></div>
        <section class="panel"><h2><i class="fa-solid fa-chart-simple"></i> ${t.bySubject}</h2>${rows}</section>
        ${cmpHtml()}${swHtml()}
        <section class="panel"><h2><i class="fa-solid fa-list-check"></i> ${t.review}</h2>
          <div class="filters"><button class="fbtn${E.filter === 'wrong' ? ' active' : ''}" data-x="f-wrong">${t.showWrong}</button>
            <button class="fbtn${E.filter === 'all' ? ' active' : ''}" data-x="f-all">${t.showAll}</button></div>
          <div class="review" id="rvlist">${rvList()}</div></section>
        <div class="res-actions"><button class="btn gold big" data-x="again"><i class="fa-solid fa-rotate-right"></i> ${t.again}</button>
          <button class="btn big" data-x="home"><i class="fa-solid fa-house"></i> ${t.home}</button></div></div>`);
    }
    if (!E.animated) { E.animated = true; countUp(); }
  }

  // ---- Events ----
  host.addEventListener('click', e => {
    if (!E || !E.view) return;
    const o = e.target.closest('[data-o]'), p = e.target.closest('[data-p]'), x = e.target.closest('[data-x]');
    if (o) { if (!E.done) choose(+o.dataset.o); return; }
    if (p) { if (!E.done) { E.i = +p.dataset.p; drawExam(); top(); } return; }
    if (!x) return;
    switch (x.dataset.x) {
      case 'prev': if (!E.done && E.i > 0) { E.i--; drawExam(); top(); } break;
      case 'next': if (!E.done && E.i < E.qs.length - 1) { E.i++; drawExam(); top(); } break;
      case 'submit': if (!E.done) trySubmit(); break;
      case 'pal': E.palHide = !E.palHide; drawExam(); break;
      case 'f-wrong': case 'f-all':
        E.filter = x.dataset.x === 'f-wrong' ? 'wrong' : 'all';
        $('#rvlist').innerHTML = rvList();
        host.querySelectorAll('.fbtn').forEach(b => b.classList.toggle('active', b.dataset.x === x.dataset.x));
        break;
      case 'pdf': case 'pdfs': PDF.exam(); break;
      case 'again': if (E.custom) openCustomExam(); else openFullExam(); break;
      case 'retry': startExam('subject', E.s); break;
      case 'backsub': go(E.s); break;
      case 'home': go('home'); break;
    }
  });

  // Ask before leaving an exam in progress (brand / home / subject links).
  document.addEventListener('click', e => {
    if (!(E && E.view && !E.done)) return;
    const g = e.target.closest('[data-go]');
    if (!g) return;
    const v = g.dataset.go;
    if ((v === 'home' || DATA[v] || P4VIEWS.includes(v)) && !confirm(T().leave)) { e.preventDefault(); e.stopPropagation(); }
  }, true);

  window.addEventListener('beforeunload', e => {
    if (E && E.view && !E.done && E.kind === 'full') { e.preventDefault(); e.returnValue = ''; }
  });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) tick(); });

  window.addEventListener('navigate', e => {
    const v = e.detail.view;
    if (v === 'full-exam') { openFullExam(); e.detail.handled = true; return; }
    if (v === 'home' || DATA[v]) clearExam();
  });
  window.addEventListener('langchange', () => {
    if (M) closeModal();
    if (E && E.view) { const y = window.scrollY; E.done ? drawResult() : drawExam(); window.scrollTo(0, y); }
  });

  /* =====================================================================
     PHASE 4 – Spaced repetition (Review) + Flashcards (cross-subject)
     Storage keys: dsu_sr_items, dsu_sr_mastered, dsu_sr_interval,
                   dsu_sr_filter, dsu_flashcards
     ===================================================================== */
  const P4VIEWS = ['review', 'wrong', 'flashcards'];
  const HOUR = 3600 * 1000;
  const P = { view: null, rev: null, sum: null, fc: { filter: new Set(), order: null, i: 0, flipped: false } };

  const L = () => P4[lang];

  const rdo = k => { try { const v = JSON.parse(localStorage.getItem(k)); return v && typeof v === 'object' && !Array.isArray(v) ? v : {}; } catch (e) { return {}; } };

  // question id -> { q, l, s, ln } (ids are unique across the four subjects)
  const QMAP = {};
  let qmapReady = false;
  const qget = id => {
    if (!qmapReady) { SUBJ.forEach(s => pool(s).forEach(it => { QMAP[it.q.id] = it; })); qmapReady = true; }
    return QMAP[id] || null;
  };

  // ---- Spaced repetition store ----
  const SR = (() => {
    const K = { items: 'dsu_sr_items', mast: 'dsu_sr_mastered', int: 'dsu_sr_interval', flt: 'dsu_sr_filter' };
    const items = rdo(K.items), mast = rdo(K.mast);
    const save = () => { wr(K.items, items); wr(K.mast, mast); };

    const getInterval = () => { try { const v = +localStorage.getItem(K.int); return [24, 48, 72].includes(v) ? v : 48; } catch (e) { return 48; } };
    const setIntervalH = h => { try { localStorage.setItem(K.int, String(h)); } catch (e) {} };
    const getFilter = () => {
      try { const v = JSON.parse(localStorage.getItem(K.flt)); if (Array.isArray(v)) return v.filter(s => SUBJ.includes(s)); } catch (e) {}
      return [...SUBJ];
    };
    const setFilter = f => wr(K.flt, f);

    // A wrong answer anywhere (practice or exam) lands here. Correct answers outside review change nothing.
    function record(id, ok) {
      if (ok) return false;
      const it = qget(id);
      if (!it) return false;
      const now = Date.now(), c = items[id];
      if (c) { c.wrong = (c.wrong || 0) + 1; c.last = now; c.streak = 0; }
      else items[id] = { id, s: it.s, ln: it.ln, lid: it.l.id, wrong: 1, last: now, streak: 0, added: now };
      delete mast[id];
      save(); refreshBadges();
      return true;
    }

    // An answer given during a review session: 2 correct in a row => mastered and removed.
    function answer(id, ok) {
      const c = items[id];
      if (!c) return { state: 'none', streak: 0 };
      c.last = Date.now();
      let state;
      if (ok) {
        c.streak = (c.streak || 0) + 1;
        if (c.streak >= 2) { delete items[id]; mast[id] = Date.now(); state = 'mastered'; } else state = 'progress';
      } else { c.streak = 0; c.wrong = (c.wrong || 0) + 1; state = 'reset'; }
      const streak = ok ? (state === 'mastered' ? 2 : c.streak) : 0;
      save(); refreshBadges();
      return { state, streak };
    }

    function remove(id) { if (items[id]) { delete items[id]; save(); refreshBadges(); return true; } return false; }
    const get = id => items[id] || null;

    function list(f) {
      const now = Date.now(), h = getInterval() * HOUR;
      return Object.values(items).map(c => {
        const it = qget(c.id);
        if (!it) return null;
        const at = (c.last || 0) + h;
        return { c, it, at, due: at <= now };
      }).filter(x => x && (!f || f.includes(x.c.s))).sort((a, b) => a.at - b.at);
    }
    const dueCount = () => list(null).filter(x => x.due).length;
    function stats(f) {
      const l = list(f);
      return { due: l.filter(x => x.due).length, total: l.length, mast: Object.keys(mast).filter(id => { const it = qget(id); return it && f.includes(it.s); }).length };
    }
    return { record, answer, remove, get, list, stats, dueCount, getInterval, setInterval: setIntervalH, getFilter, setFilter };
  })();

  // ---- Flashcard deck store ----
  const FC = (() => {
    const K = 'dsu_flashcards';
    let deck = rd(K).filter(c => c && c.id);
    const save = () => wr(K, deck);
    const has = id => deck.some(c => c.id === id);
    function add(id) {
      const it = qget(id);
      if (!it || has(id)) return false;
      deck.push({ id, s: it.s, ln: it.ln, t: Date.now() });
      save(); return true;
    }
    function remove(id) {
      const n = deck.length;
      deck = deck.filter(c => c.id !== id);
      if (deck.length === n) return false;
      save(); return true;
    }
    const list = () => deck.filter(c => qget(c.id));
    const btn = (id, sm) => {
      const on = has(id), t = L();
      return `<button class="fc-btn${on ? ' in' : ''}${sm ? ' sm' : ''}" data-fcb="${esc(id)}" aria-pressed="${on}"><i class="fa-${on ? 'solid fa-check' : 'regular fa-clone'}"></i><span>${on ? t.fcIn : t.fcAdd}</span></button>`;
    };
    return { add, remove, has, list, btn };
  })();

  // Any [data-fcb] button toggles its question in the deck (works in every view).
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-fcb]');
    if (!b) return;
    e.preventDefault();
    const id = b.dataset.fcb, t = L();
    if (FC.has(id)) { FC.remove(id); toast(t.fcRemoved); } else if (FC.add(id)) toast(t.fcAdded);
    $$('[data-fcb]').forEach(x => { if (x.dataset.fcb === id) x.outerHTML = FC.btn(id, x.classList.contains('sm')); });
  });

  // ---- Badges (navbar + home banner) ----
  function refreshBadges() {
    const n = SR.dueCount(), b = $('#due-badge'), bn = $('#due-banner'), tx = $('#due-text');
    if (b) { b.hidden = !n; b.textContent = n > 99 ? '99+' : String(n); }
    if (bn) { bn.hidden = !n; if (tx) tx.textContent = L().banner(n); }
  }

  // ---- Shared bits ----
  const dueIn = ms => {
    const t = L(), m = Math.max(1, Math.ceil(ms / 60000));
    if (m < 60) return t.dueIn(m, t.units.m);
    const h = Math.ceil(m / 60);
    return h < 48 ? t.dueIn(h, t.units.h) : t.dueIn(Math.ceil(h / 24), t.units.d);
  };
  const dots = n => `<span class="dots" role="img" aria-label="${L().streakT}: ${n}/2"><i class="${n >= 1 ? 'on' : ''}"></i><i class="${n >= 2 ? 'on' : ''}"></i></span>`;
  const rightOf = q => q.correctIndices || [q.correctIndex];
  const tagHtml = s => `<span class="subj-tag" style="--c:${COLOR[s]}"><i class="fa-solid fa-circle"></i> ${esc(sn(s))}</span>`;
  const redraw = (draw, focusSel) => {
    const y = window.scrollY; draw(); window.scrollTo(0, y);
    if (focusSel) { const el = $(focusSel); if (el) el.focus(); }
  };

  function whyHtml(q, ok) {
    const t = T(), right = rightOf(q), ex = pick(q, 'explanation');
    const wrs = (q.wrongExplanations || []).map((w, k) => w && !right.includes(k) ? `<li><b>${letter(k)}.</b> <span dir="auto">${esc(w)}</span></li>` : '').join('');
    return `${ex ? `<section class="why"><h3>${t.why}</h3><p dir="auto">${esc(ex)}</p></section>` : ''}
      ${!ok && wrs ? `<section class="why"><h3>${t.whyNo}</h3><ul>${wrs}</ul></section>` : ''}
      ${q.pageNumber != null ? `<p class="pg"><i class="fa-solid fa-file-lines"></i> ${t.page} ${esc(q.pageNumber)}</p>` : ''}
      ${q.lessonQuote ? `<blockquote class="quote" dir="auto">${esc(q.lessonQuote)}</blockquote>` : ''}`;
  }

  // =============== Review dashboard ===============
  function rowHtml(x, now) {
    const t = L(), c = x.c, it = x.it;
    return `<article class="srrow${x.due ? ' is-due' : ''}" style="--c:${COLOR[c.s]}">
      <div class="srrow-top">${tagHtml(c.s)}<span class="srrow-lesson" dir="auto">${esc(lt(it.l))}</span></div>
      ${tu(it.q, it.l)}${ANN.slot(c.id)}<p class="srrow-q" dir="auto" data-ann-q="${esc(c.id)}">${esc(pick(it.q, 'question'))}</p>
      <div class="srrow-foot">
        <div class="srrow-meta">
          ${x.due ? `<span class="badge due"><i class="fa-solid fa-bolt"></i> ${t.dueNow}</span>` : `<span class="badge wait"><i class="fa-regular fa-clock"></i> ${dueIn(x.at - now)}</span>`}
          <span class="badge cnt"><i class="fa-solid fa-xmark"></i> ${t.wrongN(c.wrong || 1)}</span>
          <span>${t.last}: ${esc(fdate(c.last))}</span>${dots(c.streak || 0)}
        </div>
        <div class="srrow-btns">${FC.btn(c.id, true)}${ANN.btn(c.id, true)}<button class="icon-btn" data-sr="rm" data-id="${esc(c.id)}"><i class="fa-solid fa-trash"></i> ${t.rm}</button></div>
      </div></article>`;
  }

  function drawReview() {
    const t = L(), f = SR.getFilter(), h = SR.getInterval(), now = Date.now();
    const all = SR.list(f), due = all.filter(x => x.due), rest = all.filter(x => !x.due), st = SR.stats(f);
    const perSubj = s => SR.list([s]).length;
    const checks = SUBJ.map(s => `<label class="scheck" style="--c:${COLOR[s]}"><input type="checkbox" data-sf="${s}"${f.includes(s) ? ' checked' : ''}>
      <span><span class="tick"><i class="fa-solid fa-check"></i></span>${esc(sn(s))} <small>(${perSubj(s)})</small></span></label>`).join('');
    const seg = [[24, t.i24], [48, t.i48], [72, t.i72]].map(([v, lab]) =>
      `<label class="seg-opt"><input type="radio" name="srint" data-si="${v}"${h === v ? ' checked' : ''}><span>${lab}</span></label>`).join('');
    const anyWrong = Object.keys(SR.list(null)).length > 0;
    show(`<div class="sr-wrap">
      <header class="sr-head"><h1>🔁 ${t.title}</h1><p>${t.sub}</p></header>
      <div class="sr-stats">
        <div class="stat due"><i class="fa-solid fa-bell"></i><b>${st.due}</b><span>${t.statDue}</span></div>
        <div class="stat total"><i class="fa-solid fa-circle-xmark"></i><b>${st.total}</b><span>${t.statTotal}</span></div>
        <div class="stat mastered"><i class="fa-solid fa-trophy"></i><b>${st.mast}</b><span>${t.statMast}</span></div>
      </div>
      <section class="panel sr-controls">
        <div><h3 class="ctl-title"><i class="fa-solid fa-filter"></i> ${t.subjects}</h3><div class="scheck-row">${checks}</div></div>
        <div><h3 class="ctl-title"><i class="fa-solid fa-hourglass-half"></i> ${t.interval}</h3><div class="seg" role="radiogroup">${seg}</div><p class="ctl-note">${t.intNote(h)}</p></div>
      </section>
      <div class="sr-actions">
        <button class="btn gold big" data-sr="start-due"${due.length ? '' : ' disabled'}><i class="fa-solid fa-play"></i> ${t.startDue} (${due.length})</button>
        <button class="btn big" data-sr="start-all"${all.length ? '' : ' disabled'}><i class="fa-solid fa-rotate"></i> ${t.startAll}</button>
        <button class="btn big pdf-btn" data-sr="pdf"${all.length ? '' : ' disabled'}>${AN().pdfMistakes}</button>
        <button class="btn big" data-go="home"><i class="fa-solid fa-house"></i> ${t.home}</button>
      </div>
      <section class="sr-section" id="sr-today"><h2><i class="fa-solid fa-bolt"></i> ${t.today} <small>(${due.length})</small></h2>
        ${due.length ? `<div class="sr-list">${due.map(x => rowHtml(x, now)).join('')}</div>`
          : `<div class="empty-state ok"><i class="fa-solid fa-circle-check"></i>${all.length ? t.todayEmpty : (anyWrong ? t.noneFilter : t.none)}</div>`}
      </section>
      ${rest.length ? `<section class="sr-section" id="sr-all"><h2><i class="fa-solid fa-list"></i> ${t.others} <small>(${rest.length})</small></h2>
        <div class="sr-list">${rest.map(x => rowHtml(x, now)).join('')}</div></section>` : '<span id="sr-all"></span>'}
    </div>`);
  }

  // =============== Review session ===============
  function startSession(mode) {
    const f = SR.getFilter(), l = SR.list(f), src = mode === 'due' ? l.filter(x => x.due) : l;
    if (!src.length) return;
    P.rev = { ids: shuffle(src.map(x => x.c.id)), i: 0, sel: [], checked: false, ok: false, out: null, res: [] };
    P.view = 'session'; drawSession(); top();
  }

  function drawSession() {
    const t = L(), tx = T(), r = P.rev, n = r.ids.length, id = r.ids[r.i], it = qget(id);
    if (!it) { r.i++; return r.i >= n ? endSession() : drawSession(); }
    const q = it.q, right = rightOf(q), cur = SR.get(id), streak = r.checked && r.out ? r.out.streak : (cur ? cur.streak || 0 : 0);
    const last = r.i === n - 1;
    const opts = optsOf(q).map((o, k) => {
      const isR = right.includes(k), on = r.sel.includes(k);
      const cls = r.checked ? (isR ? 'ok' : on ? 'no' : '') : (on ? 'sel' : '');
      const em = r.checked ? (isR ? (on ? '✅' : '⚠️') : on ? '❌' : '') : '';
      return `<button class="opt ${cls}" data-ro="${k}"${r.checked ? ' disabled' : ''} aria-pressed="${on}"><b>${letter(k)}</b><span dir="auto">${esc(o)}</span><em>${em}</em></button>`;
    }).join('');
    let fb = '';
    if (r.checked) {
      const s = r.out.state;
      fb = r.ok ? `<div class="fb good">${s === 'mastered' ? '🏆 ' + t.fbMastered : s === 'progress' ? '✅ ' + t.fbOne : '✅ ' + t.fbRight}</div>` : `<div class="fb bad">❌ ${t.fbWrong}</div>`;
    }
    show(`<div class="qwrap" style="--accent:${COLOR[it.s]}">
      <div class="qtop"><span>🔁 ${t.title}</span><span>${tx.q} ${r.i + 1} / ${n}</span></div>
      <div class="bar"><i style="width:${(r.i + (r.checked ? 1 : 0)) / n * 100}%"></i></div>
      <div class="sr-sess-tags">${tagHtml(it.s)}<span class="srrow-lesson" dir="auto">${esc(lt(it.l))}</span><span class="streak-info">${t.streakT}: ${dots(streak)}</span></div>
      ${tu(q, it.l)}${ANN.slot(id)}<div class="qbox" dir="auto" data-ann-q="${esc(id)}">${esc(pick(q, 'question'))}</div>
      ${q.correctIndices ? `<p class="hint">${tx.multi}</p>` : ''}
      <div class="opts">${opts}</div>
      ${fb}${r.checked ? whyHtml(q, r.ok) : ''}
      <div class="fc-row">${FC.btn(id)}${ANN.btn(id)}</div>
      <div class="qnav"><button class="btn" data-sr="quit"><i class="fa-solid fa-xmark"></i> ${t.quit}</button>
        ${r.checked ? `<button class="btn gold" data-sr="next">${last ? t.finishRev : t.next} <i class="fa-solid fa-chevron-right flip"></i></button>`
          : `<button class="btn gold" data-sr="check"${r.sel.length ? '' : ' disabled'}><i class="fa-solid fa-check"></i> ${t.check}</button>`}</div></div>`);
  }

  function endSession() {
    P.sum = P.rev.res; P.rev = null; P.view = 'summary'; drawSummary(); top();
  }

  function drawSummary() {
    const t = L(), res = P.sum || [], ok = res.filter(x => x.ok).length, m = res.filter(x => x.state === 'mastered').length;
    const dueLeft = SR.list(SR.getFilter()).filter(x => x.due).length;
    show(`<div class="qwrap" style="max-width:760px">
      <header class="sr-head"><h1>🏁 ${t.sumTitle}</h1></header>
      <div class="sr-sum">
        <div class="stat mastered"><i class="fa-solid fa-check"></i><b>${ok}</b><span>${t.sumOk}</span></div>
        <div class="stat total"><i class="fa-solid fa-xmark"></i><b>${res.length - ok}</b><span>${t.sumNo}</span></div>
        <div class="stat due"><i class="fa-solid fa-trophy"></i><b>${m}</b><span>${t.sumMast}</span></div>
      </div>
      <section class="panel"><ul class="sr-list-mini">${res.map(x => { const it = qget(x.id); return it ? `<li class="${x.ok ? 'ok' : 'no'}" dir="auto">${x.ok ? '✅' : '❌'} ${esc(pick(it.q, 'question'))}</li>` : ''; }).join('')}</ul></section>
      <div class="res-actions">
        ${dueLeft ? `<button class="btn gold big" data-sr="start-due"><i class="fa-solid fa-rotate-right"></i> ${t.more} (${dueLeft})</button>` : ''}
        <button class="btn big" data-sr="dash"><i class="fa-solid fa-arrows-rotate"></i> ${t.dash}</button>
        <button class="btn big" data-go="home"><i class="fa-solid fa-house"></i> ${t.home}</button></div></div>`);
  }

  function checkAnswer() {
    const r = P.rev, id = r.ids[r.i], it = qget(id);
    if (!it || !r.sel.length || r.checked) return;
    const right = rightOf(it.q);
    r.ok = r.sel.length === right.length && r.sel.every(x => right.includes(x));
    r.out = SR.answer(id, r.ok);
    STAT.add(it.s, 1, r.ok ? 1 : 0);                 // Phase 7: lifetime statistics
    r.checked = true;
    r.res.push({ id, ok: r.ok, state: r.out.state });
    if (r.out.state === 'mastered') toast(L().mastToast);
    redraw(drawSession);
  }

  // =============== Flashcards ===============
  function fcCards() {
    const f = P.fc;
    let d = FC.list();
    if (f.filter.size) d = d.filter(c => f.filter.has(c.s));
    if (f.order) {
      const pos = new Map(f.order.map((id, k) => [id, k]));
      d = [...d].sort((a, b) => (pos.has(a.id) ? pos.get(a.id) : 1e9) - (pos.has(b.id) ? pos.get(b.id) : 1e9));
    }
    return d.map(c => ({ c, it: qget(c.id) })).filter(x => x.it);
  }

  function drawFlash() {
    const t = L(), f = P.fc, deck = FC.list(), cards = fcCards(), n = cards.length;
    if (f.i >= n) f.i = Math.max(0, n - 1);
    const cnt = s => deck.filter(c => c.s === s).length;
    const filters = `<div class="fc-filters"><button class="fbtn${f.filter.size ? '' : ' active'}" data-ff="all">${t.fcAll} <small>(${deck.length})</small></button>
      ${SUBJ.map(s => `<button class="fbtn${f.filter.has(s) ? ' active' : ''}" style="--c:${COLOR[s]}" data-ff="${s}"><i class="fa-solid fa-circle"></i> ${esc(sn(s))} <small>(${cnt(s)})</small></button>`).join('')}</div>`;
    const head = `<div class="fc-top"><h1>${t.fcTitle}</h1><span class="fc-count">${t.fcDeck(deck.length)}</span></div>${filters}`;
    if (!n) {
      show(`<div class="fc-wrap">${head}<div class="empty-state"><i class="fa-regular fa-clone"></i>${deck.length ? t.fcEmptyF : t.fcEmpty}</div>
        <div class="fc-foot" style="margin-top:18px"><button class="btn" data-go="home"><i class="fa-solid fa-house"></i> ${t.home}</button></div></div>`);
      return;
    }
    const { c, it } = cards[f.i], q = it.q, right = rightOf(q), tx = T(), fl = f.flipped;
    const optsList = optsOf(q).map((o, k) => `<li><b>${letter(k)}.</b><span dir="auto">${esc(o)}</span></li>`).join('');
    const ans = right.map(k => `<li><b>${letter(k)}</b><span dir="auto">${esc(optsOf(q)[k] ?? '')}</span></li>`).join('');
    const ex = pick(q, 'explanation');
    show(`<div class="fc-wrap">${head}
      <p class="fc-count" style="text-align:center;margin:0 0 10px">${f.i + 1} / ${n}</p>
      ${ANN.slot(c.id)}
      <div class="flip-scene"><div class="flip-card${fl ? ' flipped' : ''}" id="fc-card" data-f="flip" role="button" tabindex="0" aria-pressed="${fl}" aria-label="${t.fcFlip}" style="--c:${COLOR[c.s]}">
        <div class="face front"${fl ? ' inert aria-hidden="true"' : ''}>
          <div class="face-top">${tagHtml(c.s)}<span class="rv-lesson" dir="auto">${esc(lt(it.l))}</span></div>
          ${tu(q, it.l)}<p class="face-q" dir="auto" data-ann-q="${esc(c.id)}">${esc(pick(q, 'question'))}</p>
          ${optsList ? `<ul class="fc-opts">${optsList}</ul>` : ''}
          <p class="face-hint"><i class="fa-solid fa-hand-pointer"></i>${t.fcTap}</p>
        </div>
        <div class="face back"${fl ? '' : ' inert aria-hidden="true"'}>
          <div class="face-top">${tagHtml(c.s)}<span class="rv-lesson" dir="auto">${t.fcAns}</span></div>
          <ul class="fc-ans">${ans}</ul>
          ${ex ? `<section class="why"><h3>${tx.why}</h3><p dir="auto">${esc(ex)}</p></section>` : ''}
          ${q.pageNumber != null ? `<p class="pgline"><i class="fa-solid fa-file-lines"></i> ${tx.page} ${esc(q.pageNumber)}</p>` : ''}
          ${q.lessonQuote ? `<blockquote class="quote" dir="auto">${esc(q.lessonQuote)}</blockquote>` : ''}
        </div></div></div>
      <div class="fc-controls">
        <button class="btn" data-f="prev"${n > 1 ? '' : ' disabled'}><i class="fa-solid fa-chevron-left flip"></i> ${t.fcPrev}</button>
        <button class="btn gold" data-f="flip"><i class="fa-solid fa-rotate"></i> ${t.fcFlip}</button>
        <button class="btn" data-f="next"${n > 1 ? '' : ' disabled'}>${t.fcNext} <i class="fa-solid fa-chevron-right flip"></i></button>
        <button class="btn" data-f="shuffle"${n > 1 ? '' : ' disabled'}><i class="fa-solid fa-shuffle"></i> ${t.fcShuffle}</button>
      </div>
      <div class="fc-foot">${ANN.btn(c.id)}<button class="btn danger sm" data-f="rm"><i class="fa-solid fa-trash"></i> ${t.fcRm}</button>
        <button class="btn sm" data-go="home"><i class="fa-solid fa-house"></i> ${t.home}</button></div>
      <p class="fc-keys">${t.fcKeys}</p></div>`);
  }

  function setFlip(v) {
    P.fc.flipped = v;
    const c = $('#fc-card');
    if (!c) return;
    c.classList.toggle('flipped', v);
    c.setAttribute('aria-pressed', String(v));
    const fr = $('.face.front', c), bk = $('.face.back', c);
    if (fr) { fr.inert = v; fr.setAttribute('aria-hidden', String(v)); }
    if (bk) { bk.inert = !v; bk.setAttribute('aria-hidden', String(!v)); }
  }
  function fcMove(d) {
    const n = fcCards().length;
    if (n < 2) return;
    P.fc.i = (P.fc.i + d + n) % n; P.fc.flipped = false; drawFlash();
  }
  function fcAct(a) {
    const f = P.fc;
    if (a === 'flip') setFlip(!f.flipped);
    else if (a === 'next') fcMove(1);
    else if (a === 'prev') fcMove(-1);
    else if (a === 'shuffle') { f.order = shuffle(fcCards().map(x => x.c.id)); f.i = 0; f.flipped = false; drawFlash(); }
    else if (a === 'rm') {
      const cur = fcCards()[f.i];
      if (!cur) return;
      FC.remove(cur.c.id); f.flipped = false; toast(L().fcRemoved); redraw(drawFlash);
    }
  }

  // =============== Events ===============
  host.addEventListener('click', e => {
    if (!P.view) return;
    const ro = e.target.closest('[data-ro]'), sr = e.target.closest('[data-sr]'), fa = e.target.closest('[data-f]'), ff = e.target.closest('[data-ff]');
    if (ro && P.view === 'session') {
      const r = P.rev; if (r.checked) return;
      const k = +ro.dataset.ro, q = qget(r.ids[r.i]).q;
      r.sel = q.correctIndices ? (r.sel.includes(k) ? r.sel.filter(x => x !== k) : [...r.sel, k]) : (r.sel.includes(k) ? [] : [k]);
      redraw(drawSession); return;
    }
    if (ff && P.view === 'flashcards') {
      const v = ff.dataset.ff, s = P.fc.filter;
      if (v === 'all') s.clear(); else if (s.has(v)) s.delete(v); else s.add(v);
      P.fc.i = 0; P.fc.flipped = false; redraw(drawFlash); return;
    }
    if (fa && P.view === 'flashcards') { fcAct(fa.dataset.f); return; }
    if (!sr) return;
    switch (sr.dataset.sr) {
      case 'start-due': startSession('due'); break;
      case 'start-all': startSession('all'); break;
      case 'pdf': PDF.mistakes(); break;
      case 'check': checkAnswer(); break;
      case 'next': { const r = P.rev; r.i++; if (r.i >= r.ids.length) endSession(); else { r.sel = []; r.checked = false; r.out = null; drawSession(); top(); } break; }
      case 'quit': case 'dash': P.rev = null; P.view = 'review'; drawReview(); top(); break;
      case 'rm': if (confirm(L().rmAsk)) { SR.remove(sr.dataset.id); toast(L().rmToast); redraw(drawReview); } break;
    }
  });
  host.addEventListener('change', e => {
    if (P.view !== 'review') return;
    const sf = e.target.closest('[data-sf]'), si = e.target.closest('[data-si]');
    if (sf) {
      SR.setFilter($$('[data-sf]', host).filter(x => x.checked).map(x => x.dataset.sf));
      redraw(drawReview, `[data-sf="${sf.dataset.sf}"]`);
    } else if (si) {
      SR.setInterval(+si.dataset.si); refreshBadges();
      redraw(drawReview, `[data-si="${si.dataset.si}"]`);
    }
  });
  document.addEventListener('keydown', e => {
    if (P.view !== 'flashcards' || M || e.ctrlKey || e.metaKey || e.altKey) return;
    if (/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
    const rtl = document.documentElement.dir === 'rtl';
    if (e.key === 'ArrowRight') { e.preventDefault(); fcAct(rtl ? 'prev' : 'next'); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); fcAct(rtl ? 'next' : 'prev'); }
    else if ((e.key === ' ' || e.key === 'Enter') && !e.target.closest('button,a')) { e.preventDefault(); fcAct('flip'); }
  });

  window.addEventListener('navigate', e => {
    const v = e.detail.view;
    if (v === 'review' || v === 'wrong') {
      clearExam(); P.rev = null; P.view = 'review'; drawReview();
      if (v === 'wrong') { const el = $('#sr-all') || $('#sr-today'); if (el && el.scrollIntoView) el.scrollIntoView({ block: 'start' }); } else top();
      e.detail.handled = true;
    } else if (v === 'flashcards') {
      clearExam(); P.rev = null; P.view = 'flashcards'; P.fc.flipped = false; P.fc.i = 0; drawFlash(); top();
      e.detail.handled = true;
    } else if (v === 'full-exam') {
      /* the exam modal opens over the current page; startExam() clears P.view */
    } else {
      const fromP4 = !!P.view;
      P.view = null; P.rev = null;
      if (v === 'home' && fromP4) { host.hidden = true; host.innerHTML = ''; home.hidden = false; top(); e.detail.handled = true; }
    }
    refreshBadges();
  });
  window.addEventListener('langchange', () => {
    refreshBadges();
    if (!P.view) return;
    const y = window.scrollY;
    if (P.view === 'review') drawReview();
    else if (P.view === 'session') drawSession();
    else if (P.view === 'summary') drawSummary();
    else if (P.view === 'flashcards') drawFlash();
    window.scrollTo(0, y);
  });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) refreshBadges(); });
  setInterval(refreshBadges, 60000);
  const openReview = () => go('review'), openFlashcards = () => go('flashcards');

  /* =====================================================================
     PHASE 5 – Highlight & Annotate  +  PDF export (3 report types)
     Storage key: dsu_annotations -> { [questionId]: { hl:[{s,e,c}], len, note, draw, t } }
       hl   = highlighted character ranges of the question text (c: y | g | b)
       len  = length of the question text the ranges were made on (guards against language switches)
       draw = PNG data-URL of the freehand sketch
     Views only need three things to get annotations:
       ANN.slot(id)  (empty container ABOVE the question)
       data-ann-q="id" on the element that shows the question text
       ANN.btn(id) / ANN.row(id)  (the "Edit & Annotate" button, UNDER the question)
     A MutationObserver wires them up automatically, so the Phase 2 practice quiz can use the same three hooks.
     ===================================================================== */
  const SUBJ_EN = { anatomy: 'Anatomy', histology: 'Histology', physiology: 'Physiology', biochemistry: 'Biochemistry' };

  const AN = () => AN5[lang];

  // =============== Annotation store + editor ===============
  const ANN = (() => {
    const K = 'dsu_annotations';
    const store = rdo(K);
    const PEN = ['#FFD700', '#ffffff', '#FF4757', '#2ED3B7', '#50AAFF'];
    const S = { id: null, draft: null, tool: 'y', color: PEN[0], size: 3, ptype: 'mouse' };
    const HLC = ['y', 'g', 'b'];
    const IMG = /^data:image\/png;base64,[A-Za-z0-9+/=]+$/;

    const get = id => store[id] || null;
    const img = a => (a && typeof a.draw === 'string' && IMG.test(a.draw)) ? a.draw : '';
    const has = id => { const a = store[id]; return !!(a && ((a.hl && a.hl.length) || a.note || img(a))); };
    const persist = () => { try { localStorage.setItem(K, JSON.stringify(store)); return true; } catch (e) { return false; } };
    const qtext = id => { const it = qget(id); return it ? String(pick(it.q, 'question') || '') : ''; };

    // Text -> HTML with <mark> for the saved ranges (only when the ranges belong to this exact text).
    const markup = (text, a) => {
      if (!a || !a.hl || !a.hl.length || a.len !== text.length) return esc(text);
      let out = '', p = 0;
      [...a.hl].sort((x, y) => x.s - y.s).forEach(r => {
        if (!HLC.includes(r.c) || r.s < p || r.e > text.length || r.e <= r.s) return;
        out += esc(text.slice(p, r.s)) + `<mark class="hl hl-${r.c}">${esc(text.slice(r.s, r.e))}</mark>`;
        p = r.e;
      });
      return out + esc(text.slice(p));
    };
    const toRuns = arr => {
      const out = []; let i = 0;
      while (i < arr.length) {
        const c = arr[i]; if (!c) { i++; continue; }
        let j = i; while (j < arr.length && arr[j] === c) j++;
        out.push({ s: i, e: j, c }); i = j;
      }
      return out;
    };
    // Paint (or erase when c === null) a character range; overlaps are resolved per character.
    const paint = (d, s, e, c) => {
      const arr = Array(d.len).fill(null);
      d.hl.forEach(r => { for (let i = r.s; i < Math.min(r.e, d.len); i++) arr[i] = r.c; });
      for (let i = Math.max(0, s); i < Math.min(e, d.len); i++) arr[i] = c;
      d.hl = toRuns(arr);
    };

    // ----- HTML pieces -----
    const btn = (id, sm) => `<button type="button" class="ann-btn${sm ? ' sm' : ''}${S.id === id ? ' open' : ''}" data-ann-btn="${esc(id)}" aria-expanded="${S.id === id}">${AN().btn}${has(id) ? '<span class="dot" aria-hidden="true"></span>' : ''}</button>`;
    const row = id => `<div class="ann-row">${btn(id)}</div>`;
    const slot = id => `<div class="ann-slot" data-ann-slot="${esc(id)}"></div>`;

    function editorHtml(id) {
      const t = AN(), d = S.draft, text = qtext(id);
      const names = { y: t.cY, g: t.cG, b: t.cB }, cols = { y: '#FFEB3B', g: '#4CD964', b: '#50AAFF' };
      const hl = HLC.map(k => `<button type="button" class="sw hl${S.tool === k ? ' on' : ''}" style="--c:${cols[k]}" data-an="tool" data-v="${k}" aria-pressed="${S.tool === k}"><i class="fa-solid fa-highlighter"></i>${names[k]}</button>`).join('');
      const pens = PEN.map(c => `<button type="button" class="sw${S.color === c ? ' on' : ''}" style="--c:${c}" data-an="pen" data-v="${c}" aria-label="${t.pen} ${c}" aria-pressed="${S.color === c}"></button>`).join('');
      return `<div class="ann-editor" data-ann-ed="${esc(id)}">
        <h3 class="ann-title"><i class="fa-solid fa-pen-ruler"></i> ${t.edTitle}</h3>
        <div class="ann-sec">
          <p class="ann-lbl"><i class="fa-solid fa-highlighter"></i> ${t.hlLbl}</p>
          <div class="ann-tools">${hl}
            <button type="button" class="ann-tool-btn${S.tool === 'erase' ? ' on' : ''}" data-an="tool" data-v="erase" aria-pressed="${S.tool === 'erase'}"><i class="fa-solid fa-eraser"></i> ${t.erase}</button>
            <button type="button" class="ann-tool-btn warn" data-an="hl-clear"><i class="fa-solid fa-trash"></i> ${t.clearHl}</button></div>
          <div class="ann-text" data-ann-text dir="auto">${markup(text, d)}</div>
          <p class="ann-hint">${t.hlHint}</p>
        </div>
        <div class="ann-sec">
          <p class="ann-lbl"><i class="fa-solid fa-pencil"></i> ${t.drawLbl}</p>
          <div class="ann-tools">${pens}
            <label class="ann-range">${t.size} <input type="range" min="1" max="14" value="${S.size}" data-an-size aria-label="${t.size}"><span class="ann-size">${S.size}</span></label>
            <button type="button" class="ann-tool-btn warn" data-an="draw-clear"><i class="fa-solid fa-eraser"></i> ${t.clearDraw}</button></div>
          <div class="ann-canvas-wrap" dir="ltr"><canvas class="ann-canvas" width="800" height="300" data-ann-canvas aria-label="${t.drawLbl}"></canvas></div>
          <p class="ann-hint">${t.drawHint}</p>
        </div>
        <div class="ann-sec">
          <p class="ann-lbl"><i class="fa-solid fa-note-sticky"></i> ${t.noteLbl}</p>
          <textarea class="ann-note" data-an-note dir="auto" placeholder="${esc(t.notePh)}">${esc(d.note)}</textarea>
        </div>
        <div class="ann-actions">
          ${has(id) ? `<button type="button" class="btn danger sm" data-an="delete"><i class="fa-solid fa-trash"></i> ${t.del}</button>` : ''}
          <button type="button" class="btn sm" data-an="cancel">${t.cancel}</button>
          <button type="button" class="btn gold sm" data-an="save"><i class="fa-solid fa-floppy-disk"></i> ${t.save}</button>
        </div></div>`;
    }
    function savedHtml(a) {
      const t = AN(), im = img(a);
      return `<div class="ann-saved"><p class="ann-lbl"><i class="fa-solid fa-pen-to-square"></i> ${t.savedLbl}</p>
        ${a.note ? `<p class="ann-note-view" dir="auto">${esc(a.note)}</p>` : ''}${im ? `<img src="${im}" alt="">` : ''}</div>`;
    }

    // ----- Freehand canvas -----
    function setupCanvas(root) {
      const cv = root.querySelector('[data-ann-canvas]');
      if (!cv) return;
      const ctx = cv.getContext('2d');
      if (S.draft.draw && IMG.test(S.draft.draw)) {
        const im = new Image();
        im.onload = () => ctx.drawImage(im, 0, 0, cv.width, cv.height);
        im.src = S.draft.draw;
      }
      let on = false, lx = 0, ly = 0;
      const pos = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) * cv.width / r.width, (e.clientY - r.top) * cv.height / r.height]; };
      const lw = () => S.size * cv.width / (cv.getBoundingClientRect().width || cv.width);
      cv.addEventListener('pointerdown', e => {
        e.preventDefault(); on = true;
        try { cv.setPointerCapture(e.pointerId); } catch (x) {}
        [lx, ly] = pos(e);
        ctx.fillStyle = S.color; ctx.beginPath(); ctx.arc(lx, ly, lw() / 2, 0, Math.PI * 2); ctx.fill();
      });
      cv.addEventListener('pointermove', e => {
        if (!on) return;
        const [x, y] = pos(e);
        ctx.strokeStyle = S.color; ctx.lineWidth = lw(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
        ctx.beginPath(); ctx.moveTo(lx, ly); ctx.lineTo(x, y); ctx.stroke();
        lx = x; ly = y;
      });
      const end = () => {
        if (!on) return; on = false;
        if (S.draft) { S.draft.draw = cv.toDataURL('image/png'); S.draft.dirty = true; }
      };
      cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', end); cv.addEventListener('pointerleave', end);
    }

    // ----- Mounting (idempotent; called by the observer after any view redraw) -----
    const applyHl = el => {
      const a = store[el.dataset.annQ], text = el.textContent;
      if (a && a.hl && a.hl.length && a.len === text.length) el.innerHTML = markup(text, a);
      else if (el.querySelector('mark.hl')) el.textContent = text;
    };
    const renderSlot = s => {
      const id = s.dataset.annSlot;
      if (S.id === id && S.draft) { s.innerHTML = editorHtml(id); setupCanvas(s); return; }
      const a = store[id];
      s.innerHTML = a && (a.note || img(a)) ? savedHtml(a) : '';
    };
    const refreshBtn = b => {
      const id = b.dataset.annBtn, o = S.id === id;
      b.classList.toggle('open', o); b.setAttribute('aria-expanded', String(o));
      const dot = b.querySelector('.dot');
      if (has(id) && !dot) b.insertAdjacentHTML('beforeend', '<span class="dot" aria-hidden="true"></span>');
      else if (!has(id) && dot) dot.remove();
    };
    let mounting = false;
    const mount = () => {
      mounting = true;
      try { $$('[data-ann-q]').forEach(applyHl); $$('[data-ann-slot]').forEach(renderSlot); $$('[data-ann-btn]').forEach(refreshBtn); }
      finally { mounting = false; obs.takeRecords(); }
    };
    const rel = n => n.nodeType === 1 && (n.matches('[data-ann-slot],[data-ann-q],[data-ann-btn]') || n.querySelector('[data-ann-slot],[data-ann-q],[data-ann-btn]'));
    const obs = new MutationObserver(recs => {
      if (mounting) return;
      if (recs.some(r => [...r.addedNodes].some(rel))) mount();
    });
    obs.observe(document.body, { childList: true, subtree: true });

    // ----- Actions -----
    const dirty = () => !!(S.draft && S.draft.dirty);
    function open(id) {
      if (S.id && S.id !== id && dirty() && !confirm(AN().discard)) return;
      const a = store[id] || {};
      S.id = id;
      S.draft = { hl: (a.hl || []).map(r => ({ ...r })), len: a.len || qtext(id).length, note: a.note || '', draw: img(a), dirty: false };
      mount();
      const ta = $(`[data-ann-ed="${CSS.escape(id)}"]`);
      if (ta && ta.scrollIntoView) ta.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }
    function close() { S.id = null; S.draft = null; mount(); }
    function save() {
      const id = S.id, d = S.draft; if (!id || !d) return;
      const note = d.note.trim();
      const prev = store[id];
      if (!(d.hl.length || note || d.draw)) delete store[id];
      else store[id] = { hl: d.hl, len: d.len, note, draw: d.draw, t: Date.now() };
      if (!persist()) { if (prev) store[id] = prev; else delete store[id]; toast(AN().quota); return; }
      toast(AN().saved); close();
    }
    function del() {
      const id = S.id; if (!id) return;
      delete store[id]; persist(); toast(AN().deleted); close();
    }
    // Turn the current text selection (inside the editor's question text) into a highlight / erase.
    function grabSel() {
      if (!S.draft) return;
      const box = $('[data-ann-text]'); if (!box) return;
      const sel = window.getSelection();
      if (!sel || !sel.rangeCount || sel.isCollapsed) return;
      const r = sel.getRangeAt(0);
      if (!box.contains(r.startContainer) || !box.contains(r.endContainer)) return;
      const pre = document.createRange();
      pre.selectNodeContents(box); pre.setEnd(r.startContainer, r.startOffset);
      const s = pre.toString().length, e = s + r.toString().length;
      if (e <= s) return;
      const text = box.textContent;
      if (S.draft.len !== text.length) { S.draft.hl = []; S.draft.len = text.length; }
      paint(S.draft, s, e, S.tool === 'erase' ? null : S.tool);
      S.draft.dirty = true; sel.removeAllRanges();
      box.innerHTML = markup(text, S.draft);
    }

    // ----- Events -----
    document.addEventListener('click', e => {
      const b = e.target.closest('[data-ann-btn]');
      if (b) {
        e.preventDefault();
        const id = b.dataset.annBtn;
        if (S.id === id) { if (dirty() && !confirm(AN().discard)) return; close(); } else open(id);
        return;
      }
      const a = e.target.closest('[data-an]');
      if (!a || !S.draft) return;
      const v = a.dataset.v;
      switch (a.dataset.an) {
        case 'tool':
          S.tool = v;
          $$('[data-an="tool"]').forEach(x => { const on = x.dataset.v === S.tool; x.classList.toggle('on', on); x.setAttribute('aria-pressed', String(on)); });
          break;
        case 'pen':
          S.color = v;
          $$('[data-an="pen"]').forEach(x => { const on = x.dataset.v === S.color; x.classList.toggle('on', on); x.setAttribute('aria-pressed', String(on)); });
          break;
        case 'hl-clear': {
          S.draft.hl = []; S.draft.dirty = true;
          const box = $('[data-ann-text]'); if (box) box.textContent = box.textContent;
          break;
        }
        case 'draw-clear': {
          const cv = $('[data-ann-canvas]'); if (cv) cv.getContext('2d').clearRect(0, 0, cv.width, cv.height);
          S.draft.draw = ''; S.draft.dirty = true;
          break;
        }
        case 'save': save(); break;
        case 'cancel': if (dirty() && !confirm(AN().discard)) return; close(); break;
        case 'delete': if (confirm(AN().del + '?')) del(); break;
      }
    });
    document.addEventListener('input', e => {
      if (!S.draft) return;
      if (e.target.matches('[data-an-note]')) { S.draft.note = e.target.value; S.draft.dirty = true; }
      else if (e.target.matches('[data-an-size]')) {
        S.size = +e.target.value;
        const o = $('.ann-size'); if (o) o.textContent = S.size;
      }
    });
    // Mouse/pen: highlight when the selection is released. Touch: wait for the selection handles to settle.
    document.addEventListener('pointerdown', e => { S.ptype = e.pointerType; }, true);
    document.addEventListener('pointerup', e => { if (e.pointerType !== 'touch') setTimeout(grabSel, 0); });
    let st = 0;
    document.addEventListener('selectionchange', () => {
      if (S.ptype !== 'touch' || !S.draft) return;
      clearTimeout(st); st = setTimeout(grabSel, 700);
    });
    // Leaving a view discards an open (unsaved) editor.
    window.addEventListener('navigate', () => { if (S.id) { S.id = null; S.draft = null; } });

    return { get, has, markup, img, btn, row, slot, mount, open, close };
  })();

  // =============== PDF export ===============
  const PDF = (() => {
    const pad = n => String(n).padStart(2, '0');
    const dstamp = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
    const busy = (on, msg) => { const el = $('#pdf-busy'); if (!el) return; el.hidden = !on; if (msg != null) $('#pdf-busy-text').textContent = msg; };
    const yieldUi = () => new Promise(r => setTimeout(r, 0));
    let running = false;
    const blk = (html, flush) => `<div class="pdf-block"${flush ? ' style="padding:0"' : ''}>${html}</div>`;
    const head = (title, sub) => blk(`<div class="pdf-head"><h1>${esc(title)}</h1><p>${esc(sub)}</p></div>`, true);
    const pill = txt => `<span class="pdf-pill">${esc(txt)}</span>`;
    const bar = (name, p, txt, c) => `<div class="pdf-bar-row"><span>${esc(name)}</span><span class="pdf-track"><span class="pdf-fill" style="width:${p}%;background:${c}"></span></span><span class="v">${esc(txt)}</span></div>`;
    const dd = (v, suf = '') => `<span class="pdf-${v > 0 ? 'up' : v < 0 ? 'down' : 'same'}">${v > 0 ? '+' : ''}${v}${suf}</span>`;

    // One question card (shared by the three reports). o: { num, status:'good|bad|skip|'' , sel, right?, tail }
    function qCard(it, o) {
      const t = T(), q = it.q, right = rightOf(q), sel = o.sel || [], st = o.status || '';
      const txt = String(pick(q, 'question') || '');
      const opts = optsOf(q).map((op, k) => {
        const r = right.includes(k), on = sel.includes(k);
        const c = r ? (st && !on ? 'miss' : 'ok') : on ? 'no' : '';
        const em = r ? (st && !on ? '!' : '✓') : on ? '✗' : '';
        return `<div class="pdf-opt ${c}"><b>${letter(k)}.</b><span dir="auto">${esc(op)}</span><span class="em">${em}</span></div>`;
      }).join('');
      const label = st === 'good' ? '✓ ' + t.correct : st === 'bad' ? '✗ ' + t.wrongS : st === 'skip' ? '! ' + t.skipped : '';
      const ex = pick(q, 'explanation');
      const wrs = (q.wrongExplanations || []).map((w, k) => w && !right.includes(k) ? `<li><b>${letter(k)}.</b> <span dir="auto">${esc(w)}</span></li>` : '').join('');
      const a = ANN.get(q.id), im = ANN.img(a);
      const annot = a && (a.note || im) ? `<div class="pdf-annot"><b>${AN().annLbl}</b>${a.note ? `<div class="nt" dir="auto">${esc(a.note)}</div>` : ''}${im ? `<img src="${im}" alt="">` : ''}</div>` : '';
      const ans = (st === 'bad' || st === 'skip') ? `<p class="pdf-ans"><span class="y">✗ ${t.yours}: ${sel.length ? ansTxt(it, sel) : t.skipped}</span><br><span class="r">✓ ${t.right}: ${ansTxt(it, right)}</span></p>` : '';
      return blk(`${o.pre || ''}<div class="pdf-q ${st}">
        <div class="pdf-q-head"><span>${t.q} ${o.num}</span><span class="st ${st}">${o.tail != null ? esc(o.tail) : label}</span></div>
        <p class="pdf-q-lesson" dir="auto">${esc(sn(it.s))} • ${esc(lt(it.l))}</p>${tu(q, it.l)}
        <p class="pdf-q-text" dir="auto">${ANN.markup(txt, a)}</p>${opts}${ans}
        ${ex ? `<div class="pdf-why"><b>${t.why}</b><div dir="auto">${esc(ex)}</div></div>` : ''}
        ${st !== 'good' && wrs ? `<div class="pdf-why"><b>${t.whyNo}</b><ul>${wrs}</ul></div>` : ''}
        ${q.pageNumber != null ? `<p class="pdf-page-ref">${t.page} ${esc(q.pageNumber)}</p>` : ''}
        ${q.lessonQuote ? `<div class="pdf-quote" dir="auto">${esc(q.lessonQuote)}</div>` : ''}${annot}</div>`);
    }

    // Best / weakest lessons from the attempt history (same rule as the on-screen panel).
    function swCalc() {
      const agg = {};
      E.hist.forEach(r => Object.entries(r.lessons || {}).forEach(([k, v]) => { const a = agg[k] || (agg[k] = { c: 0, n: 0 }); a.c += v.c; a.n += v.n; }));
      const list = Object.entries(agg).filter(([, v]) => v.n > 0).map(([k, v]) => {
        const [s, ln] = k.split(':'), l = DATA[s] && DATA[s].lessons[+ln];
        return l ? { s, l, c: v.c, n: v.n, p: v.c / v.n } : null;
      }).filter(Boolean);
      const best = [...list].sort((a, b) => b.p - a.p || b.n - a.n).slice(0, 3);
      const worst = list.filter(x => !best.includes(x)).sort((a, b) => a.p - b.p || b.n - a.n).slice(0, 3);
      return { best, worst };
    }
    function swBlock() {
      const t = T(), { best, worst } = swCalc();
      if (!best.length) return '';
      const li = x => `<li><span dir="auto">${esc(sn(x.s))} – ${esc(lt(x.l))}</span><b>${Math.round(x.p * 100)}% (${x.c}/${x.n})</b></li>`;
      return blk(`<h2 class="pdf-h2">${t.sw}</h2><div class="pdf-sw">
        <div class="good"><h3>👍 ${t.best}</h3><ol>${best.map(li).join('')}</ol></div>
        <div class="bad"><h3>⚠ ${t.worst}</h3><ol>${worst.length ? worst.map(li).join('') : '<li>—</li>'}</ol></div></div>
        <p class="pdf-note-small">${t.swNote(E.hist.length)}</p>`);
    }
    function cmpBlock() {
      const t = T(), n = AN(), p = E.prev;
      if (!p) return blk(`<h2 class="pdf-h2">${t.cmp}</h2><p>${t.first}</p>`);
      const dt = E.secs - p.secs;
      let rows = `<tr><td>${n.score}</td><td>${p.score}/${p.total}</td><td>${E.score}/${E.total}</td><td>${dd(E.score - p.score)}</td></tr>
        <tr><td>${n.pctL}</td><td>${p.pct}%</td><td>${E.pct}%</td><td>${dd(E.pct - p.pct, '%')}</td></tr>
        <tr><td>${t.time}</td><td>${fmt(p.secs)}</td><td>${fmt(E.secs)}</td><td><span class="pdf-same">${dt > 0 ? '+' : dt < 0 ? '-' : ''}${fmt(Math.abs(dt))}</span></td></tr>`;
      SUBJ.forEach(s => {
        const a = E.subj[s], b = p.subj && p.subj[s];
        if (!a || !b || !a.n || !b.n) return;
        const x = Math.round(a.c / a.n * 100), y = Math.round(b.c / b.n * 100);
        rows += `<tr><td dir="auto">${esc(sn(s))}</td><td>${y}%</td><td>${x}%</td><td>${dd(x - y, '%')}</td></tr>`;
      });
      return blk(`<h2 class="pdf-h2">${t.cmp}</h2><table class="pdf-table"><thead><tr><th>${n.metric}</th><th>${t.prevL}</th><th>${t.nowL}</th><th>${n.change}</th></tr></thead><tbody>${rows}</tbody></table>`);
    }

    // ----- Report builders -----
    function examBlocks() {
      const t = T(), n = AN(), full = E.kind === 'full';
      const title = full ? (E.custom ? P8().pdfCustom : n.repUnit) : `${sn(E.s)} – ${n.repSub}`;
      const out = [head(title, `${n.generated}: ${fdate(Date.now())}`)];
      const col = E.pct >= 75 ? '#1b8a4a' : E.pct >= 50 ? '#b8860b' : '#c41e3a';
      let sum = `<div class="pdf-score"><div class="big" dir="ltr">${E.score}<small>/${E.total}</small></div>
        <div><div class="verdict" style="color:${col}">${E.pct}% – ${esc(t.verdict(E.pct))}</div></div></div>
        <div class="pdf-meta">${pill(n.dateL + ': ' + fdate(E.end))}${pill(t.timeUsed + ': ' + fmt(E.secs) + (E.auto ? ' • ' + t.autoTag : ''))}
        ${full ? '' : pill(t.bestScore + ': ' + Math.max(...E.hist.map(r => r.pct)) + '%') + pill(t.attempts + ': ' + E.hist.length)}</div>`;
      if (full) {
        sum += `<h2 class="pdf-h2">${t.bySubject}</h2>` + SUBJ.map(s => {
          const a = E.subj[s]; if (!a) return '';
          const p = Math.round(a.c / a.n * 100);
          return bar(`${sn(s)} (${a.c}/${a.n})`, p, p + '%', COLOR[s]);
        }).join('');
      } else {
        const wrong = E.items.filter(x => !x.ok).length, skip = E.items.filter(x => x.skip).length;
        sum += `<div class="pdf-meta">${pill(t.correct + ': ' + E.score)}${pill(t.wrongS + ': ' + (wrong - skip))}${pill(t.skipped + ': ' + skip)}</div>`;
      }
      out.push(blk(sum));
      out.push(cmpBlock());
      const sw = swBlock(); if (sw) out.push(sw);
      E.items.forEach((x, k) => out.push(qCard(x, { num: x.i + 1, status: x.ok ? 'good' : x.skip ? 'skip' : 'bad', sel: x.sel, pre: k === 0 ? `<h2 class="pdf-h2">${t.review}</h2>` : '' })));
      return out;
    }

    function mistakeBlocks(list) {
      const t = L(), n = AN(), f = SR.getFilter();
      const out = [head(n.repMist, `${n.generated}: ${fdate(Date.now())}`)];
      out.push(blk(`<div class="pdf-meta">${pill(n.subjLbl + ': ' + f.map(sn).join(' • '))}${pill(n.total(list.length))}</div>`));
      list.forEach((x, k) => out.push(qCard(x.it, { num: k + 1, status: '', sel: [], tail: `${t.wrongN(x.c.wrong || 1)} • ${t.last}: ${fdate(x.c.last)}` })));
      return out;
    }

    // ----- Render blocks with html2canvas, lay them out with jsPDF -----
    async function build(blocks, filename) {
      const n = AN();
      if (running) return;
      if (!window.jspdf || !window.html2canvas) { toast(n.noLib); return; }
      running = true; busy(true, n.prep);
      const stage = $('#pdf-stage');
      try {
        stage.innerHTML = `<div class="pdf-doc" dir="${document.documentElement.dir}" lang="${lang}">${blocks.join('')}</div>`;
        try {
          await document.fonts.ready;
          await Promise.all([document.fonts.load('400 14px Cairo', 'ءاب'), document.fonts.load('700 14px Cairo', 'ءاب'), document.fonts.load('400 14px Poppins', 'Ab'), document.fonts.load('700 14px Poppins', 'Ab')]);
        } catch (e) {}
        const els = [...stage.querySelectorAll('.pdf-block')];
        const { jsPDF } = window.jspdf;
        const doc = new jsPDF({ unit: 'mm', format: 'a4', compress: true });
        const PW = 210, TOP = 8, BOT = 285;
        let y = 0;
        for (let i = 0; i < els.length; i++) {
          busy(true, n.page(i + 1, els.length)); await yieldUi();
          const cv = await window.html2canvas(els[i], {
            scale: 2, backgroundColor: '#ffffff', useCORS: true, logging: false, windowWidth: 794,
            onclone: d => { const s = d.getElementById('pdf-stage'); if (s) { s.style.left = '0'; s.style.top = '0'; s.style.position = 'absolute'; } }
          });
          const h = cv.height * PW / cv.width;
          if (h <= BOT - TOP) {
            if (y + h > BOT && y > TOP) { doc.addPage(); y = TOP; }
            if (y < TOP && i > 0) y = TOP;
            doc.addImage(cv.toDataURL('image/jpeg', 0.92), 'JPEG', 0, y, PW, h); y += h;
          } else { // taller than one page (very long explanation): slice it
            if (y > TOP) { doc.addPage(); y = TOP; }
            const slice = Math.floor((BOT - TOP) * cv.width / PW);
            for (let sy = 0; sy < cv.height; sy += slice) {
              const sh = Math.min(slice, cv.height - sy), c2 = document.createElement('canvas');
              c2.width = cv.width; c2.height = sh;
              const cx = c2.getContext('2d'); cx.fillStyle = '#fff'; cx.fillRect(0, 0, c2.width, sh); cx.drawImage(cv, 0, sy, cv.width, sh, 0, 0, cv.width, sh);
              if (sy > 0) { doc.addPage(); y = TOP; }
              const ph = sh * PW / cv.width;
              doc.addImage(c2.toDataURL('image/jpeg', 0.92), 'JPEG', 0, y, PW, ph); y += ph;
            }
          }
        }
        const pages = doc.getNumberOfPages();
        doc.setFontSize(9); doc.setTextColor(130);
        for (let p = 1; p <= pages; p++) { doc.setPage(p); doc.text(`${p} / ${pages}`, PW / 2, 292, { align: 'center' }); }
        doc.save(filename);
        toast(n.done);
      } catch (err) {
        console.error('PDF export failed', err); toast(n.fail);
      } finally {
        stage.innerHTML = ''; busy(false); running = false;
      }
    }

    const mistakes = () => {
      const list = SR.list(SR.getFilter()); // respects the subject filter chosen in the Review dashboard
      if (!list.length) { toast(AN().noMist); return; }
      return build(mistakeBlocks(list), `Mistakes_Digestive_${dstamp()}.pdf`);
    };
    const exam = () => {
      if (!E || !E.done) return;
      const nm = SUBJ_EN[E.s] || String(sn(E.s)).replace(/[^\w-]+/g, '_').replace(/^_+|_+$/g, '') || 'Subject';
      const name = E.custom ? `CustomUnitExam_Report_${dstamp()}.pdf` : E.kind === 'full' ? `UnitExam_Report_${dstamp()}.pdf` : `${nm}_Exam_${dstamp()}.pdf`;
      return build(examBlocks(), name);
    };
    return { mistakes, exam };
  })();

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