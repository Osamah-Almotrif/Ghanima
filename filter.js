// فلتر المحتوى: يسأل Steam عن تصنيف كل لعبة قبل ما تطلع لك. ما فيه أي كود يلمس حساباتك.
// adult: ما تطلع أبدًا. some: فيها مشاهد، تنزل في قسم المخفية. unknown: ما لقينا لها تصنيف. clean: عادية.

const STEAM = 'https://api.steampowered.com/IStoreQueryService/SearchSuggestions/v1/?input_json=';
const RULES = 'https://raw.githubusercontent.com/Osamah-Almotrif/Ghanima/main/filter.txt';
const DAY = 864e5;

const ADULT_WORDS = /\b(hentai|sex|sexy|sexual|nsfw|porn|erotic|nude|naked|lewd|ecchi|boobs?|milf|futa(nari)?|adults? only|uncensored)\b|18\+/i;
const ADULT_IDS = [3, 4]; // تصنيف Steam: إباحي، وعري أو جنس متكرر
const ADULT_TAGS = [9130, 24904]; // وسوم اللاعبين: Hentai وNSFW
const SOME_ID = 1; // بعض العري أو المحتوى الجنسي

// نفس اللعبة تنكتب بأكثر من شكل: "Dragon Age™ Inquisition" و"Mafia: Definitive Edition"
const EDITION = /(remastered|enhanced|(definitive|complete|legacy|deluxe|goty|gameoftheyear|ultimate)edition|gameoftheyear|goty|directorscut|thefinalcut)$/;
const letters = (s) => s.replace(/[™®©]/g, '').toLowerCase().normalize('NFKD').replace(/&/g, 'and').replace(/[^\p{L}\p{N}]/gu, '');
export function nameKey(title) {
  let key = letters(title);
  for (let short = key.replace(EDITION, ''); short && short !== key; short = key.replace(EDITION, '')) key = short;
  return key;
}

// filter.txt: سطر لكل لعبة. "- الاسم" يمنعها عن الكل، و"+ الاسم" يسمح فيها.
export function parseRules(text) {
  const rules = {};
  for (const line of String(text).slice(0, 2e5).split(/\r?\n/)) {
    const m = /^([+-])\s*(\S.*)$/.exec(line.trim());
    const key = m && nameKey(m[2]);
    if (key) rules[key] = m[1] === '-' ? 'adult' : 'clean';
  }
  return rules;
}

export function judge(title, items) {
  const key = letters(title);
  const exact = items.filter((x) => letters(x?.name ?? '') === key);
  const same = exact.length ? exact : items.filter((x) => nameKey(x?.name ?? '') === nameKey(title));
  if (!same.length) return ADULT_WORDS.test(title) ? 'adult' : 'unknown'; // الاسم نحكم فيه بس لما ما نلقى تصنيف، عشان ما نظلم لعبة مثل The Sexy Brutale
  // أكثر من لعبة بنفس الاسم؟ ناخذ الأشد.
  const ids = same.flatMap((x) => x.content_descriptorids ?? []);
  const tags = same.flatMap((x) => x.tagids ?? []);
  if (ids.some((id) => ADULT_IDS.includes(id)) || tags.some((id) => ADULT_TAGS.includes(id))) return 'adult';
  return ids.includes(SOME_ID) ? 'some' : 'clean';
}

export const ratingOf = (title, { rules = {}, ratings = {} }) => {
  const key = nameKey(title);
  return rules[key] ?? ratings[key]?.v ?? judge(title, []);
};

const ask = (title) => STEAM + encodeURIComponent(JSON.stringify({
  query_name: 'SearchSuggestions', search_term: title, max_results: 10,
  context: { language: 'english', country_code: 'US' }, // بعض الدول Steam يخفي عنها الألعاب الجنسية، فما نعرف تصنيفها
  filters: { type_filters: { include_games: true, include_dlc: true } },
  data_request: { include_tag_count: 20 },
}));

// يفحص الجديد بس. اللي انفحصت يبقى تصنيفها شهر، واللي ما لقيناها نرجع نسأل عنها بعد يوم.
export async function rateAll(titles, old, get, now = Date.now()) {
  const ratings = { ...old.ratings };
  let { rules } = old;
  try { rules = parseRules(await get(RULES)); } catch { // ما وصلنا لها؟ نبقى على آخر نسخة، أو اللي جت مع الإضافة
    rules ??= parseRules(await fetch(chrome.runtime.getURL('filter.txt')).then((r) => r.text(), () => ''));
  }

  const names = new Map(titles.map((title) => [nameKey(title), title]));
  const due = [...names].filter(([key]) => {
    const r = ratings[key];
    return key && !rules[key] && !(r && now - r.at < (r.v === 'unknown' ? DAY : 30 * DAY));
  });
  let failed = 0;
  const stop = Date.now() + 25e3;
  const worker = async () => {
    for (let next = due.shift(); next; next = due.shift()) {
      const [key, title] = next;
      if (Date.now() > stop) { failed += 1; continue; }
      try {
        const { response } = JSON.parse(await get(ask(title)));
        if (!response) throw new Error('شكل رد Steam تغيّر');
        ratings[key] = { v: judge(title, response.store_items ?? []), at: now };
      } catch { failed += 1; }
    }
  };
  await Promise.all([worker(), worker(), worker(), worker()]);
  for (const key of Object.keys(ratings)) if (!names.has(key) && now - ratings[key].at > 60 * DAY) delete ratings[key];
  return { ratings, rules, failed: failed > 0, at: now };
}

// للتجربة على الجهاز بس: إضافة محمّلة من مجلد وفيه local.json تشتغل بدون فلتر. نسخة المتجر ما تلتفت له.
export const isLocal = async () => !chrome.runtime.getManifest().update_url
  && fetch(chrome.runtime.getURL('local.json')).then((r) => r.ok, () => false);
