import { LANGS, t } from './i18n.js';
import {
  ROUNDS, STORES, daysSince, doneRound, dueRounds, loadState, mark, overview, safeOpenUrl, saveSettings, saved, showAnyway, storeName, timeLeft, titleOf, VERSION, waiting, worthText,
} from './lib.js';
import { $, art, copyName, el, endText, fuse, join, ratingText, storeText, translatePage, urgent, when } from './ui.js';

const set = (o) => chrome.storage.local.set(o);

// تبدّلت الملفات بدون ⟳؟ النافذة تصير جديدة والخلفية تبقى قديمة وما تعرف المتاجر الجديدة، فنعيد التشغيل مرة وحدة.
if (chrome.runtime.getManifest().version !== VERSION && (await chrome.storage.local.get('reloadedFor')).reloadedFor !== VERSION) {
  await set({ reloadedFor: VERSION, reopen: true });
  chrome.runtime.reload();
  await new Promise((r) => setTimeout(r, 3000)); // النافذة بتنقفل، فلا نعرض القائمة القديمة
}
const myWindow = (await chrome.windows.getCurrent()).id; // لازم يكون جاهز قبل ضغطة اللوحة

async function openGame(g) {
  const url = safeOpenUrl(g.url);
  if (!url) return;
  const { opened } = await loadState();
  await set({ opened: { ...opened, [g.key]: Date.now() } }); // قبل التبويب، لأن النافذة تنقفل معه
  await chrome.tabs.create({ url });
}

const act = (fn) => async () => { await fn(); await render(); };

// كل ضغطة "أخذتها" أو "ما أبيها" لها تراجع، لأن الضغط بالغلط سهل.
let undo = null;
async function finish(g, as, big) {
  await mark(g, as);
  undo = { g, until: Date.now() + 8000 };
  setTimeout(renderUndo, 8100);
  await smooth(async () => {
    await render();
    if (big) $('.first')?.scrollIntoView({ block: 'nearest' }); // اللي بعدها تطلع كاملة قدامك
  });
}
function renderUndo() {
  const on = undo && Date.now() < undo.until;
  $('#undo').hidden = !on;
  if (on) $('#undo span').replaceChildren(t.removed[0], el('bdi', { textContent: titleOf(undo.g) }), t.removed[1]);
}
$('#undo button').addEventListener('click', async () => {
  const { g } = undo;
  undo = null;
  await mark(g, null);
  await showInList(g);
});

function buttons(g, big) {
  const name = titleOf(g);
  const done = (as) => () => finish(g, as, big);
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

// نفس الاسم للبطاقة والصورة قبل وبعد، عشان المتصفح يعرف وش تحوّل لوش. واللي بعيد عن عينك ما نحرّكه، عشان تبدأ الحركة فورًا.
function track() {
  for (const card of document.querySelectorAll('#list article')) {
    const { top, bottom } = card.getBoundingClientRect();
    const near = bottom > -200 && top < innerHeight + 200;
    card.style.viewTransitionName = near ? CSS.escape(`card-${card.dataset.key}`) : '';
    $('.art', card).style.viewTransitionName = near ? CSS.escape(`art-${card.dataset.key}`) : '';
  }
}

// اللعبة تكبر وتصغر من مكانها والباقي ينزاح معها. واللي مطفّي الحركة في جهازه ما تطلع له.
let moving = null;
async function smooth(change) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return change();
  track();
  const move = document.startViewTransition(async () => { await change(); track(); });
  moving = move;
  move.ready.catch(() => {}); // انقطعت قبل ما تبدأ، والقائمة تبدّلت على كل حال
  move.finished.catch(() => {}).then(() => { if (moving === move) moving = null; });
  return move.updateCallbackDone;
}

// المتصفح يتجاهل الضغط وقت الحركة. فلو ضغطت وقتها ننهيها فورًا، ونوصّل ضغطتك للزر اللي تحت الماوس.
let late = false;
addEventListener('pointerdown', () => { late = Boolean(moving); moving?.skipTransition(); }, true);
addEventListener('click', (e) => {
  if (late && !e.target.closest?.('button')) document.elementFromPoint(e.clientX, e.clientY)?.closest('button')?.click();
  late = false;
}, true);

const toggle = (g, isOpen) => smooth(async () => {
  const before = cardOf(g.key).getBoundingClientRect().top;
  picked = isOpen ? null : g.key;
  await render();
  const card = cardOf(g.key);
  scrollBy(0, card.getBoundingClientRect().top - before); // اللعبة تبقى تحت إصبعك حتى لو تصغّرت اللي فوقها
  card.scrollIntoView({ block: 'nearest' });
});

// من سؤال "أخذت؟": تكبر اللعبة في القائمة وتنزل لها
const showInList = (g) => smooth(async () => {
  picked = g.key;
  await render();
  cardOf(g.key)?.scrollIntoView({ block: 'nearest' });
});

const pick = (g, isOpen, ...kids) => el('button', { className: 'pick', title: isOpen ? t.collapse : t.expand, ariaExpanded: String(isOpen), on: { click: () => toggle(g, isOpen) } }, ...kids);

// في الصغيرة الاسم زر يكبّرها. وفي الكبيرة نص ينحدد وينتسخ، والسهم يصغّرها.
function heading(g, isOpen, alone) {
  if (!isOpen) return el('h3', {}, pick(g, false, el('bdi', { textContent: titleOf(g) })));
  const small = !alone && pick(g, true);
  if (small) small.ariaLabel = `${t.collapse}: ${titleOf(g)}`;
  return el('h3', {}, ...copyName(g), small);
}

function big(g, alone) {
  const n = el('article', { className: 'first' }, art(g, true), fuse(g), heading(g, true, alone),
    el('p', { className: 'meta', textContent: join(storeText(g), worthText(g), !g.exact && endText(g)) }), buttons(g, true));
  n.dataset.key = g.key;
  return n;
}

function row(g) {
  const n = el('article', { className: 'row' }, art(g),
    el('div', {}, heading(g, false), el('p', { className: 'meta', textContent: join(storeText(g), worthText(g)) }),
      el('p', { className: urgent(g) ? 'meta urgent' : 'meta', textContent: endText(g) }),
      ratingText(g) && el('p', { className: 'meta tag', textContent: ratingText(g) })), buttons(g, false));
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

const join2 = (parts) => parts.filter(Boolean).join(t.comma);
let wasEmpty = null;
const lastRound = (at) => (at ? t.lastChecked(daysSince(at)) : t.neverChecked);

async function render() {
  const s = await loadState();
  translatePage();
  // أول مرة: اللغة، ثم إخلاء المسؤولية بلغته، ثم القائمة
  document.body.classList.toggle('start', !s.agreed);
  $('#pickLang').hidden = s.agreed || s.pickedLang;
  $('#notice').hidden = s.agreed || !s.pickedLang;
  $('#all').hidden = !s.agreed;
  const list = waiting(s);
  const seen = overview(s);
  const { epic, gp, luna, steam, settings } = s;

  const soonest = list.find((g) => g.exact);
  $('#summary').textContent = !epic.at && !gp.at ? t.looking
    : list.length ? t.free(t.nGames(list.length), soonest && timeLeft(soonest.end - Date.now()))
      : t.nothing;

  const down = [];
  const lost = (x) => x.failed || (gp.at && !x.at); // ما رد، أو ما انسأل أصلًا
  if (epic.failed && settings.stores.epic) down.push('Epic');
  if (lost(luna) && settings.stores.luna) down.push('Amazon Luna');
  if (lost(steam) && settings.stores.steam) down.push('Steam');
  if (gp.failed) down.push('GamerPower');
  const unchecked = s.filter.failed && s.games.some((g) => g.rating === 'unknown');
  $('#problem').hidden = !down.length && !unchecked;
  $('#problem').textContent = [down.length && t.problem(t.list(down)), unchecked && t.unchecked].filter(Boolean).join(' ');

  // فتحت صفحتها؟ الأداة ما تشوف مكتبتك، فتسألك.
  const asked = list.filter((g) => s.opened[g.key]).slice(0, 2);
  $('#ask').replaceChildren(...asked.map((g) => el('div', {},
    el('button', { className: 'peek', title: t.expand, ariaLabel: `${t.expand}: ${titleOf(g)}`, on: { click: () => showInList(g) } }, art(g)),
    el('div', {}, el('p', {}, t.didYou[0], el('bdi', { textContent: titleOf(g) }), t.didYou[1]),
      el('p', { className: 'meta', textContent: join(storeText(g), worthText(g)) }),
      el('div', { className: 'answers' },
        el('button', { textContent: t.got, on: { click: () => finish(g, 'claimed') } }),
        el('button', { textContent: t.notYet, on: { click: act(() => mark(g, null)) } }),
        el('button', { textContent: t.nope, on: { click: () => finish(g, 'ignored') } }))))));

  renderList(list);
  if (!list.length && (epic.at || gp.at)) {
    $('#list').append(el('div', { className: 'empty' }, el('h2', { textContent: seen.done.length ? t.emptyTitle : down.length ? t.nothing : t.noneTitle }),
      seen.done.length > 0 && el('p', { textContent: t.emptyDone(t.nGames(seen.done.length)) }),
      el('p', { textContent: settings.notifyNew ? t.emptyOn : t.emptyOff })));
  }

  const hidden = join2([
    seen.addons && t.addons(seen.addons),
    seen.cheap && t.under(t.nGames(seen.cheap), settings.minWorth),
    !list.length && seen.off && t.inOff(t.nGames(seen.off)),
  ]);
  $('#hiddenBy').hidden = !hidden;
  $('#hiddenBy span').textContent = t.hiddenBy(hidden);

  $('#held').hidden = !seen.held.length;
  $('#held summary').textContent = t.heldTitle(seen.held.length);
  $('#held div').replaceChildren(...seen.held.map((g) => el('article', { className: 'row small bare' },
    el('div', {}, el('h3', {}, el('bdi', { textContent: titleOf(g) })), el('p', { className: 'meta', textContent: join(storeText(g), worthText(g)) })),
    el('div', { className: 'do' }, el('button', { className: 'got', textContent: t.showIt, ariaLabel: `${t.showIt}: ${titleOf(g)}`, on: { click: async () => { await showAnyway(g.key); await showInList(g); } } })))));

  $('#done').hidden = !seen.done.length;
  if (!list.length !== wasEmpty) { wasEmpty = !list.length; $('#done').open = wasEmpty; } // تنفتح لحالها لما تفضى القائمة
  $('#done summary').textContent = t.doneTitle(seen.done.length);
  $('#done div').replaceChildren(...seen.done.map((g) => el('article', { className: 'row small' }, art(g),
    el('div', {}, el('h3', {}, el('bdi', { textContent: titleOf(g) })), el('p', { className: 'meta', textContent: join(storeText(g), s.claimed[g.key] ? t.isGot : t.isHidden) })),
    el('div', { className: 'do' }, el('button', { className: 'got', textContent: t.back, ariaLabel: t.putBackLabel(titleOf(g)), on: { click: async () => { await mark(g, null); await showInList(g); } } })))));
  renderUndo();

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

  renderSettings(s, seen);
}

const save = (change) => act(() => saveSettings(change))();
const check = (group, id, label, hint, on) => el('label', { className: 'line' },
  el('span', {}, label, hint && el('small', { textContent: hint })),
  el('input', { type: 'checkbox', id: `${group}-${id}`, checked: on, on: { change: (e) => save((x) => { x[group][id] = e.target.checked; }) } }));

function kept(id, all) {
  const list = Object.entries(all).sort((a, b) => b[1].at - a[1].at);
  $(`#${id}`).hidden = !list.length;
  $(`#${id} ul`).replaceChildren(...list.slice(0, 60).map(([key, x]) => el('li', {}, el('bdi', { textContent: x.title }),
    el('button', { textContent: t.putBack, ariaLabel: t.putBackLabel(x.title), on: { click: act(() => mark({ key }, null)) } }))));
  return list.length;
}

const options = (id, pairs) => $(`#${id}`).replaceChildren(...pairs.map(([value, text]) => el('option', { value: String(value), textContent: text })));

function storeHint({ games, addons }) {
  return join2([games ? t.nGames(games) : t.noGames, addons && t.addons(addons)]);
}

function renderSettings(s, seen) {
  $('#filterNote').textContent = s.full ? t.fullCopy : `${t.filterNote} ${t.duty}`;
  const at = document.activeElement?.id;
  options('lang', Object.entries(LANGS).map(([id, l]) => [id, l.label]));
  options('minWorth', [0, 5, 10, 20].map((n) => [n, n ? t.dollars(n) : t.anyPrice]));
  options('remindHours', Object.entries(t.remind));
  options('everyHours', Object.entries(t.every));
  $('#stores').replaceChildren(...Object.keys(STORES).map((id) => check('stores', id, storeName(id), s.games.length ? storeHint(seen.stores[id]) : null, s.settings.stores[id])));
  $('#roundOpts').replaceChildren(...Object.keys(ROUNDS).map((id) => check('rounds', id, join(t.rounds[id].name, t.rounds[id].every), t.rounds[id].needs, s.settings.rounds[id])));
  for (const id of ['dlc', 'notifyNew']) $(`#${id}`).checked = s.settings[id];
  for (const id of ['lang', 'minWorth', 'remindHours', 'everyHours']) $(`#${id}`).value = String(s.settings[id]);
  const n = kept('claimed', s.claimed);
  $('#claimed p').textContent = n ? join(t.nGames(n), saved(Object.values(s.claimed))) : '';
  kept('ignored', s.ignored);
  if (at && document.activeElement?.id !== at) document.getElementById(at)?.focus({ preventScroll: true });
}

for (const id of ['dlc', 'notifyNew']) $(`#${id}`).addEventListener('change', (e) => save((x) => { x[id] = e.target.checked; }));
for (const id of ['minWorth', 'remindHours', 'everyHours']) $(`#${id}`).addEventListener('change', (e) => save((x) => { x[id] = Number(e.target.value); }));
$('#lang').addEventListener('change', (e) => save((x) => { x.lang = e.target.value; }));

$('#pickLang div').append(...Object.entries(LANGS).map(([id, l]) => el('button', { className: 'go', lang: id, textContent: l.label, on: { click: act(async () => {
  await saveSettings((x) => { x.lang = id; });
  await set({ pickedLang: true });
}) } })));
$('#backToLang').addEventListener('click', act(() => set({ pickedLang: false })));
$('#agree').addEventListener('click', act(() => set({ agreed: Date.now() })));
$('#hiddenBy button').addEventListener('click', () => $('#gear').click());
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
const { epic, gp, luna, steam } = await loadState();
if (Date.now() - Math.min(epic.at, gp.at, luna.at, steam.at) > 3600e3) refresh();
setInterval(() => { if ($('#settings').hidden) render(); }, 30e3);
