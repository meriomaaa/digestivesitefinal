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

