/* EduPlay 3D — shared engine: three languages (ar/fr/en), top bar, calm mode, and «Edu», the chameleon guide.
   Include in <head>:  <script src="../assets/eduplay.js" data-page="ohm"></script>
   Options on the script tag: data-page (lab id), data-bar="full|float|none", data-bar-pos="top|bottom", data-legacy (auto-translate Arabic DOM). */
(function () {
'use strict';
const S = document.currentScript;
const ROOT = new URL('..', S.src).href;
const LS = { get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} } };
const LANGS = ['ar', 'fr', 'en'];
let lang = new URLSearchParams(location.search).get('lang') || LS.get('ep-lang') || 'ar';
if (!LANGS.includes(lang)) lang = 'ar';
const H = document.documentElement;
const ONLY = S.dataset.only || '', UIDIR = lang === 'ar' ? 'rtl' : 'ltr'; // data-only="ar": the page itself stays in that language
H.lang = ONLY || lang; H.dir = ONLY ? (ONLY === 'ar' ? 'rtl' : 'ltr') : UIDIR;
let calm = LS.get('ep-calm') === '1';
if (calm) H.classList.add('ep-calm');

const css = document.createElement('link'); css.rel = 'stylesheet'; css.href = ROOT + 'assets/eduplay.css'; document.head.appendChild(css);
if (!document.querySelector('link[href*="Readex"]')) { const f = document.createElement('link'); f.rel = 'stylesheet'; f.href = 'https://fonts.googleapis.com/css2?family=Readex+Pro:wght@400;500;600;700&display=swap'; document.head.appendChild(f); }

const LOGO = ROOT + 'assets/logo.svg';
const esc = t => String(t == null ? '' : t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const L = o => o == null ? '' : typeof o === 'string' ? o : Array.isArray(o) ? (o[LANGS.indexOf(lang)] ?? o[0]) : (o[lang] ?? o.ar ?? '');

const EP = window.EP = {
  lang, root: ROOT, LS, L, esc, logo: LOGO, page: S.dataset.page || '',
  get calm() { return calm; },
  link(p) { return ROOT + p; },
  setLang(l) { if (!LANGS.includes(l)) return; LS.set('ep-lang', l); const u = new URL(location.href); u.searchParams.delete('lang'); location.href = u.href; },
  setCalm(v) { calm = !!v; LS.set('ep-calm', calm ? '1' : '0'); H.classList.toggle('ep-calm', calm); document.querySelectorAll('.ep-calm-b').forEach(b => b.setAttribute('aria-pressed', calm)); dispatchEvent(new CustomEvent('ep:calm', { detail: calm })); },
  voice() { if (!window.speechSynthesis) return null; const want = lang === 'ar' ? 'ar' : lang; return speechSynthesis.getVoices().find(v => v.lang && v.lang.toLowerCase().startsWith(want)) || null; },
  say(t) { try { if (!window.speechSynthesis || !t) return; speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(String(t).replace(/[*_#]/g, '')); u.lang = { ar: 'ar-SA', fr: 'fr-FR', en: 'en-US' }[lang]; u.rate = .9; const v = EP.voice(); if (v) u.voice = v; u._ep = 1; speechSynthesis.speak(u); } catch (e) {} }
};

/* ---------- keyed texts for new pages ---------- */
const TX = {};
EP.text = o => Object.assign(TX, o);
EP.t = (k, vars) => { let s = L(TX[k] ?? k); if (vars) for (const v in vars) s = s.split('{' + v + '}').join(vars[v]); return s; };
EP.apply = (root = document) => {
  root.querySelectorAll('[data-t]').forEach(e => e.textContent = EP.t(e.dataset.t));
  root.querySelectorAll('[data-th]').forEach(e => e.innerHTML = EP.t(e.dataset.th));
  root.querySelectorAll('[data-tp]').forEach(e => e.placeholder = EP.t(e.dataset.tp));
  root.querySelectorAll('[data-ta]').forEach(e => { e.setAttribute('aria-label', EP.t(e.dataset.ta)); e.title = EP.t(e.dataset.ta); });
};

/* ---------- Arabic → FR/EN translator for the older pages ---------- */
const AR = /[\u0600-\u06FF]/, DICT = new Map(), PATS = [], EN = new Map();
const sq = s => s.replace(/\s+/g, ' ').trim();
EP.dict = m => { for (const k in m) DICT.set(sq(k), m[k]); };
EP.dictEn = m => { for (const k in m) EN.set(sq(k), m[k]); }; // English UI strings of older pages -> [ar, fr]
const en = s => { if (lang === 'en' || !EN.size || typeof s !== 'string') return s; const k = sq(s), v = EN.get(k); return v ? s.replace(k, v[lang === 'ar' ? 0 : 1]) : s; };
EP.pats = a => PATS.push(...a);
function one(n) {
  const li = lang === 'fr' ? 0 : 1; let v = DICT.get(n); if (v) return v[li];
  const tp = n.match(/^(.*?)\s*([.!؟?:،]+)$/); if (tp && (v = DICT.get(tp[1]))) return v[li] + tp[2].replace(/؟/g, '?').replace(/،/g, ',');
  for (const p of PATS) { const m = n.match(p[0]); if (m) { const t = p[lang === 'fr' ? 1 : 2]; return typeof t === 'function' ? t(...m) : n.replace(p[0], t); } }
  return null;
}
EP.tr = s => {
  if (lang === 'ar' || typeof s !== 'string' || !AR.test(s)) return s;
  const n = sq(s); let r = one(n);
  if (r == null) { // try piece by piece around separators
    const parts = n.split(/(\s*[:·—|،]\s*|[.!؟?]\s+)/); let ok = true;
    r = parts.map(p => { if (!AR.test(p) || /^\s*[:·—|،.!؟?]\s*$/.test(p)) return p.replace(/،/g, ',').replace(/؟/g, '?'); const q = one(p.trim()); if (q == null) ok = false; return q; }).join('');
    if (!ok) return s;
  }
  return (s.match(/^\s*/)[0]) + r + (s.match(/\s*$/)[0]);
};
const ATTRS = ['placeholder', 'title', 'aria-label', 'alt'];
function trAttrs(el) { for (const a of ATTRS) { const v = el.getAttribute(a); if (!v) continue; const t = AR.test(v) ? EP.tr(v) : en(v); if (t !== v) el.setAttribute(a, t); } }
function trNode(n) {
  if (n.nodeType === 3) { const p = n.parentNode; if (!p || p.nodeName === 'SCRIPT' || p.nodeName === 'STYLE') return; const v = n.nodeValue; const t = AR.test(v) ? EP.tr(v) : en(v); if (t !== v) n.nodeValue = t; return; }
  if (n.nodeType !== 1 || n.nodeName === 'SCRIPT' || n.nodeName === 'STYLE' || n.closest?.('#ep-edu')) return;
  trAttrs(n); for (const c of n.childNodes) trNode(c);
}
if (S.hasAttribute('data-legacy')) {
  const C2 = lang !== 'ar' && window.CanvasRenderingContext2D && CanvasRenderingContext2D.prototype;
  if (C2) for (const fn of ['fillText', 'strokeText', 'measureText']) { const o = C2[fn]; C2[fn] = function (t, ...a) { if (typeof t === 'string' && AR.test(t)) { t = EP.tr(t); if (fn !== 'measureText') this.direction = 'ltr'; } return o.call(this, t, ...a); }; }
  if (window.speechSynthesis && lang !== 'ar') { const sp = speechSynthesis.speak.bind(speechSynthesis); speechSynthesis.speak = u => { try { if (!u._ep) { u.text = EP.tr(u.text); u.lang = lang === 'fr' ? 'fr-FR' : 'en-US'; u.voice = EP.voice(); } } catch (e) {} return sp(u); }; }
  const start = () => {
    document.title = EP.tr(document.title); trNode(document.body);
    new MutationObserver(ms => { for (const m of ms) { if (m.type === 'characterData') trNode(m.target); else if (m.type === 'attributes') trAttrs(m.target); else m.addedNodes.forEach(trNode); } })
      .observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTRS });
  };
  document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', start) : start();
}

/* ---------- catalogue (Moroccan curriculum) ---------- */
const SUBJ = {
  pc: ['الفيزياء والكيمياء', 'Physique-chimie', 'Physics & chemistry'],
  svt: ['علوم الحياة والأرض', 'SVT', 'Life & Earth sciences'],
  sci: ['النشاط العلمي', 'Éveil scientifique', 'Primary science'],
  hg: ['التاريخ والجغرافيا', 'Histoire-géographie', 'History & geography']
};
const LVL = {
  prim: ['الابتدائي', 'Primaire', 'Primary'],
  '1ac': ['الأولى إعدادي', '1re année collège (1AC)', 'Middle school year 1 (1AC)'],
  '2ac': ['الثانية إعدادي', '2e année collège (2AC)', 'Middle school year 2 (2AC)'],
  '3ac': ['الثالثة إعدادي', '3e année collège (3AC)', 'Middle school year 3 (3AC)']
};
const LABS = [
  { id: 'ohm', href: 'labs/ohm.html', sub: 'pc', lvl: '3ac', ico: '⚡', t: ['قانون أوم', 'La loi d’Ohm', 'Ohm’s law'],
    u: ['الكهرباء: المقاومة الكهربائية وقانون أوم', 'Électricité : la résistance et la loi d’Ohm', 'Electricity: resistance and Ohm’s law'],
    d: ['دارة كهربائية تتحكم فيها: غيّر التوتر وقِس شدة التيار، ثم ارسم المميزة U = f(I).', 'Un circuit à régler : change la tension, mesure l’intensité et trace la caractéristique U = f(I).', 'A circuit you control: change the voltage, measure the current and plot U = f(I).'],
    kw: ['اوم', 'مقاومه', 'موصل اومي', 'توتر', 'شده التيار', 'تيار', 'فولط', 'امبير', 'دارة', 'دارة كهربائية', 'كهرباء', 'قدره كهربائيه', 'ohm', 'resistance', 'tension', 'intensite', 'courant', 'circuit', 'electricite', 'ampere', 'volt', 'voltage', 'current', 'electricity', 'puissance', 'power'] },
  { id: 'weight', href: 'labs/weight.html', sub: 'pc', lvl: '3ac', ico: '⚖️', t: ['الوزن والكتلة', 'Le poids et la masse', 'Weight and mass'],
    u: ['الميكانيك: الوزن والكتلة P = m·g', 'Mécanique : le poids et la masse P = m·g', 'Mechanics: weight and mass P = m·g'],
    d: ['علّق كتلًا معلمة على الدينامومتر، وقِس الوزن على الأرض والقمر والمريخ.', 'Accroche des masses marquées au dynamomètre et mesure le poids sur la Terre, la Lune et Mars.', 'Hang marked masses on a spring scale and measure weight on Earth, the Moon and Mars.'],
    kw: ['وزن', 'كتله', 'دينامومتر', 'ثقاله', 'نيوتن', 'جاذبيه', 'القمر', 'نابض', 'poids', 'masse', 'dynamometre', 'pesanteur', 'newton', 'gravite', 'lune', 'ressort', 'weight', 'mass', 'spring', 'gravity', 'moon', 'scale'] },
  { id: 'water', href: 'labs/water/class.html', sub: 'pc', lvl: '1ac', ico: '💧', t: ['معالجة المياه', 'Le traitement des eaux', 'Water treatment'],
    u: ['المادة: الماء والخلائط ومعالجة المياه', 'La matière : l’eau, les mélanges et le traitement des eaux', 'Matter: water, mixtures and water treatment'],
    d: ['فصل دراسي ثلاثي الأبعاد وكتاب تفاعلي ومحطة معالجة تشغّلها بنفسك، من النهر إلى الصنبور.', 'Une classe en 3D, un livre interactif et une station de traitement en 3D à faire fonctionner, de la rivière au robinet.', 'A 3D classroom, an interactive book and a treatment plant you run, from river to tap.'],
    kw: ['ماء', 'مياه', 'معالجه', 'تلوث', 'غربله', 'تصفيق', 'ترشيح', 'تندف', 'كلور', 'اوزون', 'فحم', 'خليط', 'eau', 'traitement', 'pollution', 'filtration', 'decantation', 'chlore', 'ozone', 'melange', 'water', 'treatment', 'filter', 'chlorine', 'mixture'] },
  { id: 'earth', href: 'labs/earth.html', sub: 'svt', lvl: '2ac', ico: '🌍', t: ['البنية الداخلية للأرض', 'La structure interne du globe', 'Inside the Earth'],
    u: ['الظواهر الجيولوجية الباطنية: بنية الكرة الأرضية', 'Phénomènes géologiques internes : structure du globe', 'Internal geology: structure of the globe'],
    d: ['اقطع الكرة الأرضية (صور NASA)، وانزل بمسبار من القشرة إلى النواة، وتابع الموجات الزلزالية.', 'Coupe le globe (images NASA), descends avec une sonde de la croûte au noyau et suis les ondes sismiques.', 'Cut the globe open (NASA images), send a probe from the crust to the core and follow seismic waves.'],
    kw: ['ارض', 'الارض', 'طبقات', 'قشره', 'رداء', 'وشاح', 'نواه', 'زلزال', 'زلازل', 'موجات', 'براكين', 'صفائح', 'globe', 'terre', 'croute', 'manteau', 'noyau', 'seisme', 'onde', 'earth', 'crust', 'mantle', 'core', 'earthquake', 'seismic', 'layers', 'couches'] },
  { id: 'heart', href: 'labs/heart.html', sub: 'svt', lvl: '3ac', ico: '❤️', t: ['القلب والدوران الدموي', 'Le cœur et la circulation sanguine', 'The heart and blood circulation'],
    u: ['وظائف التغذية: الدوران الدموي', 'Fonctions de nutrition : la circulation sanguine', 'Nutrition: blood circulation'],
    d: ['قلب تشريحي حقيقي ثلاثي الأبعاد: افتحه لترى التجاويف الأربعة، وتابع قطرة دم، واسمع النبض.', 'Un vrai cœur anatomique en 3D : ouvre-le pour voir les quatre cavités, suis une goutte de sang et écoute le pouls.', 'A real anatomical 3D heart: open it to see the four chambers, follow a drop of blood and hear the pulse.'],
    kw: ['قلب', 'دم', 'دوران', 'دموي', 'شريان', 'وريد', 'نبض', 'اذين', 'بطين', 'رئه', 'coeur', 'sang', 'circulation', 'artere', 'veine', 'pouls', 'oreillette', 'ventricule', 'heart', 'blood', 'artery', 'vein', 'pulse', 'atrium', 'ventricle'] },
  { id: 'skeleton', href: 'labs/skeleton.html', sub: 'svt', lvl: '3ac', ico: '🦴', t: ['الهيكل العظمي والحركة', 'Le squelette et le mouvement', 'Skeleton and movement'],
    u: ['وظائف العلاقة: العظام والمفاصل والعضلات', 'Fonctions de relation : os, articulations et muscles', 'Relation: bones, joints and muscles'],
    d: ['هيكل عظمي حقيقي ثلاثي الأبعاد: المس العظام لتعرفها، ثم ثنِ الذراع لترى عضلتين متضادتين.', 'Un vrai squelette en 3D : touche les os pour les nommer, puis plie le bras pour voir deux muscles antagonistes.', 'A real 3D skeleton: tap the bones to name them, then bend the arm to see two opposing muscles.'],
    kw: ['هيكل', 'عظم', 'عظام', 'مفصل', 'عضله', 'عضلات', 'حركه', 'وتر', 'جمجمه', 'squelette', 'os', 'articulation', 'muscle', 'mouvement', 'tendon', 'crane', 'skeleton', 'bone', 'joint', 'movement', 'skull', 'biceps', 'triceps'] },
  { id: 'brain', href: 'labs/brain.html', sub: 'svt', lvl: '3ac', ico: '🧠', t: ['الجهاز العصبي: الدماغ والعصبون', 'Le système nerveux : cerveau et neurone', 'The nervous system: brain and neuron'],
    u: ['وظائف العلاقة: التواصل العصبي', 'Fonctions de relation : la communication nerveuse', 'Relation: nerve communication'],
    d: ['دماغ تشريحي حقيقي ثلاثي الأبعاد، عصبون ينقل الرسالة، والفرق بين الفعل الإرادي والمنعكس.', 'Un vrai cerveau anatomique en 3D, un neurone qui transmet le message, et l’acte volontaire face au réflexe.', 'A real anatomical 3D brain, a neuron passing on a message, and voluntary action versus reflex.'],
    kw: ['دماغ', 'مخ', 'مخيخ', 'عصب', 'عصبي', 'عصبون', 'منعكس', 'ارادي', 'نخاع', 'فص', 'cerveau', 'neurone', 'nerf', 'reflexe', 'volontaire', 'moelle', 'cervelet', 'brain', 'neuron', 'nerve', 'reflex', 'spinal', 'lobe'] },
  { id: 'solar', href: 'labs/solar.html', sub: 'sci', lvl: 'prim', grade: ['المستوى الخامس والسادس', '5e et 6e année', 'Grades 5–6'], ico: '🪐', t: ['المجموعة الشمسية ودوران الأرض', 'Le système solaire et la Terre', 'The solar system and the Earth'],
    u: ['الأرض في النظام الشمسي: الشمس، الكواكب، الليل والنهار، الفصول', 'La Terre dans le système solaire : jour, nuit et saisons', 'Earth in the solar system: day, night and seasons'],
    d: ['أدر المجموعة الشمسية بصور NASA، المس كوكبًا لتعرفه، وشاهد كيف يصنع دوران الأرض الليل والنهار والفصول.', 'Fais tourner le système solaire (images NASA), touche une planète et vois comment la Terre fait le jour, la nuit et les saisons.', 'Spin the solar system (NASA images), tap a planet and see how Earth makes day, night and the seasons.'],
    kw: ['شمس', 'كوكب', 'كواكب', 'مجموعه شمسيه', 'قمر', 'ليل', 'نهار', 'فصول', 'دوران', 'مريخ', 'المشتري', 'soleil', 'planete', 'systeme solaire', 'saison', 'jour', 'nuit', 'rotation', 'revolution', 'sun', 'planet', 'solar', 'season', 'day', 'night', 'orbit', 'jupiter', 'mars'] },
  { id: 'senses', href: 'labs/senses.html', sub: 'sci', lvl: 'prim', grade: ['المستوى الأول والثاني', '1re et 2e année', 'Grades 1–2'], ico: '👀', t: ['الحواس الخمس', 'Les cinq sens', 'The five senses'],
    u: ['جسم الإنسان: الحواس الخمس وأعضاؤها', 'Le corps humain : les cinq sens', 'The human body: the five senses'],
    d: ['المس العين والأذن والأنف واللسان والجلد، ثم العب لعبة «أين...؟».', 'Touche l’œil, l’oreille, le nez, la langue et la peau, puis joue à « Où est… ? ».', 'Tap the eye, ear, nose, tongue and skin, then play “Where is…?”.'],
    kw: ['حواس', 'حاسه', 'عين', 'اذن', 'انف', 'لسان', 'جلد', 'بصر', 'سمع', 'شم', 'ذوق', 'لمس', 'sens', 'oeil', 'oreille', 'nez', 'langue', 'peau', 'senses', 'eye', 'ear', 'nose', 'tongue', 'skin', 'sight', 'hearing', 'smell', 'taste', 'touch'] },
  { id: 'makhzen', href: 'labs/history/makhzen.html', sub: 'hg', lvl: '3ac', only: 'ar', ico: '📜', t: ['أختام المخزن: المغرب بين الضغط الاستعماري ومحاولات الإصلاح', 'Les sceaux du Makhzen : le Maroc entre pression coloniale et réformes', 'The Makhzen seals: Morocco between colonial pressure and reform'],
    u: ['الضغط الاستعماري على المغرب ومحاولات الإصلاح (1830 – 1912)', 'La pression coloniale sur le Maroc et les tentatives de réforme (1830 – 1912)', 'Colonial pressure on Morocco and attempts at reform (1830–1912)'],
    d: ['لعبة تاريخ من سبع محطات، من احتلال الجزائر إلى معاهدة الحماية: خريطة، وثيقة ممزقة، شريط زمن، ورشة إصلاح، وكلمات متقاطعة، مع ختم في نهاية كل محطة.', 'Jeu d’histoire en arabe, en sept étapes, de l’occupation de l’Algérie au traité du protectorat : carte, document déchiré, frise, atelier des réformes et mots croisés, avec un sceau à chaque étape.', 'A history game in Arabic, in seven stages, from the occupation of Algeria to the protectorate treaty: map, torn document, timeline, reform workshop and crossword, with a seal at each stage.'],
    kw: ['تاريخ', 'استعمار', 'استعماري', 'حمايه', 'اصلاح', 'اصلاحات', 'مخزن', 'ايسلي', 'اسلي', 'تطوان', 'واد راس', 'الجزيره الخضراء', 'مدريد', 'ديون', 'امتيازات', 'سلطان', 'histoire', 'colonial', 'colonisation', 'protectorat', 'reforme', 'makhzen', 'isly', 'tetouan', 'algesiras', 'history', 'protectorate', 'reform'] },
];
const TOOLS = [
  { id: 'lesson', href: 'tools/lesson.html', ico: '✨', t: ['محلّل الدروس والخريطة الذهنية', 'Analyseur de leçons et carte mentale', 'Lesson analyser and mind map'],
    d: ['الصق نص درس فتحصل على خريطة ذهنية ومصطلحات وأسئلة. يعمل بلا إنترنت، ويصبح أذكى بمفتاح ذكاء اصطناعي.', 'Colle le texte d’une leçon : carte mentale, mots-clés et questions. Fonctionne hors ligne, plus riche avec une clé d’IA.', 'Paste a lesson text to get a mind map, key terms and questions. Works offline, richer with an AI key.'],
    kw: ['خريطه ذهنيه', 'تحليل', 'ملخص', 'تلخيص', 'carte mentale', 'analyser', 'resume', 'mind map', 'summary', 'summarise', 'summarize'] }
];
EP.SUBJ = SUBJ; EP.LVL = LVL; EP.LABS = LABS; EP.TOOLS = TOOLS;
EP.lab = id => LABS.find(l => l.id === id) || TOOLS.find(l => l.id === id);

/* ---------- top bar ---------- */
function bar() {
  const mode = S.dataset.bar || 'full'; if (mode === 'none') return;
  const lab = EP.lab(EP.page), ttl = lab ? L(lab.t) : '';
  const isHome = !EP.page;
  const el = document.createElement('div'); el.setAttribute('role', 'banner');
  el.className = 'ep-bar' + (mode === 'float' ? ' ep-float' + (S.dataset.barPos === 'top' ? ' ep-top' : '') : '');
  el.lang = lang; el.dir = UIDIR;
  el.innerHTML = `<a class="ep-brand" href="${ROOT}index.html" title="${esc(L(['الصفحة الرئيسية', 'Accueil', 'Home']))}"><img src="${LOGO}" alt="EduPlay 3D"><span class="ep-word">Edu<b>Play</b><i>3D</i></span></a>
  <span class="ep-ttl">${esc(ttl)}</span>
  <span class="ep-tools"><span class="ep-langs" role="group" aria-label="Language">${[['ar', 'ع'], ['fr', 'FR'], ['en', 'EN']].map(([k, t]) => `<button data-l="${k}" aria-pressed="${k === lang}" lang="${k}">${t}</button>`).join('')}</span>
  <button class="ep-btn ep-calm-b" aria-pressed="${calm}" title="${esc(L(['وضع هادئ: حركة أقل وألوان أهدأ', 'Mode calme : moins de mouvement, couleurs douces', 'Calm mode: less motion, softer colours']))}">🌿 <span class="ep-calm-t">${esc(L(['وضع هادئ', 'Calme', 'Calm']))}</span></button>
  ${isHome ? '' : `<a class="ep-btn ep-home" href="${ROOT}index.html" title="${esc(L(['كل المختبرات', 'Tous les labos', 'All labs']))}">🏠</a>`}</span>`;
  el.querySelectorAll('[data-l]').forEach(b => b.onclick = () => EP.setLang(b.dataset.l));
  el.querySelector('.ep-calm-b').onclick = () => EP.setCalm(!calm);
  document.body.prepend(el);
}

/* ---------- Edu, the guide ---------- */
const nz = s => String(s || '').toLowerCase().replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/ؤ/g, 'و').replace(/ئ/g, 'ي').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[\u064B-\u065F\u0670\u0640]/g, '').replace(/[^\p{L}\p{N}\s+=×]/gu, ' ').replace(/\s+/g, ' ').trim();
const A = (ar, fr, en) => [ar, fr, en];
/* Knowledge base: k = keywords (any language), a = answer [ar, fr, en], lab = page it belongs to, go = labs to link */
const KB = [
  { id: 'hello', k: ['مرحبا', 'السلام', 'سلام', 'اهلا', 'صباح الخير', 'مساء الخير', 'bonjour', 'salut', 'salam', 'coucou', 'hello', 'hi', 'hey'], a: A('مرحبا! أنا إيدو، حرباء EduPlay 3D 🦎. أساعدك في اختيار الدرس، وأشرح لك المختبر، وأطرح عليك أسئلة. ماذا تريد أن تتعلم اليوم؟', 'Bonjour ! Je suis Edu, le caméléon d’EduPlay 3D 🦎. Je t’aide à choisir une leçon, je t’explique les labos et je te pose des questions. Qu’as-tu envie d’apprendre ?', 'Hi! I’m Edu, the EduPlay 3D chameleon 🦎. I help you pick a lesson, explain the labs and quiz you. What would you like to learn today?') },
  { id: 'who', k: ['من انت', 'ما اسمك', 'شكون نتا', 'اسمك', 'qui es tu', 'ton nom', 'tu es qui', 'who are you', 'your name'], a: A('أنا إيدو، مرشد الموقع. أنا حرباء، وأغيّر لوني حين أفكر! أعرف كل مختبرات EduPlay 3D وأجيب عن أسئلتك بالعربية والفرنسية والإنجليزية.', 'Je suis Edu, le guide du site. Je suis un caméléon et je change de couleur quand je réfléchis ! Je connais tous les labos d’EduPlay 3D et je réponds en arabe, en français et en anglais.', 'I’m Edu, the site guide. I’m a chameleon and I change colour when I think! I know every EduPlay 3D lab and I answer in Arabic, French and English.') },
  { id: 'what', k: ['ما هو الموقع', 'ما هذا الموقع', 'eduplay', 'ايدوبلاي', 'c est quoi', 'ce site', 'what is this', 'this site'], a: A('EduPlay 3D مختبرات علمية تفاعلية تعمل في المتصفح بلا تثبيت. كل درس فيه أربع خطوات: شاهد، تفاعل، قِس، افهم. الدروس مختارة من المقررات المغربية للابتدائي والإعدادي.', 'EduPlay 3D, ce sont des labos scientifiques interactifs dans le navigateur, sans installation. Chaque leçon suit quatre étapes : observer, manipuler, mesurer, comprendre. Les leçons suivent les programmes marocains du primaire et du collège.', 'EduPlay 3D is a set of interactive science labs that run in the browser, nothing to install. Each lesson has four steps: watch, interact, measure, understand. Lessons follow the Moroccan primary and middle-school programmes.') },
  { id: 'start', k: ['كيف ابدا', 'ابدا', 'كيف استعمل', 'كيفاش', 'ساعدني', 'مساعده', 'كيف اعمل', 'commencer', 'comment ca marche', 'comment utiliser', 'aide', 'aider', 'how do i start', 'start', 'how to use', 'help'], a: A('سهل! 1) في الصفحة الرئيسية اختر مستواك أو مادتك. 2) افتح مختبرًا. 3) في تبويب «التجربة» حرّك الأزرار واسحب المجسم لتديره. 4) احفظ قياساتك وشاهدها في «المعطيات». 5) أنهِ بتبويب «اختبار».', 'Facile ! 1) Sur l’accueil, choisis ton niveau ou ta matière. 2) Ouvre un labo. 3) Dans « Expérience », bouge les réglages et fais tourner la maquette. 4) Enregistre tes mesures et regarde-les dans « Données ». 5) Termine par « Test ».', 'Easy! 1) On the home page pick your level or subject. 2) Open a lab. 3) In “Experiment”, move the controls and drag the model to turn it. 4) Save your measurements and see them in “Data”. 5) Finish with “Quiz”.'), go: ['home'] },
  { id: 'lang', k: ['لغه', 'اللغه', 'الفرنسيه', 'بالفرنسيه', 'الانجليزيه', 'بالانجليزيه', 'العربيه', 'بالعربيه', 'ترجمه', 'langue', 'francais', 'anglais', 'arabe', 'traduire', 'language', 'english', 'french', 'arabic', 'translate'], a: A('غيّر اللغة من الأزرار «ع / FR / EN» في أعلى الصفحة. يتذكر الموقع اختيارك في كل المختبرات.', 'Change de langue avec les boutons « ع / FR / EN » en haut de la page. Le site retient ton choix dans tous les labos.', 'Switch language with the “ع / FR / EN” buttons at the top of the page. The site remembers your choice in every lab.') },
  { id: 'calm', k: ['هادئ', 'هدوء', 'التوحد', 'توحد', 'حركه اقل', 'مزعج', 'calme', 'autisme', 'tsa', 'moins de mouvement', 'calm', 'autism', 'less motion', 'too bright'], a: A('اضغط زر 🌿 «وضع هادئ» في الأعلى: تتوقف الحركات التلقائية وتصبح الألوان أهدأ. صُمّم هذا الوضع خاصة لأطفال طيف التوحد ولمن يتعبه الضوء والحركة.', 'Appuie sur 🌿 « Calme » en haut : les animations automatiques s’arrêtent et les couleurs s’adoucissent. Ce mode est pensé pour les enfants avec un TSA et pour ceux que le mouvement fatigue.', 'Press 🌿 “Calm” at the top: automatic animations stop and colours soften. This mode is designed for autistic children and anyone tired by motion and bright colours.') },
  { id: 'offline', k: ['انترنت', 'الانترنت', 'بدون انترنت', 'بلا انترنت', 'اوفلاين', 'internet', 'hors ligne', 'connexion', 'offline', 'no internet'], a: A('كل المختبرات تعمل بلا إنترنت بعد فك ضغط الملف، بما فيها العرض ثلاثي الأبعاد. الإنترنت مطلوب فقط للخطوط وللذكاء الاصطناعي الاختياري.', 'Tous les labos marchent sans internet une fois le dossier décompressé, 3D comprise. Internet ne sert qu’aux polices et à l’IA facultative.', 'Every lab works offline once the folder is unzipped, 3D included. Internet is only needed for the fonts and the optional AI.') },
  { id: 'ai', k: ['ذكاء اصطناعي', 'الذكاء الاصطناعي', 'مفتاح', 'api', 'gemini', 'claude', 'جيميني', 'ia', 'intelligence artificielle', 'cle', 'ai', 'artificial intelligence', 'key'], a: A('أجيب بلا إنترنت من معرفتي المحلية. لأجوبة أوسع، اضغط ⚙️ في نافذتي وأدخل مفتاح Claude أو Gemini. يُحفظ المفتاح في متصفحك فقط، وتُرسل أسئلتك حينها إلى الخدمة التي اخترتها.', 'Je réponds hors ligne avec ma mémoire locale. Pour des réponses plus riches, appuie sur ⚙️ dans ma fenêtre et ajoute une clé Claude ou Gemini. La clé reste dans ton navigateur ; tes questions sont alors envoyées au service choisi.', 'I answer offline from my local knowledge. For richer answers press ⚙️ in my window and add a Claude or Gemini key. The key stays in your browser; your questions are then sent to the service you chose.') },
  { id: 'lessontool', k: ['خريطه ذهنيه', 'تحليل درس', 'حلل', 'لخص', 'ملخص درس', 'درسي', 'carte mentale', 'analyser', 'resumer', 'ma lecon', 'mind map', 'analyse', 'summarize', 'my lesson'], a: A('افتح «محلّل الدروس»: الصق نص درسك أو ارفع ملفًا نصيًا، فتحصل على خريطة ذهنية ومصطلحات مهمة وأسئلة تدريب.', 'Ouvre « l’analyseur de leçons » : colle le texte de ta leçon ou charge un fichier texte, tu obtiens une carte mentale, les mots-clés et des questions d’entraînement.', 'Open the “Lesson analyser”: paste your lesson text or load a text file to get a mind map, key terms and practice questions.'), go: ['lesson'] },
  { id: 'maker', k: ['من صنع', 'من صمم', 'صحراء هب', 'saharahub', 'sahara hub', 'السماره', 'createur', 'qui a fait', 'made by', 'who made', 'author'], a: A('صنعت EduPlay 3D شركة SAHARAHUB من السمارة بالمغرب، لتقريب العلوم من كل طفل وكل شاب بلغته.', 'EduPlay 3D a été créé par SAHARAHUB, à Smara (Maroc), pour rapprocher les sciences de chaque enfant, dans sa langue.', 'EduPlay 3D was made by SAHARAHUB in Smara, Morocco, to bring science closer to every child, in their own language.') },
  { id: 'curri', k: ['مقرر', 'المقرر', 'منهاج', 'برنامج', 'المغربي', 'المغرب', 'وزاره', 'programme', 'marocain', 'maroc', 'curriculum', 'moroccan', 'morocco', 'syllabus'], a: A('اخترنا الدروس من البرامج الرسمية المغربية: النشاط العلمي في الابتدائي، والفيزياء والكيمياء وعلوم الحياة والأرض في الإعدادي. حذفنا دروس الباكالوريا المعقدة مثل البندول والمقذوفات وقوانين كبلر.', 'Les leçons viennent des programmes officiels marocains : éveil scientifique au primaire, physique-chimie et SVT au collège. Nous avons retiré les leçons complexes du bac comme le pendule, les projectiles et les lois de Kepler.', 'Lessons come from the official Moroccan programmes: primary science, then physics-chemistry and life & Earth sciences in middle school. Complex baccalaureate topics such as the pendulum, projectiles and Kepler’s laws were removed.') },
  { id: 'thanks', k: ['شكرا', 'شكرا لك', 'بارك الله', 'merci', 'thanks', 'thank you'], a: A('عفوًا! 🦎 أنا هنا متى احتجتني.', 'Avec plaisir ! 🦎 Je suis là quand tu veux.', 'You’re welcome! 🦎 I’m here whenever you need me.') },
  { id: 'teacher', k: ['استاذ', 'معلم', 'القسم', 'تلاميذ', 'السبوره', 'professeur', 'enseignant', 'classe', 'eleves', 'teacher', 'classroom', 'students', 'projector'], a: A('للأستاذ: اعرض المختبر على السبورة أو جهاز العرض، ودع التلاميذ يتوقعون النتيجة قبل كل قياس. تبويب «المعطيات» يجمع القياسات ويرسم المنحنى، وزر «اطبع التقرير» يعطيك ورقة للقسم.', 'Pour l’enseignant : projette le labo, fais prédire le résultat avant chaque mesure. L’onglet « Données » rassemble les mesures et trace la courbe, et « Imprimer le rapport » donne une fiche pour la classe.', 'For teachers: project the lab and let students predict before each measurement. The “Data” tab collects measurements and draws the graph, and “Print report” gives you a class sheet.') },
  { id: 'data', k: ['قياس', 'قياسات', 'احفظ', 'معطيات', 'منحنى', 'جدول', 'طباعه', 'تقرير', 'mesure', 'enregistrer', 'donnees', 'courbe', 'tableau', 'imprimer', 'rapport', 'measure', 'save', 'data', 'graph', 'table', 'print', 'report'], a: A('في كل مختبر قياس: اضغط «احفظ القياس» بعد كل تغيير. في تبويب «المعطيات» ترى الجدول والمنحنى والثابت المحسوب (مثل R أو g)، ويمكنك طباعة تقرير.', 'Dans chaque labo de mesure : appuie sur « Enregistrer la mesure » après chaque réglage. L’onglet « Données » montre le tableau, la courbe et la constante calculée (comme R ou g), et tu peux imprimer un rapport.', 'In every measuring lab: press “Save measurement” after each change. The “Data” tab shows the table, the graph and the calculated constant (like R or g), and you can print a report.') },

  /* ---- Ohm ---- */
  { lab: 'ohm', id: 'ohm-law', k: ['قانون اوم', 'ما هو قانون', 'u=r', 'u = r', 'u=ri', 'loi d ohm', 'enonce', 'ohm s law', 'ohms law', 'u = ri'], a: A('قانون أوم: التوتر U بين مربطي موصل أومي يساوي جداء مقاومته R في شدة التيار I المار فيه: U = R × I. الوحدات: U بالفولط (V)، I بالأمبير (A)، R بالأوم (Ω).', 'Loi d’Ohm : la tension U aux bornes d’un conducteur ohmique est égale au produit de sa résistance R par l’intensité I qui le traverse : U = R × I. Unités : U en volts (V), I en ampères (A), R en ohms (Ω).', 'Ohm’s law: the voltage U across a resistor equals its resistance R times the current I through it: U = R × I. Units: U in volts (V), I in amperes (A), R in ohms (Ω).') },
  { lab: 'ohm', id: 'ohm-meters', k: ['امبيرمتر', 'فولطمتر', 'على التوالي', 'على التوازي', 'كيف اربط', 'كيف نقيس', 'ampermetre', 'voltmetre', 'serie', 'derivation', 'brancher', 'ammeter', 'voltmeter', 'series', 'parallel', 'connect'], a: A('الأمبيرمتر يقيس شدة التيار ويُركّب على التوالي في الدارة. الفولطمتر يقيس التوتر ويُركّب على التوازي بين مربطي الموصل.', 'L’ampèremètre mesure l’intensité et se branche en série. Le voltmètre mesure la tension et se branche en dérivation, aux bornes du dipôle.', 'The ammeter measures current and goes in series. The voltmeter measures voltage and goes in parallel, across the component.') },
  { lab: 'ohm', id: 'ohm-graph', k: ['المميزه', 'خط مستقيم', 'الميل', 'المنحنى', 'caracteristique', 'droite', 'pente', 'coefficient directeur', 'characteristic', 'straight line', 'slope', 'gradient'], a: A('مميزة الموصل الأومي U = f(I) خط مستقيم يمر من الأصل، لأن U وI متناسبان. ميل هذا الخط هو المقاومة R.', 'La caractéristique U = f(I) d’un conducteur ohmique est une droite qui passe par l’origine : U et I sont proportionnelles. Sa pente est la résistance R.', 'The U = f(I) graph of a resistor is a straight line through the origin: U and I are proportional. Its slope is the resistance R.') },
  { lab: 'ohm', id: 'ohm-power', k: ['قدره', 'القدره', 'واط', 'طاقه', 'puissance', 'watt', 'energie', 'power', 'energy'], a: A('القدرة الكهربائية P = U × I وتقاس بالواط (W). والطاقة E = P × t بالجول (J) أو بالواط ساعة (Wh).', 'La puissance électrique P = U × I s’exprime en watts (W). L’énergie E = P × t s’exprime en joules (J) ou en wattheures (Wh).', 'Electric power P = U × I is measured in watts (W). Energy E = P × t is in joules (J) or watt-hours (Wh).') },
  /* ---- weight ---- */
  { lab: 'weight', id: 'w-diff', k: ['الفرق بين الوزن والكتله', 'الفرق', 'وزن ام كتله', 'difference', 'poids ou masse', 'masse et poids', 'weight or mass', 'mass and weight'], a: A('الكتلة m كمية المادة، تُقاس بالميزان بالكيلوغرام (kg) ولا تتغير من مكان لآخر. الوزن P قوة جذب الأرض للجسم، يُقاس بالدينامومتر بالنيوتن (N) ويتغير حسب المكان.', 'La masse m est la quantité de matière : elle se mesure avec une balance, en kilogrammes (kg), et ne change pas selon le lieu. Le poids P est la force d’attraction de la Terre : il se mesure au dynamomètre, en newtons (N), et dépend du lieu.', 'Mass m is the amount of matter: measured with a balance in kilograms (kg), it is the same everywhere. Weight P is the pull of the Earth on the object: measured with a spring scale in newtons (N), it depends on where you are.') },
  { lab: 'weight', id: 'w-law', k: ['p=m', 'p = m', 'العلاقه', 'شده الثقاله', 'g', 'relation', 'intensite de pesanteur', 'p = mg', 'formula', 'relationship'], a: A('العلاقة: P = m × g. على الأرض g ≈ 9,8 N/kg (نستعمل غالبًا 10 N/kg)، وعلى القمر g ≈ 1,6 N/kg. مثال: كتلة 2 kg تزن على الأرض 2 × 9,8 = 19,6 N.', 'La relation : P = m × g. Sur Terre g ≈ 9,8 N/kg (souvent arrondi à 10 N/kg), sur la Lune g ≈ 1,6 N/kg. Exemple : une masse de 2 kg pèse 2 × 9,8 = 19,6 N sur Terre.', 'The relation: P = m × g. On Earth g ≈ 9.8 N/kg (often rounded to 10 N/kg), on the Moon g ≈ 1.6 N/kg. Example: a 2 kg mass weighs 2 × 9.8 = 19.6 N on Earth.') },
  { lab: 'weight', id: 'w-char', k: ['مميزات الوزن', 'نقطه التاثير', 'مركز الثقل', 'اتجاه', 'منحى', 'caracteristiques', 'centre de gravite', 'direction', 'sens', 'characteristics', 'centre of gravity', 'center of gravity'], a: A('مميزات الوزن: نقطة التأثير هي مركز ثقل الجسم G، والاتجاه رأسي، والمنحى نحو مركز الأرض (إلى الأسفل)، والشدة P = m × g.', 'Caractéristiques du poids : point d’application au centre de gravité G, direction verticale, sens vers le bas (vers le centre de la Terre), intensité P = m × g.', 'Weight has: its point of application at the centre of gravity G, a vertical direction, a downward sense (towards Earth’s centre), and size P = m × g.') },
  { lab: 'weight', id: 'w-moon', k: ['القمر', 'على القمر', 'المريخ', 'رائد فضاء', 'lune', 'sur la lune', 'mars', 'astronaute', 'moon', 'on the moon', 'astronaut'], a: A('على القمر يصبح وزنك أصغر بنحو 6 مرات لأن g هناك 1,6 N/kg فقط، لكن كتلتك لا تتغير.', 'Sur la Lune ton poids est environ 6 fois plus petit car g n’y vaut que 1,6 N/kg, mais ta masse ne change pas.', 'On the Moon your weight is about 6 times smaller because g is only 1.6 N/kg there, but your mass does not change.') },
  /* ---- history ---- */
  { lab: 'makhzen', id: 'mk-dates', k: ['تواريخ', 'تاريخ', 'ايسلي', 'اسلي', 'تطوان', 'واد راس', 'مدريد', 'الجزيره الخضراء', 'الحمايه', 'معاهده فاس', '1844', '1860', '1880', '1906', '1912', 'dates', 'isly', 'tetouan', 'madrid', 'algesiras', 'algeciras', 'protectorat', 'protectorate', 'fes'], a: A('أهم التواريخ: 1830 احتلال فرنسا للجزائر · 14 غشت 1844 معركة إيسلي · 1859 – 1860 حرب تطوان ثم معاهدة واد راس (26 أبريل 1860) · 1880 مؤتمر مدريد حول الحماية القنصلية · 1906 مؤتمر الجزيرة الخضراء · 30 مارس 1912 معاهدة الحماية بفاس.', 'Dates clés : 1830 occupation de l’Algérie par la France · 14 août 1844 bataille d’Isly · 1859 – 1860 guerre de Tétouan puis traité de Wad Ras (26 avril 1860) · 1880 conférence de Madrid sur la protection consulaire · 1906 conférence d’Algésiras · 30 mars 1912 traité du protectorat à Fès.', 'Key dates: 1830 France occupies Algeria · 14 August 1844 battle of Isly · 1859–1860 Tetouan war, then the treaty of Wad Ras (26 April 1860) · 1880 Madrid conference on consular protection · 1906 Algeciras conference · 30 March 1912 protectorate treaty signed in Fes.') },
  { lab: 'makhzen', id: 'mk-reform', k: ['اصلاح', 'اصلاحات', 'فشل', 'تعثر', 'لماذا', 'عوامل', 'دستور', 'الترتيب', 'reforme', 'reformes', 'echec', 'pourquoi', 'constitution', 'tartib', 'reform', 'reforms', 'fail', 'why'], a: A('حاول المخزن الإصلاح: الجيش (النظام، إرسال طلبة إلى أوروبا، مصنع الأسلحة «الماكينة» بفاس)، والمالية (ضريبة الترتيب سنة 1901)، والإدارة، ثم مشروع دستور 1908. وتعثّر الإصلاح لأسباب داخلية (قلة المال والأطر، ومعارضة بعض الفئات) وخارجية (ضغط الدول الأوروبية، والديون، ونظام الحماية القنصلية والامتيازات).', 'Le Makhzen a tenté des réformes : l’armée (le « nizam », des étudiants envoyés en Europe, la fabrique d’armes « Makina » à Fès), les finances (l’impôt du tartib en 1901), l’administration, puis le projet de constitution de 1908. Elles ont échoué pour des causes internes (manque d’argent et de cadres, oppositions) et externes (pression européenne, dettes, protection consulaire et privilèges).', 'The Makhzen tried reforms: the army (the “nizam”, students sent to Europe, the “Makina” arms factory in Fes), finances (the tartib tax in 1901), the administration, then the 1908 draft constitution. They stalled for internal reasons (lack of money and trained staff, opposition) and external ones (European pressure, debts, consular protection and privileges).') },
  /* ---- water ---- */
  { lab: 'water', id: 'wt-steps', k: ['مراحل', 'مراحل المعالجه', 'الماء الصالح للشرب', 'كيف يصبح', 'etapes', 'eau potable', 'steps', 'drinking water', 'stages'], a: A('ماء الشرب يمر بست مراحل: 1) الغربلة (شبكة تحبس الأجسام الكبيرة) 2) التندف والتصفيق (ترسيب الأوساخ) 3) الترشيح بالرمل 4) الأوزون (قتل الميكروبات) 5) الفحم النشط (إزالة الشوائب والرائحة) 6) الكلور (تعقيم أخير).', 'L’eau potable passe par six étapes : 1) dégrillage (une grille retient les gros objets) 2) floculation et décantation 3) filtration sur sable 4) ozonation (tuer les microbes) 5) charbon actif (impuretés, odeurs) 6) chloration (désinfection finale).', 'Drinking water goes through six stages: 1) screening (a grid stops big objects) 2) flocculation and settling 3) sand filtration 4) ozone (kills microbes) 5) activated carbon (removes impurities and smells) 6) chlorine (final disinfection).') },
  { lab: 'water', id: 'wt-mix', k: ['خليط متجانس', 'غير متجانس', 'تقطير', 'تصفيق', 'ترشيح', 'melange homogene', 'heterogene', 'distillation', 'decantation', 'homogeneous', 'heterogeneous', 'distillation'], a: A('الخليط غير المتجانس نميّز مكوناته بالعين (ماء وزيت) ونفصلها بالتصفيق أو الترشيح. الخليط المتجانس لا نميّز مكوناته (ماء مالح) ونفصلها بالتقطير: تبخر ثم تكاثف.', 'Dans un mélange hétérogène on voit les constituants (eau + huile) : on les sépare par décantation ou filtration. Dans un mélange homogène on ne les voit pas (eau salée) : on les sépare par distillation, vaporisation puis condensation.', 'In a heterogeneous mixture you can see the parts (water + oil): separate them by settling or filtering. In a homogeneous mixture you cannot (salt water): separate it by distillation, evaporating then condensing.') },
  { lab: 'water', id: 'wt-pol', k: ['تلوث', 'ملوثات', 'مصادر التلوث', 'pollution', 'polluants', 'pollutants'], a: A('مصادر تلوث الماء: مخلفات المصانع، مياه الصرف الصحي، الفلزات الثقيلة كالزئبق والرصاص، البترول، والمبيدات. لذلك نعالج المياه المستعملة قبل إرجاعها إلى الطبيعة.', 'Sources de pollution de l’eau : rejets d’usines, eaux usées, métaux lourds comme le mercure et le plomb, pétrole et pesticides. C’est pourquoi on traite les eaux usées avant de les rejeter.', 'Water pollution comes from factory waste, sewage, heavy metals such as mercury and lead, oil and pesticides. That is why used water is treated before it goes back to nature.') },
  /* ---- earth ---- */
  { lab: 'earth', id: 'e-layers', k: ['طبقات الارض', 'مكونات الارض', 'بنيه الارض', 'couches', 'structure du globe', 'structure interne', 'layers of the earth', 'inside the earth'], a: A('من الخارج إلى الداخل: 1) القشرة الأرضية (حوالي 30 كلم تحت القارات و7 كلم تحت المحيطات) 2) الرداء حتى عمق 2900 كلم 3) النواة الخارجية السائلة حتى 5100 كلم 4) النواة الداخلية الصلبة حتى المركز على عمق 6371 كلم.', 'De l’extérieur vers l’intérieur : 1) la croûte (environ 30 km sous les continents, 7 km sous les océans) 2) le manteau jusqu’à 2 900 km 3) le noyau externe liquide jusqu’à 5 100 km 4) le noyau interne solide jusqu’au centre, à 6 371 km.', 'From outside to inside: 1) the crust (about 30 km under continents, 7 km under oceans) 2) the mantle down to 2,900 km 3) the liquid outer core down to 5,100 km 4) the solid inner core down to the centre at 6,371 km.') },
  { lab: 'earth', id: 'e-know', k: ['كيف عرفنا', 'كيف نعرف', 'موجات زلزاليه', 'موجات p', 'موجات s', 'comment sait on', 'ondes sismiques', 'ondes p', 'ondes s', 'how do we know', 'seismic waves', 'p waves', 's waves'], a: A('عرف العلماء بنية الأرض بدراسة الموجات الزلزالية: تتغير سرعتها عند الانتقال من طبقة إلى أخرى. الموجات S لا تعبر السوائل، فتختفي عند النواة الخارجية، وهذا دليل على أنها سائلة.', 'On connaît l’intérieur du globe grâce aux ondes sismiques : leur vitesse change d’une couche à l’autre. Les ondes S ne traversent pas les liquides : elles disparaissent au noyau externe, preuve qu’il est liquide.', 'Scientists know Earth’s inside from seismic waves: their speed changes from one layer to the next. S waves cannot cross liquids, so they vanish at the outer core, which shows it is liquid.') },
  { lab: 'earth', id: 'e-disc', k: ['انقطاع', 'موهو', 'كوتنبرغ', 'غوتنبرغ', 'ليمان', 'discontinuite', 'moho', 'gutenberg', 'lehmann', 'discontinuity'], a: A('الانقطاعات حدود بين الطبقات: موهو بين القشرة والرداء (حوالي 30 كلم)، غوتنبرغ بين الرداء والنواة (2900 كلم)، وليمان بين النواتين (5100 كلم).', 'Les discontinuités séparent les couches : Moho entre croûte et manteau (≈ 30 km), Gutenberg entre manteau et noyau (2 900 km), Lehmann entre noyau externe et interne (5 100 km).', 'Discontinuities are the boundaries: the Moho between crust and mantle (≈ 30 km), Gutenberg between mantle and core (2,900 km), and Lehmann between outer and inner core (5,100 km).') },
  { lab: 'earth', id: 'e-litho', k: ['الغلاف الصخري', 'ليتوسفير', 'استينوسفير', 'صفائح', 'lithosphere', 'asthenosphere', 'plaques', 'plates', 'tectonic'], a: A('الغلاف الصخري (الليتوسفير) يضم القشرة والجزء العلوي الصلب من الرداء، سمكه حوالي 100 كلم، وهو مقسّم إلى صفائح تتحرك فوق الأستينوسفير الأقل صلابة.', 'La lithosphère regroupe la croûte et le haut rigide du manteau (≈ 100 km). Elle est découpée en plaques qui bougent sur l’asthénosphère, moins rigide.', 'The lithosphere is the crust plus the rigid top of the mantle (≈ 100 km thick). It is broken into plates that move over the softer asthenosphere.') },
  /* ---- heart ---- */
  { lab: 'heart', id: 'h-ch', k: ['تجاويف', 'اربع', 'اذين', 'بطين', 'مكونات القلب', 'cavites', 'oreillette', 'ventricule', 'chambers', 'atrium', 'ventricle'], a: A('للقلب أربعة تجاويف: أذينان في الأعلى (يستقبلان الدم) وبطينان في الأسفل (يدفعان الدم). الجهة اليمنى فيها دم فقير بالأكسجين، والجهة اليسرى دم غني بالأكسجين، والصمامات تمنع رجوع الدم.', 'Le cœur a quatre cavités : deux oreillettes en haut (elles reçoivent le sang) et deux ventricules en bas (ils l’envoient). À droite le sang est pauvre en oxygène, à gauche il est riche en oxygène ; les valvules empêchent le retour du sang.', 'The heart has four chambers: two atria on top (they receive blood) and two ventricles below (they pump it out). The right side holds oxygen-poor blood, the left side oxygen-rich blood, and valves stop blood flowing back.') },
  { lab: 'heart', id: 'h-double', k: ['دوره صغرى', 'دوره كبرى', 'الدوران المزدوج', 'رئوي', 'عامه', 'petite circulation', 'grande circulation', 'double circulation', 'pulmonary', 'systemic'], a: A('الدوران مزدوج: الدورة الصغرى (الرئوية) من البطين الأيمن إلى الرئتين ثم إلى الأذين الأيسر ليأخذ الدم الأكسجين. الدورة الكبرى (العامة) من البطين الأيسر عبر الأبهر إلى الأعضاء ثم يعود بالوريدين الأجوفين إلى الأذين الأيمن.', 'La circulation est double : la petite circulation va du ventricule droit aux poumons puis à l’oreillette gauche (le sang se charge en O₂). La grande circulation part du ventricule gauche par l’aorte vers les organes et revient par les veines caves à l’oreillette droite.', 'Circulation is double: the pulmonary loop goes from the right ventricle to the lungs and back to the left atrium (blood picks up O₂). The systemic loop leaves the left ventricle through the aorta to the organs and returns by the venae cavae to the right atrium.') },
  { lab: 'heart', id: 'h-vessels', k: ['شريان', 'شرايين', 'وريد', 'اورده', 'شعيرات', 'artere', 'veine', 'capillaire', 'artery', 'vein', 'capillary'], a: A('الشرايين تحمل الدم من القلب إلى الأعضاء، والأوردة تعيده إلى القلب، والشعيرات الدموية رفيعة جدًا تتم فيها التبادلات مع الخلايا.', 'Les artères emmènent le sang du cœur vers les organes, les veines le ramènent au cœur, et les capillaires, très fins, permettent les échanges avec les cellules.', 'Arteries carry blood away from the heart, veins bring it back, and tiny capillaries are where exchanges with the cells happen.') },
  { lab: 'heart', id: 'h-pulse', k: ['نبض', 'دقات', 'عدد الدقات', 'الجري', 'رياضه', 'pouls', 'battements', 'frequence cardiaque', 'effort', 'pulse', 'heart rate', 'beats', 'exercise'], a: A('في الراحة يدق قلب المراهق نحو 60 إلى 80 مرة في الدقيقة. أثناء الجهد تزيد الدقات لأن العضلات تحتاج أكسجينًا وغذاء أكثر.', 'Au repos le cœur d’un adolescent bat environ 60 à 80 fois par minute. Pendant l’effort il accélère, car les muscles ont besoin de plus d’oxygène et de nutriments.', 'At rest a teenager’s heart beats about 60 to 80 times a minute. During exercise it speeds up because the muscles need more oxygen and nutrients.') },
  /* ---- skeleton ---- */
  { lab: 'skeleton', id: 's-role', k: ['دور الهيكل', 'وظائف الهيكل', 'كم عظم', 'عدد العظام', 'role du squelette', 'combien d os', 'role of the skeleton', 'how many bones'], a: A('عند الراشد 206 عظام. للهيكل العظمي ثلاثة أدوار: يدعم الجسم ويعطيه شكله، يحمي الأعضاء (الجمجمة تحمي الدماغ والقفص الصدري يحمي القلب والرئتين)، ويسمح بالحركة مع العضلات.', 'Un adulte a 206 os. Le squelette a trois rôles : il soutient le corps, il protège les organes (le crâne protège le cerveau, la cage thoracique le cœur et les poumons) et il permet le mouvement avec les muscles.', 'An adult has 206 bones. The skeleton has three jobs: it supports the body, protects organs (the skull protects the brain, the rib cage the heart and lungs) and allows movement with the muscles.') },
  { lab: 'skeleton', id: 's-anta', k: ['عضلات متضاده', 'متضادتان', 'ثني', 'بسط', 'ذات الراسين', 'ذات الثلاث', 'antagonistes', 'flexion', 'extension', 'biceps', 'triceps', 'antagonist', 'bend', 'straighten'], a: A('العضلتان المتضادتان تعملان بالتناوب: لثني الساعد تتقلص ذات الرأسين (البيسبس) وترتخي ذات الثلاث رؤوس (التريسبس)، ولبسطه يحدث العكس. العضلة حين تتقلص تقصر وتنتفخ.', 'Deux muscles antagonistes travaillent en alternance : pour plier l’avant-bras le biceps se contracte et le triceps se relâche ; pour le tendre c’est l’inverse. Un muscle qui se contracte raccourcit et gonfle.', 'Opposing muscles take turns: to bend the forearm the biceps contracts and the triceps relaxes; to straighten it, the reverse. A contracting muscle gets shorter and fatter.') },
  { lab: 'skeleton', id: 's-joint', k: ['مفصل', 'مفاصل', 'رباط', 'اربطه', 'وتر', 'اوتار', 'articulation', 'ligament', 'tendon', 'joint'], a: A('المفصل مكان التقاء عظمين. الأربطة تربط العظام ببعضها، والأوتار تربط العضلات بالعظام. هناك مفاصل متحركة (المرفق والركبة)، وشبه متحركة (الفقرات)، وثابتة (عظام الجمجمة).', 'Une articulation est la zone où deux os se rencontrent. Les ligaments relient les os entre eux, les tendons relient les muscles aux os. Il y a des articulations mobiles (coude, genou), semi-mobiles (vertèbres) et fixes (crâne).', 'A joint is where two bones meet. Ligaments join bone to bone, tendons join muscle to bone. Joints can be movable (elbow, knee), slightly movable (vertebrae) or fixed (skull).') },
  /* ---- brain ---- */
  { lab: 'brain', id: 'b-sys', k: ['مكونات الجهاز العصبي', 'الجهاز العصبي', 'المراكز العصبيه', 'systeme nerveux', 'centres nerveux', 'nervous system'], a: A('يتكون الجهاز العصبي من المراكز العصبية (المخ والمخيخ وجذع الدماغ والنخاع الشوكي) ومن الأعصاب التي تربطها بأعضاء الحس والعضلات.', 'Le système nerveux comprend les centres nerveux (cerveau, cervelet, tronc cérébral, moelle épinière) et les nerfs qui les relient aux organes des sens et aux muscles.', 'The nervous system has nerve centres (cerebrum, cerebellum, brainstem, spinal cord) and the nerves that link them to the sense organs and muscles.') },
  { lab: 'brain', id: 'b-reflex', k: ['الفرق بين الارادي والمنعكس', 'فعل منعكس', 'فعل ارادي', 'reflexe', 'acte volontaire', 'reflex', 'voluntary'], a: A('في الفعل الإرادي يقرر الدماغ قبل الحركة. في الفعل المنعكس يرد النخاع الشوكي مباشرة وبسرعة دون انتظار الدماغ، مثل سحب اليد من شيء ساخن.', 'Dans l’acte volontaire, le cerveau décide avant le mouvement. Dans le réflexe, la moelle épinière répond directement et vite, sans attendre le cerveau, comme retirer la main d’un objet chaud.', 'In a voluntary action the brain decides before moving. In a reflex the spinal cord answers directly and fast without waiting for the brain, like pulling your hand from something hot.') },
  { lab: 'brain', id: 'b-neuron', k: ['عصبون', 'تغصنات', 'محوار', 'مشبك', 'neurone', 'dendrite', 'axone', 'synapse', 'neuron', 'axon'], a: A('العصبون خلية عصبية: يستقبل الرسالة بالتغصنات، وينقلها كنبضة كهربائية عبر المحوار، ثم يمررها إلى العصبون التالي عند المشبك بمواد كيميائية.', 'Le neurone est une cellule nerveuse : il reçoit le message par ses dendrites, le conduit sous forme d’influx électrique le long de l’axone, puis le transmet au neurone suivant à la synapse, grâce à des substances chimiques.', 'A neuron is a nerve cell: it receives messages through its dendrites, carries them as an electric signal along the axon, then passes them to the next neuron at the synapse with chemicals.') },
  /* ---- solar ---- */
  { lab: 'solar', id: 'so-order', k: ['ترتيب الكواكب', 'الكواكب الثمانيه', 'كم كوكب', 'ordre des planetes', 'huit planetes', 'combien de planetes', 'order of the planets', 'how many planets', 'eight planets'], a: A('ثمانية كواكب من الأقرب إلى الشمس: عطارد، الزهرة، الأرض، المريخ، المشتري، زحل، أورانوس، نبتون. الأربعة الأولى صخرية، والأربعة الأخيرة غازية عملاقة.', 'Huit planètes, de la plus proche du Soleil : Mercure, Vénus, Terre, Mars, Jupiter, Saturne, Uranus, Neptune. Les quatre premières sont rocheuses, les quatre autres sont des géantes gazeuses.', 'Eight planets, closest to the Sun first: Mercury, Venus, Earth, Mars, Jupiter, Saturn, Uranus, Neptune. The first four are rocky; the last four are gas giants.') },
  { lab: 'solar', id: 'so-day', k: ['الليل والنهار', 'ليل', 'نهار', 'دوران الارض حول نفسها', 'jour et nuit', 'rotation', 'day and night', 'spin'], a: A('تدور الأرض حول نفسها دورة كاملة في 24 ساعة تقريبًا. الوجه المقابل للشمس يكون في النهار، والوجه الآخر في الليل.', 'La Terre tourne sur elle-même en environ 24 heures. La face tournée vers le Soleil est dans le jour, l’autre face est dans la nuit.', 'The Earth spins once on itself in about 24 hours. The side facing the Sun has day; the other side has night.') },
  { lab: 'solar', id: 'so-season', k: ['الفصول', 'فصول السنه', 'الصيف', 'الشتاء', 'ميل المحور', 'saisons', 'ete', 'hiver', 'inclinaison', 'seasons', 'summer', 'winter', 'tilt'], a: A('تدور الأرض حول الشمس في سنة (حوالي 365 يومًا وربع)، ومحورها مائل بنحو 23 درجة. لذلك تصل أشعة الشمس إلى المغرب مائلة في الشتاء وشبه عمودية في الصيف، فتتعاقب الفصول.', 'La Terre fait le tour du Soleil en un an (environ 365 jours et un quart) et son axe est incliné d’environ 23°. Les rayons arrivent donc au Maroc plus inclinés en hiver et plus droits en été : ce sont les saisons.', 'Earth goes round the Sun in a year (about 365¼ days) and its axis is tilted by about 23°. So sunlight reaches Morocco at a low angle in winter and more directly in summer: that makes the seasons.') },
  { lab: 'solar', id: 'so-sun', k: ['الشمس نجم', 'ما هي الشمس', 'حجم الشمس', 'بعد الشمس', 'soleil etoile', 'taille du soleil', 'distance', 'is the sun a star', 'size of the sun'], a: A('الشمس نجم: كرة غازية ملتهبة قطرها أكبر من قطر الأرض بنحو 109 مرات، وتبعد عنا حوالي 150 مليون كيلومتر. ضوؤها يصلنا في 8 دقائق تقريبًا.', 'Le Soleil est une étoile : une boule de gaz brûlante dont le diamètre fait environ 109 fois celui de la Terre. Il est à environ 150 millions de km ; sa lumière arrive en 8 minutes environ.', 'The Sun is a star: a ball of glowing gas about 109 times wider than Earth, roughly 150 million km away. Its light reaches us in about 8 minutes.') },
  /* ---- senses ---- */
  { lab: 'senses', id: 'se-list', k: ['الحواس الخمس', 'ما هي الحواس', 'اعضاء الحس', 'cinq sens', 'organes des sens', 'five senses', 'sense organs'], a: A('لنا خمس حواس: البصر بالعين، السمع بالأذن، الشم بالأنف، الذوق باللسان، واللمس بالجلد.', 'Nous avons cinq sens : la vue avec les yeux, l’ouïe avec les oreilles, l’odorat avec le nez, le goût avec la langue et le toucher avec la peau.', 'We have five senses: sight with the eyes, hearing with the ears, smell with the nose, taste with the tongue and touch with the skin.') },
  { lab: 'senses', id: 'se-care', k: ['احمي', 'حمايه', 'نحافظ', 'proteger', 'soin', 'protect', 'look after'], a: A('نحمي حواسنا: لا ننظر إلى الشمس مباشرة، نخفض صوت السماعات، نغسل أيدينا وأسناننا، ونبتعد عن الأشياء الساخنة والحادة.', 'On protège ses sens : ne pas regarder le Soleil, baisser le son du casque, se laver les mains et les dents, éviter les objets chauds et pointus.', 'We protect our senses: never look at the Sun, keep headphones quiet, wash hands and teeth, and keep away from hot and sharp things.') }
];
/* Flash quiz for “quiz me” — [question, [right, wrong, wrong], explanation] per language */
const QZ = {
  ohm: [A(['وحدة المقاومة الكهربائية هي:', ['الأوم Ω', 'الفولط V', 'الأمبير A'], 'R تقاس بالأوم Ω.'], ['L’unité de la résistance est :', ['l’ohm Ω', 'le volt V', 'l’ampère A'], 'R se mesure en ohms Ω.'], ['The unit of resistance is:', ['the ohm Ω', 'the volt V', 'the ampere A'], 'R is measured in ohms Ω.']),
    A(['R = 100 Ω و I = 0,05 A. كم يساوي U؟', ['5 V', '2000 V', '0,0005 V'], 'U = R × I = 100 × 0,05 = 5 V.'], ['R = 100 Ω et I = 0,05 A. Que vaut U ?', ['5 V', '2 000 V', '0,0005 V'], 'U = R × I = 100 × 0,05 = 5 V.'], ['R = 100 Ω and I = 0.05 A. What is U?', ['5 V', '2000 V', '0.0005 V'], 'U = R × I = 100 × 0.05 = 5 V.']),
    A(['كيف يُركّب الأمبيرمتر؟', ['على التوالي', 'على التوازي', 'خارج الدارة'], 'الأمبيرمتر يُركّب على التوالي ليمر فيه نفس التيار.'], ['Comment branche-t-on l’ampèremètre ?', ['en série', 'en dérivation', 'hors du circuit'], 'L’ampèremètre est en série pour être traversé par le même courant.'], ['How is an ammeter connected?', ['in series', 'in parallel', 'outside the circuit'], 'The ammeter goes in series so the same current flows through it.'])],
  weight: [A(['يقاس الوزن بـ:', ['الدينامومتر بالنيوتن', 'الميزان بالكيلوغرام', 'المسطرة بالمتر'], 'الوزن قوة، يقاس بالدينامومتر ووحدته النيوتن N.'], ['Le poids se mesure avec :', ['un dynamomètre, en newtons', 'une balance, en kilogrammes', 'une règle, en mètres'], 'Le poids est une force : dynamomètre, unité le newton N.'], ['Weight is measured with:', ['a spring scale, in newtons', 'a balance, in kilograms', 'a ruler, in metres'], 'Weight is a force: spring scale, unit the newton N.']),
    A(['كتلة 3 kg على الأرض (g = 10 N/kg)، وزنها:', ['30 N', '3 N', '0,3 N'], 'P = m × g = 3 × 10 = 30 N.'], ['Une masse de 3 kg sur Terre (g = 10 N/kg) pèse :', ['30 N', '3 N', '0,3 N'], 'P = m × g = 3 × 10 = 30 N.'], ['A 3 kg mass on Earth (g = 10 N/kg) weighs:', ['30 N', '3 N', '0.3 N'], 'P = m × g = 3 × 10 = 30 N.']),
    A(['على القمر، كتلة رائد الفضاء:', ['لا تتغير', 'تصغر', 'تكبر'], 'الكتلة كمية المادة، لا تتغير. الوزن هو الذي يصغر.'], ['Sur la Lune, la masse de l’astronaute :', ['ne change pas', 'diminue', 'augmente'], 'La masse ne change pas ; c’est le poids qui diminue.'], ['On the Moon, an astronaut’s mass:', ['stays the same', 'gets smaller', 'gets bigger'], 'Mass stays the same; it is weight that gets smaller.'])],
  water: [A(['أول مرحلة في معالجة ماء الشرب:', ['الغربلة', 'الكلور', 'الفحم النشط'], 'الغربلة تحبس الحجارة والأغصان الكبيرة أولًا.'], ['Première étape du traitement de l’eau potable :', ['le dégrillage', 'la chloration', 'le charbon actif'], 'Le dégrillage retient d’abord les gros déchets.'], ['First stage of drinking-water treatment:', ['screening', 'chlorine', 'activated carbon'], 'Screening first stops stones and branches.']),
    A(['نفصل الملح عن الماء بـ:', ['التقطير', 'الترشيح', 'التصفيق'], 'الماء المالح خليط متجانس، نفصله بالتقطير.'], ['On sépare le sel de l’eau par :', ['distillation', 'filtration', 'décantation'], 'L’eau salée est homogène : on la distille.'], ['We separate salt from water by:', ['distillation', 'filtering', 'settling'], 'Salt water is homogeneous, so we distil it.'])],
  earth: [A(['أي طبقة سائلة؟', ['النواة الخارجية', 'النواة الداخلية', 'القشرة'], 'النواة الخارجية سائلة، لذلك لا تعبرها الموجات S.'], ['Quelle couche est liquide ?', ['le noyau externe', 'le noyau interne', 'la croûte'], 'Le noyau externe est liquide : les ondes S ne le traversent pas.'], ['Which layer is liquid?', ['the outer core', 'the inner core', 'the crust'], 'The outer core is liquid, so S waves cannot cross it.']),
    A(['أرقّ طبقة هي:', ['القشرة الأرضية', 'الرداء', 'النواة'], 'القشرة رقيقة جدًا مقارنة بنصف قطر الأرض (6371 كلم).'], ['La couche la plus fine est :', ['la croûte', 'le manteau', 'le noyau'], 'La croûte est très fine face au rayon terrestre (6 371 km).'], ['The thinnest layer is:', ['the crust', 'the mantle', 'the core'], 'The crust is very thin compared with Earth’s 6,371 km radius.'])],
  heart: [A(['الدم في الجهة اليسرى من القلب:', ['غني بالأكسجين', 'فقير بالأكسجين', 'بلا أكسجين'], 'يصل من الرئتين عبر الأوردة الرئوية غنيًا بالأكسجين.'], ['Dans le cœur gauche, le sang est :', ['riche en oxygène', 'pauvre en oxygène', 'sans oxygène'], 'Il arrive des poumons par les veines pulmonaires, riche en O₂.'], ['Blood in the left side of the heart is:', ['oxygen-rich', 'oxygen-poor', 'oxygen-free'], 'It comes from the lungs through the pulmonary veins, rich in oxygen.']),
    A(['الأوعية التي تخرج الدم من القلب هي:', ['الشرايين', 'الأوردة', 'الأعصاب'], 'الشرايين تحمل الدم من القلب إلى الأعضاء.'], ['Les vaisseaux qui partent du cœur sont :', ['les artères', 'les veines', 'les nerfs'], 'Les artères emmènent le sang du cœur vers les organes.'], ['Vessels carrying blood away from the heart are:', ['arteries', 'veins', 'nerves'], 'Arteries carry blood from the heart to the organs.'])],
  skeleton: [A(['أي عظم يحمي الدماغ؟', ['الجمجمة', 'عظم الفخذ', 'الضلوع'], 'الجمجمة صندوق عظمي يحمي الدماغ.'], ['Quel os protège le cerveau ?', ['le crâne', 'le fémur', 'les côtes'], 'Le crâne est une boîte osseuse qui protège le cerveau.'], ['Which bone protects the brain?', ['the skull', 'the femur', 'the ribs'], 'The skull is a bony box around the brain.']),
    A(['لثني الساعد تتقلص:', ['ذات الرأسين (البيسبس)', 'ذات الثلاث رؤوس (التريسبس)', 'العضلتان معًا'], 'البيسبس تتقلص والتريسبس ترتخي.'], ['Pour plier l’avant-bras se contracte :', ['le biceps', 'le triceps', 'les deux muscles'], 'Le biceps se contracte, le triceps se relâche.'], ['To bend the forearm, this contracts:', ['the biceps', 'the triceps', 'both muscles'], 'The biceps contracts while the triceps relaxes.'])],
  brain: [A(['أي جزء يحفظ التوازن؟', ['المخيخ', 'الفص القفوي', 'جذع الدماغ'], 'المخيخ ينسّق الحركات ويحفظ التوازن.'], ['Quelle partie assure l’équilibre ?', ['le cervelet', 'le lobe occipital', 'le tronc cérébral'], 'Le cervelet coordonne les mouvements et l’équilibre.'], ['Which part keeps your balance?', ['the cerebellum', 'the occipital lobe', 'the brainstem'], 'The cerebellum coordinates movement and balance.']),
    A(['في الفعل المنعكس يرد:', ['النخاع الشوكي', 'الفص الجبهي', 'العين'], 'النخاع الشوكي يرد مباشرة دون انتظار الدماغ.'], ['Dans un réflexe, la réponse vient de :', ['la moelle épinière', 'le lobe frontal', 'l’œil'], 'La moelle épinière répond sans attendre le cerveau.'], ['In a reflex the answer comes from:', ['the spinal cord', 'the frontal lobe', 'the eye'], 'The spinal cord answers without waiting for the brain.'])],
  solar: [A(['ما الكوكب الثالث من الشمس؟', ['الأرض', 'المريخ', 'الزهرة'], 'عطارد ثم الزهرة ثم الأرض.'], ['Quelle est la 3e planète depuis le Soleil ?', ['la Terre', 'Mars', 'Vénus'], 'Mercure, Vénus, puis la Terre.'], ['Which is the 3rd planet from the Sun?', ['Earth', 'Mars', 'Venus'], 'Mercury, Venus, then Earth.']),
    A(['تعاقب الليل والنهار سببه:', ['دوران الأرض حول نفسها', 'دوران الأرض حول الشمس', 'دوران القمر'], 'الأرض تدور حول نفسها في 24 ساعة تقريبًا.'], ['Le jour et la nuit sont dus à :', ['la rotation de la Terre sur elle-même', 'la révolution autour du Soleil', 'la rotation de la Lune'], 'La Terre tourne sur elle-même en environ 24 h.'], ['Day and night happen because:', ['the Earth spins on itself', 'the Earth orbits the Sun', 'the Moon spins'], 'The Earth spins once in about 24 hours.'])],
  senses: [A(['نشم الروائح بـ:', ['الأنف', 'الأذن', 'اللسان'], 'الأنف عضو حاسة الشم.'], ['On sent les odeurs avec :', ['le nez', 'l’oreille', 'la langue'], 'Le nez est l’organe de l’odorat.'], ['We smell with:', ['the nose', 'the ear', 'the tongue'], 'The nose is the organ of smell.'])]
};
KB.forEach(e => e.n = e.k.map(nz));
LABS.forEach(l => l.n = l.kw.map(nz));
const LV_KW = {
  prim: ['ابتدائي', 'الابتدائي', 'المستوى الاول', 'المستوى الثاني', 'الخامس', 'السادس', 'primaire', 'ce1', 'ce2', 'cm1', 'cm2', '6ap', '5ap', 'primary', 'grade 5', 'grade 6', 'elementary'],
  '1ac': ['الاولى اعدادي', 'اولى اعدادي', '1 اعدادي', '1ac', '1ere annee college', '1re annee college', 'premiere annee college', 'year 1', 'first year', '7th grade'],
  '2ac': ['الثانيه اعدادي', 'ثانيه اعدادي', '2 اعدادي', '2ac', '2eme annee college', '2e annee college', 'deuxieme annee', 'year 2', 'second year', '8th grade'],
  '3ac': ['الثالثه اعدادي', 'ثالثه اعدادي', '3 اعدادي', '3ac', '3eme annee college', '3e annee college', 'troisieme annee', 'year 3', 'third year', '9th grade']
};
const SB_KW = { pc: ['فيزياء', 'الفيزياء', 'كيمياء', 'physique', 'chimie', 'physics', 'chemistry'], svt: ['علوم الحياه', 'الحياه والارض', 'svt', 'biologie', 'biology', 'geologie', 'geology'], sci: ['النشاط العلمي', 'eveil', 'primary science'] };
for (const o of [LV_KW, SB_KW]) for (const k in o) o[k] = o[k].map(nz);
const has = (q, kw) => kw.length <= 3 ? (' ' + q + ' ').includes(' ' + kw + ' ') : q.includes(kw);

const UI = {
  name: ['إيدو', 'Edu', 'Edu'], role: ['مرشد EduPlay 3D', 'Guide d’EduPlay 3D', 'EduPlay 3D guide'],
  ph: ['اكتب سؤالك هنا...', 'Écris ta question…', 'Type your question…'], send: ['إرسال', 'Envoyer', 'Send'],
  tease: ['مرحبا! أنا إيدو 🦎 اسألني!', 'Salut ! Je suis Edu 🦎 Pose-moi une question !', 'Hi! I’m Edu 🦎 Ask me anything!'],
  chips: [['كيف أبدأ؟', 'اشرح هذه الصفحة', 'اختبرني', 'أي درس يناسب مستواي؟'], ['Comment commencer ?', 'Explique cette page', 'Teste-moi', 'Quelle leçon pour mon niveau ?'], ['How do I start?', 'Explain this page', 'Quiz me', 'Which lesson fits my level?']],
  levelQ: ['ما مستواك الدراسي؟', 'Quel est ton niveau ?', 'What is your school level?'],
  levelHead: ['دروس {l}:', 'Leçons pour {l} :', 'Lessons for {l}:'],
  subjHead: ['دروس {s}:', 'Leçons de {s} :', '{s} lessons:'],
  open: ['افتح', 'Ouvrir', 'Open'], home: ['الصفحة الرئيسية', 'Accueil', 'Home page'],
  dunno: ['لم أفهم سؤالك جيدًا 🤔. جرّب أن تسألني عن درس (مثل: قانون أوم، القلب، طبقات الأرض) أو اضغط أحد الأزرار.', 'Je n’ai pas bien compris 🤔. Demande-moi une leçon (loi d’Ohm, cœur, couches de la Terre…) ou appuie sur un bouton.', 'I didn’t quite get that 🤔. Ask me about a lesson (Ohm’s law, the heart, Earth’s layers…) or press a button.'],
  right: ['أحسنت! ✅', 'Bravo ! ✅', 'Well done! ✅'], wrong: ['ليس تمامًا ❌', 'Pas tout à fait ❌', 'Not quite ❌'],
  again: ['سؤال آخر', 'Une autre question', 'Another question'],
  set: ['إعدادات الذكاء الاصطناعي', 'Réglages de l’IA', 'AI settings'], prov: ['الخدمة', 'Service', 'Provider'], off: ['بدون (معرفتي المحلية)', 'Aucun (mémoire locale)', 'None (local knowledge)'],
  key: ['المفتاح (API key)', 'Clé (API key)', 'API key'], model: ['النموذج (اختياري)', 'Modèle (facultatif)', 'Model (optional)'],
  keyNote: ['يُحفظ في هذا المتصفح فقط. عند التفعيل تُرسل أسئلتك ونص الصفحة إلى الخدمة المختارة.', 'Gardée dans ce navigateur seulement. Une fois activée, tes questions et le texte de la page sont envoyés au service choisi.', 'Stored in this browser only. When on, your questions and the page text are sent to the chosen service.'],
  save: ['حفظ', 'Enregistrer', 'Save'], close: ['إغلاق', 'Fermer', 'Close'], saved: ['تم الحفظ ✓', 'Enregistré ✓', 'Saved ✓'],
  aiErr: ['تعذّر الاتصال بالذكاء الاصطناعي، فأجبتك من معرفتي المحلية:', 'L’IA est injoignable, voici ma réponse locale :', 'Couldn’t reach the AI, so here is my local answer:'],
  page: ['أنت في مختبر «{t}» ({l}، {s}). {d}', 'Tu es dans le labo « {t} » ({l}, {s}). {d}', 'You are in the “{t}” lab ({l}, {s}). {d}'],
  homePage: ['أنت في الصفحة الرئيسية. اختر مستواك أو مادتك من المرشّحات، ثم افتح بطاقة مختبر. يمكنك أيضًا أن تسألني: «أي درس للثالثة إعدادي؟».', 'Tu es sur l’accueil. Choisis ton niveau ou ta matière avec les filtres, puis ouvre une carte de labo. Tu peux aussi me demander : « Quelle leçon pour la 3AC ? ».', 'You are on the home page. Pick your level or subject with the filters, then open a lab card. You can also ask me: “Which lesson for 3AC?”.'],
  mic: ['تحدّث', 'Parler', 'Speak']
};
const U = k => L(UI[k]);
function levelOf(q) { for (const k in LV_KW) if (LV_KW[k].some(w => has(q, w))) return k; return null; }
function subjOf(q) { for (const k in SB_KW) if (SB_KW[k].some(w => has(q, w))) return k; return null; }
function labCard(l) { return { label: U('open') + ': ' + L(l.t), href: ROOT + l.href }; }
function lvlName(l) { return l.grade ? L(LVL[l.lvl]) + ' · ' + L(l.grade) : L(LVL[l.lvl]); }
function pageAnswer() {
  const l = EP.lab(EP.page);
  if (!l) return { text: U('homePage') };
  if (!l.sub) return { text: L(l.d) };
  return { text: U('page').replace('{t}', L(l.t)).replace('{l}', lvlName(l)).replace('{s}', L(SUBJ[l.sub])).replace('{d}', L(l.d) + ' ' + L(['الوحدة: ', 'Chapitre : ', 'Unit: ']) + L(l.u) + '.') };
}
let quizCur = null;
function quiz() {
  const pool = QZ[EP.page] ? QZ[EP.page] : Object.values(QZ).flat();
  const item = L(pool[Math.floor(Math.random() * pool.length)]);
  const [q, opts, ex] = item; const order = opts.map((o, i) => ({ o, ok: i === 0 })).sort(() => Math.random() - .5);
  quizCur = { order, ex };
  return { text: '❓ ' + q, quiz: order };
}
function answer(raw) {
  const q = nz(raw), chips = UI.chips.map(c => nz(L(c)));
  const ch = L(UI.chips);
  if (q === nz(ch[0])) return best('start');
  if (q === nz(ch[1]) || /(اشرح|explique|explain).*(صفحه|page|labo|lab|مختبر)/.test(q)) return pageAnswer();
  if (q === nz(ch[2]) || /(اختبرني|اسالني|سؤال|teste moi|interroge|question|quiz)/.test(q)) return quiz();
  const lv = levelOf(q), sb = subjOf(q);
  if (q === nz(ch[3]) || ((/(مستوى|مستواي|niveau|level|درس|lecon|lesson|اي|quel|which)/.test(q) || q.split(' ').length <= 4) && (lv || sb) && !KB.some(e => e.lab && e.n.some(w => has(q, w))))) {
    if (!lv && !sb) return { text: U('levelQ'), chips: Object.values(LVL).map(v => L(v)) };
    const list = LABS.filter(l => (!lv || l.lvl === lv) && (!sb || l.sub === sb));
    const head = lv ? U('levelHead').replace('{l}', L(LVL[lv])) : U('subjHead').replace('{s}', L(SUBJ[sb]));
    return { text: head + '\n' + list.map(l => `${l.ico} ${L(l.t)} — ${L(l.u)}`).join('\n'), links: list.map(labCard) };
  }
  let top = null, sc = 0;
  for (const e of KB) {
    let s = 0; for (const w of e.n) if (has(q, w)) s += w.length >= 5 ? 2.2 : w.length >= 3 ? 1.2 : .8;
    if (s && e.lab && e.lab === EP.page) s += 1.5;
    if (s > sc) { sc = s; top = e; }
  }
  // lab overview when the question names a lesson
  let lt = null, ls = 0;
  for (const l of LABS) { let s = 0; for (const w of l.n) if (has(q, w)) s += w.length >= 4 ? 1.6 : 1; if (s > ls) { ls = s; lt = l; } }
  if (lt && ls >= sc && (!top || !top.lab || top.lab !== lt.id || ls > sc + 1)) {
    const sub = KB.filter(e => e.lab === lt.id).slice(0, 1)[0];
    return { text: `${lt.ico} ${L(lt.t)} — ${lvlName(lt)}, ${L(SUBJ[lt.sub])}.\n${L(lt.d)}` + (sub ? '\n\n' + L(sub.a) : ''), links: lt.id === EP.page ? [] : [labCard(lt)] };
  }
  if (top && sc >= 1) return best(top.id);
  return null;
}
function best(id) {
  const e = KB.find(x => x.id === id); const r = { text: L(e.a), links: [] };
  (e.go || []).forEach(g => { if (g === 'home') { if (EP.page) r.links.push({ label: U('home'), href: ROOT + 'index.html' }); } else { const l = EP.lab(g); if (l && l.id !== EP.page) r.links.push(labCard(l)); } });
  if (e.lab && e.lab !== EP.page) { const l = EP.lab(e.lab); if (l) r.links.push(labCard(l)); }
  return r;
}
EP.answer = answer;

/* AI adapter (shared with the lesson tool) */
EP.aiCfg = () => { try { return JSON.parse(LS.get('ep-ai') || '{}'); } catch (e) { return {}; } };
EP.aiOn = () => !!(window.claude && window.claude.use) || !!(EP.aiCfg().provider && EP.aiCfg().key);
EP.llm = async function (prompt, { system = '', max = 900, signal } = {}) {
  if (window.claude && window.claude.use) { const s = await window.claude.use('sample'); const r = await s((system ? system + '\n\n' : '') + prompt, { modelTier: 'quick', signal }); return r.text; }
  const c = EP.aiCfg(); if (!c.provider || !c.key) throw Object.assign(new Error('no key'), { code: 'nokey' });
  if (c.provider === 'gemini') {
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(c.model || 'gemini-2.5-flash')}:generateContent?key=${encodeURIComponent(c.key)}`, { method: 'POST', signal, headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ systemInstruction: system ? { parts: [{ text: system }] } : undefined, contents: [{ role: 'user', parts: [{ text: prompt }] }], generationConfig: { maxOutputTokens: max } }) });
    const j = await r.json(); if (!r.ok) throw new Error((j.error && j.error.message) || r.status);
    return ((j.candidates || [])[0]?.content?.parts || []).map(p => p.text || '').join('');
  }
  const r = await fetch('https://api.anthropic.com/v1/messages', { method: 'POST', signal, headers: { 'content-type': 'application/json', 'x-api-key': c.key, 'anthropic-version': '2023-06-01', 'anthropic-dangerous-direct-browser-access': 'true' },
    body: JSON.stringify({ model: c.model || 'claude-haiku-5-5', max_tokens: max, system: system || undefined, messages: [{ role: 'user', content: prompt }] }) });
  const j = await r.json(); if (!r.ok) throw new Error((j.error && j.error.message) || r.status);
  return (j.content || []).map(b => b.text || '').join('');
};

function edu() {
  const box = document.createElement('div'); box.id = 'ep-edu'; box.setAttribute('lang', lang); box.dir = UIDIR;
  box.innerHTML = `<div id="ep-panel" role="dialog" aria-label="${esc(U('name'))}">
   <div class="ep-ph"><img src="${LOGO}" alt=""><div><b>${esc(U('name'))}</b><small>${esc(U('role'))}</small></div><span class="sp"></span><button id="ep-gear" title="${esc(U('set'))}">⚙️</button><button id="ep-x" title="${esc(U('close'))}">✕</button></div>
   <div class="ep-set" id="ep-set"><b>${esc(U('set'))}</b>
    <label>${esc(U('prov'))}<select id="ep-prov"><option value="">${esc(U('off'))}</option><option value="claude">Claude (Anthropic)</option><option value="gemini">Gemini (Google)</option></select></label>
    <label>${esc(U('key'))}<input id="ep-key" type="password" autocomplete="off" dir="ltr"></label>
    <label>${esc(U('model'))}<input id="ep-model" dir="ltr" placeholder="claude-haiku-5-5 / gemini-2.5-flash"></label>
    <span class="ep-note">${esc(U('keyNote'))}</span><div class="row"><button id="ep-save">${esc(U('save'))}</button><button class="g" id="ep-cancel">${esc(U('close'))}</button></div></div>
   <div id="ep-msgs" aria-live="polite"></div>
   <div class="ep-chips" id="ep-chips">${L(UI.chips).map(c => `<button>${esc(c)}</button>`).join('')}</div>
   <form class="ep-in" id="ep-form"><input id="ep-q" placeholder="${esc(U('ph'))}" autocomplete="off"><button type="button" id="ep-mic" title="${esc(U('mic'))}" hidden>🎤</button><button class="send" title="${esc(U('send'))}">➤</button></form>
  </div>
  <div id="ep-tease" hidden>${esc(U('tease'))}</div>
  <button id="ep-fab" aria-label="${esc(U('name') + ' — ' + U('role'))}" aria-expanded="false"><img src="${LOGO}" alt=""></button>`;
  document.body.appendChild(box);
  const $ = id => box.querySelector('#' + id), panel = $('ep-panel'), msgs = $('ep-msgs'), fab = $('ep-fab');
  const hist = [];
  function add(who, r) {
    const m = document.createElement('div'); m.className = 'ep-m ' + who;
    const t = typeof r === 'string' ? r : r.text;
    m.textContent = t;
    if (who === 'bot') {
      const say = document.createElement('button'); say.className = 'ep-say'; say.textContent = '🔊'; say.title = '🔊'; say.onclick = () => EP.say(t); m.appendChild(say);
      if (r.links && r.links.length || r.chips || r.quiz) {
        const a = document.createElement('div'); a.className = 'ep-acts';
        (r.links || []).forEach(l => { const x = document.createElement('a'); x.className = 'ep-go'; x.href = l.href; x.textContent = l.label; a.appendChild(x); });
        (r.chips || []).forEach(c => { const x = document.createElement('button'); x.className = 'ep-ch'; x.textContent = c; x.onclick = () => ask(c); a.appendChild(x); });
        (r.quiz || []).forEach(o => { const x = document.createElement('button'); x.className = 'ep-ch'; x.textContent = o.o; x.onclick = () => {
          a.querySelectorAll('button').forEach((b, i) => { b.disabled = true; if (r.quiz[i].ok) b.classList.add('ok'); }); if (!o.ok) x.classList.add('no');
          add('bot', { text: (o.ok ? U('right') : U('wrong')) + ' ' + quizCur.ex, chips: [U('again')] }); }; a.appendChild(x); });
        m.appendChild(a);
      }
    }
    msgs.appendChild(m); msgs.scrollTop = 1e9; return m;
  }
  async function ask(q) {
    q = String(q || '').trim(); if (!q) return; add('me', q); hist.push('U: ' + q);
    if (nz(q) === nz(U('again'))) { add('bot', quiz()); return; }
    let r = answer(q);
    const quick = r && (r.quiz || r.chips);
    if (EP.aiOn() && !quick) {
      const wait = add('bot', ''); wait.innerHTML = '<span class="ep-dots"><span></span><span></span><span></span></span>'; fab.classList.add('thinking');
      try {
        const l = EP.lab(EP.page), ctx = l ? `${L(l.t)} — ${L(l.u)}. ${L(l.d)}` : 'Home page with the list of labs.';
        const kb = KB.filter(e => !e.lab || e.lab === EP.page).map(e => '- ' + L(e.a)).join('\n').slice(0, 5000);
        const sys = `You are Edu, a friendly chameleon who guides students (ages 9-15) on EduPlay 3D, interactive science labs that follow the Moroccan curriculum. Answer in ${{ ar: 'simple Modern Standard Arabic', fr: 'simple French', en: 'simple English' }[lang]} in 2 to 5 short sentences. Be accurate; if unsure, say so. Point to the right button or lab when useful. Current page: ${ctx}\nLabs: ${LABS.map(x => L(x.t) + ' (' + L(LVL[x.lvl]) + ')').join('; ')}\nFacts you can rely on:\n${kb}`;
        const t = await EP.llm(hist.slice(-8).join('\n') + '\nEdu:', { system: sys, max: 500 });
        wait.remove(); const res = { text: t.trim(), links: r ? r.links : [] }; add('bot', res); hist.push('Edu: ' + res.text);
      } catch (e) { wait.remove(); add('bot', { text: U('aiErr') + '\n' + (r ? r.text : U('dunno')), links: r && r.links }); }
      fab.classList.remove('thinking'); return;
    }
    fab.classList.add('thinking'); await new Promise(res => setTimeout(res, 350)); fab.classList.remove('thinking');
    r = r || { text: U('dunno'), chips: L(UI.chips).slice(0, 3) };
    add('bot', r); hist.push('Edu: ' + r.text);
  }
  EP.ask = q => { open(true); ask(q); };
  function open(v) {
    panel.classList.toggle('on', v); fab.classList.toggle('open', v); fab.setAttribute('aria-expanded', v); $('ep-tease').hidden = true; LS.set('ep-teased', '1');
    if (v && !msgs.children.length) { add('bot', { text: L(KB[0].a) }); const p = pageAnswer(); if (EP.page) add('bot', p); }
    if (v) setTimeout(() => $('ep-q').focus(), 50);
  }
  fab.onclick = () => open(!panel.classList.contains('on'));
  $('ep-x').onclick = () => open(false);
  $('ep-tease').onclick = () => open(true);
  $('ep-form').onsubmit = e => { e.preventDefault(); const i = $('ep-q'); const q = i.value; i.value = ''; ask(q); };
  $('ep-chips').querySelectorAll('button').forEach(b => b.onclick = () => ask(b.textContent));
  addEventListener('keydown', e => { if (e.key === 'Escape' && panel.classList.contains('on')) open(false); });
  // settings
  const set = $('ep-set'); const fill = () => { const c = EP.aiCfg(); $('ep-prov').value = c.provider || ''; $('ep-key').value = c.key || ''; $('ep-model').value = c.model || ''; };
  $('ep-gear').onclick = () => { fill(); set.classList.toggle('on'); };
  $('ep-cancel').onclick = () => set.classList.remove('on');
  $('ep-save').onclick = () => { LS.set('ep-ai', JSON.stringify({ provider: $('ep-prov').value, key: $('ep-key').value.trim(), model: $('ep-model').value.trim() })); set.classList.remove('on'); add('bot', U('saved')); };
  // microphone
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (SR) { const mic = $('ep-mic'); mic.hidden = false; let rec = null;
    mic.onclick = () => { if (rec) { rec.stop(); return; } rec = new SR(); rec.lang = { ar: 'ar-MA', fr: 'fr-FR', en: 'en-US' }[lang]; rec.interimResults = false;
      rec.onresult = e => { const t = e.results[0][0].transcript; ask(t); }; rec.onend = () => { rec = null; mic.classList.remove('rec'); }; mic.classList.add('rec'); try { rec.start(); } catch (e) { rec = null; } }; }
  if (!LS.get('ep-teased')) setTimeout(() => { if (!panel.classList.contains('on')) $('ep-tease').hidden = false; }, 1600);
}

const onlyNote = () => { if (!ONLY || ONLY === lang) return; const n = document.createElement('div'); n.className = 'ep-only'; n.lang = lang; n.dir = UIDIR;
  n.innerHTML = `<span>${esc(L(['', 'Ce jeu est en arabe : au Maroc, l’histoire est enseignée en arabe au collège.', 'This game is in Arabic: in Morocco, history is taught in Arabic at middle school.']))}</span><button type="button" aria-label="✕">✕</button>`;
  n.querySelector('button').onclick = () => n.remove(); document.body.prepend(n); };
const boot = () => { bar(); onlyNote(); if (S.dataset.edu !== 'off') edu(); if (!S.hasAttribute('data-legacy')) EP.apply(); dispatchEvent(new Event('ep:ready')); };
document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', boot) : boot();
})();
