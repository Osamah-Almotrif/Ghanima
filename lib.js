// غنيمة: جلب القوائم وتنظيفها. ما فيه أي كود يلمس حساباتك.
import { ratingOf } from './filter.js';
import { browserLang, setLang, t } from './i18n.js';

export const VERSION = '2.5.0'; // نفس رقم manifest.json

export const EPIC_FEED =
  'https://store-site-backend-static.ak.epicgames.com/freeGamesPromotions?locale=ar&country=SA&allowCountries=SA';
export const GP_FEED = 'https://www.gamerpower.com/api/giveaways';
export const LUNA_FEED = 'https://feed.eikowagenknecht.com/lootscraper_amazon_game.xml';
export const STEAM_FEED = 'https://feed.eikowagenknecht.com/lootscraper_steam_game.xml';
export const STEAM_DLC_FEED = 'https://feed.eikowagenknecht.com/lootscraper_steam_loot.xml';

export const STORES = {
  epic: { name: 'Epic Games', on: true },
  luna: { name: 'Amazon Luna', on: true },
  steam: { name: 'Steam', on: true },
  gog: { name: 'GOG', on: true },
  ubisoft: { name: 'Ubisoft', on: true },
  ea: { name: 'EA', on: true },
  mobile: { name: 'Epic Mobile', on: false },
  xbox: { name: 'Xbox', on: false },
  stove: { name: 'Stove', on: false },
  itch: { name: 'itch.io', on: false },
  indiegala: { name: 'IndieGala', on: false },
};

// أشياء ما تنقرأ إلا من داخل حسابك، فالأداة تذكّرك فيها بدل ما تدخله.
export const ROUNDS = {
  wheel: { days: 1, url: 'https://www.indiegala.com/' },
};

export const DEFAULTS = {
  stores: Object.fromEntries(Object.entries(STORES).map(([k, s]) => [k, s.on])),
  rounds: Object.fromEntries(Object.keys(ROUNDS).map((k) => [k, false])),
  dlc: false,
  minWorth: 0,
  everyHours: 6,
  notifyNew: true,
  remindHours: 3,
};

export const HOUR = 3600e3;

// الأداة ما تفتح إلا هالمواقع، حتى لو أحد لعب في القوائم.
const OPEN_HOSTS = new Set([
  'store.epicgames.com', 'store.steampowered.com', 'www.gog.com', 'itch.io', 'freebies.indiegala.com',
  'www.indiegala.com', 'store.ubisoft.com', 'www.ea.com', 'www.xbox.com', 'store.onstove.com', 'luna.amazon.com',
]);
const IMAGE_HOSTS = new Set(['shared.fastly.steamstatic.com', 'shared.akamai.steamstatic.com', 'm.media-amazon.com', 'cdn1.epicgames.com', 'cdn2.unrealengine.com', 'www.gamerpower.com']);

function httpsOn(url, hosts) {
  try {
    const u = new URL(url);
    if (u.protocol !== 'https:' || u.port || u.username || u.password || !hosts.has(u.hostname)) return null;
    return u.href;
  } catch {
    return null;
  }
}
export const safeOpenUrl = (url) => httpsOn(url, OPEN_HOSTS);
export const safeImageUrl = (url) => httpsOn(url, IMAGE_HOSTS);

const clean = (s, max = 120) =>
  String(s ?? '').replace(/[\u0000-\u001f\u007f\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);

export const keyOf = (store, title) =>
  `${store}:${clean(title).toLowerCase().normalize('NFKD').replace(/[^\p{L}\p{N}]/gu, '')}`;

// قائمة GamerPower مرجع للأسماء بس. الرابط نركّبه نحن على موقع المتجر الرسمي.
function storeLink(store, title) {
  const q = encodeURIComponent(title);
  return {
    epic: `https://store.epicgames.com/browse?q=${q}&sortBy=relevancy&sortDir=DESC`,
    steam: `https://store.steampowered.com/search/?term=${q}`,
    gog: 'https://www.gog.com/',
    itch: `https://itch.io/search?q=${q}`,
    indiegala: 'https://freebies.indiegala.com/',
    mobile: 'https://store.epicgames.com/mobile',
    ubisoft: `https://store.ubisoft.com/us/search?q=${q}`,
    ea: 'https://www.ea.com/games',
    xbox: `https://www.xbox.com/search?q=${q}`,
    stove: `https://store.onstove.com/en/store/search?q=${q}`,
  }[store];
}
// متاجر زر الأخذ فيها يكون في صفحة عامة، مو في صفحة اللعبة.
export const opensHome = (store) => ['gog', 'ea', 'indiegala', 'mobile'].includes(store);

/* ---------- Epic: القائمة الرسمية ---------- */

function epicPage(e) {
  const candidates = [
    ...(e.offerMappings ?? []).map((m) => m?.pageSlug),
    ...(e.catalogNs?.mappings ?? []).map((m) => m?.pageSlug),
    e.productSlug,
    e.urlSlug,
  ];
  const slug = candidates
    .map((s) => String(s ?? '').replace(/\/home$/, ''))
    .find((s) => /^[a-z0-9][a-z0-9-]*$/i.test(s) && !/^[0-9a-f]{32}$/i.test(s) && !/mysterygame/i.test(s));
  if (!slug) return 'https://store.epicgames.com/free-games';
  return `https://store.epicgames.com/${e.offerType === 'BUNDLE' ? 'bundles' : 'p'}/${slug}`;
}

function epicImage(e) {
  const want = ['OfferImageWide', 'DieselStoreFrontWide', 'featuredMedia', 'Thumbnail', 'VaultClosed'];
  for (const type of want) {
    const url = safeImageUrl((e.keyImages ?? []).find((i) => i?.type === type)?.url);
    if (!url) continue;
    const u = new URL(url);
    if (u.hostname === 'cdn1.epicgames.com') u.search = '?w=800&h=450&resize=1&quality=medium';
    return u.href;
  }
  return null;
}

export function parseEpic(json, now = Date.now()) {
  const elements = json?.data?.Catalog?.searchStore?.elements;
  if (!Array.isArray(elements)) throw new Error('شكل قائمة Epic تغيّر');
  const current = [];
  const upcoming = [];
  for (const e of elements) {
    const title = clean(e?.title);
    if (!title) continue;
    const free = (groups) =>
      (groups ?? []).flatMap((g) => g?.promotionalOffers ?? [])
        .filter((o) => o?.discountSetting?.discountPercentage === 0)
        .map((o) => ({ start: Date.parse(o.startDate), end: Date.parse(o.endDate) }))
        .filter((o) => o.start < o.end);
    const all = [...free(e.promotions?.promotionalOffers), ...free(e.promotions?.upcomingPromotionalOffers)];
    const mystery = /^mystery game/i.test(title);
    const total = e.price?.totalPrice;
    const base = {
      key: keyOf('epic', title), store: 'epic', title, mystery,
      url: epicPage(e), image: epicImage(e), exact: true,
      worth: total?.originalPrice > 0 ? clean(total.fmtPrice?.originalPrice, 24) : null,
    };
    const live = all.find((o) => o.start <= now && now < o.end);
    const next = all.filter((o) => o.start > now).sort((a, b) => a.start - b.start)[0];
    if (live) current.push({ ...base, ...live });
    else if (next) upcoming.push({ ...base, ...next });
  }
  return { current, upcoming: upcoming.sort((a, b) => a.start - b.start) };
}

/* ---------- بقية المتاجر: GamerPower ---------- */

const GP_STORE = [
  [/^epic games( store)?$/i, 'epic'], [/^steam$/i, 'steam'], [/^gog(\.com)?$/i, 'gog'], [/^itch\.?io$/i, 'itch'],
  [/^indiegala$/i, 'indiegala'], [/^stove$/i, 'stove'], [/^(xbox|microsoft)( store)?$/i, 'xbox'],
  [/^ubisoft( connect| store)?$|^uplay$/i, 'ubisoft'], [/^(ea|origin)( app| play)?$/i, 'ea'], [/^mobile$/i, 'mobile'],
];

// اسم المتجر يجي بأكثر من شكل: "(Steam) Giveaway" أو "Steam Giveaway"، وأحيانًا في خانة المنصات بس.
// "Steam Key Giveaway" معناها مفتاح من موقع ثالث، نتجاهلها.
const GP_TITLE = /^(.+?)\s*(?:\(([^()]+)\)|\s(Steam|GOG|Epic Games(?: Store)?|Itch\.?io|IndieGala|Stove|Ubisoft(?: Connect)?))\s*(?:DLC\s*)?Giveaway$/i;
const gpStore = (name) => GP_STORE.find(([re]) => re.test(name.trim()))?.[1];

function gpName(g) {
  const full = clean(g.title, 200);
  const m = GP_TITLE.exec(full);
  if (m) {
    const store = gpStore(m[2] ?? m[3]);
    return store ? { store, title: clean(m[1]) } : null;
  }
  if (g.type !== 'Game' || /\b(keys?|codes?)\b/i.test(`${full} ${g.instructions ?? ''}`)) return null;
  const stores = [...new Set(String(g.platforms ?? '').split(',').map(gpStore).filter(Boolean))];
  return stores.length === 1 ? { store: stores[0], title: clean(full.replace(/\s*Giveaway$/i, '')) } : null;
}

export function parseGamerPower(json, now = Date.now()) {
  if (json?.status === 0) return []; // هذا ردّهم لما ما يكون فيه شي
  if (!Array.isArray(json)) throw new Error('شكل قائمة GamerPower تغيّر');
  const out = [];
  for (const g of json) {
    if (g?.status !== 'Active' || !['Game', 'DLC'].includes(g.type)) continue;
    const named = gpName(g);
    if (!named) continue;
    const { store, title } = named;
    if (store === 'mobile' && !/epic.*android/i.test(g.platforms ?? '')) continue;
    const day = /^(\d{4})-(\d\d)-(\d\d)/.exec(g.end_date ?? '');
    const end = day ? new Date(+day[1], day[2] - 1, +day[3], 23, 59, 59).getTime() : null;
    if (end && end < now) continue;
    const usd = /^\$(\d+(?:\.\d+)?)$/.exec(g.worth ?? '')?.[1];
    out.push({
      key: keyOf(store, title), store, title, mystery: false, dlc: g.type === 'DLC',
      url: storeLink(store, title), image: safeImageUrl(g.image) ?? safeImageUrl(g.thumbnail),
      worth: usd ? `$${usd}` : null, usd: usd ? Number(usd) : null,
      start: null, end, exact: false,
    });
  }
  return out;
}

/* ---------- Amazon Luna وSteam: قوائم LootScraper العامة ---------- */

const unescape = (s) => s.replace(/&(amp|lt|gt|quot|apos|#39);/g, (_, e) => ({ amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", '#39': "'" })[e]);
const LUNA_VIA = { epic: 'Epic', gog: 'GOG', aga: 'Amazon Games' };

function lootEntries(xml, now) {
  if (typeof xml !== 'string' || !/<feed[\s>]/.test(xml)) throw new Error('شكل قائمة LootScraper تغيّر');
  const out = [];
  for (const [, e] of xml.matchAll(/<entry>([\s\S]*?)<\/entry>/g)) {
    const pick = (re) => { const m = re.exec(e); return m ? unescape(m[1]) : ''; };
    const title = clean(pick(/<title>([^<]*)<\/title>/).replace(/^(?:Amazon Prime|Steam) \([^)]*\) - /, ''));
    const time = (label) => Date.parse(`${pick(new RegExp(`valid ${label}:</b> (\\d{4}-\\d\\d-\\d\\d \\d\\d:\\d\\d)<`)).replace(' ', 'T')}Z`) || null;
    const start = time('from');
    const end = time('to');
    if (!title || (end && end < now)) continue;
    const eur = /^(\d+(?:\.\d+)?) EUR$/.exec(pick(/Recommended price \(Steam\):<\/b> ([^<]*)</))?.[1];
    out.push({
      link: pick(/<link href="([^"]+)"/),
      title, mystery: false, image: safeImageUrl(pick(/<img src="([^"]+)"/)),
      worth: eur ? `€${eur}` : null, usd: null, start, end, exact: Boolean(start && end),
    });
  }
  return out;
}

export const parseLuna = (xml, now = Date.now()) => lootEntries(xml, now).flatMap(({ link, ...g }) => {
  const m = /^https:\/\/luna\.amazon\.com(\/claims\/([a-z0-9-]+)\/dp\/[a-z0-9.-]+)/i.exec(link);
  return m ? [{ ...g, key: keyOf('luna', g.title), store: 'luna', dlc: false, url: `https://luna.amazon.com${m[1]}`, via: LUNA_VIA[m[2].split('-').pop()] ?? null }] : [];
});

export const parseSteam = (xml, dlc, now = Date.now()) => lootEntries(xml, now).flatMap(({ link, ...g }) => {
  const m = /^https:\/\/store\.steampowered\.com\/(?:app|sub|bundle)\/\d+/i.exec(link);
  // السعر في قائمة الإضافات هو سعر اللعبة الأساسية، فما نعرضه.
  return m ? [{ ...g, key: keyOf('steam', g.title), store: 'steam', dlc, url: m[0], worth: dlc ? null : g.worth }] : [];
});

/* ---------- الدمج ---------- */

const words = (title) => new Set(title.toLowerCase().normalize('NFKD').match(/[\p{L}\p{N}]+/gu) ?? []);

// نفس العرض باسمين؟ "The Holiday Express" و"Train Simulator Classic: The Holiday Express"
function sameOffer(a, b) {
  if (a.key === b.key) return true;
  if (a.store !== b.store || Boolean(a.dlc) !== Boolean(b.dlc) || (a.end && b.end && Math.abs(a.end - b.end) > 36 * HOUR)) return false;
  const [few, many] = [words(a.title), words(b.title)].sort((x, y) => x.size - y.size);
  return few.size > 1 && [...few].every((w) => many.has(w));
}

export function merge(epic, gp, luna = [], steam = []) {
  const byKey = new Map(epic.map((g) => [g.key, { ...g }]));
  for (const g of gp) {
    const have = byKey.get(g.key);
    if (!have) byKey.set(g.key, g);
    else { have.usd = g.usd; have.worth ??= g.worth; }
  }
  // المصدر الثاني لـ Steam: يعطي رابط اللعبة ووقتها بالضبط، ويلقط اللي فات الأول.
  for (const g of steam) {
    const have = [...byKey.values()].find((x) => sameOffer(x, g));
    if (have) Object.assign(have, { url: g.url, start: g.start, end: g.end ?? have.end, exact: g.exact, image: have.image ?? g.image });
    else byKey.set(g.key, g);
  }
  return [...byKey.values(), ...luna].sort(
    (a, b) => (a.end ?? Infinity) - (b.end ?? Infinity) || a.title.localeCompare(b.title),
  );
}

const active = (state, now) => (state.games ?? []).filter((g) => !g.end || g.end > now);
const finished = (state, g) => Boolean(state.claimed[g.key] || state.ignored[g.key]);
// فيها مشاهد وما طلبت تشوفها: يطلع اسمها في قسم المخفية بس
const held = (state, g) => g.rating === 'some' && !state.shown[g.key];
const cheap = (state, g) => !(g.exact && g.store === 'epic') && g.usd != null && g.usd < state.settings.minWorth; // عروض Epic الأسبوعية تظهر دايم

export const waiting = (state, now = Date.now()) => active(state, now).filter((g) => state.settings.stores[g.store]
  && !finished(state, g) && !held(state, g) && (state.settings.dlc || !g.dlc) && !cheap(state, g));

// وش فيه الحين، ووش المخفي عنك وليش. عشان ما تحس إن الأداة خربانة وهي بس مخفية شي.
export function overview(state, now = Date.now()) {
  const { stores, dlc } = state.settings;
  const all = active(state, now);
  const on = all.filter((g) => stores[g.store]);
  const left = on.filter((g) => !finished(state, g) && !held(state, g));
  return {
    stores: Object.fromEntries(Object.keys(STORES).map((id) => {
      const mine = all.filter((g) => g.store === id);
      return [id, { games: mine.filter((g) => !g.dlc).length, addons: mine.filter((g) => g.dlc).length }];
    })),
    done: on.filter((g) => finished(state, g)),
    held: on.filter((g) => !finished(state, g) && held(state, g) && (dlc || !g.dlc)),
    addons: dlc ? 0 : left.filter((g) => g.dlc).length,
    cheap: left.filter((g) => (dlc || !g.dlc) && cheap(state, g)).length,
    off: all.filter((g) => !stores[g.store] && !g.dlc && !finished(state, g)).length,
  };
}

const midnight = (t) => new Date(t).setHours(0, 0, 0, 0);
export const daysSince = (t, now = Date.now()) => Math.round((midnight(now) - midnight(t)) / 864e5);
export const dueRounds = (state, now = Date.now()) =>
  Object.keys(ROUNDS).filter((id) => state.settings.rounds[id] && (!state.rounds[id] || daysSince(state.rounds[id], now) >= ROUNDS[id].days));

export function saved(items) { // اللي ما نعرف سعره بالدولار ما ينحسب، فنقول "على الأقل"
  const usd = items.reduce((sum, c) => sum + (c.usd ?? 0), 0);
  return usd ? t.savedTotal(money(usd), items.some((c) => c.usd == null)) : '';
}

export async function loadState() {
  const s = await chrome.storage.local.get(null);
  const lang = s.settings?.lang ?? (s.version && !s.i18n ? 'ar' : browserLang()); // نسخة قديمة قبل اللغات؟ تبقى عربي
  setLang(lang);
  const full = s.full === true;
  const filter = s.filter ?? {};
  // الإباحية تطلع من هنا، فما توصل لا للقائمة ولا للتنبيهات ولا للأرقام.
  const rated = (list) => (full ? list : list.map((g) => ({ ...g, rating: g.mystery ? 'clean' : ratingOf(g.title, filter) })).filter((g) => g.rating !== 'adult'));
  const epic = s.epic ?? { current: [], upcoming: [], at: 0, failed: false };
  return {
    full, filter,
    agreed: full || Boolean(s.agreed),
    pickedLang: s.pickedLang === true,
    shown: s.shown ?? {},
    epic: { ...epic, upcoming: rated(epic.upcoming) },
    gp: s.gp ?? { list: [], at: 0, failed: false },
    luna: s.luna ?? { list: [], at: 0, failed: false },
    steam: s.steam ?? { list: [], at: 0, failed: false },
    games: rated(s.games ?? []),
    claimed: s.claimed ?? {},
    ignored: s.ignored ?? {},
    rounds: s.rounds ?? {},
    roundsTold: s.roundsTold ?? {},
    opened: s.opened ?? {},
    i18n: s.i18n ?? false,
    notified: s.notified ?? {},
    reminded: s.reminded ?? {},
    settings: { ...DEFAULTS, ...s.settings, lang, stores: { ...DEFAULTS.stores, ...s.settings?.stores }, rounds: { ...DEFAULTS.rounds, ...s.settings?.rounds } },
  };
}

/* ---------- تغيير الحالة (تستخدمها النافذة واللوحة) ---------- */

const tell = () => chrome.runtime.sendMessage('changed').catch(() => null);

export async function mark(g, as) {
  const s = await loadState();
  delete s.claimed[g.key];
  delete s.ignored[g.key];
  delete s.opened[g.key];
  if (as) s[as][g.key] = { title: g.title, store: g.store, usd: g.usd ?? null, at: Date.now() };
  await chrome.storage.local.set({ claimed: s.claimed, ignored: s.ignored, opened: s.opened });
  await tell();
}

// "اعرضها": لعبة فيها مشاهد واخترت بنفسك إنها ترجع للقائمة
export async function showAnyway(key) {
  const { shown } = await loadState();
  await chrome.storage.local.set({ shown: { ...shown, [key]: Date.now() } });
  await tell();
}

export async function doneRound(id) {
  const { rounds } = await loadState();
  await chrome.storage.local.set({ rounds: { ...rounds, [id]: Date.now() } });
  await tell();
}

export async function saveSettings(change) {
  const { settings } = await loadState();
  change(settings);
  await chrome.storage.local.set({ settings });
  await tell();
}

/* ---------- كلام يتغير مع اللغة ---------- */

export const storeName = (id) => t.stores[id] ?? STORES[id].name;
export const titleOf = (g) => (g.mystery ? t.mystery : g.title);

export function timeLeft(ms) {
  const mins = Math.max(1, Math.floor(ms / 60e3));
  const h = Math.floor(mins / 60);
  const d = Math.floor(h / 24);
  if (d >= 2) return t.days(d);
  if (d === 1) return h % 24 ? t.and(t.days(1), t.hours(h % 24)) : t.days(1);
  if (h >= 1) return h < 6 && mins % 60 ? t.and(t.hours(h), t.minutes(mins % 60)) : t.hours(h);
  return t.minutes(mins);
}
const money = (usd) => `$${usd.toFixed(2).replace(/\.00$/, '')}`;
export const worthText = (g) => (g.worth ? t.was(g.worth) : '');
