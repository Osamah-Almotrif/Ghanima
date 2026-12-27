// اللوحة الجانبية: تفتح صفحة كل لعبة في نفس التبويب، وأنت تضغط زر المتجر.
import { t } from './i18n.js';
import { loadState, mark, safeDirectUrl, safeOpenUrl, saved, storeName, titleOf, waiting, worthText } from './lib.js';
import { $, art, el, endText, fuse, join, storeText, translatePage } from './ui.js';

const mine = (await chrome.windows.getCurrent()).id;
const getTour = async () => {
  const { tour } = await chrome.storage.session.get('tour');
  return tour?.windowId === mine ? tour : null; // كل نافذة لها لوحتها
};
const setTour = (tour) => chrome.storage.session.set({ tour });

async function show(url, tour) {
  if (tour.tabId != null) {
    const tab = await chrome.tabs.update(tour.tabId, { url, active: true }).catch(() => null);
    if (tab) return tour.tabId;
  }
  return (await chrome.tabs.create({ url, windowId: tour.windowId })).id;
}

let busy = false;
async function step(as) {
  if (busy) return;
  busy = true;
  try {
    const tour = await getTour();
    const g = (await loadState()).games.find((x) => x.key === tour.keys[tour.i]);
    if (as && g) await mark(g, as);
    if (as === 'claimed' && g) tour.took.push({ key: g.key, usd: g.usd ?? null });
    tour.i += 1;
    await setTour(tour);
  } finally {
    busy = false;
  }
}

async function start(list) {
  await setTour({ keys: list.map((g) => g.key), i: 0, took: [], tabId: null, windowId: mine });
}

let shown = null;
async function render() {
  const s = await loadState();
  translatePage();
  const tour = await getTour();
  const list = waiting(s);

  if (!tour || tour.i >= tour.keys.length) {
    shown = null;
    const took = tour?.took ?? [];
    const sum = saved(took);
    $('#where').textContent = '';
    $('#stage').replaceChildren(el('div', { className: 'empty' },
      el('h2', { textContent: took.length ? t.tookTitle(t.nGames(took.length)) : list.length ? t.waitingTitle(t.nGames(list.length)) : t.emptyTitle }),
      el('p', { textContent: took.length ? (sum ? `${sum[0].toUpperCase()}${sum.slice(1)}. ` : '') + (list.length ? t.remaining(t.nGames(list.length)) : t.allDone)
        : list.length ? t.tourIntro : t.emptyOn }),
      list.length ? el('button', { className: 'go', textContent: took.length ? t.goOn : t.start, on: { click: () => start(list) } }) : null));
    return;
  }

  const g = s.games.find((x) => x.key === tour.keys[tour.i]);
  const url = g && safeOpenUrl(g.url);
  if (!url || !list.some((x) => x.key === g.key)) { await step(null); return; } // انتهت أو أخذتها من مكان ثاني

  const id = `${tour.keys.join()}#${tour.i}`;
  if (shown !== id) {
    shown = id;
    const tabId = await show(url, tour);
    const latest = await getTour(); // ممكن ضغطت زر والصفحة تفتح
    if (latest && tabId !== latest.tabId) await setTour({ ...latest, tabId });
  }
  $('#where').textContent = t.of(tour.i + 1, tour.keys.length);
  const search = /[?&](q|term)=/.test(url);
  $('#stage').replaceChildren(el('article', { className: 'first' }, art(g), fuse(g),
    el('h3', {}, el('bdi', { textContent: titleOf(g) })),
    el('p', { className: 'meta', textContent: join(storeText(g), worthText(g), !g.exact && endText(g)) }),
    el('p', { className: 'how', textContent: g.store === 'luna' ? t.howLuna(g.via) : search ? t.howSearch(storeName(g.store)) : t.howPage }),
    safeDirectUrl(g.direct) && el('button', { className: 'direct', textContent: t.direct, on: { click: () => show(safeDirectUrl(g.direct), tour) } }),
    el('div', { className: 'do stack' },
      el('button', { className: 'go', textContent: t.gotNext, on: { click: () => step('claimed') } }),
      el('button', { className: 'got', textContent: t.later, on: { click: () => step(null) } }),
      el('button', { className: 'nope', textContent: t.nope, on: { click: () => step('ignored') } }))));
}

let queue = Promise.resolve();
const next = () => { queue = queue.then(render, render); };
chrome.storage.onChanged.addListener((c, area) => { if ((area === 'session' && c.tour) || (c.settings && c.settings.newValue?.lang !== c.settings.oldValue?.lang)) next(); });
next();
