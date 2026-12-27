import { LANGS, t } from './i18n.js';
import {
  ROUNDS, STORES, daysSince, doneRound, dueRounds, loadState, mark, safeDirectUrl, safeOpenUrl, saveSettings, saved, storeName, timeLeft, titleOf, waiting, worthText,
} from './lib.js';
import { $, art, el, endText, fuse, join, storeText, translatePage, urgent, when } from './ui.js';

const set = (o) => chrome.storage.local.set(o);
const myWindow = (await chrome.windows.getCurrent()).id; // لازم يكون جاهز قبل ضغطة اللوحة

async function openGame(g, direct = false) {
  const url = direct ? safeDirectUrl(g.direct) : safeOpenUrl(g.url);
  if (!url) return;
  const { opened } = await loadState();
  await set({ opened: { ...opened, [g.key]: Date.now() } }); // قبل التبويب، لأن النافذة تنقفل معه
  await chrome.tabs.create({ url });
}

const act = (fn) => async () => { await fn(); await render(); };

function buttons(g, big) {
  const name = titleOf(g);
  const done = (as) => async () => {
    await mark(g, as);
    await render();
    if (big) $('.first')?.scrollIntoView({ block: 'nearest' }); // اللي بعدها تطلع كاملة قدامك
  };
  return el('div', { className: 'do' },
    el('button', { className: 'go', textContent: big ? t.openInStore : t.open, ariaLabel: t.openLabel(name, storeName(g.store)), on: { click: () => openGame(g) } }),
    el('button', { className: 'got', textContent: t.got, ariaLabel: t.gotLabel(name), on: { click: done('claimed') } }),
    el('button', { className: 'nope', textContent: t.nope, ariaLabel: t.nopeLabel(name), on: { click: done('ignored') } }));
}

/* ---------- لعبة وحدة كبيرة، والباقي صغار. اضغط أي لعبة وتكبر مكانها ---------- */

let picked; // undefined: أول لعبة، null: كلها صغار، غيره: مفتاح اللعبة اللي كبّرتها
let shownKeys = [];

function openKey(list) {
  if (picked === null) return null;
  if (picked !== undefined && !list.some((g) => g.key === picked)) {
    // خلّصت اللعبة الكبيرة؟ تكبر اللي بعدها في نفس المكان، وما ترجع لأول القائمة.
    const at = shownKeys.indexOf(picked);
    const alive = (k) => list.some((g) => g.key === k);
    picked = shownKeys.slice(at + 1).find(alive) ?? shownKeys.slice(0, Math.max(at, 0)).findLast(alive);
  }
  return picked ?? list[0]?.key ?? null;
}

const cardOf = (key) => [...document.querySelectorAll('#list article')].find((n) => n.dataset.key === key);

async function toggle(g, isOpen) {
  const before = cardOf(g.key).getBoundingClientRect().top;
  picked = isOpen ? null : g.key;
  await render();
  const card = cardOf(g.key);
  scrollBy(0, card.getBoundingClientRect().top - before); // اللعبة تبقى تحت إصبعك حتى لو تصغّرت اللي فوقها
  card.scrollIntoView({ block: 'nearest' });
}

// من سؤال "أخذت؟": تكبر اللعبة في القائمة وتنزل لها
async function showInList(g) {
  picked = g.key;
  await render();
  cardOf(g.key).scrollIntoView({ block: 'nearest' });
}

function heading(g, isOpen, alone) {
  const name = el('bdi', { textContent: titleOf(g) });
  if (alone) return el('h3', {}, name);
  return el('h3', {}, el('button', { className: 'pick', title: isOpen ? t.collapse : t.expand, ariaExpanded: String(isOpen), on: { click: () => toggle(g, isOpen) } }, name));
}

function big(g, alone) {
  const n = el('article', { className: 'first' }, art(g), fuse(g), heading(g, true, alone),
    el('p', { className: 'meta', textContent: join(storeText(g), worthText(g), !g.exact && endText(g)) }), buttons(g, true));
  n.dataset.key = g.key;
  return n;
}

function row(g) {
  const n = el('article', { className: 'row' }, art(g),
    el('div', {}, heading(g, false), el('p', { className: 'meta', textContent: join(storeText(g), worthText(g)) }),
      el('p', { className: urgent(g) ? 'meta urgent' : 'meta', textContent: endText(g) })), buttons(g, false));
  n.dataset.key = g.key;
  return n;
}

function renderList(list) {
  const open = openKey(list);
  const focused = document.activeElement?.matches?.('.pick:focus-visible') && document.activeElement.closest('article')?.dataset.key; // للكيبورد بس
  $('#list').replaceChildren(...list.map((g) => (g.key === open ? big(g, list.length === 1) : row(g))));
  shownKeys = list.map((g) => g.key);
  if (focused) cardOf(focused)?.querySelector('.pick')?.focus({ preventScroll: true });
}

const lastRound = (at) => (at ? t.lastChecked(daysSince(at)) : t.neverChecked);

async function render() {
  const s = await loadState();
  translatePage();
  const list = waiting(s);
  const { epic, gp, luna, settings } = s;

  const soonest = list.find((g) => g.exact);
  $('#summary').textContent = !epic.at && !gp.at ? t.looking
    : list.length ? t.free(t.nGames(list.length), soonest && timeLeft(soonest.end - Date.now()))
      : t.nothing;

  const down = [];
  if (epic.failed && settings.stores.epic) down.push('Epic');
  if (luna.failed && settings.stores.luna) down.push('Amazon Luna');
  if (gp.failed) down.push('GamerPower');
  $('#problem').hidden = !down.length;
  $('#problem').textContent = t.problem(t.list(down));

  // فتحت صفحتها؟ الأداة ما تشوف مكتبتك، فتسألك.
  const asked = list.filter((g) => s.opened[g.key]).slice(0, 2);
  $('#ask').replaceChildren(...asked.map((g) => el('div', {},
    el('button', { className: 'peek', title: t.expand, ariaLabel: `${t.expand}: ${titleOf(g)}`, on: { click: () => showInList(g) } }, art(g)),
    el('div', {}, el('p', {}, t.didYou[0], el('bdi', { textContent: titleOf(g) }), t.didYou[1]),
      el('p', { className: 'meta', textContent: join(storeText(g), worthText(g)) }),
      el('div', { className: 'answers' },
        el('button', { textContent: t.got, on: { click: act(() => mark(g, 'claimed')) } }),
        el('button', { textContent: t.notYet, on: { click: act(() => mark(g, null)) } }),
        el('button', { textContent: t.nope, on: { click: act(() => mark(g, 'ignored')) } }))),
    safeDirectUrl(g.direct) && el('button', { className: 'direct', textContent: t.direct, on: { click: () => openGame(g, true) } }))));

  renderList(list);
  if (!list.length && (epic.at || gp.at)) {
    $('#list').append(el('div', { className: 'empty' }, el('h2', { textContent: t.emptyTitle }), el('p', { textContent: settings.notifyNew ? t.emptyOn : t.emptyOff })));
  }

  const due = dueRounds(s);
  $('#rounds').hidden = !due.length;
  $('#rounds div').replaceChildren(...due.map((id) => el('div', { className: 'round' },
    el('div', {}, el('h3', { textContent: t.rounds[id].name }), el('p', { className: 'meta', textContent: lastRound(s.rounds[id]) })),
    el('button', { className: 'go', textContent: t.open, ariaLabel: t.openRound(t.rounds[id].name), on: { click: () => chrome.tabs.create({ url: ROUNDS[id].url }) } }),
    el('button', { className: 'got', textContent: t.checked, ariaLabel: t.checkedLabel(t.rounds[id].name), on: { click: act(() => doneRound(id)) } }))));

  $('#bar').hidden = list.length < 2;
  $('#tour').textContent = t.tour(list.length);
  $('#tour').onclick = async () => {
    const opening = chrome.sidePanel.open({ windowId: myWindow }); // لازم أول شي بعد الضغطة
    await chrome.storage.session.set({ tour: { keys: list.map((g) => g.key), i: 0, took: [], tabId: null, windowId: myWindow } });
    await opening;
    window.close();
  };

  const soon = settings.stores.epic ? epic.upcoming.filter((g) => g.start > Date.now()) : [];
  $('#soon').hidden = !soon.length;
  $('#soon ul').replaceChildren(...soon.slice(0, 4).map((g) => el('li', {},
    el('span', {}, el('bdi', { textContent: titleOf(g) }), t.inStore(storeName(g.store))), el('span', { className: 'meta', textContent: when(g.start) }))));

  renderSettings(s);
}

const save = (change) => act(() => saveSettings(change))();
const check = (group, id, label, hint, on) => el('label', { className: 'line' },
  el('span', {}, label, hint && el('small', { textContent: hint })),
  el('input', { type: 'checkbox', checked: on, on: { change: (e) => save((x) => { x[group][id] = e.target.checked; }) } }));

function kept(id, all) {
  const list = Object.entries(all).sort((a, b) => b[1].at - a[1].at);
  $(`#${id}`).hidden = !list.length;
  $(`#${id} ul`).replaceChildren(...list.slice(0, 60).map(([key, x]) => el('li', {}, el('bdi', { textContent: x.title }),
    el('button', { textContent: t.putBack, ariaLabel: t.putBackLabel(x.title), on: { click: act(() => mark({ key }, null)) } }))));
  return list.length;
}

const options = (id, pairs) => $(`#${id}`).replaceChildren(...pairs.map(([value, text]) => el('option', { value: String(value), textContent: text })));

function renderSettings(s) {
  options('lang', Object.entries(LANGS).map(([id, l]) => [id, l.label]));
  options('minWorth', [0, 5, 10, 20].map((n) => [n, n ? t.dollars(n) : t.anyPrice]));
  options('remindHours', Object.entries(t.remind));
  options('everyHours', Object.entries(t.every));
  document.querySelectorAll('.note span').forEach((n, i) => { n.textContent = t.note[i]; });
  $('#stores').replaceChildren(...Object.keys(STORES).map((id) => check('stores', id, storeName(id), null, s.settings.stores[id])));
  $('#roundOpts').replaceChildren(...Object.keys(ROUNDS).map((id) => check('rounds', id, join(t.rounds[id].name, t.rounds[id].every), t.rounds[id].needs, s.settings.rounds[id])));
  for (const id of ['dlc', 'notifyNew']) $(`#${id}`).checked = s.settings[id];
  for (const id of ['lang', 'minWorth', 'remindHours', 'everyHours']) $(`#${id}`).value = String(s.settings[id]);
  const n = kept('claimed', s.claimed);
  $('#claimed p').textContent = n ? join(t.nGames(n), saved(Object.values(s.claimed))) : '';
  kept('ignored', s.ignored);
}

for (const id of ['dlc', 'notifyNew']) $(`#${id}`).addEventListener('change', (e) => save((x) => { x[id] = e.target.checked; }));
for (const id of ['minWorth', 'remindHours', 'everyHours']) $(`#${id}`).addEventListener('change', (e) => save((x) => { x[id] = Number(e.target.value); }));
$('#lang').addEventListener('change', (e) => save((x) => { x.lang = e.target.value; }));

$('#gear').addEventListener('click', () => {
  const opening = $('#settings').hidden;
  $('#settings').hidden = !opening;
  $('#home').hidden = opening;
  $('#gear').setAttribute('aria-expanded', String(opening));
  scrollTo(0, 0);
});

async function refresh() {
  const b = $('#refresh');
  if (b.disabled) return;
  b.disabled = true;
  b.classList.add('busy');
  await chrome.runtime.sendMessage('check').catch(() => null);
  b.disabled = false;
  b.classList.remove('busy');
  render();
}
$('#refresh').addEventListener('click', refresh);

await render();
const { epic, gp, luna } = await loadState();
if (Date.now() - Math.min(epic.at, gp.at, luna.at) > 3600e3) refresh();
setInterval(() => { if ($('#settings').hidden) render(); }, 30e3);
