/* Spoken-lesson content for the Live Master's offline teacher. Every item exists in ar / en / fr. */
(function () {
  'use strict';
  const L = (en, ar, fr) => ({ en, ar, fr });

  /* True / false checks per skill: [statement, isTrue, explanation] */
  const TF = {
    attention: [
      [L('Multitasking makes you faster at two hard tasks at once.', 'تعدد المهام يجعلك أسرع في مهمتين صعبتين معًا.', 'Le multitâche vous rend plus rapide sur deux tâches difficiles à la fois.'), false, L('False. Switching between hard tasks costs time and accuracy. Attention works best on one target.', 'خطأ. التنقل بين المهام الصعبة يكلّف وقتًا ودقة. الانتباه يعمل أفضل على هدف واحد.', "Faux. Passer d'une tâche difficile à l'autre coûte du temps et de la précision. L'attention fonctionne mieux sur une seule cible.")],
      [L('Scanning a grid in a fixed pattern is faster than searching at random.', 'مسح الشبكة بنمط ثابت أسرع من البحث العشوائي.', 'Balayer une grille selon un ordre fixe est plus rapide que chercher au hasard.'), true, L('True. A systematic scan avoids looking at the same place twice.', 'صحيح. المسح المنهجي يمنع النظر إلى المكان نفسه مرتين.', 'Vrai. Un balayage systématique évite de regarder deux fois au même endroit.')],
    ],
    regulation: [
      [L('Slow breathing with a long exhale tends to calm the body.', 'التنفس البطيء مع زفير طويل يميل إلى تهدئة الجسم.', "Une respiration lente avec une longue expiration tend à calmer le corps."), true, L('True. Slow paced breathing increases vagal activity. It is a training aid, not a medical treatment.', 'صحيح. التنفس البطيء المنتظم يزيد نشاط العصب الحائر. وهو أداة تدريب لا علاج طبي.', "Vrai. La respiration lente augmente l'activité vagale. C'est un outil d'entraînement, pas un traitement.")],
      [L('Suppressing every emotion is the best way to stay calm.', 'كبت كل المشاعر هو أفضل طريقة للبقاء هادئًا.', 'Réprimer toute émotion est le meilleur moyen de rester calme.'), false, L('False. Naming the emotion and regulating your breath works better than forcing it away.', 'خطأ. تسمية الشعور وتنظيم التنفس أنجع من كبته بالقوة.', "Faux. Nommer l'émotion et réguler sa respiration fonctionne mieux que la forcer à disparaître.")],
    ],
    memory: [
      [L('Grouping digits into chunks of two or three helps you remember more.', 'تجميع الأرقام في مجموعات من اثنين أو ثلاثة يساعدك على تذكر المزيد.', 'Regrouper les chiffres par deux ou trois aide à en retenir davantage.'), true, L('True. Chunking reduces the number of items working memory must hold.', 'صحيح. التجميع يقلل عدد العناصر التي تحملها الذاكرة العاملة.', "Vrai. Le regroupement réduit le nombre d'éléments que la mémoire de travail doit garder.")],
      [L('Re-reading is the most effective way to learn.', 'إعادة القراءة هي أكثر طرق التعلم فاعلية.', "Relire est la façon la plus efficace d'apprendre."), false, L('False. Testing yourself and spacing your reviews beat simple re-reading.', 'خطأ. اختبار نفسك وتباعد المراجعات يتفوقان على مجرد إعادة القراءة.', 'Faux. Se tester et espacer les révisions battent la simple relecture.')],
    ],
    flexibility: [
      [L('In the Stroop task you should name the word, not its colour.', 'في مهمة ستروب يجب أن تذكر الكلمة لا لونها.', 'Dans la tâche de Stroop, il faut nommer le mot, pas sa couleur.'), false, L('False. You name the ink colour and ignore the word. That trains inhibition.', 'خطأ. تذكر لون الحبر وتتجاهل الكلمة. وهذا يدرّب الكبح.', "Faux. On nomme la couleur de l'encre et on ignore le mot. Cela entraîne l'inhibition.")],
      [L('Cognitive flexibility means switching strategy when the rule changes.', 'المرونة الذهنية تعني تغيير الاستراتيجية حين تتغير القاعدة.', 'La flexibilité cognitive, c’est changer de stratégie quand la règle change.'), true, L('True. Flexible thinkers notice the change and drop the old rule quickly.', 'صحيح. صاحب التفكير المرن يلاحظ التغيير ويترك القاعدة القديمة بسرعة.', "Vrai. Les esprits flexibles remarquent le changement et abandonnent vite l'ancienne règle.")],
    ],
    reasoning: [
      [L('In the sequence 2, 4, 8, 16, the next number is 32.', 'في التسلسل 2، 4، 8، 16 الرقم التالي هو 32.', 'Dans la suite 2, 4, 8, 16, le nombre suivant est 32.'), true, L('True. Each number doubles.', 'صحيح. كل رقم يتضاعف.', 'Vrai. Chaque nombre double.')],
      [L('Finding one example that fits a rule proves the rule.', 'إيجاد مثال واحد يوافق القاعدة يثبتها.', "Trouver un exemple qui correspond à une règle la prouve."), false, L('False. One example supports a rule; one counter-example can break it.', 'خطأ. المثال الواحد يدعم القاعدة، ومثال مضاد واحد قد يهدمها.', 'Faux. Un exemple soutient une règle ; un contre-exemple peut la briser.')],
    ],
    observation: [
      [L('Crossed arms prove that a person is hiding something.', 'تقاطع الذراعين يثبت أن الشخص يخفي شيئًا.', 'Des bras croisés prouvent que la personne cache quelque chose.'), false, L('False. Crossed arms can mean cold, comfort or habit. Ask, do not conclude.', 'خطأ. تقاطع الذراعين قد يعني البرد أو الراحة أو العادة. اسأل ولا تجزم.', "Faux. Des bras croisés peuvent signifier froid, confort ou habitude. Demandez, ne concluez pas.")],
      [L('"He paused three seconds before answering" is an observation.', '«توقف ثلاث ثوانٍ قبل أن يجيب» ملاحظة.', '« Il a fait une pause de trois secondes avant de répondre » est une observation.'), true, L('True. A camera could record it. The reason for the pause would be an interpretation.', 'صحيح. يمكن للكاميرا تسجيله. أما سبب التوقف فهو تفسير.', "Vrai. Une caméra pourrait l'enregistrer. La raison de la pause serait une interprétation.")],
    ],
    voice: [
      [L('Filler words like "um" make you sound more confident.', 'كلمات الحشو مثل «امم» تجعلك تبدو أكثر ثقة.', 'Les mots de remplissage comme « euh » donnent un air plus sûr de soi.'), false, L('False. A silent pause sounds more confident than a filler.', 'خطأ. الوقفة الصامتة تبدو أكثر ثقة من كلمة الحشو.', 'Faux. Un silence paraît plus assuré qu’un mot de remplissage.')],
      [L('A pace of about 110 to 160 words per minute is easy to follow.', 'سرعة 110 إلى 160 كلمة في الدقيقة تقريبًا سهلة المتابعة.', 'Un débit d’environ 110 à 160 mots par minute est facile à suivre.'), true, L('True. Faster than that, listeners lose detail; slower, they lose interest.', 'صحيح. أسرع من ذلك يفوت المستمعين التفاصيل، وأبطأ يفقدون الاهتمام.', "Vrai. Plus vite, l'auditoire perd des détails ; plus lent, il perd l'intérêt.")],
    ],
    strategy: [
      [L('Opening a negotiation with a threat usually gets the best deal.', 'افتتاح التفاوض بتهديد يحقق عادة أفضل صفقة.', 'Ouvrir une négociation par une menace obtient généralement le meilleur accord.'), false, L('False. Threats harden positions. Questions about interests open options.', 'خطأ. التهديد يصلّب المواقف، والأسئلة عن المصالح تفتح الخيارات.', 'Faux. Les menaces durcissent les positions. Les questions sur les intérêts ouvrent des options.')],
      [L('Every concession should be traded for something in return.', 'كل تنازل يجب أن يكون مقابل شيء.', 'Toute concession doit être échangée contre une contrepartie.'), true, L('True. Trade, never give. Free concessions teach the other side to ask for more.', 'صحيح. بادل ولا تمنح. التنازل المجاني يعلّم الطرف الآخر أن يطلب المزيد.', "Vrai. Échangez, ne donnez pas. Une concession gratuite apprend à l'autre à demander plus.")],
    ],
  };
  TF.integrated = TF.reasoning.concat(TF.attention.slice(0, 1));
  TF.selfawareness = TF.memory.slice(1).concat(TF.reasoning.slice(1));
  TF.mastery = TF.memory.slice(1).concat(TF.strategy.slice(1));
  TF.nonverbal = TF.observation; TF.balance = TF.regulation;

  /* Spoken answer vocabulary (normalised), all languages accepted whatever the UI language. */
  const WORDS = {
    yes: ['true', 'yes', 'yeah', 'yep', 'correct', 'right', 'صح', 'صحيح', 'نعم', 'ايوه', 'اي', 'اكيد', 'vrai', 'oui', 'exact', 'correct'],
    no: ['false', 'no', 'nope', 'wrong', 'incorrect', 'خطا', 'خاطئ', 'غلط', 'لا', 'faux', 'non', 'incorrect'],
    obs: ['observation', 'observe', 'ملاحظه', 'ملاحظة', 'observation'],
    int: ['interpretation', 'interpret', 'assumption', 'تفسير', 'استنتاج', 'interpretation', 'interprétation'],
    repeat: ['repeat', 'again', 'what', 'pardon', 'اعد', 'كرر', 'مره ثانيه', 'مرة اخرى', 'répète', 'repete', 'encore', 'quoi'],
    stop: ['stop', 'quit', 'exit', 'end', 'enough', 'توقف', 'قف', 'انهاء', 'كفى', 'خلاص', 'arrete', 'arrête', 'stop', 'fin', 'termine'],
    next: ['next', 'continue', 'go on', 'التالي', 'استمر', 'كمل', 'تابع', 'suivant', 'continue', 'continuer'],
    slower: ['slower', 'slow down', 'ابطا', 'ابطأ', 'على مهل', 'بهدوء', 'moins vite', 'lentement', 'plus lent'],
    teach: ['teach', 'lesson', 'learn', 'علمني', 'درس', 'تعلم', 'اشرح', 'apprends', 'lecon', 'leçon', 'enseigne', 'cours'],
    quiz: ['quiz', 'test me', 'question', 'اختبرني', 'اختبار', 'سؤال', 'quiz', 'teste', 'interroge'],
    breathe: ['breathe', 'breathing', 'calm', 'تنفس', 'اهدا', 'هدوء', 'respire', 'respiration', 'calme'],
    drill: ['drill', 'exercise', 'train', 'practice', 'تمرين', 'درب', 'تدريب', 'exercice', 'entraine', 'entraîne'],
  };
  const COLORS = { red: ['red', 'احمر', 'rouge'], green: ['green', 'اخضر', 'vert'], blue: ['blue', 'ازرق', 'bleu'], yellow: ['yellow', 'اصفر', 'jaune'] };
  const NUMS = {
    en: ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'],
    ar: ['صفر', 'واحد', 'اثنين', 'ثلاثه', 'اربعه', 'خمسه', 'سته', 'سبعه', 'ثمانيه', 'تسعه', 'عشره'],
    ar2: ['', 'واحده', 'اثنان', 'ثلاث', 'اربع', 'خمس', 'ست', 'سبع', 'ثماني', 'تسع', 'عشر'],
    fr: ['zero', 'un', 'deux', 'trois', 'quatre', 'cinq', 'six', 'sept', 'huit', 'neuf', 'dix'],
  };
  const ORD = { 1: ['a', 'one', 'first', '1', 'اول', 'الاول', 'واحد', 'premier', 'premiere', 'un'], 2: ['b', 'two', 'second', '2', 'ثاني', 'الثاني', 'اثنين', 'deuxieme', 'second', 'deux'], 3: ['c', 'three', 'third', '3', 'ثالث', 'الثالث', 'ثلاثه', 'troisieme', 'trois'] };

  /* Topics for the spoken speaking drill */
  const TALK = [
    L('Describe your morning in three sentences, without fillers.', 'صف صباحك في ثلاث جمل دون كلمات حشو.', 'Décrivez votre matinée en trois phrases, sans mots de remplissage.'),
    L('Give a one-sentence instruction a new colleague could follow.', 'أعطِ تعليمة من جملة واحدة يستطيع زميل جديد اتباعها.', 'Donnez une consigne en une phrase qu’un nouveau collègue pourrait suivre.'),
    L('Persuade me, politely, to train ten more minutes today.', 'أقنعني بلطف أن أتدرب عشر دقائق إضافية اليوم.', 'Convainquez-moi poliment de m’entraîner dix minutes de plus aujourd’hui.'),
  ];

  window.BGVOICE = { TF, WORDS, COLORS, NUMS, ORD, TALK };
})();
