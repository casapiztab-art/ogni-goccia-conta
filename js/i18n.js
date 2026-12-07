// Testi del sito in italiano e inglese.
// Per cambiare una frase basta modificarla qui: la chiave (es. "hero.title")
// corrisponde all'attributo data-i18n nell'HTML.

export const texts = {
  it: {
    'nav.problem': 'Il problema',
    'nav.solution': 'La soluzione',
    'nav.action': 'Agire',

    'hero.kicker': 'Progetto scolastico · 3M · 2026',
    'hero.title': 'Ogni goccia<br><em>conta.</em>',
    'hero.sub': 'Il nostro pianeta ha sete. Noi abbiamo un\'idea.',
    'hero.by': 'di Diego e Zoe',
    'hero.scroll': 'Scorri',

    'ch1': '01 — Il problema',
    's1.title': 'Cos\'è il cambiamento climatico?',
    's1.p1': 'È l\'<strong>aumento a lungo termine</strong> della temperatura della Terra.',
    's1.p2': 'Succede soprattutto perché gli esseri umani rilasciano troppi gas, come l\'<strong>anidride carbonica</strong>, da fabbriche, auto e combustibili fossili: petrolio, carbone e gas.',
    's1.p3': 'Questi gas intrappolano il calore nell\'atmosfera. È l\'<em>effetto serra</em>: un processo naturale che tiene la Terra calda, ma oggi è diventato troppo forte.',
    's1.l1': 'Luce del Sole',
    's1.l2': 'Calore che torna nello spazio',
    's1.l3': 'Calore intrappolato dai gas serra',

    's2.title': 'Come influisce sul nostro pianeta?',
    's2.li1': 'I <strong>ghiacciai</strong> si sciolgono e il livello del <strong>mare</strong> aumenta.',
    's2.li2': 'Molti <strong>animali e piante</strong> rischiano di perdere il loro ambiente.',
    's2.li3': 'Ci sono più periodi di <strong>caldo intenso</strong>, <strong>siccità</strong> e piogge molto forti.',
    's2.li4': 'Riguarda la natura, ma anche le <strong>persone</strong>: il cibo, la salute, la vita di tutti i giorni.',
    's2.stat1': 'di riscaldamento globale rispetto al periodo 1850–1900',
    's2.stat2': 'di innalzamento medio del mare dal 1901 al 2018',
    's2.l1': 'Zone colpite da caldo, siccità e incendi',

    's3.title': 'Pensiamo davvero al nostro futuro?',
    's3.p1': 'Quando immaginiamo il futuro pensiamo ad auto volanti, robot e città high-tech. Ma prima dovremmo chiederci:',
    's3.q': 'su che pianeta vivremo?',
    's3.p2': 'La tecnologia è importante, ma serve solo se abbiamo un pianeta sano su cui vivere. Se non ci prendiamo cura dell\'ambiente, nemmeno le invenzioni più incredibili basteranno.',

    'ch2': '02 — La soluzione',
    'drop.line': 'Tutto comincia<br>con una <em>goccia</em>.',

    's4.title': 'Cosa possiamo fare nella nostra scuola?',
    's4.p1': 'Un\'idea è creare un piccolo <strong>orto scolastico</strong>. Il caldo e la mancanza d\'acqua rendono più difficile la crescita delle piante.',
    's4.p2': 'Con un orto impariamo a prenderci cura della natura, a rispettare l\'ambiente e a usare meglio le risorse, come l\'acqua.',
    's4.p3': 'Ma un orto ha bisogno d\'acqua. <em>E l\'acqua potabile è preziosa.</em>',

    'p.kicker': 'La nostra idea',
    'p.title': 'Un semplice sistema di raccolta dell\'acqua piovana.',
    'p.sub': 'Materiali semplici e riciclati. Zero elettricità. Acqua gratis, direttamente dal cielo.',
    'p.spec1': 'altezza',
    'p.spec2': 'diametro',
    'p.spec3': 'capacità (4 × 25 L)',
    'p.spec4': 'energia consumata',

    'how.title': 'Come funziona',
    'how.part1': 'Grondaia',
    'how.part2': 'Filtro',
    'how.part3': 'Contenitore',
    'how.part4': 'Rubinetto',
    'how.s1': 'La pioggia scende dal tetto attraverso la <strong>grondaia</strong>.',
    'how.s2': 'Una semplice <strong>rete</strong> la filtra, trattenendo foglie e sporco.',
    'how.s3': 'L\'acqua viene conservata nel <strong>contenitore</strong> e, con il rubinetto, annaffia le piante dell\'orto.',

    'filter.kicker': 'Zoom',
    'filter.title': 'Il filtro.',
    'filter.p1': 'Foglie, rametti e sporco restano sulla <strong>rete</strong>. Nel contenitore scende solo l\'acqua.',
    'filter.p2': 'La rete si toglie, si svuota e si rimette in pochi secondi. Nessun pezzo complicato, nessun costo.',

    'fill.title': '100 litri, goccia dopo goccia.',
    'fill.p1': 'Quattro moduli da 25 litri, uno sopra l\'altro. Quando piove il contenitore si riempie da solo: <strong>senza pompe e senza elettricità</strong>.',
    'fill.counter': 'di acqua piovana raccolta',

    'why.title': 'Perché aiuta contro il cambiamento climatico?',
    'why.p1': 'A causa del cambiamento climatico, alcune zone hanno periodi di siccità più lunghi e meno acqua disponibile.',
    'why.p2': 'Raccogliendo l\'acqua piovana usiamo <strong>meno acqua potabile</strong> e sprechiamo meno risorse. Ci aiuta ad adattarci agli effetti del clima che cambia e fa anche <strong>risparmiare energia</strong>, perché l\'acqua della rete deve essere trattata e pompata.',

    'ch3': '03 — Facciamo i conti',
    'calc.title': 'Quanta acqua possiamo salvare?',
    'calc.area': 'Superficie del tetto',
    'calc.rain': 'Pioggia in un anno',
    'calc.schools': 'Scuole che lo fanno',
    'calc.result': 'litri d\'acqua raccolti ogni anno',
    'calc.barrels': 'bidoni da 100 L riempiti',
    'calc.cans': 'annaffiatoi da 10 L',
    'calc.note': '1 mm di pioggia su 1 m² di tetto = 1 litro. Consideriamo che venga raccolto l\'80% dell\'acqua. In Italia cadono in media circa 800 mm di pioggia all\'anno.',

    'g.title': 'Cosa possiamo fare noi, nel nostro piccolo?',
    'g.1': 'Spegnere le luci quando non servono.',
    'g.2': 'Non sprecare acqua.',
    'g.3': 'Fare la raccolta differenziata.',
    'g.4': 'Usare meno plastica.',
    'g.5': 'Andare a piedi o in bicicletta quando è possibile.',

    'end.small': 'È una piccola soluzione, ma può fare una vera differenza se tante persone la adottano.',
    'end.big': 'Sono piccoli gesti.<br>Ma se tutti facciamo qualcosa,<br><em>possiamo davvero aiutare il nostro pianeta.</em>',

    'f.sources': 'Fonti',
    'f.credits': 'Un progetto di Diego e Zoe · Classe 3M · 2026',

    'ph.model': 'Modello 3D in arrivo',
  },

  en: {
    'nav.problem': 'The problem',
    'nav.solution': 'The solution',
    'nav.action': 'Take action',

    'hero.kicker': 'School project · 3M · 2026',
    'hero.title': 'Every drop<br><em>counts.</em>',
    'hero.sub': 'Our planet is thirsty. We have an idea.',
    'hero.by': 'by Diego and Zoe',
    'hero.scroll': 'Scroll',

    'ch1': '01 — The problem',
    's1.title': 'What is climate change?',
    's1.p1': 'Climate change is the <strong>long-term increase</strong> in the Earth\'s temperature.',
    's1.p2': 'It happens mainly because humans release too many gases, like <strong>carbon dioxide</strong>, from factories, cars and burning fossil fuels: oil, coal and gas.',
    's1.p3': 'These gases trap the heat in the atmosphere. This is the <em>greenhouse effect</em>: a natural process that keeps the Earth warm, but now it has become too strong.',
    's1.l1': 'Sunlight',
    's1.l2': 'Heat escaping to space',
    's1.l3': 'Heat trapped by greenhouse gases',

    's2.title': 'How does it affect our planet?',
    's2.li1': '<strong>Glaciers</strong> melt and the <strong>sea level</strong> rises.',
    's2.li2': 'Many <strong>animals and plants</strong> risk losing their habitat.',
    's2.li3': 'There are more periods of <strong>extreme heat</strong>, <strong>drought</strong> and very heavy rain.',
    's2.li4': 'It affects nature, but also <strong>people</strong>: food, health and everyday life.',
    's2.stat1': 'of global warming compared to 1850–1900',
    's2.stat2': 'average sea level rise from 1901 to 2018',
    's2.l1': 'Areas hit by heat, drought and wildfires',

    's3.title': 'Do we really think about our future?',
    's3.p1': 'When we imagine the future, we often think about flying cars, robots and high-tech cities. But before all of that, we should ask ourselves:',
    's3.q': 'what kind of planet will we live on?',
    's3.p2': 'Technology is important, but it is only useful if we have a healthy planet to live on. If we don\'t take care of the environment, even the most amazing inventions won\'t be enough.',

    'ch2': '02 — The solution',
    'drop.line': 'It all starts<br>with a <em>drop</em>.',

    's4.title': 'What can we do at our school?',
    's4.p1': 'One idea is to create a small <strong>school garden</strong>. Heat and lack of water make it harder for plants to grow.',
    's4.p2': 'With a garden we learn to take care of nature, to respect the environment and to use resources better, like water.',
    's4.p3': 'But a garden needs water. <em>And drinking water is precious.</em>',

    'p.kicker': 'Our idea',
    'p.title': 'A simple rainwater collection system.',
    'p.sub': 'Simple, recycled materials. Zero electricity. Free water, straight from the sky.',
    'p.spec1': 'height',
    'p.spec2': 'diameter',
    'p.spec3': 'capacity (4 × 25 L)',
    'p.spec4': 'energy used',

    'how.title': 'How does it work?',
    'how.part1': 'Gutter',
    'how.part2': 'Filter',
    'how.part3': 'Container',
    'how.part4': 'Tap',
    'how.s1': 'Rainwater goes from the roof down through a <strong>gutter</strong>.',
    'how.s2': 'It is filtered by a simple <strong>net</strong> to keep out leaves and dirt.',
    'how.s3': 'The water is stored in a <strong>container</strong> and can be used later with a tap to water the plants.',

    'filter.kicker': 'Zoom',
    'filter.title': 'The filter.',
    'filter.p1': 'Leaves, twigs and dirt stay on the <strong>net</strong>. Only water goes down into the container.',
    'filter.p2': 'The net comes out, gets emptied and goes back in seconds. No complicated parts, no cost.',

    'fill.title': '100 litres, drop by drop.',
    'fill.p1': 'Four 25-litre modules stacked on top of each other. When it rains, the container fills up by itself: <strong>no pumps, no electricity</strong>.',
    'fill.counter': 'of rainwater collected',

    'why.title': 'Why can it help with climate change?',
    'why.p1': 'Because of climate change, some areas have longer periods of drought and less water available.',
    'why.p2': 'By collecting rainwater, we use <strong>less drinking water</strong> and waste fewer resources. This helps us adapt to the effects of climate change and also <strong>saves energy</strong>, since tap water needs to be treated and pumped by the water network.',

    'ch3': '03 — Let\'s do the math',
    'calc.title': 'How much water can we save?',
    'calc.area': 'Roof area',
    'calc.rain': 'Rain in one year',
    'calc.schools': 'Schools doing it',
    'calc.result': 'litres of water collected every year',
    'calc.barrels': '100 L barrels filled',
    'calc.cans': '10 L watering cans',
    'calc.note': '1 mm of rain on 1 m² of roof = 1 litre. We assume 80% of the water is collected. Italy gets about 800 mm of rain per year on average.',

    'g.title': 'What can we do, in our own small way?',
    'g.1': 'Turn off the lights when they are not needed.',
    'g.2': 'Don\'t waste water.',
    'g.3': 'Recycle and sort our waste.',
    'g.4': 'Use less plastic.',
    'g.5': 'Walk or cycle whenever possible.',

    'end.small': 'It is a small solution, but it can make a real difference if many people do it.',
    'end.big': 'These are small actions.<br>But if everyone does something,<br><em>we can really help our planet.</em>',

    'f.sources': 'Sources',
    'f.credits': 'A project by Diego and Zoe · Class 3M · 2026',

    'ph.model': '3D model coming soon',
  },
};

const STORAGE_KEY = 'lang';

export function getLang() {
  const saved = localStorage.getItem(STORAGE_KEY);
  if (saved === 'it' || saved === 'en') return saved;
  return navigator.language?.startsWith('it') ? 'it' : 'en';
}

export function applyLang(lang) {
  const dict = texts[lang];
  document.documentElement.lang = lang;
  document.querySelectorAll('[data-i18n]').forEach((el) => {
    const value = dict[el.dataset.i18n];
    if (value !== undefined) el.innerHTML = value;
  });
  document.querySelectorAll('[data-lang-btn]').forEach((btn) => {
    btn.setAttribute('aria-pressed', String(btn.dataset.langBtn === lang));
  });
  localStorage.setItem(STORAGE_KEY, lang);
  document.dispatchEvent(new CustomEvent('langchange', { detail: lang }));
}
