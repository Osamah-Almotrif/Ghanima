import { isLocal, rateAll } from './filter.js';
import { t } from './i18n.js';
import {
  EPIC_FEED, GP_FEED, HOUR, LUNA_FEED, ROUNDS, STEAM_DLC_FEED, STEAM_FEED, dueRounds, loadState, merge, parseEpic, parseGamerPower, parseLuna, parseSteam, safeOpenUrl, storeName, timeLeft, titleOf, VERSION, waiting,
} from './lib.js';

const set = (o) => chrome.storage.local.set(o);

// بدون كوكيز وبدون مُحيل: المتجر ما يعرف مين يسأل.
async function get(url) {
  const res = await fetch(url, {
    credentials: 'omit', referrerPolicy: 'no-referrer', cache: 'no-store', redirect: 'error',
    signal: AbortSignal.timeout(20000),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const text = await res.text();
  if (text.length > 3e6) throw new Error('رد أكبر من المتوقع');
  return text;
}

let running = null;
const check = () => (running ??= runCheck().finally(() => { running = null; }));

async function runCheck() {
  const [e, g, l, st] = await Promise.allSettled([
    get(EPIC_FEED).then((t) => parseEpic(JSON.parse(t))),
    get(GP_FEED).then((t) => parseGamerPower(JSON.parse(t))),
    get(LUNA_FEED).then((x) => parseLuna(x)),
    Promise.all([get(STEAM_FEED), get(STEAM_DLC_FEED)]).then(([games, dlc]) => [...parseSteam(games, false), ...parseSteam(dlc, true)]),
  ]);
  const s = await loadState();
  if (!s.i18n) await set({ i18n: true, settings: s.settings }); // يثبّت لغة المتصفح أول مرة، وقبل الفحص الطويل عشان ما يمسح لغة اخترتها وهو شغال
  const now = Date.now();
  // لو مصدر ما رد، نخلي آخر قائمة منه بدل ما نفضّيها.
  const epic = e.status === 'fulfilled' ? { ...e.value, at: now, failed: false } : { ...s.epic, failed: true };
  const gp = g.status === 'fulfilled' ? { list: g.value, at: now, failed: false } : { ...s.gp, failed: true };
  const luna = l.status === 'fulfilled' ? { list: l.value, at: now, failed: false } : { ...s.luna, failed: true };
  const steam = st.status === 'fulfilled' ? { list: st.value, at: now, failed: false } : { ...s.steam, failed: true };
  const games = merge(epic.current, gp.list, luna.list, steam.list);
  // تنفحص قبل ما تنحفظ، عشان ما تطلع لعبة أو يجي تنبيه قبل الفلتر.
  const full = await isLocal();
  const filter = full ? {} : await rateAll([...games, ...epic.upcoming].filter((x) => !x.mystery).map((x) => x.title), s.filter, get);
  await set({ epic, gp, luna, steam, games, filter, full, version: VERSION });
  await announce();
  await schedule();
  return true;
}

const notify = (id, title, message, sticky) =>
  chrome.notifications.create(id, {
    type: 'basic', iconUrl: chrome.runtime.getURL('icons/128.png'), title, message, requireInteraction: sticky,
  });

async function announce(quiet = false) {
  const s = await loadState();
  const now = Date.now();
  const list = waiting(s, now);
  const { notified, reminded, settings } = s;

  const fresh = list.filter((g) => !notified[g.key]);
  if (fresh.length && settings.notifyNew && !quiet) {
    const names = fresh.slice(0, 4).map((g) => `${titleOf(g)} (${storeName(g.store)})`).join(t.comma);
    const id = fresh.length === 1 ? `game|${fresh[0].key}` : 'list';
    await notify(id, fresh.length === 1 ? t.newOne : t.newMany(t.nGames(fresh.length)), names, false);
  }
  for (const g of fresh) notified[g.key] = now;

  if (settings.remindHours && !quiet) {
    for (const g of list) {
      if (!g.exact || reminded[g.key] || g.end - now > settings.remindHours * HOUR) continue;
      await notify(`game|${g.key}`, t.left(timeLeft(g.end - now)), t.ending(titleOf(g), g.store === 'luna'), true);
      reminded[g.key] = now;
    }
  }
  // العجلة: تنبيه واحد كل ما جا موعدها.
  if (!quiet && settings.notifyNew) {
    for (const id of dueRounds(s, now)) {
      if (now - (s.roundsTold[id] ?? 0) < (ROUNDS[id].days * 24 - 4) * HOUR) continue;
      await notify(`round|${id}`, t.checkRound(t.rounds[id].name), t.roundBody(t.rounds[id].needs), false);
      s.roundsTold[id] = now;
    }
  }
  // ننظف سجل التنبيهات من الألعاب اللي راحت من القوائم من زمان.
  const live = new Set(s.games.map((g) => g.key));
  for (const log of [notified, reminded]) {
    for (const k of Object.keys(log)) if (!live.has(k) && now - log[k] > 30 * 24 * HOUR) delete log[k];
  }
  for (const k of Object.keys(s.shown)) if (!live.has(k) && now - s.shown[k] > 30 * 24 * HOUR) delete s.shown[k];
  await set({ notified, reminded, shown: s.shown, roundsTold: s.roundsTold });
  await badge();
}

async function badge() {
  const n = waiting(await loadState()).length;
  await chrome.action.setBadgeBackgroundColor({ color: '#B3283A' });
  await chrome.action.setBadgeTextColor({ color: '#FFFFFF' });
  await chrome.action.setBadgeText({ text: n ? String(n) : '' });
  await chrome.action.setTitle({ title: t.appName });
}

// موعد الفحص العادي + موعد نزول اللعبة الجاية + موعد أقرب تذكير.
async function schedule() {
  const s = await loadState();
  const now = Date.now();
  const mins = s.settings.everyHours * 60;
  const old = await chrome.alarms.get('check');
  if (old?.periodInMinutes !== mins) await chrome.alarms.create('check', { periodInMinutes: mins, delayInMinutes: mins });

  const at = async (name, times) => {
    const next = Math.min(...times.filter((t) => t > now));
    if (Number.isFinite(next)) await chrome.alarms.create(name, { when: next });
    else await chrome.alarms.clear(name);
  };
  await at('drop', s.epic.upcoming.map((g) => g.start + 2 * 60e3));
  await at('remind', [
    ...waiting(s, now).filter((g) => g.exact && s.settings.remindHours && !s.reminded[g.key])
      .map((g) => g.end - s.settings.remindHours * HOUR + 1000),
    ...s.games.filter((g) => g.end).map((g) => g.end + 1000), // يحدّث الرقم لما تنتهي لعبة
  ]);
}

chrome.runtime.onInstalled.addListener(() => { check(); });
chrome.runtime.onStartup.addListener(() => { check(); });
chrome.alarms.onAlarm.addListener((a) => {
  if (a.name === 'remind') announce().then(schedule);
  else check();
});

chrome.notifications.onClicked.addListener(async (id) => {
  chrome.notifications.clear(id);
  const s = await loadState();
  const game = id.startsWith('game|') && s.games.find((g) => g.key === id.slice(5));
  const round = id.startsWith('round|') && ROUNDS[id.slice(6)];
  const url = safeOpenUrl(game?.url ?? round?.url);
  if (url && game) await set({ opened: { ...s.opened, [game.key]: Date.now() } });
  await chrome.tabs.create({ url: url || chrome.runtime.getURL('popup.html') });
});

chrome.runtime.onMessage.addListener((msg, sender, reply) => {
  if (sender.id !== chrome.runtime.id) return false;
  if (msg === 'check') { check().then(reply, () => reply(false)); return true; }
  if (msg === 'changed') { announce(true).then(schedule).then(() => reply(true)); return true; }
  return false;
});

// بعد تحديث الكود، القائمة المحفوظة تكون من النسخة القديمة، فنفحص من جديد.
chrome.storage.local.get(['version', 'reopen']).then(async ({ version, reopen }) => {
  if (version !== VERSION) check();
  if (!reopen) return;
  await chrome.storage.local.remove('reopen');
  await chrome.action.openPopup?.().catch(() => null); // النافذة انقفلت مع إعادة التشغيل، فنفتحها لك
});
