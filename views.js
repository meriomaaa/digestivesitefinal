(() => {
  'use strict';

  const COUNTS = { anatomy: 13, histology: 11, physiology: 9, biochemistry: 7 };
  const TOTAL = Object.values(COUNTS).reduce((a, b) => a + b, 0); // 40

  const I18N = {
    ar: {
      brand: 'بنك أسئلة الجهاز الهضمي',
      title: '🩺 وحدة الجهاز الهضمي – بنك الأسئلة',
      subtitle: 'اختر مادة للتدريب، أو خض امتحان الوحدة الكامل.',
      wrong: 'الأسئلة الخاطئة', flash: 'البطاقات',
      anatomy: 'التشريح', histology: 'علم الأنسجة', physiology: 'الفيزيولوجيا', biochemistry: 'الكيمياء الحيوية',
      special: '🏆 محاكاة امتحان الوحدة الكاملة',
      caption: `${TOTAL} سؤالًا • مؤقت 60 دقيقة • تقرير مفصل + مقارنة مع محاولاتك السابقة.`,
      footer: 'صمم من طرف حليمة مريم',
      soon: 'هذه الصفحة ستتوفر في المراحل القادمة.',
      count: n => `${n} ${n <= 10 ? 'أسئلة' : 'سؤالًا'}`
    },
    fr: {
      brand: 'Banque Système Digestif',
      title: '🩺 Unité Système Digestif – Banque de questions',
      subtitle: "Choisissez une matière ou passez l'examen complet de l'unité.",
      wrong: 'Questions ratées', flash: 'Flashcards',
      anatomy: 'Anatomie', histology: 'Histologie', physiology: 'Physiologie', biochemistry: 'Biochimie',
      special: "🏆 Simulation d'examen – Unité complète",
      caption: `${TOTAL} questions • minuteur 60 min • Rapport détaillé + comparaison avec vos tentatives précédentes.`,
      footer: 'Conçu par HALIMA Meriem',
      soon: 'Cette page sera disponible dans les prochaines phases.',
      count: n => `${n} questions`
    },
    en: {
      brand: 'Digestive Question Bank',
      title: '🩺 Digestive System Unit – Question Bank',
      subtitle: 'Pick a subject to practice, or take the full unit exam.',
      wrong: 'Wrong Questions', flash: 'Flashcards',
      anatomy: 'Anatomy', histology: 'Histology', physiology: 'Physiology', biochemistry: 'Biochemistry',
      special: '🏆 Full Unit Exam Simulation',
      caption: `${TOTAL} questions • 60-minute timer • Detailed report + comparison with your previous attempts.`,
      footer: 'Designed by HALIMA Meriem',
      soon: 'This page will be available in the next phases.',
      count: n => `${n} questions`
    }
  };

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

  function applyLang(l) {
    lang = l;
    const dict = I18N[l];
    document.documentElement.lang = l;
    document.documentElement.dir = l === 'ar' ? 'rtl' : 'ltr';
    $$('[data-i18n]').forEach(el => { el.textContent = dict[el.dataset.i18n]; });
    $$('[data-count]').forEach(el => { el.textContent = dict.count(+el.dataset.count); });
    $$('.lang button').forEach(b => b.classList.toggle('active', b.dataset.lang === l));
    document.title = dict.title.replace('🩺 ', '');
    try { localStorage.setItem('lang', l); } catch (e) {}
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
    const l = e.target.closest('[data-lang]');
    if (l) return applyLang(l.dataset.lang);
    const g = e.target.closest('[data-go]');
    if (g) { e.preventDefault(); go(g.dataset.go); }
  });

  /* =====================================================================
     PHASE 3 – Subject exams + Full unit exam (timer, report, history)
     ===================================================================== */
  const SUBJ = ['anatomy', 'histology', 'physiology', 'biochemistry'];
  const DATA = { anatomy: window.ANATOMY_DATA, histology: window.HISTOLOGY_DATA, physiology: window.PHYSIOLOGY_DATA, biochemistry: window.BIOCHEMISTRY_DATA };
  const COLOR = { anatomy: '#FF4757', histology: '#E056A0', physiology: '#FFA502', biochemistry: '#2ED3B7' };
  const LIMIT = 3600; // 60 minutes, in seconds

  const EX = {
    ar: {
      start: 'ابدأ', cancel: 'إلغاء',
      subjTitle: s => `⏱️ محاكاة امتحان ${s}`,
      subjRules: n => [`سيتم اختيار ${n} سؤالًا عشوائيًا من هذه المادة.`, 'سؤال واحد في كل مرة، ولا تظهر الإجابات الصحيحة إلا في النهاية.', 'يمكنك التنقل بين الأسئلة وتعديل إجاباتك قبل إنهاء الامتحان.', 'تُحفظ نتيجتك على جهازك لمتابعة تقدمك.'],
      last5: 'آخر 5 محاولات', noHist: 'لا توجد محاولات سابقة بعد.',
      fullTitle: '🏆 امتحان وحدة الجهاز الهضمي الكامل', fullShort: '🏆 الامتحان الكامل',
      fr1: n => `${n} سؤالًا`, fr2: 'لديك 60 دقيقة كاملة.', fr3: 'تسليم تلقائي عند انتهاء الوقت.', fr4: 'تقرير مفصل + مقارنة مع المحاولات السابقة.',
      q: 'السؤال', prev: 'السابق', next: 'التالي', finish: 'إنهاء الامتحان', submit: 'تسليم الامتحان',
      answered: 'تمت الإجابة', palette: 'خريطة الأسئلة', legAns: 'مجاب', legCur: 'الحالي', legUn: 'غير مجاب',
      multi: 'اختر كل الإجابات الصحيحة',
      sure: 'هل أنت متأكد أنك تريد تسليم الامتحان؟', unans: n => `لديك ${n} سؤالًا بدون إجابة. هل تريد التسليم؟`, yes: 'نعم، سلّم', keep: 'متابعة الامتحان',
      leave: 'سيُلغى الامتحان الجاري ولن تُحفظ نتيجته. هل تريد المغادرة؟',
      timeUp: '⏰ انتهى الوقت! تم التسليم تلقائيًا.', warnMsg: m => `تبقّى ${m} دقيقة`,
      verdict: p => p >= 85 ? 'ممتاز! 🌟' : p >= 70 ? 'جيد جدًا 👏' : p >= 50 ? 'مقبول، واصل التدريب 💪' : 'تحتاج إلى مراجعة أكثر 📚',
      timeUsed: 'الوقت المستغرق', autoTag: 'تسليم تلقائي',
      bySubject: 'الأداء حسب المادة', review: 'مراجعة الأسئلة', showWrong: 'عرض الأخطاء فقط', showAll: 'عرض الكل',
      pdf: 'تصدير PDF', pdfSoon: 'تصدير PDF سيتوفر في المرحلة 5.',
      cmp: 'المقارنة مع المحاولة السابقة', first: 'هذه أول محاولة لك، لا توجد مقارنة بعد.', prevL: 'السابقة', nowL: 'الحالية', time: 'الوقت',
      sw: 'نقاط القوة والضعف', best: 'أفضل 3 دروس', worst: 'أضعف 3 دروس', swNote: n => `بناءً على ${n} محاولة`,
      again: 'امتحان آخر', home: 'العودة إلى الرئيسية', retry: 'إعادة الامتحان', backSub: 'العودة إلى المادة',
      correct: 'صحيحة', wrongS: 'خاطئة', skipped: 'بدون إجابة', yours: 'إجابتك', right: 'الإجابة الصحيحة',
      allGood: '🎉 لا توجد أخطاء!', why: 'لماذا هذه الإجابة صحيحة؟', whyNo: 'لماذا الخيارات الأخرى خاطئة؟', page: 'الصفحة',
      wrongList: 'الأسئلة الخاطئة', bestScore: 'أفضل نتيجة', attempts: 'المحاولات'
    },
    fr: {
      start: 'Commencer', cancel: 'Annuler',
      subjTitle: s => `⏱️ Simulation d'examen – ${s}`,
      subjRules: n => [`${n} questions tirées au hasard dans cette matière.`, "Une question à la fois ; les bonnes réponses ne sont révélées qu'à la fin.", "Vous pouvez naviguer entre les questions et modifier vos réponses avant de terminer.", 'Votre résultat est enregistré sur votre appareil.'],
      last5: '5 dernières tentatives', noHist: 'Aucune tentative pour le moment.',
      fullTitle: "🏆 Examen complet de l'unité digestive", fullShort: '🏆 Examen complet',
      fr1: n => `${n} questions`, fr2: 'Vous avez 60 MINUTES.', fr3: 'Soumission automatique à la fin du temps.', fr4: 'Rapport détaillé + comparaison avec les tentatives précédentes.',
      q: 'Question', prev: 'Précédent', next: 'Suivant', finish: "Terminer l'examen", submit: "Soumettre l'examen",
      answered: 'Répondu', palette: 'Palette des questions', legAns: 'Répondu', legCur: 'Actuelle', legUn: 'Sans réponse',
      multi: 'Cochez toutes les réponses justes',
      sure: "Voulez-vous vraiment soumettre l'examen ?", unans: n => `Il vous reste ${n} question(s) sans réponse. Soumettre quand même ?`, yes: 'Oui, soumettre', keep: "Continuer l'examen",
      leave: "L'examen en cours sera annulé et son résultat ne sera pas enregistré. Quitter ?",
      timeUp: "⏰ Temps écoulé ! Examen soumis automatiquement.", warnMsg: m => `Il reste ${m} minute(s)`,
      verdict: p => p >= 85 ? 'Excellent ! 🌟' : p >= 70 ? 'Très bien 👏' : p >= 50 ? 'Passable, continuez 💪' : 'À revoir 📚',
      timeUsed: 'Temps utilisé', autoTag: 'soumission automatique',
      bySubject: 'Performance par matière', review: 'Révision des questions', showWrong: 'Afficher uniquement les erreurs', showAll: 'Tout afficher',
      pdf: 'Exporter en PDF', pdfSoon: "L'export PDF sera disponible à la phase 5.",
      cmp: 'Comparaison avec la tentative précédente', first: "C'est votre première tentative : pas encore de comparaison.", prevL: 'Précédente', nowL: 'Actuelle', time: 'Temps',
      sw: 'Points forts et points faibles', best: '3 meilleures leçons', worst: '3 leçons les plus faibles', swNote: n => `Basé sur ${n} tentative(s)`,
      again: 'Passer un autre examen', home: "Retour à l'accueil", retry: "Refaire l'examen", backSub: 'Retour à la matière',
      correct: 'Correcte', wrongS: 'Fausse', skipped: 'Sans réponse', yours: 'Votre réponse', right: 'Bonne réponse',
      allGood: '🎉 Aucune erreur !', why: "Pourquoi c'est correct ?", whyNo: 'Pourquoi les autres sont fausses ?', page: 'Page',
      wrongList: 'Questions ratées', bestScore: 'Meilleur score', attempts: 'Tentatives'
    },
    en: {
      start: 'Start', cancel: 'Cancel',
      subjTitle: s => `⏱️ ${s} Exam Simulation`,
      subjRules: n => [`${n} random questions from this subject.`, 'One question at a time; correct answers are only revealed at the end.', 'You can move between questions and change your answers before finishing.', 'Your result is saved on your device.'],
      last5: 'Last 5 attempts', noHist: 'No previous attempts yet.',
      fullTitle: '🏆 Full Digestive Unit Exam', fullShort: '🏆 Full Exam',
      fr1: n => `${n} questions`, fr2: 'You have 60 MINUTES.', fr3: 'Auto-submit when time runs out.', fr4: 'Detailed report + comparison with previous attempts.',
      q: 'Question', prev: 'Previous', next: 'Next', finish: 'Finish exam', submit: 'Submit Exam',
      answered: 'Answered', palette: 'Question palette', legAns: 'Answered', legCur: 'Current', legUn: 'Unanswered',
      multi: 'Select all correct answers',
      sure: 'Are you sure you want to submit the exam?', unans: n => `You have ${n} unanswered question(s). Submit anyway?`, yes: 'Yes, submit', keep: 'Keep going',
      leave: 'The exam in progress will be cancelled and its result will not be saved. Leave?',
      timeUp: "⏰ Time's up! Exam submitted automatically.", warnMsg: m => `${m} minute(s) left`,
      verdict: p => p >= 85 ? 'Excellent! 🌟' : p >= 70 ? 'Very good 👏' : p >= 50 ? 'Fair, keep practicing 💪' : 'Needs more review 📚',
      timeUsed: 'Time used', autoTag: 'auto-submitted',
      bySubject: 'Performance by subject', review: 'Question review', showWrong: 'Show only wrong', showAll: 'Show all',
      pdf: 'Export PDF', pdfSoon: 'PDF export will be available in Phase 5.',
      cmp: 'Compare with Previous Attempt', first: 'This is your first attempt, so there is nothing to compare yet.', prevL: 'Previous', nowL: 'Current', time: 'Time',
      sw: 'Strengths & Weaknesses', best: 'Top 3 best lessons', worst: 'Top 3 weakest lessons', swNote: n => `Based on ${n} attempt(s)`,
      again: 'Take Another Exam', home: 'Back to Home', retry: 'Retry', backSub: 'Back to Subject',
      correct: 'Correct', wrongS: 'Wrong', skipped: 'Unanswered', yours: 'Your answer', right: 'Correct answer',
      allGood: '🎉 No mistakes!', why: 'Why is it correct?', whyNo: 'Why are the others wrong?', page: 'Page',
      wrongList: 'Wrong questions', bestScore: 'Best score', attempts: 'Attempts'
    }
  };

  const T = () => EX[lang];
  const sn = s => I18N[lang][s];
  const home = $('#app'), host = $('#view');
  const cnt = s => (DATA[s] && DATA[s].examQuestionCount) || COUNTS[s];
  const fullTotal = () => SUBJ.reduce((n, s) => n + cnt(s), 0);
  const pool = s => ((DATA[s] && DATA[s].lessons) || []).flatMap((l, ln) => l.questions.map(q => ({ q, l, s, ln })));

  const esc = t => String(t ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const shuffle = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  // Language fallback: current language first, then the others (data is mostly French).
  const pick = (o, f) => {
    const order = lang === 'fr' ? ['Fr', '', 'En'] : lang === 'en' ? ['En', 'Fr', ''] : ['', 'Fr', 'En'];
    for (const s of order) { const v = o[f + s]; if (Array.isArray(v) ? v.some(Boolean) : v) return v; }
    return Array.isArray(o[f]) ? o[f] : '';
  };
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
    const chips = SUBJ.map(s => `<span class="chip" style="--c:${COLOR[s]}">${esc(sn(s))}: ${cnt(s)}</span>`).join('');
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
    let qs;
    if (kind === 'full') qs = shuffle(SUBJ.flatMap(x => shuffle(pool(x)).slice(0, cnt(x))));
    else qs = shuffle(pool(s)).slice(0, cnt(s));
    const now = Date.now();
    E = { kind, s: kind === 'full' ? 'full' : s, qs, i: 0, ans: {}, start: now, deadline: now + LIMIT * 1000, done: false, view: true, filter: 'wrong', animated: false, said: {}, palHide: false };
    if (kind === 'full') E.timer = setInterval(tick, 250);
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
      <div class="qbox" dir="auto">${esc(pick(q, 'question'))}</div>
      ${q.correctIndices ? `<p class="hint">${t.multi}</p>` : ''}
      <div class="opts">${optsOf(q).map((o, k) => `<button class="opt ${sel.includes(k) ? 'sel' : ''}" data-o="${k}" aria-pressed="${sel.includes(k)}"><b>${letter(k)}</b><span dir="auto">${esc(o)}</span></button>`).join('')}</div>`;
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
        <span class="ttl" dir="auto">${t.fullShort}</span>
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
    E.secs = E.kind === 'full' ? (auto ? LIMIT : Math.min(LIMIT, Math.round((E.end - E.start) / 1000))) : Math.round((E.end - E.start) / 1000);
    E.items = E.qs.map((it, i) => {
      const right = it.q.correctIndices || [it.q.correctIndex];
      const sel = E.ans[i] || [];
      const ok = sel.length === right.length && sel.every(x => right.includes(x));
      return { ...it, i, right, sel, ok, skip: !sel.length };
    });
    E.total = E.items.length;
    E.score = E.items.filter(x => x.ok).length;
    E.pct = E.total ? Math.round(E.score / E.total * 100) : 0;
    E.subj = {}; E.lessons = {};
    E.items.forEach(x => {
      const a = E.subj[x.s] || (E.subj[x.s] = { c: 0, n: 0 }); a.n++; if (x.ok) a.c++;
      const k = x.s + ':' + x.ln, b = E.lessons[k] || (E.lessons[k] = { c: 0, n: 0 }); b.n++; if (x.ok) b.c++;
    });
    const old = rd(hkey(E.s));
    E.prev = old[old.length - 1] || null;
    const rec = { t: E.end, score: E.score, total: E.total, pct: E.pct, secs: E.secs, auto: E.auto, subj: E.subj, lessons: E.lessons };
    E.hist = [...old, rec].slice(-50);
    wr(hkey(E.s), E.hist);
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
      <p class="rv-q" dir="auto">${esc(pick(x.q, 'question'))}</p>
      <div class="opts">${oh}</div>
      ${ex ? `<section class="why rv-ex"><h3>${t.why}</h3><p dir="auto">${esc(ex)}</p></section>` : ''}
      ${!x.ok && wrs ? `<section class="why"><h3>${t.whyNo}</h3><ul>${wrs}</ul></section>` : ''}
      ${x.q.pageNumber != null ? `<p class="pgline"><i class="fa-solid fa-file-lines"></i> ${t.page} ${esc(x.q.pageNumber)}</p>` : ''}
      ${x.q.lessonQuote ? `<blockquote class="quote" dir="auto">${esc(x.q.lessonQuote)}</blockquote>` : ''}</article>`;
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
          <button class="btn big" data-x="backsub"><i class="fa-solid fa-arrow-left flip"></i> ${t.backSub}</button></div>
        <section class="panel"><h2><i class="fa-solid fa-circle-xmark"></i> ${t.wrongList} (${wrong.length})</h2>
          ${wrong.length ? `<div class="wrong-list">${wrong.map(x => `<div class="wl"><div class="rv-lesson" dir="auto">${esc(lt(x.l))}</div>
            <p dir="auto">${esc(pick(x.q, 'question'))}</p><div class="ans">
            <span class="yours" dir="auto">❌ ${t.yours}: ${x.skip ? t.skipped : ansTxt(x, x.sel)}</span>
            <span class="right" dir="auto">✅ ${t.right}: ${ansTxt(x, x.right)}</span></div></div>`).join('')}</div>` : `<div class="review-empty">${t.allGood}</div>`}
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
          <button class="btn big" data-x="pdf"><i class="fa-solid fa-file-pdf"></i> ${t.pdf}</button>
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
      case 'pdf': toast(T().pdfSoon); break;
      case 'again': openFullExam(); break;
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
    if ((v === 'home' || DATA[v]) && !confirm(T().leave)) { e.preventDefault(); e.stopPropagation(); }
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

  buildParticles();
  applyLang(lang);

  window.App = {
    COUNTS, TOTAL, I18N, applyLang, toast, go, getLang: () => lang,
    openSubjectExam, openFullExam, examActive: () => !!(E && E.view)
  };
})();