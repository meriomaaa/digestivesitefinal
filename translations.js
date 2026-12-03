/* =====================================================================
   translations.js  –  Phase 8
   ---------------------------------------------------------------------
   1) UI strings in 3 languages (ar / fr / en):
        I18N  home + navbar + Phase 6 (offline / language / badge)
        EX    exams (Phase 3)
        P4    spaced repetition + flashcards (Phase 4)
        AN5   annotations + PDF export (Phase 5)
        P7    challenge mode, stats dashboard, settings / reset (Phase 7)
        P8    upload your own lesson, my uploads, custom unit exam, subject/practice pages (Phase 8)
      The four tables below are the exact strings that used to live inside app.js.
      app.js now reads them from window.TR.
   2) CONTENT_TR  – optional overlay for QUESTION CONTENT (subject / lesson titles,
      questions, options, explanations). See the long comment above it.
   Load this file BEFORE app.js.
   ===================================================================== */
(function () {
  'use strict';

  const I18N = {
    ar: {
      brand: 'بنك أسئلة الجهاز الهضمي',
      title: '🩺 وحدة الجهاز الهضمي – بنك الأسئلة',
      subtitle: 'اختر مادة للتدريب، أو خض امتحان الوحدة الكامل.',
      wrong: 'الأسئلة الخاطئة', review: 'مراجعة', flash: 'البطاقات',
      anatomy: 'التشريح', histology: 'علم الأنسجة', physiology: 'الفيزيولوجيا', biochemistry: 'الكيمياء الحيوية',
      special: '🏆 محاكاة امتحان الوحدة الكاملة',
      caption: n => `${n} سؤالًا • مؤقت 60 دقيقة • تقرير مفصل + مقارنة مع محاولاتك السابقة.`,
      footer: 'صمم من طرف حليمة مريم',
      soon: 'هذه الصفحة ستتوفر في المراحل القادمة.',
      count: n => `${n} ${n <= 10 ? 'أسئلة' : 'سؤالًا'}`
    },
    fr: {
      brand: 'Banque Système Digestif',
      title: '🩺 Unité Système Digestif – Banque de questions',
      subtitle: "Choisissez une matière ou passez l'examen complet de l'unité.",
      wrong: 'Questions ratées', review: 'Révision', flash: 'Flashcards',
      anatomy: 'Anatomie', histology: 'Histologie', physiology: 'Physiologie', biochemistry: 'Biochimie',
      special: "🏆 Simulation d'examen – Unité complète",
      caption: n => `${n} questions • minuteur 60 min • Rapport détaillé + comparaison avec vos tentatives précédentes.`,
      footer: 'Conçu par HALIMA Meriem',
      soon: 'Cette page sera disponible dans les prochaines phases.',
      count: n => `${n} questions`
    },
    en: {
      brand: 'Digestive Question Bank',
      title: '🩺 Digestive System Unit – Question Bank',
      subtitle: 'Pick a subject to practice, or take the full unit exam.',
      wrong: 'Wrong Questions', review: 'Review', flash: 'Flashcards',
      anatomy: 'Anatomy', histology: 'Histology', physiology: 'Physiology', biochemistry: 'Biochemistry',
      special: '🏆 Full Unit Exam Simulation',
      caption: n => `${n} questions • 60-minute timer • Detailed report + comparison with your previous attempts.`,
      footer: 'Designed by HALIMA Meriem',
      soon: 'This page will be available in the next phases.',
      count: n => `${n} questions`
    }
  };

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

  const P4 = {
    ar: {
      title: 'المراجعة المتباعدة', sub: 'راجع أسئلتك الخاطئة في موعدها لتثبيت المعلومة في الذاكرة.',
      statDue: 'مستحقة اليوم', statTotal: 'إجمالي الأسئلة الخاطئة', statMast: 'أسئلة متقنة',
      subjects: 'المواد', interval: 'فترة المراجعة', i24: 'كل يوم (24 ساعة)', i48: 'كل يومين (48 ساعة)', i72: 'كل 3 أيام (72 ساعة)',
      intNote: h => `يصبح السؤال مستحقًا بعد ${h} ساعة من آخر مراجعة له.`,
      startDue: 'ابدأ مراجعة اليوم', startAll: 'راجع كل الأسئلة الخاطئة',
      today: 'مراجعة اليوم', todayEmpty: '🎉 لا توجد أسئلة مستحقة الآن. عد لاحقًا!',
      none: 'لا توجد أسئلة خاطئة بعد. كل إجابة خاطئة تُضاف هنا تلقائيًا.', noneFilter: 'لا توجد أسئلة خاطئة في المواد المحددة.',
      others: 'أسئلة خاطئة أخرى', dueNow: 'مستحق الآن', dueIn: (n, u) => `بعد ${n} ${u}`, units: { m: 'دقيقة', h: 'ساعة', d: 'يوم' },
      wrongN: n => `أخطأت ${n} ${n === 1 ? 'مرة' : 'مرات'}`, last: 'آخر مراجعة', streakT: 'إجابات صحيحة متتالية',
      rm: 'إزالة', rmAsk: 'إزالة هذا السؤال من قائمة المراجعة؟', rmToast: 'تمت إزالة السؤال من قائمة المراجعة',
      check: 'تحقق', next: 'التالي', finishRev: 'إنهاء المراجعة', quit: 'خروج',
      fbMastered: 'ممتاز! أجبت بشكل صحيح مرتين متتاليتين، وتمت إزالة السؤال من القائمة.',
      fbOne: 'صحيح! إجابة صحيحة أخرى وسيُزال السؤال من القائمة.', fbRight: 'إجابة صحيحة!',
      fbWrong: 'إجابة خاطئة. سيعود السؤال في موعد المراجعة القادم.', mastToast: '🏆 تم إتقان السؤال!',
      sumTitle: 'انتهت المراجعة', sumOk: 'صحيحة', sumNo: 'خاطئة', sumMast: 'تم إتقانها', more: 'جولة أخرى', dash: 'لوحة المراجعة', home: 'الرئيسية',
      fcAdd: '🃏 حوّل إلى بطاقة', fcIn: 'في البطاقات ✓', fcAdded: 'تمت الإضافة إلى البطاقات', fcRemoved: 'تمت الإزالة من البطاقات',
      fcTitle: '🃏 البطاقات التعليمية', fcAll: 'الكل', fcDeck: n => `${n} بطاقة`,
      fcEmpty: 'لا توجد بطاقات بعد. اضغط «حوّل إلى بطاقة» تحت أي سؤال لإضافته هنا.', fcEmptyF: 'لا توجد بطاقات في المواد المحددة.',
      fcPrev: 'السابقة', fcNext: 'التالية', fcShuffle: 'خلط', fcFlip: 'اقلب', fcRm: 'إزالة من المجموعة',
      fcTap: 'اضغط على البطاقة لقلبها', fcKeys: '← → للتنقل • مسافة لقلب البطاقة', fcAns: 'الإجابة الصحيحة',
      banner: n => `لديك ${n} ${n <= 10 ? 'أسئلة' : 'سؤالًا'} مستحقة للمراجعة الآن`
    },
    fr: {
      title: 'Révision espacée', sub: 'Révisez vos questions ratées au bon moment pour mieux les retenir.',
      statDue: "À réviser aujourd'hui", statTotal: 'Total des questions ratées', statMast: 'Questions maîtrisées',
      subjects: 'Matières', interval: 'Intervalle de révision', i24: 'Chaque jour (24 h)', i48: 'Tous les 2 jours (48 h)', i72: 'Tous les 3 jours (72 h)',
      intNote: h => `Une question devient due ${h} h après sa dernière révision.`,
      startDue: 'Commencer la révision du jour', startAll: 'Réviser toutes les questions ratées',
      today: 'Révision du jour', todayEmpty: '🎉 Rien à réviser pour le moment. Revenez plus tard !',
      none: "Aucune question ratée pour l'instant. Chaque mauvaise réponse est ajoutée ici automatiquement.", noneFilter: 'Aucune question ratée dans les matières sélectionnées.',
      others: 'Autres questions ratées', dueNow: 'À réviser', dueIn: (n, u) => `dans ${n} ${u}`, units: { m: 'min', h: 'h', d: 'j' },
      wrongN: n => `${n} erreur${n > 1 ? 's' : ''}`, last: 'Dernière révision', streakT: 'Bonnes réponses consécutives',
      rm: 'Retirer', rmAsk: 'Retirer cette question de la liste de révision ?', rmToast: 'Question retirée de la liste de révision',
      check: 'Vérifier', next: 'Suivant', finishRev: 'Terminer la révision', quit: 'Quitter',
      fbMastered: 'Excellent ! Deux bonnes réponses d’affilée : la question est retirée de la liste.',
      fbOne: 'Correct ! Encore une bonne réponse et la question sera retirée.', fbRight: 'Bonne réponse !',
      fbWrong: 'Mauvaise réponse. La question reviendra à la prochaine échéance.', mastToast: '🏆 Question maîtrisée !',
      sumTitle: 'Révision terminée', sumOk: 'Correctes', sumNo: 'Fausses', sumMast: 'Maîtrisées', more: 'Un autre tour', dash: 'Tableau de révision', home: 'Accueil',
      fcAdd: '🃏 Convertir en flashcard', fcIn: 'Dans les flashcards ✓', fcAdded: 'Ajoutée aux flashcards', fcRemoved: 'Retirée des flashcards',
      fcTitle: '🃏 Flashcards', fcAll: 'Toutes', fcDeck: n => `${n} carte${n > 1 ? 's' : ''}`,
      fcEmpty: 'Aucune carte pour le moment. Appuyez sur « Convertir en flashcard » sous une question pour l’ajouter ici.', fcEmptyF: 'Aucune carte dans les matières sélectionnées.',
      fcPrev: 'Précédente', fcNext: 'Suivante', fcShuffle: 'Mélanger', fcFlip: 'Retourner', fcRm: 'Retirer du paquet',
      fcTap: 'Touchez la carte pour la retourner', fcKeys: '← → pour naviguer • Espace pour retourner', fcAns: 'Bonne réponse',
      banner: n => `${n} question${n > 1 ? 's' : ''} à réviser maintenant`
    },
    en: {
      title: 'Spaced Review', sub: 'Revisit your wrong questions at the right time to lock them into memory.',
      statDue: 'Due today', statTotal: 'Total wrong questions', statMast: 'Mastered questions',
      subjects: 'Subjects', interval: 'Review interval', i24: 'Every day (24h)', i48: 'Every 2 days (48h)', i72: 'Every 3 days (72h)',
      intNote: h => `A question becomes due ${h} hours after its last review.`,
      startDue: "Start Today's Review", startAll: 'Review all wrong questions',
      today: "Today's Review", todayEmpty: '🎉 Nothing is due right now. Come back later!',
      none: 'No wrong questions yet. Every wrong answer is added here automatically.', noneFilter: 'No wrong questions in the selected subjects.',
      others: 'Other wrong questions', dueNow: 'Due now', dueIn: (n, u) => `in ${n}${u}`, units: { m: 'min', h: 'h', d: 'd' },
      wrongN: n => `Wrong ${n}×`, last: 'Last review', streakT: 'Correct in a row',
      rm: 'Remove', rmAsk: 'Remove this question from your review list?', rmToast: 'Question removed from review list',
      check: 'Check', next: 'Next', finishRev: 'Finish review', quit: 'Quit',
      fbMastered: 'Excellent! Two correct answers in a row, so this question was removed from your list.',
      fbOne: 'Correct! One more correct answer and it leaves your list.', fbRight: 'Correct!',
      fbWrong: 'Wrong answer. The question will come back at your next review.', mastToast: '🏆 Question mastered!',
      sumTitle: 'Review complete', sumOk: 'Correct', sumNo: 'Wrong', sumMast: 'Mastered', more: 'Another round', dash: 'Review dashboard', home: 'Home',
      fcAdd: '🃏 Convert to Flashcard', fcIn: 'In flashcards ✓', fcAdded: 'Added to flashcards', fcRemoved: 'Removed from flashcards',
      fcTitle: '🃏 Flashcards', fcAll: 'All', fcDeck: n => `${n} card${n > 1 ? 's' : ''}`,
      fcEmpty: 'No flashcards yet. Press “Convert to Flashcard” under any question to add it here.', fcEmptyF: 'No flashcards in the selected subjects.',
      fcPrev: 'Previous', fcNext: 'Next', fcShuffle: 'Shuffle', fcFlip: 'Flip', fcRm: 'Remove from deck',
      fcTap: 'Tap the card to flip it', fcKeys: '← → to navigate • Space to flip', fcAns: 'Correct answer',
      banner: n => `${n} question${n > 1 ? 's' : ''} due for review now`
    }
  };

  const AN5 = {
    ar: {
      btn: '✏️ تعديل وتعليق', edTitle: 'محرر التعليقات', hlLbl: 'أداة التظليل', hlHint: 'اختر لونًا ثم حدّد جزءًا من نص السؤال لتظليله.',
      cY: 'أصفر', cG: 'أخضر', cB: 'أزرق', erase: 'ممحاة التظليل', clearHl: 'مسح كل التظليل',
      drawLbl: 'الرسم الحر (قلم)', pen: 'لون القلم', size: 'السماكة', clearDraw: 'مسح الرسم', drawHint: 'ارسم بالفأرة أو بإصبعك.',
      noteLbl: 'ملاحظتك الشخصية', notePh: 'اكتب ملاحظتك هنا…', save: 'حفظ', cancel: 'إغلاق', del: 'حذف التعليقات',
      saved: '✅ تم حفظ التعليقات', deleted: 'تم حذف التعليقات', discard: 'لديك تعديلات غير محفوظة. هل تريد تجاهلها؟',
      quota: 'تعذّر الحفظ: مساحة التخزين ممتلئة. جرّب مسح الرسم أو حذف تعليقات قديمة.', savedLbl: 'تعليقاتك',
      pdfMistakes: '📄 تصدير أخطائي كملف PDF', pdfUnit: '📄 تصدير تقرير الامتحان الكامل للوحدة', pdfSubject: '📄 تصدير تقرير امتحان المادة',
      prep: 'جارٍ تجهيز ملف PDF…', page: (i, n) => `جارٍ إنشاء الصفحة ${i} من ${n}…`, done: '✅ تم إنشاء ملف PDF', fail: 'تعذّر إنشاء ملف PDF. حاول مرة أخرى.',
      noLib: 'مكتبات PDF لم تُحمَّل بعد. تحقق من الاتصال بالإنترنت ثم أعد المحاولة.', noMist: 'لا توجد أخطاء لتصديرها في المواد المحددة.',
      repMist: 'أخطائي – وحدة الجهاز الهضمي', repUnit: 'تقرير الامتحان الكامل – وحدة الجهاز الهضمي', repSub: 'تقرير الامتحان',
      generated: 'تاريخ الإنشاء', subjLbl: 'المواد', total: n => `${n} سؤالًا`, annLbl: 'ملاحظاتي', score: 'النتيجة', dateL: 'التاريخ', change: 'التغيّر',
      metric: 'المقياس', pctL: 'النسبة', lessonsL: 'الدروس'
    },
    fr: {
      btn: '✏️ Modifier & annoter', edTitle: "Éditeur d'annotations", hlLbl: 'Surligneur', hlHint: 'Choisissez une couleur, puis sélectionnez une partie du texte de la question.',
      cY: 'Jaune', cG: 'Vert', cB: 'Bleu', erase: 'Gomme de surlignage', clearHl: 'Effacer tout le surlignage',
      drawLbl: 'Dessin à main levée (crayon)', pen: 'Couleur du crayon', size: 'Épaisseur', clearDraw: 'Effacer le dessin', drawHint: 'Dessinez à la souris ou au doigt.',
      noteLbl: 'Ma note personnelle', notePh: 'Écrivez votre note ici…', save: 'Enregistrer', cancel: 'Fermer', del: 'Supprimer les annotations',
      saved: '✅ Annotations enregistrées', deleted: 'Annotations supprimées', discard: 'Modifications non enregistrées. Les abandonner ?',
      quota: "Échec de l'enregistrement : stockage plein. Effacez le dessin ou supprimez d'anciennes annotations.", savedLbl: 'Vos annotations',
      pdfMistakes: '📄 Exporter mes erreurs en PDF', pdfUnit: "📄 Exporter le rapport complet de l'examen", pdfSubject: "📄 Exporter le rapport de l'examen de la matière",
      prep: 'Préparation du PDF…', page: (i, n) => `Création de la page ${i} sur ${n}…`, done: '✅ PDF créé', fail: 'Impossible de créer le PDF. Réessayez.',
      noLib: "Les bibliothèques PDF ne sont pas chargées. Vérifiez votre connexion et réessayez.", noMist: 'Aucune erreur à exporter dans les matières sélectionnées.',
      repMist: 'Mes erreurs – Unité Système Digestif', repUnit: "Rapport d'examen complet – Unité Système Digestif", repSub: "Rapport d'examen",
      generated: 'Généré le', subjLbl: 'Matières', total: n => `${n} question${n > 1 ? 's' : ''}`, annLbl: 'Mes annotations', score: 'Score', dateL: 'Date', change: 'Évolution',
      metric: 'Indicateur', pctL: 'Pourcentage', lessonsL: 'Leçons'
    },
    en: {
      btn: '✏️ Edit & Annotate', edTitle: 'Annotation editor', hlLbl: 'Highlighter', hlHint: 'Pick a colour, then select part of the question text to highlight it.',
      cY: 'Yellow', cG: 'Green', cB: 'Blue', erase: 'Highlight eraser', clearHl: 'Clear all highlights',
      drawLbl: 'Freehand drawing (pencil)', pen: 'Pencil colour', size: 'Thickness', clearDraw: 'Clear drawing', drawHint: 'Draw with your mouse or finger.',
      noteLbl: 'My personal note', notePh: 'Write your note here…', save: 'Save', cancel: 'Close', del: 'Delete annotations',
      saved: '✅ Annotations saved', deleted: 'Annotations deleted', discard: 'You have unsaved changes. Discard them?',
      quota: 'Could not save: storage is full. Try clearing the drawing or deleting old annotations.', savedLbl: 'Your annotations',
      pdfMistakes: '📄 Export My Mistakes as PDF', pdfUnit: '📄 Export Full Unit Exam Report', pdfSubject: '📄 Export Subject Exam Report',
      prep: 'Preparing PDF…', page: (i, n) => `Building page ${i} of ${n}…`, done: '✅ PDF created', fail: 'Could not create the PDF. Please try again.',
      noLib: 'The PDF libraries have not loaded. Check your connection and try again.', noMist: 'No mistakes to export for the selected subjects.',
      repMist: 'My Mistakes – Digestive System Unit', repUnit: 'Full Unit Exam Report – Digestive System', repSub: 'Exam Report',
      generated: 'Generated', subjLbl: 'Subjects', total: n => `${n} question${n > 1 ? 's' : ''}`, annLbl: 'My annotations', score: 'Score', dateL: 'Date', change: 'Change',
      metric: 'Metric', pctL: 'Percent', lessonsL: 'Lessons'
    }
  };

  /* ---------------------------------------------------------------
     Phase 6 UI strings (merged into I18N so data-i18n="..." works)
     --------------------------------------------------------------- */
  Object.assign(I18N.ar, {
    offline: 'تحميل للاستخدام دون إنترنت',
    offlineAria: 'تحميل الموقع للاستخدام دون اتصال بالإنترنت',
    offlineBar: 'أنت غير متصل بالإنترنت – كل الميزات ما زالت تعمل.',
    offlineReadyLbl: 'متاح دون إنترنت',
    offlineBusy: (d, t) => `جارٍ التحميل… ${d}/${t}`,
    offlineReady: 'الموقع جاهز للاستخدام دون إنترنت ✓',
    offlineFail: 'تعذّر إكمال التحميل. تحقق من الاتصال ثم أعد المحاولة.',
    offlineNeedNet: 'اتصل بالإنترنت مرة واحدة لتحميل الموقع.',
    offlineUnsupported: 'هذا المتصفح لا يدعم الاستخدام دون إنترنت (يتطلب HTTPS أو localhost).',
    wentOffline: 'أنت الآن غير متصل بالإنترنت',
    backOnline: 'عاد الاتصال بالإنترنت',
    swUpdated: 'يتوفر إصدار أحدث، وسيُطبَّق عند فتح الموقع في المرة القادمة.',
    langAria: 'تغيير اللغة (العربية ← Français ← English)',
    langNames: { ar: 'العربية', fr: 'الفرنسية', en: 'الإنجليزية' },
    langToast: n => `اللغة: ${n}`,
    tu: 'الترجمة غير متوفرة',
    tuTitle: 'لا تتوفر ترجمة لهذا المحتوى بلغتك، لذلك يُعرض بلغة أخرى.'
  });
  Object.assign(I18N.fr, {
    offline: 'Télécharger pour usage hors ligne',
    offlineAria: 'Télécharger le site pour une utilisation hors ligne',
    offlineBar: 'Vous êtes hors ligne – toutes les fonctions restent disponibles.',
    offlineReadyLbl: 'Disponible hors ligne',
    offlineBusy: (d, t) => `Téléchargement… ${d}/${t}`,
    offlineReady: 'Le site est prêt hors ligne ✓',
    offlineFail: 'Téléchargement incomplet. Vérifiez votre connexion et réessayez.',
    offlineNeedNet: 'Connectez-vous à Internet une fois pour télécharger le site.',
    offlineUnsupported: "Ce navigateur ne prend pas en charge le mode hors ligne (HTTPS ou localhost requis).",
    wentOffline: 'Vous êtes maintenant hors ligne',
    backOnline: 'Connexion rétablie',
    swUpdated: "Une nouvelle version est disponible. Elle s'appliquera à la prochaine ouverture du site.",
    langAria: 'Changer de langue (AR → FR → EN)',
    langNames: { ar: 'Arabe', fr: 'Français', en: 'Anglais' },
    langToast: n => `Langue : ${n}`,
    tu: 'Traduction indisponible',
    tuTitle: "Ce contenu n'est pas traduit dans votre langue ; il est affiché dans une autre langue."
  });
  Object.assign(I18N.en, {
    offline: 'Download for Offline Use',
    offlineAria: 'Download the site for offline use',
    offlineBar: "You're offline – every feature still works.",
    offlineReadyLbl: 'Available offline',
    offlineBusy: (d, t) => `Downloading… ${d}/${t}`,
    offlineReady: 'Site is ready offline ✓',
    offlineFail: 'Download incomplete. Check your connection and try again.',
    offlineNeedNet: 'Connect to the internet once to download the site.',
    offlineUnsupported: 'This browser does not support offline mode (HTTPS or localhost required).',
    wentOffline: 'You are now offline',
    backOnline: 'Back online',
    swUpdated: 'A new version is ready. It will apply the next time you open the site.',
    langAria: 'Change language (AR → FR → EN)',
    langNames: { ar: 'Arabic', fr: 'French', en: 'English' },
    langToast: n => `Language: ${n}`,
    tu: 'Translation unavailable',
    tuTitle: 'This content is not translated into your language, so it is shown in another language.'
  });

  /* ---------------------------------------------------------------
     CONTENT_TR – optional translation overlay for question content.
     ---------------------------------------------------------------
     The data-*.js files already carry fields per language
       (question / questionFr / questionEn, options / optionsFr / optionsEn,
        explanation / explanationFr / explanationEn, title / titleFr / titleEn, ...).
     app.js looks for text in this order (first non-empty wins):
        1. CONTENT_TR[lang]            (this overlay – add translations here)
        2. the data field for lang     (e.g. questionEn)
        3. Arabic                      (fallback required by the spec)
        4. French, then English
     If the text shown is NOT in the requested language, a
     "Translation unavailable" badge is displayed next to it.

     To add a translation, fill the table for that language, e.g.:

       CONTENT_TR.en.subjects.anatomy = 'Anatomy';
       CONTENT_TR.en.lessons['physiology_lesson1'] = 'The oro-oesophageal phase of digestion';
       CONTENT_TR.en.questions['physiology_q1'] = {
         question: 'Regarding salivary secretion:',
         options: ['A text', 'B text', 'C text', 'D text', 'E text'],   // all 5, in the original order
         explanation: 'Why C is correct…',                              // optional
         wrongExplanations: ['', '', '', '', '']                        // optional
       };

     Options are only used when the array is complete (every item non-empty),
     so the lettering (A–E) and correctIndex always stay aligned.
     --------------------------------------------------------------- */
  const CONTENT_TR = {
    ar: { subjects: {}, lessons: {}, questions: {} },
    fr: { subjects: {}, lessons: {}, questions: {} },
    en: { subjects: {}, lessons: {}, questions: {} }
  };

  /* ---------------------------------------------------------------
     Phase 7 – static home strings (merged into I18N so data-i18n works)
     --------------------------------------------------------------- */
  Object.assign(I18N.ar, {
    challengeCard: '⚔️ تحدَّ صديقًا',
    challengeCap: 'العبا بالتناوب على جهاز واحد: كل لاعب يجيب عن سؤال، ومن يجمع أكثر النقاط يفوز!',
    settingsAria: 'الإعدادات'
  });
  Object.assign(I18N.fr, {
    challengeCard: '⚔️ Défier un ami',
    challengeCap: 'Jouez à tour de rôle sur le même appareil : le meilleur score gagne !',
    settingsAria: 'Paramètres'
  });
  Object.assign(I18N.en, {
    challengeCard: '⚔️ Challenge a Friend',
    challengeCap: 'Pass & play on one device: take turns answering, highest score wins!',
    settingsAria: 'Settings'
  });

  /* ---------------------------------------------------------------
     Phase 7 – challenge mode, stats dashboard, settings / reset
     --------------------------------------------------------------- */
  const P7 = {
    ar: {
      chTitle: '⚔️ تحدَّ صديقًا', chSub: 'العبا بالتناوب على نفس الجهاز. من يجمع أكثر النقاط يفوز!',
      p1Lbl: 'اللاعب الأول', p2Lbl: 'اللاعب الثاني', p1Ph: 'اسم اللاعب الأول', p2Ph: 'اسم اللاعب الثاني',
      defP1: 'اللاعب 1', defP2: 'اللاعب 2',
      subjLbl: 'المادة', allSubj: 'كل المواد', numLbl: 'عدد الأسئلة',
      numHint: m => `عدد زوجي فقط ليحصل كل لاعب على نفس عدد الأدوار (الحد الأقصى ${m}).`,
      minus: 'أقل', plus: 'أكثر', startCh: 'ابدأ التحدي', back: 'رجوع',
      turn: n => `دور ${n}`, qOf: (i, n) => `السؤال ${i} من ${n}`, pts: 'نقطة',
      check: 'تأكيد الإجابة', next: 'التالي', pass: n => `مرّر الجهاز إلى ${n}`, seeRes: 'عرض النتيجة',
      okMsg: '✅ إجابة صحيحة! +1', noMsg: '❌ إجابة خاطئة', quit: 'إنهاء اللعبة',
      leave: 'التحدي جارٍ. هل تريد المغادرة؟ سيضيع التقدم.',
      winner: n => `${n} يفوز! 🎉`, tie: 'تعادل! 🤝', tieSub: 'كلاكما بمستوى متقارب. جولة أخرى؟',
      finalScore: 'النتيجة النهائية', correctL: 'إجابات صحيحة', accL: 'الدقة', streakL: 'أفضل سلسلة',
      again: 'العب مجددًا', changeSet: 'تغيير الإعدادات', home: 'الرئيسية',
      notEnough: 'لا توجد أسئلة كافية لهذا الاختيار.',
      stTitle: '📊 إحصائياتي', stAns: 'الأسئلة المُجاب عنها', stAcc: 'الدقة الإجمالية',
      stBest: 'أفضل نتيجة في امتحان الوحدة', stFc: 'البطاقات', stWrong: 'الأسئلة الخاطئة المتبقية',
      stLast: 'آخر امتحان وحدة', stNoExam: 'لا يوجد بعد', stBySubj: 'حسب المادة',
      colAns: 'أُجيب عنها', colAcc: 'الدقة', colWrong: 'خاطئة متبقية',
      stEmpty: 'ابدأ بالتدرّب أو بامتحان الوحدة لتظهر إحصائياتك هنا.',
      stChal: n => `⚔️ تحديات لُعبت: ${n}`,
      setTitle: '⚙️ الإعدادات', resetHead: 'البيانات', resetBtn: 'مسح كل البيانات',
      resetDesc: 'يحذف من هذا الجهاز سجل الامتحانات والأسئلة الخاطئة والبطاقات والتعليقات ونتائج التحديات. يبقى اختيار اللغة.',
      resetAsk: 'حذف كل بياناتك؟', resetWarn: 'لا يمكن التراجع عن هذا الإجراء. سيتم حذف:',
      resetList: ['سجل الامتحانات والإحصائيات', 'قائمة المراجعة (الأسئلة الخاطئة)', 'بطاقات الحفظ', 'التظليل والملاحظات والرسومات', 'نتائج التحديات'],
      resetYes: 'نعم، احذف كل شيء', resetDone: 'تم حذف كل البيانات ✓', close: 'إغلاق', cancel: 'إلغاء'
    },
    fr: {
      chTitle: '⚔️ Défier un ami', chSub: 'Jouez à tour de rôle sur le même appareil. Le meilleur score gagne !',
      p1Lbl: 'Joueur 1', p2Lbl: 'Joueur 2', p1Ph: 'Nom du joueur 1', p2Ph: 'Nom du joueur 2',
      defP1: 'Joueur 1', defP2: 'Joueur 2',
      subjLbl: 'Matière', allSubj: 'Toutes les matières', numLbl: 'Nombre de questions',
      numHint: m => `Nombre pair uniquement, pour que chacun joue autant de tours (max ${m}).`,
      minus: 'Moins', plus: 'Plus', startCh: 'Lancer le défi', back: 'Retour',
      turn: n => `Au tour de ${n}`, qOf: (i, n) => `Question ${i} sur ${n}`, pts: 'pts',
      check: 'Valider', next: 'Suivant', pass: n => `Passer l'appareil à ${n}`, seeRes: 'Voir le résultat',
      okMsg: '✅ Bonne réponse ! +1', noMsg: '❌ Mauvaise réponse', quit: 'Quitter la partie',
      leave: 'Un défi est en cours. Quitter ? La progression sera perdue.',
      winner: n => `${n} gagne ! 🎉`, tie: 'Égalité ! 🤝', tieSub: 'Vous êtes au coude-à-coude. Une revanche ?',
      finalScore: 'Score final', correctL: 'Bonnes réponses', accL: 'Précision', streakL: 'Meilleure série',
      again: 'Rejouer', changeSet: 'Modifier les réglages', home: 'Accueil',
      notEnough: 'Pas assez de questions pour cette sélection.',
      stTitle: '📊 Mes statistiques', stAns: 'Questions répondues', stAcc: 'Précision globale',
      stBest: "Meilleur score à l'examen d'unité", stFc: 'Flashcards', stWrong: 'Questions ratées restantes',
      stLast: "Dernier examen d'unité", stNoExam: 'Aucun pour le moment', stBySubj: 'Par matière',
      colAns: 'Répondues', colAcc: 'Précision', colWrong: 'Ratées restantes',
      stEmpty: "Entraînez-vous ou passez l'examen d'unité pour voir vos statistiques ici.",
      stChal: n => `⚔️ Défis joués : ${n}`,
      setTitle: '⚙️ Paramètres', resetHead: 'Données', resetBtn: 'Réinitialiser toutes les données',
      resetDesc: "Supprime de cet appareil l'historique des examens, les questions ratées, les flashcards, les annotations et les résultats des défis. Votre langue est conservée.",
      resetAsk: 'Supprimer TOUTES vos données ?', resetWarn: 'Action irréversible. Seront supprimés :',
      resetList: ["Historique des examens et statistiques", 'Liste de révision (questions ratées)', 'Flashcards', 'Surlignages, notes et dessins', 'Résultats des défis'],
      resetYes: 'Oui, tout supprimer', resetDone: 'Toutes les données ont été supprimées ✓', close: 'Fermer', cancel: 'Annuler'
    },
    en: {
      chTitle: '⚔️ Challenge a Friend', chSub: 'Pass & play on one device. Highest score wins!',
      p1Lbl: 'Player 1', p2Lbl: 'Player 2', p1Ph: 'Player 1 name', p2Ph: 'Player 2 name',
      defP1: 'Player 1', defP2: 'Player 2',
      subjLbl: 'Subject', allSubj: 'All subjects', numLbl: 'Number of questions',
      numHint: m => `Even numbers only, so both players get the same number of turns (max ${m}).`,
      minus: 'Fewer', plus: 'More', startCh: 'Start Challenge', back: 'Back',
      turn: n => `${n}'s turn`, qOf: (i, n) => `Question ${i} of ${n}`, pts: 'pts',
      check: 'Lock in answer', next: 'Next', pass: n => `Pass to ${n}`, seeRes: 'See results',
      okMsg: '✅ Correct! +1', noMsg: '❌ Wrong answer', quit: 'Quit game',
      leave: 'A challenge is in progress. Leave? Progress will be lost.',
      winner: n => `${n} wins! 🎉`, tie: "It's a tie! 🤝", tieSub: 'Neck and neck. Rematch?',
      finalScore: 'Final score', correctL: 'Correct', accL: 'Accuracy', streakL: 'Best streak',
      again: 'Play Again', changeSet: 'Change settings', home: 'Home',
      notEnough: 'Not enough questions for this selection.',
      stTitle: '📊 My Stats', stAns: 'Questions answered', stAcc: 'Overall accuracy',
      stBest: 'Best Unit Exam score', stFc: 'Flashcards', stWrong: 'Wrong questions left',
      stLast: 'Last Unit Exam', stNoExam: 'None yet', stBySubj: 'By subject',
      colAns: 'Answered', colAcc: 'Accuracy', colWrong: 'Wrong left',
      stEmpty: 'Start practicing or take the Unit Exam to see your stats here.',
      stChal: n => `⚔️ Challenges played: ${n}`,
      setTitle: '⚙️ Settings', resetHead: 'Data', resetBtn: 'Reset all data',
      resetDesc: 'Deletes exam history, wrong-question list, flashcards, annotations and challenge results from this device. Your language choice is kept.',
      resetAsk: 'Delete ALL your data?', resetWarn: 'This cannot be undone. The following will be deleted:',
      resetList: ['Exam history and statistics', 'Review list (wrong questions)', 'Flashcards', 'Highlights, notes and drawings', 'Challenge results'],
      resetYes: 'Yes, delete everything', resetDone: 'All data deleted ✓', close: 'Close', cancel: 'Cancel'
    }
  };


  /* =====================================================================
     Phase 8 – "Upload Your Own Lesson" (JSON upload + manual entry),
     "My Uploaded Lessons", Custom Unit Exam.
     Home-page strings go into I18N (data-i18n); everything else lives in P8.
     ===================================================================== */
  Object.assign(I18N.ar, {
    uploadCard: '📤 ارفع درسك الخاص',
    uploadCap: 'أضف أسئلتك بملف JSON أو يدويًا؛ تعمل مثل بقية المواد: تدريب، مراجعة، بطاقات، إحصائيات وتحدٍّ.',
    customExamCard: '🏆 امتحان الوحدة المخصص',
    customExamCap: 'يشمل أسئلة المواد الأربع + أسئلتك المرفوعة. امتحان الوحدة الكامل أعلاه يبقى ثابتًا بـ 40 سؤالًا.',
    myUploads: '📚 دروسي المرفوعة',
    exportAll: '📤 تصدير كل ما رفعته'
  });
  Object.assign(I18N.fr, {
    uploadCard: '📤 Ajouter votre propre leçon',
    uploadCap: 'Ajoutez vos questions par fichier JSON ou à la main ; elles fonctionnent comme les autres matières : entraînement, révision, flashcards, statistiques et défi.',
    customExamCard: "🏆 Examen d'unité personnalisé",
    customExamCap: "Inclut les questions des 4 matières + vos questions ajoutées. L'examen complet ci-dessus reste fixe à 40 questions.",
    myUploads: '📚 Mes leçons ajoutées',
    exportAll: '📤 Exporter tout ce que j\u2019ai ajouté'
  });
  Object.assign(I18N.en, {
    uploadCard: '📤 Upload Your Own Lesson',
    uploadCap: 'Add your own questions from a JSON file or by hand. They work like any other subject: practice, review, flashcards, stats and challenge.',
    customExamCard: '🏆 Custom Unit Exam',
    customExamCap: 'Includes the 4 built-in subjects + your uploaded questions. The Full Unit Exam above stays fixed at 40 questions.',
    myUploads: '📚 My Uploaded Lessons',
    exportAll: '📤 Export All My Uploads'
  });

  const P8 = {
    ar: {
      langAr: 'العربية', langFr: 'الفرنسية', langEn: 'الإنجليزية',
      mineTag: 'مرفوع من طرفي', mineOf: n => `${n} (دروسي)`,
      meta: (l, q) => `${l} ${l <= 10 ? 'دروس' : 'درسًا'} • ${q} ${q <= 10 ? 'أسئلة' : 'سؤالًا'}`,
      qCount: n => `${n} ${n <= 10 ? 'أسئلة' : 'سؤالًا'}`,
      edit: 'تعديل', del: 'حذف', cancel: 'إلغاء', close: 'إغلاق', home: 'الرئيسية',
      discard: 'لديك تغييرات غير محفوظة. هل تريد تجاهلها؟',
      // upload modal
      upTitle: '📤 ارفع درسك الخاص', tabJson: '📄 رفع ملف JSON', tabManual: '✍️ إضافة سؤال يدويًا',
      jsonNote: 'اختر ملف JSON بنفس بنية ملفات الأسئلة (مادة ← دروس ← أسئلة). سيتم فحصه ثم عرض معاينة قبل الحفظ، وما ترفعه يُضاف إلى ما لديك ولا يستبدل أي شيء، ولا يمس الأسئلة الأصلية.',
      chooseFile: 'اختر ملف .json', dropHint: 'أو اسحب الملف وأفلته هنا',
      tplBtn: '📥 تحميل نموذج JSON', uploadBtn: '📤 رفع',
      noFile: 'اختر ملفًا أولًا.', notJson: 'الملف ليس بصيغة .json.', readFail: 'تعذّرت قراءة الملف.',
      bigConfirm: mb => `حجم الملف ${mb} ميغابايت وهو يتجاوز 5 ميغابايت. قد يكون بطيئًا وقد تمتلئ مساحة التخزين في المتصفح. هل تريد المتابعة؟`,
      bigWarn: mb => `⚠️ الملف كبير (${mb} ميغابايت). إن امتلأ التخزين فلن يتم الحفظ.`,
      okValid: n => `✅ الملف صالح: ${n} سؤالًا جاهزًا للرفع.`,
      skipped: n => `⚠️ تم تجاهل ${n} عنصرًا غير صالح، وسيُرفع الباقي.`,
      noneValid: '❌ لا يوجد أي سؤال صالح في هذا الملف، لذلك لن يُحفظ شيء.',
      problems: 'تفاصيل المشاكل', moreProblems: n => `… و${n} أخرى`,
      pvSubj: n => `${n} مادة`, pvLess: n => `${n} درسًا`, pvQ: n => `${n} سؤالًا`,
      pvNew: n => `${n} جديدة`, pvMerge: n => `${n} ستُدمج مع موجود`, pvDup: n => `${n} مكررة (ستُتجاهل)`,
      pvList: 'معاينة (أول الأسئلة)',
      savedN: n => `✅ تم حفظ ${n} سؤالًا`, saveFail: 'تعذّر الحفظ: مساحة التخزين ممتلئة. احذف بعض ما رفعته أو قلّل حجم الملف.',
      nothingNew: 'كل هذه الأسئلة موجودة مسبقًا، فلم تتم إضافة شيء.',
      msg: {
        json: (loc, x) => `الملف ليس JSON صالحًا: ${x}`,
        shape: () => 'بنية الملف غير مفهومة: المطلوب مادة فيها lessons، أو مصفوفة مواد، أو { "subjects": [...] }.',
        subjTitle: loc => `${loc}: عنوان المادة مفقود (subjectTitle أو subject).`,
        noLessons: loc => `${loc}: لا توجد دروس (lessons).`,
        noQs: loc => `${loc}: الدرس لا يحتوي أسئلة (questions).`,
        qText: loc => `${loc}: نص السؤال مفقود (question / questionFr / questionEn).`,
        qOpts: loc => `${loc}: يلزم من 2 إلى 8 خيارات غير فارغة (options).`,
        qCorrect: loc => `${loc}: الإجابة الصحيحة غير صالحة (correctIndex يبدأ من 0 أو correctIndices).`,
        qLong: loc => `${loc}: أحد النصوص طويل جدًا.`,
        notObj: loc => `${loc}: العنصر ليس كائنًا صالحًا.`,
        wLessonTitle: (loc, k) => `${loc}: لا عنوان للدرس، سُمّي "Lesson ${k}".`,
        wOptLang: (loc, x) => `${loc}: خيارات ${x} لا تطابق عدد الخيارات الأساسية، فتم تجاهلها.`,
        wWrongExp: loc => `${loc}: wrongExplanations لا تطابق عدد الخيارات، فتم تجاهلها.`,
        wSubjName: loc => `${loc}: لا عنوان للمادة، استُعمل اسم المعرّف.`
      },
      // manual form
      fSubject: 'المادة', newSubject: '➕ مادة جديدة…', myGroup: 'موادي', builtGroup: 'المواد الأساسية',
      fSubjTitle: 'عنوان المادة الجديدة', fLesson: 'الدرس', newLesson: '➕ درس جديد…', fLessonTitle: 'عنوان الدرس الجديد',
      atLeastOne: 'عنوان واحد على الأقل',
      fQuestion: 'نص السؤال', fQOptional: 'اختياري', optLbl: 'الخيار', fOptions: 'الخيارات (اترك خيارًا فارغًا لاستعمال أقل من 4)',
      fCorrect: 'اختر الإجابة الصحيحة', optTr: 'ترجمة الخيارات (اختياري)', fExpl: 'التفسير (اختياري)', explTr: 'ترجمة التفسير (اختياري)',
      fPage: 'رقم الصفحة (اختياري)', fQuote: 'اقتباس من الدرس (اختياري)',
      saveQ: '💾 حفظ السؤال', saveAdd: '➕ حفظ وإضافة آخر', saveChanges: '💾 حفظ التعديلات',
      qSaved: '✅ تم حفظ السؤال', qUpdated: '✅ تم تحديث السؤال', qSavedMore: '✅ تم الحفظ — أضف السؤال التالي',
      vSubj: 'أدخل عنوان المادة الجديدة.', vLesson: 'اختر درسًا أو أدخل عنوانًا لدرس جديد.',
      vQText: 'اكتب نص السؤال (بلغة واحدة على الأقل).', vOpts: 'أدخل خيارين على الأقل.', vCorrect: 'اختر إجابة صحيحة (ويجب ألا يكون خيارها فارغًا).',
      vOptTr: lg => `ترجمة الخيارات (${lg}): إمّا أن تملأ كل الخيارات المستعملة أو تتركها كلها فارغة.`,
      // my uploads / manage
      manageTitle: 'تعديل ما رفعته', subjTitles: 'عنوان المادة', lessonTitles: 'عناوين الدرس', saveTitles: '💾 حفظ العناوين', titlesSaved: '✅ تم حفظ العناوين',
      vTitle: 'كل مادة ودرس يحتاج عنوانًا واحدًا على الأقل.',
      addQ: '➕ إضافة سؤال', addQSub: '➕ أضف سؤالًا', delQ: 'حذف السؤال', delLesson: 'حذف الدرس', noQsLeft: 'لا توجد أسئلة.',
      delAsk: n => `حذف «${n}»؟`, delWarn: (l, q) => `سيتم حذف ${l} من الدروس و${q} من الأسئلة نهائيًا من هذا الجهاز، مع إزالتها من المراجعة والبطاقات. لا يمكن التراجع (يمكنك تصدير نسخة احتياطية أولًا).`,
      delYes: 'نعم، احذف', delDone: 'تم الحذف ✓',
      delQAsk: 'حذف هذا السؤال نهائيًا؟', delLAsk: 'حذف هذا الدرس مع كل أسئلته؟',
      exportDone: n => `✅ تم تصدير ${n} سؤالًا`, exportNone: 'لا توجد دروس مرفوعة لتصديرها.',
      // custom exam
      ceShort: '🏆 امتحان الوحدة المخصص', ceTitle: '🏆 امتحان الوحدة المخصص',
      ceRule1: n => `${n} سؤالًا من كل المواد، بما فيها أسئلتك المرفوعة.`,
      ceRule2: m => `المدة ${m} دقيقة (تزيد تلقائيًا مع عدد الأسئلة).`,
      ceRule3: 'يُسلَّم تلقائيًا عند انتهاء الوقت.',
      ceRule4: 'له سجل محاولات خاص به، ولا يؤثر في أفضل نتيجة لامتحان الوحدة الكامل (40 سؤالًا).',
      pdfCustom: 'تقرير امتحان الوحدة المخصص',
      // subject page + practice
      allQ: 'كل الأسئلة', subjExam: '⏱️ محاكاة امتحان المادة', lessonLbl: 'درس',
      subjEmpty: 'لا توجد أسئلة في هذه المادة بعد.',
      check: 'تحقق', next: 'التالي', finishP: 'إنهاء', backSubj: 'العودة إلى المادة',
      doneTitle: '🏁 انتهى التدريب', scoreLbl: 'الإجابات الصحيحة', againP: 'تدرّب مجددًا', wrongOnly: 'أخطائي فقط',
      pracNote: 'الأسئلة الخاطئة تُضاف تلقائيًا إلى المراجعة.'
    },
    fr: {
      langAr: 'Arabe', langFr: 'Français', langEn: 'Anglais',
      mineTag: 'Ajouté par moi', mineOf: n => `${n} (mes leçons)`,
      meta: (l, q) => `${l} leçon${l > 1 ? 's' : ''} • ${q} question${q > 1 ? 's' : ''}`,
      qCount: n => `${n} question${n > 1 ? 's' : ''}`,
      edit: 'Modifier', del: 'Supprimer', cancel: 'Annuler', close: 'Fermer', home: 'Accueil',
      discard: 'Vous avez des modifications non enregistrées. Les abandonner ?',
      upTitle: '📤 Ajouter votre propre leçon', tabJson: '📄 Importer un fichier JSON', tabManual: '✍️ Ajouter une question',
      jsonNote: "Choisissez un fichier JSON avec la même structure que les fichiers de questions (matière → leçons → questions). Il est vérifié puis prévisualisé avant l'enregistrement ; ce que vous importez s'ajoute à l'existant, sans rien remplacer et sans toucher aux questions intégrées.",
      chooseFile: 'Choisir un fichier .json', dropHint: 'ou glissez-déposez le fichier ici',
      tplBtn: '📥 Télécharger le modèle JSON', uploadBtn: '📤 Importer',
      noFile: "Choisissez d'abord un fichier.", notJson: "Le fichier n'est pas un .json.", readFail: 'Impossible de lire le fichier.',
      bigConfirm: mb => `Ce fichier fait ${mb} Mo (plus de 5 Mo). L'import peut être lent et le stockage du navigateur peut être saturé. Continuer ?`,
      bigWarn: mb => `⚠️ Fichier volumineux (${mb} Mo). Si le stockage est plein, l'enregistrement échouera.`,
      okValid: n => `✅ Fichier valide : ${n} question${n > 1 ? 's' : ''} prête${n > 1 ? 's' : ''} à importer.`,
      skipped: n => `⚠️ ${n} élément${n > 1 ? 's' : ''} invalide${n > 1 ? 's' : ''} ignoré${n > 1 ? 's' : ''} ; le reste sera importé.`,
      noneValid: "❌ Aucune question valide dans ce fichier : rien ne sera enregistré.",
      problems: 'Détail des problèmes', moreProblems: n => `… et ${n} autre(s)`,
      pvSubj: n => `${n} matière${n > 1 ? 's' : ''}`, pvLess: n => `${n} leçon${n > 1 ? 's' : ''}`, pvQ: n => `${n} question${n > 1 ? 's' : ''}`,
      pvNew: n => `${n} nouvelle(s)`, pvMerge: n => `${n} fusionnée(s) avec l'existant`, pvDup: n => `${n} doublon(s) (ignoré(s))`,
      pvList: 'Aperçu (premières questions)',
      savedN: n => `✅ ${n} question${n > 1 ? 's' : ''} enregistrée${n > 1 ? 's' : ''}`, saveFail: "Enregistrement impossible : le stockage est plein. Supprimez des leçons ajoutées ou réduisez le fichier.",
      nothingNew: 'Toutes ces questions existent déjà : rien à ajouter.',
      msg: {
        json: (loc, x) => `Le fichier n'est pas un JSON valide : ${x}`,
        shape: () => 'Structure non reconnue : attendu une matière avec « lessons », un tableau de matières ou { "subjects": [...] }.',
        subjTitle: loc => `${loc} : titre de la matière manquant (subjectTitle ou subject).`,
        noLessons: loc => `${loc} : aucune leçon (lessons).`,
        noQs: loc => `${loc} : la leçon ne contient aucune question (questions).`,
        qText: loc => `${loc} : texte de la question manquant (question / questionFr / questionEn).`,
        qOpts: loc => `${loc} : 2 à 8 options non vides requises (options).`,
        qCorrect: loc => `${loc} : bonne réponse invalide (correctIndex à partir de 0, ou correctIndices).`,
        qLong: loc => `${loc} : un des textes est trop long.`,
        notObj: loc => `${loc} : élément invalide (objet attendu).`,
        wLessonTitle: (loc, k) => `${loc} : leçon sans titre, nommée « Lesson ${k} ».`,
        wOptLang: (loc, x) => `${loc} : les options ${x} n'ont pas le même nombre que les options principales ; ignorées.`,
        wWrongExp: loc => `${loc} : wrongExplanations ne correspond pas au nombre d'options ; ignoré.`,
        wSubjName: loc => `${loc} : matière sans titre, l'identifiant sert de nom.`
      },
      fSubject: 'Matière', newSubject: '➕ Nouvelle matière…', myGroup: 'Mes matières', builtGroup: 'Matières intégrées',
      fSubjTitle: 'Titre de la nouvelle matière', fLesson: 'Leçon', newLesson: '➕ Nouvelle leçon…', fLessonTitle: 'Titre de la nouvelle leçon',
      atLeastOne: 'au moins un titre',
      fQuestion: 'Énoncé de la question', fQOptional: 'facultatif', optLbl: 'Option', fOptions: "Options (laissez-en une vide pour en avoir moins de 4)",
      fCorrect: 'Choisissez la bonne réponse', optTr: 'Traduction des options (facultatif)', fExpl: 'Explication (facultatif)', explTr: "Traduction de l'explication (facultatif)",
      fPage: 'Numéro de page (facultatif)', fQuote: 'Citation du cours (facultatif)',
      saveQ: '💾 Enregistrer la question', saveAdd: '➕ Enregistrer et en ajouter une autre', saveChanges: '💾 Enregistrer les modifications',
      qSaved: '✅ Question enregistrée', qUpdated: '✅ Question mise à jour', qSavedMore: '✅ Enregistrée – ajoutez la suivante',
      vSubj: 'Saisissez le titre de la nouvelle matière.', vLesson: 'Choisissez une leçon ou saisissez le titre d\u2019une nouvelle leçon.',
      vQText: "Saisissez l'énoncé (dans au moins une langue).", vOpts: 'Saisissez au moins deux options.', vCorrect: 'Choisissez une bonne réponse (son option ne doit pas être vide).',
      vOptTr: lg => `Traduction des options (${lg}) : remplissez toutes les options utilisées ou aucune.`,
      manageTitle: 'Modifier ce que j\u2019ai ajouté', subjTitles: 'Titre de la matière', lessonTitles: 'Titres de la leçon', saveTitles: '💾 Enregistrer les titres', titlesSaved: '✅ Titres enregistrés',
      vTitle: 'Chaque matière et chaque leçon a besoin d\u2019au moins un titre.',
      addQ: '➕ Ajouter une question', addQSub: '➕ Ajouter une question', delQ: 'Supprimer la question', delLesson: 'Supprimer la leçon', noQsLeft: 'Aucune question.',
      delAsk: n => `Supprimer « ${n} » ?`, delWarn: (l, q) => `${l} leçon(s) et ${q} question(s) seront définitivement supprimées de cet appareil, y compris de la révision et des flashcards. Action irréversible (vous pouvez d'abord exporter une sauvegarde).`,
      delYes: 'Oui, supprimer', delDone: 'Supprimé ✓',
      delQAsk: 'Supprimer définitivement cette question ?', delLAsk: 'Supprimer cette leçon et toutes ses questions ?',
      exportDone: n => `✅ ${n} question${n > 1 ? 's' : ''} exportée${n > 1 ? 's' : ''}`, exportNone: 'Aucune leçon ajoutée à exporter.',
      ceShort: '🏆 Examen personnalisé', ceTitle: "🏆 Examen d'unité personnalisé",
      ceRule1: n => `${n} questions de toutes les matières, y compris vos questions ajoutées.`,
      ceRule2: m => `Durée : ${m} minutes (augmente avec le nombre de questions).`,
      ceRule3: 'Remise automatique à la fin du temps.',
      ceRule4: "Historique séparé ; n'influence pas le meilleur score de l'examen complet (40 questions).",
      pdfCustom: "Rapport – Examen d'unité personnalisé",
      allQ: 'Toutes les questions', subjExam: "⏱️ Simulation d'examen de la matière", lessonLbl: 'Leçon',
      subjEmpty: "Cette matière ne contient pas encore de questions.",
      check: 'Vérifier', next: 'Suivant', finishP: 'Terminer', backSubj: 'Retour à la matière',
      doneTitle: '🏁 Entraînement terminé', scoreLbl: 'Bonnes réponses', againP: "S'entraîner encore", wrongOnly: 'Mes erreurs seulement',
      pracNote: 'Les questions ratées sont ajoutées automatiquement à la révision.'
    },
    en: {
      langAr: 'Arabic', langFr: 'French', langEn: 'English',
      mineTag: 'Added by me', mineOf: n => `${n} (my lessons)`,
      meta: (l, q) => `${l} lesson${l === 1 ? '' : 's'} • ${q} question${q === 1 ? '' : 's'}`,
      qCount: n => `${n} question${n === 1 ? '' : 's'}`,
      edit: 'Edit', del: 'Delete', cancel: 'Cancel', close: 'Close', home: 'Home',
      discard: 'You have unsaved changes. Discard them?',
      upTitle: '📤 Upload Your Own Lesson', tabJson: '📄 Upload JSON File', tabManual: '✍️ Add Question Manually',
      jsonNote: 'Choose a JSON file with the same structure as the question files (subject → lessons → questions). It is checked and previewed before saving; what you upload is added to what you already have, never replaces anything, and never touches the built-in questions.',
      chooseFile: 'Choose a .json file', dropHint: 'or drag and drop it here',
      tplBtn: '📥 Download JSON Template', uploadBtn: '📤 Upload',
      noFile: 'Choose a file first.', notJson: 'That file is not a .json file.', readFail: 'Could not read the file.',
      bigConfirm: mb => `This file is ${mb} MB (over 5 MB). It may be slow and your browser storage may fill up. Continue?`,
      bigWarn: mb => `⚠️ Large file (${mb} MB). If storage runs out, saving will fail.`,
      okValid: n => `✅ Valid file: ${n} question${n === 1 ? '' : 's'} ready to upload.`,
      skipped: n => `⚠️ ${n} invalid item${n === 1 ? '' : 's'} skipped; the rest will be uploaded.`,
      noneValid: '❌ No valid question in this file, so nothing will be saved.',
      problems: 'Problem details', moreProblems: n => `… and ${n} more`,
      pvSubj: n => `${n} subject${n === 1 ? '' : 's'}`, pvLess: n => `${n} lesson${n === 1 ? '' : 's'}`, pvQ: n => `${n} question${n === 1 ? '' : 's'}`,
      pvNew: n => `${n} new`, pvMerge: n => `${n} merged into existing`, pvDup: n => `${n} duplicate(s) (skipped)`,
      pvList: 'Preview (first questions)',
      savedN: n => `✅ ${n} question${n === 1 ? '' : 's'} saved`, saveFail: 'Could not save: storage is full. Delete some uploads or use a smaller file.',
      nothingNew: 'All of these questions already exist, so nothing was added.',
      msg: {
        json: (loc, x) => `The file is not valid JSON: ${x}`,
        shape: () => 'Unrecognised structure: expected a subject with "lessons", an array of subjects, or { "subjects": [...] }.',
        subjTitle: loc => `${loc}: subject title is missing (subjectTitle or subject).`,
        noLessons: loc => `${loc}: no lessons (lessons).`,
        noQs: loc => `${loc}: the lesson has no questions (questions).`,
        qText: loc => `${loc}: question text is missing (question / questionFr / questionEn).`,
        qOpts: loc => `${loc}: 2 to 8 non-empty options are required (options).`,
        qCorrect: loc => `${loc}: invalid correct answer (correctIndex starts at 0, or use correctIndices).`,
        qLong: loc => `${loc}: one of the texts is too long.`,
        notObj: loc => `${loc}: invalid item (an object is expected).`,
        wLessonTitle: (loc, k) => `${loc}: lesson has no title, named "Lesson ${k}".`,
        wOptLang: (loc, x) => `${loc}: ${x} options do not match the main option count; ignored.`,
        wWrongExp: loc => `${loc}: wrongExplanations does not match the option count; ignored.`,
        wSubjName: loc => `${loc}: subject has no title, its identifier is used as the name.`
      },
      fSubject: 'Subject', newSubject: '➕ New subject…', myGroup: 'My subjects', builtGroup: 'Built-in subjects',
      fSubjTitle: 'New subject title', fLesson: 'Lesson', newLesson: '➕ New lesson…', fLessonTitle: 'New lesson title',
      atLeastOne: 'at least one title',
      fQuestion: 'Question text', fQOptional: 'optional', optLbl: 'Option', fOptions: 'Options (leave one empty to use fewer than 4)',
      fCorrect: 'Select the correct answer', optTr: 'Option translations (optional)', fExpl: 'Explanation (optional)', explTr: 'Explanation translations (optional)',
      fPage: 'Page number (optional)', fQuote: 'Quote from the lesson (optional)',
      saveQ: '💾 Save Question', saveAdd: '➕ Save & Add Another', saveChanges: '💾 Save changes',
      qSaved: '✅ Question saved', qUpdated: '✅ Question updated', qSavedMore: '✅ Saved – add the next one',
      vSubj: 'Enter a title for the new subject.', vLesson: 'Choose a lesson or enter a title for a new one.',
      vQText: 'Enter the question text (in at least one language).', vOpts: 'Enter at least two options.', vCorrect: 'Select a correct answer (its option must not be empty).',
      vOptTr: lg => `Option translations (${lg}): fill in every option in use, or leave them all empty.`,
      manageTitle: 'Edit my upload', subjTitles: 'Subject title', lessonTitles: 'Lesson titles', saveTitles: '💾 Save titles', titlesSaved: '✅ Titles saved',
      vTitle: 'Every subject and lesson needs at least one title.',
      addQ: '➕ Add question', addQSub: '➕ Add a question', delQ: 'Delete question', delLesson: 'Delete lesson', noQsLeft: 'No questions.',
      delAsk: n => `Delete “${n}”?`, delWarn: (l, q) => `${l} lesson(s) and ${q} question(s) will be permanently deleted from this device, including from review and flashcards. This cannot be undone (you can export a backup first).`,
      delYes: 'Yes, delete', delDone: 'Deleted ✓',
      delQAsk: 'Permanently delete this question?', delLAsk: 'Delete this lesson and all its questions?',
      exportDone: n => `✅ ${n} question${n === 1 ? '' : 's'} exported`, exportNone: 'There are no uploaded lessons to export.',
      ceShort: '🏆 Custom Exam', ceTitle: '🏆 Custom Unit Exam',
      ceRule1: n => `${n} questions from every subject, including your uploaded ones.`,
      ceRule2: m => `You have ${m} MINUTES (grows with the number of questions).`,
      ceRule3: 'Auto-submit when time runs out.',
      ceRule4: 'Has its own attempt history and never affects the Full Unit Exam best score (40 questions).',
      pdfCustom: 'Custom Unit Exam Report',
      allQ: 'All questions', subjExam: '⏱️ Subject Exam Simulation', lessonLbl: 'Lesson',
      subjEmpty: 'This subject has no questions yet.',
      check: 'Check', next: 'Next', finishP: 'Finish', backSubj: 'Back to Subject',
      doneTitle: '🏁 Practice finished', scoreLbl: 'Correct answers', againP: 'Practice again', wrongOnly: 'Only my mistakes',
      pracNote: 'Wrong answers are added to Review automatically.'
    }
  };

  window.TR = { I18N, EX, P4, AN5, P7, P8, CONTENT_TR, LANGS: ['ar', 'fr', 'en'] };
})();
