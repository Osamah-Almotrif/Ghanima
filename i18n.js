// كل نصوص غنيمة هنا. All text lives here.
// To add a language: copy the `en` block, translate it, and give it its own code.

const RTL_ISO = (s) => `\u2066${s}\u2069`; // يحمي الأرقام والأسعار من انقلاب الاتجاه

function arCount(n, one, two, few, many) {
  if (n === 1) return one;
  if (n === 2) return two;
  return `${n} ${n % 100 >= 3 && n % 100 <= 10 ? few : many}`;
}
const enCount = (n, one, many) => `${n} ${n === 1 ? one : many}`;

export const LANGS = {
  ar: {
    label: 'العربية', dir: 'rtl', date: 'ar-SA-u-ca-gregory-nu-latn', month: 'long', sep: '، ', comma: '، ',
    appName: 'غنيمة',
    stores: { mobile: 'Epic للجوال (أندرويد)', xbox: 'Xbox وMicrosoft' },
    rounds: { wheel: { name: 'عجلة حظ IndieGala', needs: 'لفّة مجانية باليوم', every: 'كل يوم' } },
    mystery: 'لعبة مفاجأة',
    nGames: (n) => arCount(n, 'لعبة وحدة', 'لعبتين', 'ألعاب', 'لعبة'),
    minutes: (n) => arCount(n, 'دقيقة', 'دقيقتين', 'دقايق', 'دقيقة'),
    hours: (n) => arCount(n, 'ساعة', 'ساعتين', 'ساعات', 'ساعة'),
    days: (n) => arCount(n, 'يوم', 'يومين', 'أيام', 'يوم'),
    and: (a, b) => `${a} و${b}`,
    list: (names) => names.join(' و'),
    was: (price) => `سعرها ${RTL_ISO(price)}`,
    savedTotal: (usd, atLeast) => `سعرها الأصلي ${RTL_ISO(usd)}${atLeast ? ' على الأقل' : ''}`,
    today: 'اليوم', tomorrow: 'بكرة',
    noEnd: 'بدون موعد نهاية', left: (t) => `باقي ${t}`, lastDay: (d) => `آخرها ${d}`,
    via: (s) => `تتفعّل في ${s}`, dlcTag: 'إضافة للعبة',

    refresh: 'تحديث القائمة', settings: 'الإعدادات',
    looking: 'أشوف وش فيه بالمتاجر', nothing: 'ما فيه شي ينتظرك',
    free: (n, soonest) => `${n} ببلاش${soonest ? `، وأقربها تنتهي بعد ${soonest}` : ''}`,
    problem: (names) => `ما وصلت لقائمة ${names}. تأكد من النت واضغط تحديث.`,
    open: 'افتحها', openInStore: 'افتحها في المتجر', openLabel: (g, s) => `افتح ${g} في ${s}`,
    got: 'أخذتها', gotLabel: (g) => `أخذت ${g}`, nope: 'ما أبيها', nopeLabel: (g) => `ما أبي ${g}`,
    expand: 'كبّرها', collapse: 'صغّرها', copy: 'انسخ الاسم', copied: 'انتسخ',
    didYou: ['أخذت ', '؟'], notYet: 'توني',
    emptyTitle: 'ما بقى شي', emptyOn: 'بيجيك تنبيه أول ما تنزل لعبة مجانية.', emptyOff: 'فعّل التنبيهات من الإعدادات عشان ما يفوتك الجاي.',
    emptyDone: (n) => `خلّصت ${n} عرضها للحين شغال. لو ضغطت على شي بالغلط، رجّعه من تحت.`, noneTitle: 'متاجرك فاضية الحين',
    doneTitle: (n) => `خلّصتها وعرضها شغال (${n})`, isGot: 'أخذتها', isHidden: 'ما تبيها', back: 'رجّعها',
    removed: ['شلت ', ' من القائمة'], undo: 'تراجع',
    addons: (n) => arCount(n, 'إضافة وحدة', 'إضافتين', 'إضافات', 'إضافة'), noGames: 'ما فيه ألعاب',
    hiddenBy: (what) => `مخفي من إعداداتك: ${what}.`, under: (n, usd) => `${n} أقل من ${RTL_ISO(`$${usd}`)}`, inOff: (n) => `${n} في متاجر مطفية`, change: 'غيّرها',
    tour: (n) => `خذها وحدة وحدة (${n})`,
    roundsTitle: 'شيّك عليها بنفسك', checked: 'شيّكت', checkedLabel: (r) => `شيّكت على ${r}`, openRound: (r) => `افتح ${r}`,
    neverChecked: 'ما شيّكت عليها للحين',
    lastChecked: (d) => `آخر مرة ${d === 0 ? 'اليوم' : d === 1 ? 'أمس' : `قبل ${arCount(d, 'يوم', 'يومين', 'أيام', 'يوم')}`}`,
    soonTitle: 'ينزل بعدها', inStore: (s) => ` في ${s}`,

    storesTitle: 'المتاجر', showTitle: 'وش يطلع لك', dlc: 'إضافات الألعاب (DLC)',
    minWorth: 'أقل سعر أصلي للعبة', anyPrice: 'أي سعر', dollars: (n) => `${n} دولار`,
    roundOptsTitle: 'ذكّرني أشيّك بنفسي', alertsTitle: 'التنبيهات', notifyNew: 'نبّهني لما تنزل لعبة جديدة',
    remindHours: 'ذكّرني قبل ما تنتهي', remind: { 0: 'لا تذكّرني', 1: 'بساعة', 3: 'بثلاث ساعات', 6: 'بست ساعات', 12: 'بـ 12 ساعة' },
    everyHours: 'افحص المتاجر', every: { 1: 'كل ساعة', 3: 'كل 3 ساعات', 6: 'كل 6 ساعات', 12: 'كل 12 ساعة', 24: 'مرة باليوم' },
    claimedTitle: 'اللي أخذتها', ignoredTitle: 'اللي ما تبيها', putBack: 'رجّعها للقائمة', putBackLabel: (g) => `رجّع ${g} للقائمة`,
    note: 'ما عندها صلاحية على حساباتك ولا على المواقع اللي تتصفحها، وما تفتح لك إلا مواقع المتاجر الرسمية. عروض Epic الأسبوعية من Epic نفسها، وأسماء بقية الألعاب من قوائم GamerPower.com وLootScraper العامة. القوائم ما تعرف وش المتاح في بلدك، فبعضها ممكن ما ينفتح لك.',

    ratings: { some: 'فيها مشاهد غير لائقة', unknown: 'ما لقينا لها تصنيف' },
    heldTitle: (n) => `مخفية بسبب محتواها (${n})`, heldNote: 'مصنّفة إن فيها بعض المشاهد غير اللائقة.', showIt: 'اعرضها', seePicture: 'اعرض الصورة',
    unchecked: 'ما قدرت أفحص محتوى بعض الألعاب، فصورها مخفية.',
    noticeTitle: 'قبل ما تبدأ', agree: 'فهمت، كمّل',
    filterNote: 'غنيمة تخفي الألعاب الإباحية وغير اللائقة، وتخفي صورة أي لعبة ما لها تصنيف لين تطلبها بنفسك. الفحص يعتمد على تصنيف Steam، وممكن يفوته شي.',
    duty: 'اللي تفتحه وتاخذه وتلعبه على مسؤوليتك أنت، والمطوّر بريء من أي استخدام لها في شي محرّم أو مخالف. اللهم قد بلّغت.',
    fullCopy: 'نسخة محلية: تطلّع كل الألعاب بدون فلتر.',

    tookTitle: (n) => `أخذت ${n}`, waitingTitle: (n) => `${n} تنتظرك`,
    remaining: (n) => `باقي ${n}.`, allDone: 'ما بقى شي، تقدر تقفل اللوحة.', tourIntro: 'تفتح لك صفحة كل لعبة، تاخذها من المتجر، وتنتقل للي بعدها.',
    goOn: 'كمّل الباقي', start: 'ابدأ', of: (i, n) => `${i} من ${n}`,
    howLuna: (via) => `مجانية مع اشتراك Prime. خذها من صفحة Luna${via ? `، وكمّل تفعيلها في ${via} لو طلب منك` : ''}.`,
    howSearch: (s) => `اخترها من نتائج ${s}، وتأكد إن سعرها صفر قبل ما تاخذها.`, howPage: 'تأكد إن سعرها صفر في صفحة المتجر، ثم خذها.',
    howHome: (s) => `هذي صفحة ${s} العامة. انزل فيها لين تلقى اللعبة، وتأكد إن سعرها صفر قبل ما تاخذها.`,
    gotNext: 'أخذتها، اللي بعدها', later: 'خلّها لبعدين',

    newOne: 'لعبة مجانية جديدة', newMany: (n) => `${n} مجانية جديدة`,
    ending: (g, luna) => `${g} ${luna ? 'بتطلع من Amazon Luna' : 'بترجع بفلوس'}، ولسا ما أخذتها.`,
    checkRound: (r) => `شيّك على ${r}`, roundBody: (needs) => `${needs}. اضغط هنا وتفتح لك.`,
  },

  en: {
    label: 'English', dir: 'ltr', date: 'en-US', month: 'short', sep: ' · ', comma: ', ',
    appName: 'Ghanima',
    stores: { mobile: 'Epic Mobile (Android)', xbox: 'Xbox & Microsoft' },
    rounds: { wheel: { name: 'IndieGala wheel', needs: 'One free spin a day', every: 'daily' } },
    mystery: 'Mystery game',
    nGames: (n) => enCount(n, 'game', 'games'),
    minutes: (n) => `${n} min`,
    hours: (n) => enCount(n, 'hour', 'hours'),
    days: (n) => enCount(n, 'day', 'days'),
    and: (a, b) => `${a} ${b}`,
    list: (names) => (names.length < 3 ? names.join(' and ') : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`),
    was: (price) => `was ${price}`,
    savedTotal: (usd, atLeast) => `worth ${atLeast ? 'at least ' : ''}${usd}`,
    today: 'Today', tomorrow: 'Tomorrow',
    noEnd: 'No end date', left: (t) => `${t} left`, lastDay: (d) => `Ends ${d}`,
    via: (s) => `activates on ${s}`, dlcTag: 'DLC',

    refresh: 'Refresh list', settings: 'Settings',
    looking: 'Checking the stores', nothing: 'Nothing waiting for you',
    free: (n, soonest) => `${n} free${soonest ? `, next one ends in ${soonest}` : ''}`,
    problem: (names) => `Couldn't reach the ${names} list. Check your connection and refresh.`,
    open: 'Open', openInStore: 'Open in store', openLabel: (g, s) => `Open ${g} on ${s}`,
    got: 'Got it', gotLabel: (g) => `I got ${g}`, nope: 'Hide', nopeLabel: (g) => `Hide ${g}`,
    expand: 'Show bigger', collapse: 'Show smaller', copy: 'Copy name', copied: 'Copied',
    didYou: ['Did you get ', '?'], notYet: 'Not yet',
    emptyTitle: 'All caught up', emptyOn: "You'll get an alert when a new free game drops.", emptyOff: "Turn on alerts in settings so you don't miss the next one.",
    emptyDone: (n) => `You finished ${n} still on offer. Pressed one by mistake? Put it back below.`, noneTitle: 'Your stores are empty right now',
    doneTitle: (n) => `Finished, still on offer (${n})`, isGot: 'You got it', isHidden: 'Hidden', back: 'Put back',
    removed: ['Removed ', ' from the list'], undo: 'Undo',
    addons: (n) => enCount(n, 'add-on', 'add-ons'), noGames: 'No games',
    hiddenBy: (what) => `Hidden by your settings: ${what}.`, under: (n, usd) => `${n} under $${usd}`, inOff: (n) => `${n} in stores you turned off`, change: 'Change',
    tour: (n) => `Go one by one (${n})`,
    roundsTitle: 'Check these yourself', checked: 'Checked', checkedLabel: (r) => `I checked ${r}`, openRound: (r) => `Open ${r}`,
    neverChecked: 'Not checked yet',
    lastChecked: (d) => `Last checked ${d === 0 ? 'today' : d === 1 ? 'yesterday' : `${d} days ago`}`,
    soonTitle: 'Coming next', inStore: (s) => ` on ${s}`,

    storesTitle: 'Stores', showTitle: 'What to show', dlc: 'Game add-ons (DLC)',
    minWorth: 'Lowest original price', anyPrice: 'Any price', dollars: (n) => `$${n}`,
    roundOptsTitle: 'Remind me to check', alertsTitle: 'Alerts', notifyNew: 'Alert me about new games',
    remindHours: 'Remind me before a game ends', remind: { 0: "Don't remind me", 1: '1 hour', 3: '3 hours', 6: '6 hours', 12: '12 hours' },
    everyHours: 'Check the stores', every: { 1: 'Every hour', 3: 'Every 3 hours', 6: 'Every 6 hours', 12: 'Every 12 hours', 24: 'Once a day' },
    claimedTitle: 'Games you got', ignoredTitle: 'Games you hid', putBack: 'Put back', putBackLabel: (g) => `Put ${g} back in the list`,
    note: "Ghanima has no access to your accounts or the sites you visit, and it only opens official store sites. Weekly Epic offers come from Epic itself, and the other game names from the public GamerPower.com and LootScraper lists. The lists don't know what's available in your country, so some games may not open for you.",

    ratings: { some: 'Has some sexual or nude scenes', unknown: 'No content rating found' },
    heldTitle: (n) => `Hidden for their content (${n})`, heldNote: 'Rated as having some nudity or sexual content.', showIt: 'Show', seePicture: 'Show picture',
    unchecked: "Couldn't check some games, so their pictures are hidden.",
    noticeTitle: 'Before you start', agree: 'Got it, continue',
    filterNote: 'Ghanima hides games with sexual or inappropriate content, and hides the picture of any unrated game until you ask for it. The check relies on Steam ratings and can miss things.',
    duty: 'What you open, get, and play is your own responsibility. The developer is not responsible for how you use Ghanima.',
    fullCopy: 'Local copy: shows every game, with no filter.',

    tookTitle: (n) => `You got ${n}`, waitingTitle: (n) => `${n} waiting`,
    remaining: (n) => `${n} left.`, allDone: 'Nothing left. You can close this panel.', tourIntro: 'Opens each game page for you. Get it from the store, then move to the next.',
    goOn: 'Do the rest', start: 'Start', of: (i, n) => `${i} of ${n}`,
    howLuna: (via) => `Free with a Prime subscription. Get it on the Luna page${via ? `, then finish on ${via} if it asks you to` : ''}.`,
    howSearch: (s) => `Pick it from the ${s} results and make sure the price is zero before you get it.`, howPage: 'Make sure the price is zero on the store page, then get it.',
    howHome: (s) => `This is the main ${s} page. Scroll until you find the game, and make sure the price is zero before you get it.`,
    gotNext: 'Got it, next', later: 'Leave for later',

    newOne: 'New free game', newMany: (n) => `${n} just went free`,
    ending: (g, luna) => `${g} ${luna ? 'is leaving Amazon Luna' : 'goes back to full price'} and you haven't got it yet.`,
    checkRound: (r) => `Check the ${r}`, roundBody: (needs) => `${needs}. Click here to open it.`,
  },
};

export let code = 'ar';
export let t = LANGS.ar;

export function setLang(want) {
  code = LANGS[want] ? want : 'en';
  t = LANGS[code];
}

// أول تشغيل: لغة المتصفح لو نعرفها، وإلا إنجليزي.
export const browserLang = () => {
  const short = chrome.i18n.getUILanguage().split('-')[0].toLowerCase();
  return LANGS[short] ? short : 'en';
};
