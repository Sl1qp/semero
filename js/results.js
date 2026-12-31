import { D, download } from './storage.js';
import { players, ids, names } from './players.js';
import { scores, stats, logEvents, leaderboard, date } from './scoring.js';
import { main, ghost, header, title, caption, ava, icon, img, grid, scoreText, toast } from './ui.js';

export const labels = [
  'Главный неадекват года',
  'Оскар местного значения',
  'Читает мысли',
  'Местная Ванга',
  'Главный подозреваемый',
  'Человек-молния',
  'Душа компании',
];
const desc = [
  'Первое место по очкам',
  'Больше всего разгаданных выступлений',
  'Больше всего угаданных заданий',
  'Больше всего точных прогнозов',
  'Чаще всех выбирали',
  'Самое быстрое угадывание',
  'По решению компании',
];
export function awardsFor(log) {
  const events = logEvents(null, log),
    { best, explain, guess, predict, chosen, fastest } = stats(events);
  return [
    scores('all', log)
      .filter((x) => x.place === 1)
      .map((x) => x.i),
    best(explain),
    best(guess),
    best(predict),
    best(chosen),
    fastest
      ? [...new Set(events.filter((e) => e.guesser != null && e.ms === fastest.ms).map((e) => e.guesser))]
      : [],
    [],
  ];
}
export function finish() {
  D.finished = { date: Date.now(), awards: awardsFor(D) };
  D.c = null;
  D.w = null;
  D.j = null;
  D.current = null;
  D.draft = null;
}
export function places(log) {
  return [...new Set(scores('all', log).map((v) => v.place))].filter((n) => n <= 3).reverse();
}
export function revealPlace(n) {
  const rows = scores().filter((x) => x.place === n);
  return (
    '<div class="celebration">' +
    img('games/cup', 'miniCup') +
    caption('Игрулики') +
    title(n + ' место') +
    '<div class="awardFaces">' +
    rows.map(({ i }) => ava(i, rows.length > 3 ? 83 : 125)).join('') +
    '</div>' +
    title(names(rows.map((x) => x.i))) +
    '<p>' +
    scoreText(rows[0].n) +
    '</p>' +
    main('nextPlace', n === 1 ? 'Итоги вечера' : 'Дальше ' + icon('arrow')) +
    '</div>'
  );
}
export function finalView(log) {
  const { date: when, awards } = log.finished;
  return (
    header('Итоги вечера', log === D ? 'home' : 'history') +
    caption(date(when)) +
    leaderboard(scores('all', log)) +
    title('Номинации') +
    awards
      .map(
        (a, n) =>
          `<div class="award"><div><b>${labels[n]}</b><small>${desc[n]}</small><strong>${names(a) || '—'}</strong></div><div>${a.map((i) => ava(i, 40)).join('')}</div></div>`
      )
      .join('') +
    (log === D ? caption('Выберите душу компании') + grid('soul', awards[6]) : '') +
    '<div id="poster"></div>' +
    main('picture', icon('down') + 'Сохранить картинку') +
    (navigator.share ? ghost('share', icon('up') + 'Поделиться') : '') +
    ghost('history', 'История') +
    (log === D ? ghost('new', 'Начать новый вечер') : '')
  );
}
function load(src) {
  return new Promise((ok, no) => {
    const a = new Image();
    a.onload = () => ok(a);
    a.onerror = no;
    a.src = './assets/' + src + '.webp';
  });
}
export async function makePoster(log) {
  const [cup, ...faces] = await Promise.all(['games/cup', ...ids.map((i) => 'avatars/' + i)].map(load));
  await document.fonts.ready;
  const canvas = document.createElement('canvas'),
    ctx = canvas.getContext('2d');
  canvas.width = 1080;
  const rows = scores('all', log);
  const height = 1550 - (ids.length - rows.length) * 125;
  canvas.height = height;
  const { date: when, awards } = log.finished;
  const white = '#faf9f6',
    gold = '#ffd864',
    lime = '#ccf65c',
    bg = '#121214';
  function box(x, y, w, h, r, c) {
    ctx.fillStyle = c;
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.fill();
  }
  function text(t, x, y, size, color = white, font = 'Onest', max = 900, align = 'left') {
    ctx.fillStyle = color;
    ctx.font = '800 ' + size + 'px ' + font;
    ctx.textAlign = align;
    ctx.fillText(t, x, y, max);
  }
  box(0, 0, 1080, height, 0, bg);
  box(36, 36, 1008, 350, 55, lime);
  text('ИГРУЛИКИ', 82, 203, 86, bg, 'Unbounded', 628);
  text(date(when), 82, 288, 35, bg);
  ctx.drawImage(cup, 740, 65, 283, 286);
  rows.forEach(({ i, n, place }, j) => {
    const y = 415 + j * 125,
      p = players[i];
    box(36, y, 1008, 113, 36, place === 1 ? gold : '#252529');
    const c = place === 1 ? bg : white;
    text(place, 105, y + 74, 46, c, 'Unbounded', 87, 'center');
    box(168, y + 10, 92, 92, 46, p.color);
    ctx.drawImage(faces[i], 175, y + 17, 78, 78);
    const titles = labels.filter((_, k) => awards[k].includes(i));
    text(p.name, 299, y + (titles.length ? 55 : 73), 45, c);
    if (titles.length)
      text(
        titles[0] + (titles.length > 1 ? '  · ещё ' + (titles.length - 1) : ''),
        299,
        y + 90,
        26,
        c,
        'Onest',
        475
      );
    text(n, 990, y + 75, 48, c, 'Unbounded', 189, 'right');
  });
  text('ИТОГИ ВЕЧЕРА', 63, height - 150, 43, gold, 'Unbounded');
  text('Сыграно карточек · ' + logEvents(null, log).length, 63, height - 83, 37);
  for (let i = 0; i < 18; i++) {
    ctx.save();
    ctx.translate(715 + ((i * 79) % 291), height - 220 + ((i * 47) % 155));
    ctx.rotate(i);
    box(0, 0, 12, 30, 4, players[i % 7].color);
    ctx.restore();
  }
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(Error())), 'image/png')
  );
}
export async function sharePoster(blob, share) {
  const name = 'igruliki.png';
  if (share && navigator.share) {
    const file = new File([blob], name, { type: 'image/png' });
    if (navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ files: [file], title: 'Игрулики' });
        return;
      } catch (e) {
        if (e.name === 'AbortError') return;
      }
    }
    toast('Чтобы поделиться, удерживайте картинку.');
  }
  download(blob, name);
}
