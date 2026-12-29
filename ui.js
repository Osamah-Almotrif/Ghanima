import { code, t } from './i18n.js';
import { safeImageUrl, storeName, timeLeft } from './lib.js';

// مربع التركيز يطلع للي يتنقل بالكيبورد بس، وما يضايق اللي يستخدم الماوس.
addEventListener('keydown', (e) => { if (/^(Tab|Arrow)/.test(e.key)) document.documentElement.dataset.keys = ''; }, true); // مو أي زر، لأن اختصار تصوير الشاشة كان يطلّعه
addEventListener('pointerdown', () => { delete document.documentElement.dataset.keys; }, true);

export const $ = (s, root = document) => root.querySelector(s);

// كل النصوص تنحط كنص عادي، ما فيه HTML يجي من برا أبدًا.
export function el(tag, props = {}, ...kids) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k === 'on') for (const [ev, fn] of Object.entries(v)) n.addEventListener(ev, fn);
    else n[k] = v;
  }
  n.append(...kids.filter((x) => x != null && x !== false));
  return n;
}

const day = (x) => new Intl.DateTimeFormat(t.date, { day: 'numeric', month: t.month }).format(x);
const clock = (x) => new Intl.DateTimeFormat(t.date, { hour: 'numeric', minute: '2-digit' }).format(x);
const dayStart = (x) => new Date(x).setHours(0, 0, 0, 0);

export function when(at) {
  const days = Math.round((dayStart(at) - dayStart(Date.now())) / 864e5);
  return `${days === 0 ? t.today : days === 1 ? t.tomorrow : day(at)} ${clock(at)}`;
}
export function endText(g) {
  if (!g.end) return t.noEnd;
  return g.exact ? t.left(timeLeft(g.end - Date.now())) : t.lastDay(day(g.end));
}
export const urgent = (g) => g.exact && g.end - Date.now() < 3 * 3600e3;
export const join = (...parts) => parts.filter(Boolean).join(t.sep);
export const storeText = (g) => join(storeName(g.store), g.via && t.via(g.via), g.dlc && t.dlcTag);

// النصوص الثابتة في الصفحة: data-t للنص، وdata-label للأزرار اللي فيها أيقونة بس.
export function translatePage() {
  const { documentElement: html } = document;
  if (html.lang === code && document.body.classList.contains('ready')) return;
  html.lang = code;
  html.dir = t.dir;
  document.title = t.appName;
  for (const n of document.querySelectorAll('[data-t]')) n.textContent = t[n.dataset.t];
  for (const n of document.querySelectorAll('[data-label]')) n.title = n.ariaLabel = t[n.dataset.label];
  document.body.classList.add('ready');
}

export const ratingText = (g) => t.ratings[g.rating] ?? '';

export function art(g) {
  const box = el('div', { className: 'art' });
  if (g.rating && g.rating !== 'clean') { // ما تطلع صورة إلا للي انفحصت وطلعت نظيفة
    box.append(el('div', { className: 'off' }, el('i'), el('span', { textContent: ratingText(g) })));
    return box;
  }
  const src = safeImageUrl(g.image);
  if (src) box.append(el('img', { src, alt: '', on: { error: (e) => e.target.remove() } }));
  return box;
}

export function fuse(g) {
  if (!g.exact) return null;
  const left = Math.max(2, Math.min(100, (100 * (g.end - Date.now())) / (g.end - g.start)));
  const n = el('div', { className: urgent(g) ? 'fuse last' : 'fuse' }, el('i'), el('span', { textContent: endText(g) }),
    el('span', { className: 'over', textContent: endText(g), ariaHidden: 'true' }));
  n.style.setProperty('--left', `${left}%`);
  return n;
}
