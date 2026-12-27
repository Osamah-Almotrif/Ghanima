// غنيمة: جلب القوائم وتنظيفها. ما فيه أي كود يلمس حساباتك.
import { browserLang, setLang, t } from './i18n.js';

export const EPIC_FEED =
  'https://store-site-backend-static.ak.epicgames.com/freeGamesPromotions?locale=ar&country=SA&allowCountries=SA';
export const GP_FEED = 'https://www.gamerpower.com/api/giveaways';
export const LUNA_FEED = 'https://feed.eikowagenknecht.com/lootscraper_amazon_game.xml';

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
const IMAGE_HOSTS = new Set(['m.media-amazon.com', 'cdn1.epicgames.com', 'cdn2.unrealengine.com', 'www.gamerpower.com']);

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
// رابط العرض في GamerPower يحوّلك لصفحة اللعبة نفسها. ما ينفتح إلا لو طلبته أنت.
export const safeDirectUrl = (url) => (/^https:\/\/www\.gamerpower\.com\/open\/[a-z0-9-]+$/i.test(url ?? '') ? url : null);
export const safeImageUrl = (url) => httpsOn(url, IMAGE_HOSTS);

const clean = (s, max = 120) =>
  String(s ?? '').replace(/[\u0000-\u001f\u007f\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);

export const keyOf = (store, title) =>
  `${store}:${clean(title).toLowerCase().normalize('NFKD').replace(/[^\p{L}\p{N}]/gu, '')}`;

function storeLink(store, title) {
  const q = encodeURIComponent(title);
  return {
    epic: `https://store.epicgames.com/browse?q=${q}&sortBy=relevancy&sortDir=DESC`,
    steam: `https://store.steampowered.com/search/?term=${q}`,
    gog: 'https://www.gog.com/',
    itch: `https://itch.io/search?q=${q}`,
    indiegala: 'https://freebies.indiegala.com/',
    mobile: 'https://store.epicgames.com/mobile',
    ubisoft: 'https://store.ubisoft.com/',
    ea: 'https://www.ea.com/games',
    xbox: `https://www.xbox.com/search?q=${q}`,
    stove: 'https://store.onstove.com/',
  }[store];
}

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

export function parseGamerPower(json, now = Date.now()) {
  if (json?.status === 0) return []; // هذا ردّهم لما ما يكون فيه شي
  if (!Array.isArray(json)) throw new Error('شكل قائمة GamerPower تغيّر');
  const out = [];
  for (const g of json) {
    if (g?.status !== 'Active' || !['Game', 'DLC'].includes(g.type)) continue;
    // "(Steam) Key Giveaway" معناها مفتاح من موقع ثالث، نتجاهلها.
    const m = /^(.+?)\s*\(([^()]+)\)\s*(?:DLC\s*)?Giveaway$/i.exec(clean(g.title, 200));
    const store = m && GP_STORE.find(([re]) => re.test(m[2].trim()))?.[1];
    if (!store) continue;
    if (store === 'mobile' && !/epic.*android/i.test(g.platforms ?? '')) continue;
    const title = clean(m[1]);
    const day = /^(\d{4})-(\d\d)-(\d\d)/.exec(g.end_date ?? '');
    const end = day ? new Date(+day[1], day[2] - 1, +day[3], 23, 59, 59).getTime() : null;
    if (end && end < now) continue;
    const usd = /^\$(\d+(?:\.\d+)?)$/.exec(g.worth ?? '')?.[1];
    out.push({
      key: keyOf(store, title), store, title, mystery: false, dlc: g.type === 'DLC',
      url: storeLink(store, title), direct: safeDirectUrl(g.open_giveaway_url), image: safeImageUrl(g.image) ?? safeImageUrl(g.thumbnail),
      worth: usd ? `$${usd}` : null, usd: usd ? Number(usd) : null,
      start: null, end, exact: false,
    });
  }
  return out;
}

/* ---------- Amazon Luna: قائمة LootScraper العامة ---------- */

const unescape = (s) => s.replace(/&(amp|lt|gt|quot|apos|#39);/g, (_, e) => ({ amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", '#39': "'" })[e]);
const LUNA_VIA = { epic: 'Epic', gog: 'GOG', aga: 'Amazon Games' };

export function parseLuna(xml, now = Date.now()) {
  if (typeof xml !== 'string' || !/<feed[\s>]/.test(xml)) throw new Error('شكل قائمة Luna تغيّر');
  const out = [];
  for (const [, e] of xml.matchAll(/<entry>([\s\S]*?)<\/entry>/g)) {
    const pick = (re) => { const m = re.exec(e); return m ? unescape(m[1]) : ''; };
    const title = clean(pick(/<title>([^<]*)<\/title>/).replace(/^Amazon Prime \([^)]*\) - /, ''));
    const time = (label) => Date.parse(`${pick(new RegExp(`valid ${label}:</b> (\\d{4}-\\d\\d-\\d\\d \\d\\d:\\d\\d)<`)).replace(' ', 'T')}Z`) || null;
    const link = /^https:\/\/luna\.amazon\.com(\/claims\/([a-z0-9-]+)\/dp\/[a-z0-9.-]+)/i.exec(pick(/<link href="([^"]+)"/));
    if (!title || !link) continue;
    const start = time('from');
    const end = time('to');
    if (end && end < now) continue;
    const eur = /^(\d+(?:\.\d+)?) EUR$/.exec(pick(/Recommended price \(Steam\):<\/b> ([^<]*)</))?.[1];
    out.push({
      key: keyOf('luna', title), store: 'luna', title, mystery: false, dlc: false,
      url: `https://luna.amazon.com${link[1]}`, image: safeImageUrl(pick(/<img src="([^"]+)"/)),
      via: LUNA_VIA[link[2].split('-').pop()] ?? null,
      worth: eur ? `€${eur}` : null, usd: null, start, end, exact: Boolean(start && end),
    });
  }
  return out;
}

/* ---------- الدمج ---------- */

export function merge(epic, gp, luna = []) {
  const byKey = new Map(epic.map((g) => [g.key, { ...g }]));
  for (const g of gp) {
    const have = byKey.get(g.key);
    if (!have) byKey.set(g.key, g);
    else { have.usd = g.usd; have.worth ??= g.worth; }
  }
  return [...byKey.values(), ...luna].sort(
    (a, b) => (a.end ?? Infinity) - (b.end ?? Infinity) || a.title.localeCompare(b.title),
  );
}

export const waiting = (state, now = Date.now()) => {
  const { stores, dlc, minWorth } = state.settings;
  return (state.games ?? []).filter((g) => stores[g.store] && !state.claimed[g.key] && !state.ignored[g.key]
    && (!g.end || g.end > now) && (dlc || !g.dlc)
    && (g.exact || g.usd == null || g.usd >= minWorth)); // عروض Epic الأسبوعية تظهر دايم
};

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
  return {
    epic: s.epic ?? { current: [], upcoming: [], at: 0, failed: false },
    gp: s.gp ?? { list: [], at: 0, failed: false },
    luna: s.luna ?? { list: [], at: 0, failed: false },
    games: s.games ?? [],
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
