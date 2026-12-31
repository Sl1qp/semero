import { players, ids } from './players.js';
import { D } from './storage.js';
const paths = {
  settings:
    '<path d="m9.2 4 .6-2h4.4l.6 2 2.4 1.4 2.1-.4 2.1 3.8-1.6 1.6v3.2l1.6 1.6-2.1 3.8-2.1-.4-2.4 1.4-.6 2H9.8l-.6-2-2.4-1.4-2.1.4-2.1-3.8 1.6-1.6v-3.2L2.6 8.8 4.7 5l2.1.4Z"/><circle cx="12" cy="12" r="3.5"/>',
  arrow: '<path d="M3 12h17m-7-7 7 7-7 7"/>',
  back: '<path d="m14 5-7 7 7 7"/>',
  next: '<path d="m10 5 7 7-7 7"/>',
  close: '<path d="M6 6l12 12M6 18 18 6"/>',
  cards:
    '<rect x="10" y="5" width="11" height="16" rx="2.2" transform="rotate(12 15 13)"/><path d="m6 18-2-1L1.7 5.5a2 2 0 0 1 1.5-2.3L11 2l1 .5"/>',
  grid: '<rect x="3" y="3" width="7" height="7" rx="1.6"/><rect x="14" y="3" width="7" height="7" rx="1.6"/><rect x="3" y="14" width="7" height="7" rx="1.6"/><rect x="14" y="14" width="7" height="7" rx="1.6"/>',
  games:
    '<path d="M7.5 5h9c2.8 0 4 2.2 4.5 4.6l1.2 6.7a2.8 2.8 0 0 1-4.9 2.3L15 16h-6l-2.3 2.6a2.8 2.8 0 0 1-4.9-2.3L3 9.6C3.5 7.2 4.7 5 7.5 5Z"/><path d="M5.8 10.8h4m-2-2v4m7.2-1h.05m2.5-2.5h.05"/>',
  rank: '<path d="M6.5 3h11v5c0 4-2.3 7-5.5 7s-5.5-3-5.5-7ZM6 5H2.5c0 5 1.5 7 5 7M18 5h3.5c0 5-1.5 7-5 7M12 15v4m-4 2h8"/>',
  history: '<path d="M3 5v5h5m-5 0a9 9 0 1 1 .5 6M12 7v5l3 2"/>',
  check: '<path d="m5 12 4 4L19 6"/>',
  plus: '<path d="M5 12h14M12 5v14"/>',
  minus: '<path d="M5 12h14"/>',
  shuffle: '<path d="M3 6h2c6 0 8 12 14 12h2m-3 3 3-3-3-3m0-12 3 3-3 3M3 18h2c2 0 3-1 5-3m4-6q2-3 5-3h2"/>',
  eye: '<path d="M2 12Q12 -3 22 12 12 27 2 12Z"/><circle cx="12" cy="12" r="3"/>',
  pause: '<path stroke-width="4" d="M8 5v14m8-14v14"/>',
  play: '<path fill="currentColor" d="M6 4v16l13-8Z"/>',
  pen: '<path d="m4 15 12-12q1-1 2 0l3 3q1 1 0 2L9 20l-6 1Zm10-9 4 4"/>',
  undo: '<path d="M3 4v7h7M3 11c5-10 18-7 18 4q0 3-2 5"/>',
  sound: '<path d="M3 9h4l5-5v16l-5-5H3ZM16 8q4 4 0 8m3-11q6 7 0 14"/>',
  clock: '<circle cx="12" cy="13" r="8"/><path d="M10 2h4m-2 6v5l3 2"/>',
  spark: '<path d="M10 3Q10 13 2 13q8 0 8 9 0-9 8-9-8 0-8-10ZM19 2v6m-3-3h6"/>',
  down: '<path d="M12 2v13m-5-5 5 5 5-5M4 16v5h16v-5"/>',
  up: '<path d="M12 15V2m-5 5 5-5 5 5M4 13v8h16v-8"/>',
  crown:
    '<path fill="#ffd864" stroke="#18181a" d="m2 6 6 4 4-8 4 8 6-4-3 14H5Z"/><path stroke="#18181a" d="M6 16h12"/>',
  lock: '<rect x="5" y="10" width="14" height="11" rx="3"/><path d="M8 10V7a4 4 0 0 1 8 0v3m-4 5v2"/>',
};
export const icon = (k, s = 22) =>
  `<svg aria-hidden="true" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">${paths[k] || ''}</svg>`;
export const img = (path, cl = '') =>
  `<img class="${cl}" draggable="false" alt="" src="./assets/${path}.webp">`;
export const ava = (i, size = 46, cls = '') =>
  `<span class="avatar ${cls}" style="--pc:${players[i].color};--size:${size}px">${img('avatars/' + i)}</span>`;
export const btn = (act, content, cl = '', disabled = false, extra = '') =>
  `<button type="button" class="${cl}" data-a="${act}" ${disabled ? 'disabled' : ''} ${extra}>${content}</button>`;
export const ib = (act, key, label, cl = '') =>
  btn(act, icon(key), 'ib ' + cl, false, `aria-label="${label}"`);
export const main = (act, label, off = false) => btn(act, label, 'primary', off);
export const ghost = (act, label, off = false) => btn(act, label, 'ghost', off);
export const header = (name, back = 'home', r = ib('home', 'close', 'В главное меню')) =>
  `<header class="sub">${ib(back, 'back', 'Назад')}<h1>${name}</h1>${r}</header>`;
export const caption = (t) => `<div class="caption">${t}</div>`;
export const title = (t) => `<h2>${t}</h2>`;
export const signed = (v) => (v > 0 ? '+' + v : String(v).replace('-', '−'));
export const plural = (n, one, few, many) =>
  n % 100 >= 11 && n % 100 <= 14 ? many : n % 10 === 1 ? one : n % 10 >= 2 && n % 10 <= 4 ? few : many;
export const scoreText = (n) => n + ' ' + plural(Math.abs(n), 'очко', 'очка', 'очков');
export function grid(action, selected = [], disabled = [], plus = 0, roster = ids) {
  return (
    '<div class="people">' +
    players
      .filter(({ id }) => roster.includes(id))
      .map(({ id, name }) => {
        const yes = selected.includes(id);
        return btn(
          action + ':' + id,
          ava(id, 70) + (yes ? `<b>${plus ? signed(plus) : icon('check', 16)}</b>` : '') + name,
          'person ' + (yes ? 'on' : ''),
          disabled.includes(id),
          `aria-pressed="${yes}"`
        );
      })
      .join('') +
    '</div>'
  );
}
export const chips = (action, items, value) =>
  `<div class="chips">${items.map(([v, label, off]) => btn(action + ':' + v, label, value === v ? 'on' : '', off)).join('')}</div>`;
export const field = (label, content) => `<section class="field"><h3>${label}</h3>${content}</section>`;
export const switcher = (action, label, on, iconName = '') =>
  btn(
    action,
    `<span>${iconName ? icon(iconName) : ''}${label}</span><i class="switch"></i>`,
    'switcher ' + (on ? 'on' : ''),
    false,
    'role="switch" aria-checked="' + on + '"'
  );
export const preview = (delta) =>
  `<div class="payout">${delta.map((v, i) => (!v ? '' : `<span>${ava(i, 28)}${players[i].name} <b class="${v < 0 ? 'negative' : ''}">${signed(v)}</b></span>`)).join('') || 'Без начислений'}</div>`;
export const pass = (i, label) =>
  `<div class="pass">${ava(i, 156, 'active')}${title('Передайте телефон<br><em>' + players[i].to + '</em>')}<p>${icon('lock', 17)} Остальным не подглядывать!</p></div>${main('reveal', label)}`;
export const actionRow = (act, label, ic = '') =>
  btn(act, `<span>${ic ? icon(ic) : ''}${label}</span>${icon('next', 19)}`, 'actionRow');
export const $ = (q) => document.querySelector(q);
let toastTimeout;
export function toast(msg) {
  clearTimeout(toastTimeout);
  $('#toast').textContent = msg;
  $('#toast').className = 'show';
  toastTimeout = setTimeout(() => ($('#toast').className = ''), 2600);
}
export function celebrate() {
  if (!D.prefs.motion || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const box = document.createElement('div');
  box.className = 'confetti';
  box.innerHTML = Array.from(
    { length: 48 },
    (_, i) =>
      `<i style="left:${Math.random() * 100}%;background:${players[i % 7].color};animation-delay:${Math.random() * 450}ms;animation-duration:${900 + Math.random() * 1100}ms"></i>`
  ).join('');
  document.body.append(box);
  setTimeout(() => box.remove(), 2700);
}
