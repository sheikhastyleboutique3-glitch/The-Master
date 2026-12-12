/* Static curriculum and content. Every user-visible string has ar / en / fr. */
(function () {
  'use strict';
  const L = (en, ar, fr) => ({ en, ar, fr });

  const SKILL_OF = { schulte: 'attention', breathing: 'regulation', digitspan: 'memory', nback: 'memory', stroop: 'flexibility', pattern: 'reasoning', observe: 'observation', voicelab: 'voice', shadow: 'voice', strategy: 'strategy', combo: 'integrated', calib: 'selfawareness', project: 'mastery', balance: 'balance', camera: 'nonverbal', tutor: 'integrated', kingdoms: 'strategy' };
  const SKILLS = ['attention', 'regulation', 'memory', 'flexibility', 'reasoning', 'observation', 'voice', 'strategy', 'integrated', 'selfawareness', 'mastery', 'balance', 'nonverbal'];
  const COGNITIVE = ['schulte', 'digitspan', 'stroop', 'pattern', 'nback', 'breathing'];
  const COLORS = [{ id: 'red', hex: '#e0453a' }, { id: 'green', hex: '#3fae5a' }, { id: 'blue', hex: '#3b82f6' }, { id: 'yellow', hex: '#e8c547' }];

  const LESSONS = [
    { id: 'attention', level: 1, ex: 'schulte', o: {}, t: L('Attention Control', 'التحكم في الانتباه', "Contrôle de l'attention") },
    { id: 'breath', level: 1, ex: 'breathing', o: {}, t: L('Breath & Calm', 'التنفس والهدوء', 'Respiration et calme') },
    { id: 'memory', level: 1, ex: 'digitspan', o: {}, t: L('Working Memory', 'الذاكرة العاملة', 'Mémoire de travail') },
    { id: 'observe1', level: 1, ex: 'observe', o: { n: 4 }, t: L('Observation Basics', 'أساسيات الملاحظة', "Bases de l'observation") },
    { id: 'voice', level: 2, ex: 'voicelab', o: { sc: 'confidence' }, t: L('Voice Mastery', 'إتقان الصوت', 'Maîtrise de la voix') },
    { id: 'flex', level: 2, ex: 'stroop', o: {}, t: L('Cognitive Flexibility', 'المرونة الذهنية', 'Flexibilité cognitive') },
    { id: 'memory2', level: 2, ex: 'nback', o: {}, t: L('Advanced Memory', 'الذاكرة المتقدمة', 'Mémoire avancée') },
    { id: 'social', level: 2, ex: 'observe', o: { n: 6 }, t: L('Social Observation', 'الملاحظة الاجتماعية', 'Observation sociale') },
    { id: 'reason', level: 3, ex: 'pattern', o: { boost: 1 }, t: L('Complex Reasoning', 'الاستدلال المعقد', 'Raisonnement complexe') },
    { id: 'pressure', level: 3, ex: 'pattern', o: { pressure: true, boost: 1 }, t: L('High-Pressure Decisions', 'قرارات تحت الضغط', 'Décisions sous pression') },
    { id: 'negotiate', level: 3, ex: 'strategy', o: {}, t: L('Negotiation Simulation', 'محاكاة التفاوض', 'Simulation de négociation') },
    { id: 'load', level: 3, ex: 'nback', o: { boost: 1 }, t: L('Attention Under Load', 'الانتباه تحت الضغط الذهني', "Attention sous charge") },
    { id: 'integrated', level: 4, ex: 'combo', o: { boost: 1 }, t: L('Integrated Performance', 'الأداء المتكامل', 'Performance intégrée') },
    { id: 'speaking', level: 4, ex: 'voicelab', o: { sc: 'public' }, t: L('Advanced Public Speaking', 'الخطابة المتقدمة', 'Prise de parole avancée') },
    { id: 'calibration', level: 4, ex: 'calib', o: {}, t: L('Self-Assessment', 'التقييم الذاتي', 'Auto-évaluation') },
    { id: 'project', level: 4, ex: 'project', o: {}, t: L('Mastery Project', 'مشروع الإتقان', 'Projet de maîtrise') },
  ];

  /* [objective, science, practical exercise, scoring criteria] */
  const EXINFO = {
    schulte: {
      en: ['Find numbers in order while keeping the whole grid in view.', 'Schulte tables train visual search and sustained attention; speed reflects efficient scanning.', 'Tap 1, 2, 3… as fast as possible without errors.', 'Score = speed (1.2 s/cell = 100, 3 s/cell = 0) minus 5 per error.'],
      ar: ['ابحث عن الأرقام بالترتيب مع إبقاء الشبكة كاملة في مجال رؤيتك.', 'تدرّب جداول شولتي البحث البصري والانتباه المستمر، وتعكس السرعة كفاءة المسح البصري.', 'اضغط 1 ثم 2 ثم 3… بأسرع ما يمكن دون أخطاء.', 'الدرجة = السرعة (1.2 ث/خانة = 100، 3 ث/خانة = 0) ناقص 5 لكل خطأ.'],
      fr: ["Trouvez les nombres dans l'ordre en gardant toute la grille dans votre champ de vision.", "Les tables de Schulte entraînent la recherche visuelle et l'attention soutenue ; la vitesse reflète l'efficacité du balayage.", 'Touchez 1, 2, 3… le plus vite possible sans erreur.', 'Score = vitesse (1,2 s/case = 100, 3 s/case = 0) moins 5 par erreur.'],
    },
    breathing: {
      en: ['Regulate arousal with paced breathing.', 'Slow paced breathing increases vagal activity and is associated with lower perceived stress. It is a training aid, not a medical treatment.', 'Follow the circle (4 s in, 4 hold, 4 out, 4 hold). Tap at the end of every phase.', 'Score = how close each tap is to the phase boundary (±1.5 s window).'],
      ar: ['نظّم مستوى التوتر بالتنفس المنتظم.', 'التنفس البطيء المنتظم يزيد نشاط العصب الحائر ويرتبط بانخفاض التوتر المُدرَك. هذه أداة تدريب وليست علاجًا طبيًا.', 'تابع الدائرة (شهيق 4 ث، حبس 4، زفير 4، حبس 4). اضغط عند نهاية كل مرحلة.', 'الدرجة = مدى قرب كل ضغطة من حدّ المرحلة (نافذة ±1.5 ث).'],
      fr: ["Régulez votre activation par une respiration rythmée.", "Une respiration lente et rythmée augmente l'activité vagale et est associée à un stress perçu plus faible. C'est un outil d'entraînement, pas un traitement médical.", "Suivez le cercle (inspirer 4 s, retenir 4, expirer 4, retenir 4). Touchez à la fin de chaque phase.", 'Score = proximité de chaque pression avec la fin de la phase (fenêtre ±1,5 s).'],
    },
    digitspan: {
      en: ['Hold and repeat sequences of digits.', 'Digit span measures working-memory capacity; practice raises it gradually.', 'Watch the digits, then type them in the same order.', 'Score = (longest correct span − 1) / 8. Two failures end the test.'],
      ar: ['احتفظ بتسلسلات الأرقام وأعدها.', 'يقيس مدى الأرقام سعة الذاكرة العاملة، والتدريب يرفعه تدريجيًا.', 'شاهد الأرقام ثم اكتبها بالترتيب نفسه.', 'الدرجة = (أطول تسلسل صحيح − 1) / 8. يتوقف الاختبار بعد خطأين.'],
      fr: ['Retenez et répétez des séquences de chiffres.', "L'empan de chiffres mesure la capacité de la mémoire de travail ; la pratique l'augmente progressivement.", 'Regardez les chiffres puis saisissez-les dans le même ordre.', 'Score = (plus longue séquence correcte − 1) / 8. Deux échecs terminent le test.'],
    },
    nback: {
      en: ['Update working memory continuously.', 'The n-back task loads working memory and attentional control. It is a standard research task; transfer to everyday life is modest and debated.', 'Digits appear one at a time. Press Match when the digit equals the one n steps back.', 'Score = hit rate − false-alarm rate.'],
      ar: ['حدّث الذاكرة العاملة باستمرار.', 'مهمة n-back تحمّل الذاكرة العاملة والتحكم في الانتباه. هي مهمة بحثية معيارية، وانتقال أثرها إلى الحياة اليومية محدود ومحل جدل.', 'تظهر الأرقام واحدًا تلو الآخر. اضغط «تطابق» عندما يساوي الرقم الرقم قبل n خطوات.', 'الدرجة = نسبة الإصابات − نسبة الإنذارات الكاذبة.'],
      fr: ['Mettez à jour votre mémoire de travail en continu.', "La tâche n-back sollicite la mémoire de travail et le contrôle attentionnel. C'est une tâche de recherche standard ; le transfert à la vie quotidienne est modeste et débattu.", "Les chiffres apparaissent un par un. Appuyez sur Correspond quand le chiffre égale celui d'il y a n étapes.", 'Score = taux de réussite − taux de fausses alarmes.'],
    },
    stroop: {
      en: ['Name the ink colour and ignore the word.', 'The Stroop task measures inhibition and cognitive flexibility under interference.', 'Tap the button matching the INK colour of the word.', 'Score = 70% accuracy + 30% speed (0.9 s = full, 2 s = none).'],
      ar: ['سمِّ لون الحبر وتجاهل الكلمة.', 'تقيس مهمة ستروب الكبح والمرونة الذهنية عند وجود تداخل.', 'اضغط الزر المطابق للون حبر الكلمة.', 'الدرجة = 70٪ دقة + 30٪ سرعة (0.9 ث = كاملة، 2 ث = صفر).'],
      fr: ["Nommez la couleur de l'encre, ignorez le mot.", "La tâche de Stroop mesure l'inhibition et la flexibilité cognitive face à l'interférence.", "Touchez le bouton correspondant à la couleur de l'ENCRE du mot.", 'Score = 70 % précision + 30 % vitesse (0,9 s = plein, 2 s = nul).'],
    },
    pattern: {
      en: ['Infer the rule behind a sequence.', 'Pattern induction is a core component of fluid reasoning.', 'Choose the number that completes the sequence.', 'Score = percentage correct. Pressure mode allows 10 s per item.'],
      ar: ['استنتج القاعدة التي تحكم التسلسل.', 'استنتاج الأنماط مكوّن أساسي في الاستدلال السائل.', 'اختر الرقم الذي يكمل التسلسل.', 'الدرجة = نسبة الإجابات الصحيحة. في وضع الضغط 10 ثوانٍ لكل سؤال.'],
      fr: ["Déduisez la règle d'une suite.", "L'induction de motifs est une composante centrale du raisonnement fluide.", 'Choisissez le nombre qui complète la suite.', 'Score = pourcentage de bonnes réponses. Le mode pression accorde 10 s par question.'],
    },
    observe: {
      en: ['Separate what you observe from what you infer.', 'Treating inferences as facts is a common bias. Nonverbal cues are ambiguous and never prove thoughts, emotions or honesty.', 'Classify each statement, then prefer clarifying questions over conclusions.', 'Score = percentage of correct choices.'],
      ar: ['افصل بين ما تلاحظه وما تستنتجه.', 'معاملة الاستنتاجات كحقائق انحياز شائع. والإشارات غير اللفظية غامضة ولا تثبت الأفكار أو المشاعر أو الصدق.', 'صنّف كل عبارة، ثم فضّل الأسئلة التوضيحية على القفز إلى الاستنتاج.', 'الدرجة = نسبة الاختيارات الصحيحة.'],
      fr: ["Séparez ce que vous observez de ce que vous déduisez.", "Traiter une inférence comme un fait est un biais courant. Les signaux non verbaux sont ambigus et ne prouvent ni pensées, ni émotions, ni sincérité.", 'Classez chaque énoncé, puis préférez les questions de clarification aux conclusions.', 'Score = pourcentage de bons choix.'],
    },
    voicelab: {
      en: ['Deliver clear, paced and steady speech.', 'Rate, pauses, fillers and loudness steadiness influence how clear and credible speech is perceived.', 'Give consent, pick a situation, speak for 30–60 s, then stop to see your report. Audio is analysed on this device and not stored.', 'Score = pace 35 + fillers 25 + pauses 20 + volume steadiness 10 + pitch variety 10 (unavailable parts are rescaled).'],
      ar: ['قدّم كلامًا واضحًا ومنتظم الإيقاع وثابتًا.', 'تؤثر السرعة والوقفات وكلمات الحشو وثبات شدة الصوت في وضوح الكلام ومصداقيته المُدرَكة.', 'وافق، اختر موقفًا، تحدّث 30–60 ثانية ثم أوقف لترى تقريرك. يُحلَّل الصوت على هذا الجهاز ولا يُخزَّن.', 'الدرجة = الإيقاع 35 + الحشو 25 + الوقفات 20 + ثبات الشدة 10 + تنوع النبرة 10 (تُعاد معايرة الأجزاء غير المتاحة).'],
      fr: ["Parlez de façon claire, rythmée et stable.", "Le débit, les pauses, les mots de remplissage et la stabilité du volume influencent la clarté et la crédibilité perçues.", "Consentez, choisissez une situation, parlez 30 à 60 s puis arrêtez pour voir votre rapport. L'audio est analysé sur cet appareil et n'est pas stocké.", 'Score = débit 35 + remplissage 25 + pauses 20 + stabilité du volume 10 + variété de hauteur 10 (les parties indisponibles sont rééchelonnées).'],
    },
    shadow: {
      en: ['Reproduce spoken phrases accurately.', 'Shadowing (repeating a model immediately) improves pronunciation and listening.', 'Listen to the Master, then repeat the phrase.', 'Score = text similarity between the phrase and what the speech recogniser heard.'],
      ar: ['أعد العبارات المنطوقة بدقة.', 'المحاكاة الفورية (تكرار نموذج مباشرة) تحسّن النطق والاستماع.', 'استمع إلى المعلّم ثم كرّر العبارة.', 'الدرجة = تشابه النص بين العبارة وما التقطه التعرّف على الكلام.'],
      fr: ['Reproduisez fidèlement des phrases entendues.', "L'imitation immédiate d'un modèle améliore la prononciation et l'écoute.", 'Écoutez le Maître puis répétez la phrase.', 'Score = similarité entre la phrase et ce que la reconnaissance vocale a entendu.'],
    },
    strategy: {
      en: ['Choose under uncertainty and judge risk.', 'Negotiation research favours interest-based, information-seeking openings over threats or early concessions.', 'Pick one option at each step; then review your path and risk rating.', 'Score = sum of step values (max 100). Per-option values are revealed after the run.'],
      ar: ['اختر في ظل عدم اليقين وقيّم المخاطر.', 'تفضّل أبحاث التفاوض الافتتاحيات القائمة على المصالح وجمع المعلومات على التهديد أو التنازل المبكر.', 'اختر خيارًا في كل خطوة، ثم راجع مسارك وتقييم المخاطر.', 'الدرجة = مجموع قيم الخطوات (الحد الأقصى 100). تُكشف قيم كل خيار بعد التمرين.'],
      fr: ["Décidez dans l'incertitude et évaluez le risque.", "La recherche sur la négociation privilégie les ouvertures fondées sur les intérêts et la recherche d'information plutôt que la menace ou la concession précoce.", "Choisissez une option à chaque étape ; examinez ensuite votre parcours et le niveau de risque.", 'Score = somme des valeurs des étapes (max 100). Les valeurs par option sont révélées après.'],
    },
    combo: {
      en: ['Sustain performance across different demands.', 'Integrated performance averages attention, reasoning and inhibition in sequence.', 'Complete three exercises back to back.', 'Score = average of the three exercise scores.'],
      ar: ['حافظ على الأداء عبر متطلبات مختلفة.', 'الأداء المتكامل هو متوسط الانتباه والاستدلال والكبح بالتتابع.', 'أكمل ثلاثة تمارين متتالية.', 'الدرجة = متوسط درجات التمارين الثلاثة.'],
      fr: ['Maintenez la performance face à des exigences différentes.', "La performance intégrée est la moyenne de l'attention, du raisonnement et de l'inhibition en séquence.", 'Enchaînez trois exercices.', 'Score = moyenne des trois exercices.'],
    },
    calib: {
      en: ['Predict your own performance accurately.', 'Metacognitive calibration (knowing how well you will do) supports better learning decisions.', 'Predict your accuracy, then complete a pattern test.', 'Score = 50% actual accuracy + 50% closeness of your prediction.'],
      ar: ['تنبأ بأدائك بدقة.', 'المعايرة ما وراء المعرفية (معرفة مدى نجاحك المتوقع) تدعم قرارات تعلّم أفضل.', 'توقّع دقتك ثم أكمل اختبار أنماط.', 'الدرجة = 50٪ الدقة الفعلية + 50٪ قرب توقعك.'],
      fr: ['Prédisez fidèlement votre propre performance.', "L'étalonnage métacognitif (savoir comment vous allez réussir) soutient de meilleures décisions d'apprentissage.", 'Prédisez votre précision puis faites un test de suites.', 'Score = 50 % précision réelle + 50 % proximité de votre prédiction.'],
    },
    project: {
      en: ['Commit to a measurable long-term goal.', 'Specific, measurable goals improve follow-through.', 'Pick a skill, write a goal and a target score.', 'Score = 100 when a clear goal (8+ characters) is set.'],
      ar: ['التزم بهدف طويل المدى قابل للقياس.', 'الأهداف المحددة والقابلة للقياس تحسّن الالتزام.', 'اختر مهارة واكتب هدفًا ودرجة مستهدفة.', 'الدرجة = 100 عند تحديد هدف واضح (8 أحرف فأكثر).'],
      fr: ['Engagez-vous sur un objectif mesurable à long terme.', 'Des objectifs précis et mesurables améliorent la persévérance.', 'Choisissez une compétence, écrivez un objectif et un score cible.', 'Score = 100 quand un objectif clair (8+ caractères) est défini.'],
    },
  };

  const OBS = [
    { kind: 'obs', s: L('His arms are crossed and he is looking at the floor.', 'ذراعاه متقاطعتان وهو ينظر إلى الأرض.', 'Ses bras sont croisés et il regarde le sol.') },
    { kind: 'int', s: L('He is hiding something.', 'إنه يُخفي شيئًا.', 'Il cache quelque chose.') },
    { kind: 'obs', s: L('Her voice became faster and higher in the last minute.', 'أصبح صوتها أسرع وأعلى في الدقيقة الأخيرة.', "Sa voix est devenue plus rapide et plus aiguë dans la dernière minute.") },
    { kind: 'int', s: L('She is nervous because she is lying.', 'إنها متوترة لأنها تكذب.', 'Elle est nerveuse parce qu’elle ment.') },
    { kind: 'obs', s: L('He paused for three seconds before answering.', 'توقف ثلاث ثوانٍ قبل أن يجيب.', 'Il a marqué une pause de trois secondes avant de répondre.') },
    { kind: 'int', s: L("He doesn't respect me.", 'إنه لا يحترمني.', 'Il ne me respecte pas.') },
  ];
  const CLARIFY = [
    { q: L('A colleague stays silent during your proposal and looks away.', 'زميل يصمت أثناء عرضك وينظر بعيدًا.', 'Un collègue reste silencieux pendant votre proposition et détourne le regard.'), ok: 1,
      o: [L('He is against it. Respond defensively.', 'هو ضد الفكرة. ردّ بدفاعية.', "Il est contre. Répondez sur la défensive."), L('"I noticed you were quiet. What is your view?"', '«لاحظت أنك صامت. ما رأيك؟»', '« J’ai remarqué votre silence. Quel est votre avis ? »'), L('Assume he is bored and move on.', 'افترض أنه ملّ وانتقل.', "Supposez qu'il s'ennuie et passez à autre chose.")] },
    { q: L("A client's voice gets sharper when price is mentioned.", 'تصبح نبرة العميل أحدّ عند ذكر السعر.', 'La voix d’un client devient plus sèche quand le prix est évoqué.'), ok: 2,
      o: [L('He is lying about his budget.', 'إنه يكذب بشأن ميزانيته.', 'Il ment sur son budget.'), L('Ignore it and continue.', 'تجاهل الأمر واستمر.', 'Ignorez et continuez.'), L('"Is the price a concern? Help me understand."', '«هل السعر مصدر قلق؟ ساعدني على الفهم.»', '« Le prix est-il un souci ? Aidez-moi à comprendre. »')] },
  ];

  /* Negotiation decision tree: s1 -> s2a | s2b */
  const SCEN = {
    start: 's1',
    nodes: {
      s1: { q: L('A key supplier demands +15% for the next contract. You need them for 12 months. How do you open?', 'مورّد رئيسي يطلب زيادة 15٪ للعقد القادم وأنت تحتاجه 12 شهرًا. كيف تفتتح؟', 'Un fournisseur clé exige +15 % pour le prochain contrat. Vous en avez besoin 12 mois. Comment ouvrez-vous ?'),
        o: [
          { t: L('Reject immediately and threaten to switch.', 'ارفض فورًا وهدّد بالتحول لمورّد آخر.', 'Refuser aussitôt et menacer de changer.'), pts: 10, tag: 'escalate', next: 's2b' },
          { t: L('Ask what drives the increase and share your 12-month volume.', 'اسأل عن سبب الزيادة وشارك حجم طلباتك لـ12 شهرًا.', 'Demander la cause de la hausse et partager votre volume sur 12 mois.'), pts: 50, tag: '', next: 's2a' },
          { t: L('Accept to avoid conflict.', 'اقبل لتجنب الصراع.', 'Accepter pour éviter le conflit.'), pts: 5, tag: 'concede', next: 's2b' }] },
      s2a: { q: L('They cite raw-material costs and offer +8% with a 12-month commitment. Next?', 'يذكرون ارتفاع المواد الخام ويعرضون +8٪ مقابل التزام 12 شهرًا. التالي؟', 'Ils invoquent le coût des matières et proposent +8 % avec engagement de 12 mois. Ensuite ?'),
        o: [
          { t: L('Accept +8% with no conditions.', 'اقبل +8٪ دون شروط.', 'Accepter +8 % sans condition.'), pts: 25, tag: 'concede', next: null },
          { t: L('Propose +5% with a volume commitment and a price review at 6 months.', 'اقترح +5٪ مع التزام بالحجم ومراجعة السعر بعد 6 أشهر.', 'Proposer +5 % avec engagement de volume et révision à 6 mois.'), pts: 50, tag: '', next: null },
          { t: L('Insist on 0% or walk away.', 'أصرّ على 0٪ أو انسحب.', 'Exiger 0 % ou partir.'), pts: 10, tag: 'escalate', next: null }] },
      s2b: { q: L('The supplier hardens its position and hints that other buyers are waiting. Next?', 'يتشدد المورّد ويلمّح إلى أن مشترين آخرين ينتظرون. التالي؟', "Le fournisseur se braque et laisse entendre que d'autres acheteurs attendent. Ensuite ?"),
        o: [
          { t: L('Repair: acknowledge the tension and ask about their constraints.', 'أصلح: اعترف بالتوتر واسأل عن قيودهم.', 'Réparer : reconnaître la tension et interroger leurs contraintes.'), pts: 40, tag: '', next: null },
          { t: L('Raise the threat.', 'صعّد التهديد.', 'Hausser la menace.'), pts: 5, tag: 'escalate', next: null },
          { t: L('Concede fully.', 'تنازل كليًا.', 'Céder entièrement.'), pts: 10, tag: 'concede', next: null }] },
    },
  };

  /* Ranked improvement ideas. Rank = weighted usefulness/feasibility/safety/performance. */
  const ROADMAP = [
    { id: 'landmarks', status: 'done', n: L('On-device face landmarks and gaze', 'معالم الوجه والنظر على الجهاز', 'Repères du visage et regard sur appareil'), sc: { use: 5, feas: 4, safe: 4, perf: 3 }, hw: 'Front camera', api: 'MediaPipe Tasks Vision (WASM/GPU)', models: 'Face Landmarker (~4 MB, Apache-2.0)', cx: 'Medium', cost: 'Free', priv: 'Frames processed locally; add CDN or bundle the model offline', benefit: 'Real gaze/posture feedback instead of the current motion proxy', test: 'Compare landmark jitter on a tripod clip; verify 15+ fps on the HONOR 400' },
    { id: 'apk', status: 'done', n: L('Native Android wrapper (Capacitor)', 'غلاف أندرويد أصلي (Capacitor)', 'Enveloppe Android native (Capacitor)'), sc: { use: 5, feas: 5, safe: 4, perf: 4 }, hw: 'All sensors', api: 'Capacitor 6+, Android SensorManager', models: 'None', cx: 'Low', cost: 'Free', priv: 'Same permission model; adds Play signing', benefit: 'APK, proximity/light sensors, native speech recognition, haptics', test: 'Install debug APK on device, run the Hardware Diagnostics screen' },
    { id: 'asr', status: 'partial', n: L('On-device speech recognition', 'التعرف على الكلام على الجهاز', 'Reconnaissance vocale sur appareil'), sc: { use: 5, feas: 3, safe: 5, perf: 3 }, hw: 'Microphone, GPU/NPU optional', api: 'Android SpeechRecognizer (on-device) or Whisper via ONNX/WebGPU', models: 'Whisper tiny/base multilingual (Arabic supported)', cx: 'Medium', cost: 'Free', priv: 'Removes cloud speech dependency', benefit: 'Reliable Arabic/French transcripts offline', test: 'Word error rate on 20 recorded phrases per language' },
    { id: 'llm', status: 'todo', n: L('Offline Master coach (small LLM)', 'المعلّم دون اتصال (نموذج لغوي صغير)', 'Maître hors ligne (petit LLM)'), sc: { use: 4, feas: 3, safe: 4, perf: 2 }, hw: '8 GB RAM, GPU', api: 'MediaPipe LLM Inference / WebLLM', models: 'Gemma-class 1–2B quantised', cx: 'High', cost: 'Free (storage 1–2 GB)', priv: 'Conversations never leave the phone', benefit: 'Coaching without internet or API keys', test: 'Latency under 3 s/first token; judged answer quality vs cloud model' },
    { id: 'vault', status: 'done', n: L('Full encrypted vault', 'خزنة مشفّرة كاملة', 'Coffre chiffré complet'), sc: { use: 4, feas: 4, safe: 5, perf: 4 }, hw: 'Android Keystore (via native wrapper)', api: 'WebCrypto AES-GCM, Keystore plugin', models: 'None', cx: 'Medium', cost: 'Free', priv: 'Encrypts history, memory and reports at rest', benefit: 'Protects training data if the phone is shared or lost', test: 'Verify storage holds only ciphertext; wrong passphrase fails closed' },
    { id: 'srs', status: 'done', n: L('Spaced-repetition scheduling', 'جدولة المراجعة المتباعدة', 'Répétition espacée'), sc: { use: 4, feas: 5, safe: 5, perf: 5 }, hw: 'None', api: 'FSRS algorithm (open)', models: 'None', cx: 'Low', cost: 'Free', priv: 'Local only', benefit: 'Better retention of memory drills and lessons', test: 'Simulated schedules vs fixed intervals' },
    { id: 'a11y', status: 'partial', n: L('Accessibility, haptics and reduced motion', 'إمكانية الوصول والاهتزاز وتقليل الحركة', 'Accessibilité, haptique et mouvement réduit'), sc: { use: 3, feas: 5, safe: 5, perf: 5 }, hw: 'Vibration motor', api: 'Vibration API, ARIA, prefers-reduced-motion', models: 'None', cx: 'Low', cost: 'Free', priv: 'None', benefit: 'Breathing paced by haptics; TalkBack-friendly screens', test: 'TalkBack walk-through of all 15 screens' },
    { id: 'prosody', status: 'done', n: L('Richer vocal metrics', 'مقاييس صوتية أغنى', 'Métriques vocales enrichies'), sc: { use: 3, feas: 3, safe: 4, perf: 3 }, hw: 'Microphone', api: 'Web Audio, YIN pitch tracker', models: 'None (signal processing)', cx: 'Medium', cost: 'Free', priv: 'Local; metrics are descriptive, not emotion or honesty claims', benefit: 'More accurate pitch and rhythm feedback', test: 'Synthetic tones and reference recordings' },
  ];

  const PROPOSAL_FLAGS = ['adaptive2', 'strictFillers', 'spacedReview', 'brainDifficulty'];

  window.BGDATA = { SKILL_OF, SKILLS, COGNITIVE, COLORS, LESSONS, EXINFO, OBS, CLARIFY, SCEN, ROADMAP, PROPOSAL_FLAGS };
})();
