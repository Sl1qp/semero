import { players, ids } from './players.js';
import { exhibit } from '../data/jury.js';
import { caseLimit, juryTimes, revealDelay } from './jury-rules.js';
import {
  ava,
  btn,
  caption,
  chips,
  field,
  ghost,
  grid,
  icon,
  img,
  main,
  plural,
  preview,
  switcher,
} from './ui.js';

const labels = [
  ['Мемы и реалии 2026', 'Отношения и интимный кринж', 'Бытовой пиздец', 'Новогодние преступления'],
  ['Мемные улики 2026', 'Переписки и документы', 'Сомнительные предметы', 'Наша компания'],
];
export function trialOptions(o, counts, roster, local = false) {
  const prefix = local ? 'court:' : 'net:';
  const points = [0, 1, 2, 3, 5].map((n) => [n, n]);
  const size = caseLimit(o, counts, roster.length);
  const deck = (k, n) =>
    field(
      n ? 'Улики' : 'Обвинения',
      '<div class="caseList">' +
        labels[n]
          .map((t, i) => {
            const active = o[k].includes(i),
              left = counts[n][i];
            return btn(
              prefix + 'multi:' + k + ':' + i,
              '<i>' + (active ? icon('check', 17) : '') + '</i><span>' + t + '</span><b>' + left + '</b>',
              active ? 'on' : '',
              !left,
              'aria-pressed="' + active + '"'
            );
          })
          .join('') +
        '</div>'
    );
  const setting = (key, label, values) => field(label, chips(prefix + 'set:' + key, values, o[key]));
  return (
    '<section class="courtIntro"><div><b>Суд присяжных</b><span>18+ · От 2 до 7 игроков</span></div>' +
    img('games/jury') +
    '</section>' +
    '<p class="courtRules">Объясни вслух, как у тебя оказалась улика и почему ты ни в чём не виноват. Остальные тайно голосуют. Каждый побывает на скамье подсудимых раз за круг.</p>' +
    '<details><summary>Вердикт и очки · ' +
    o.acquitPoints +
    ' / ' +
    o.juryPoints +
    '</summary><p>Для обвинения нужно больше половины голосов. При равенстве суд оправдывает. Начисления видны всем после вердикта.</p>' +
    setting('acquitPoints', 'Подсудимому за оправдание', points) +
    setting('juryPoints', 'За голос «Обвинить», если вина доказана', points) +
    '<p>Поставь оба значения на 0, чтобы вести счёт вручную.</p></details>' +
    (local ? field('Кто играет?', grid('court:person', roster)) : '') +
    setting(
      'time',
      'Время на защиту',
      juryTimes.map((n) => [n, n ? n + ' с' : 'Без лимита'])
    ) +
    '<div class="group">' +
    switcher(prefix + 'toggle:surprise', 'Отягчающее обстоятельство', o.surprise, 'spark') +
    (o.surprise
      ? '<p class="caseNote">Через 30 секунд суд вскроет ещё одну карточку. Вплети её в свою защиту!</p>'
      : '') +
    '</div>' +
    setting('circles', 'Сколько кругов?', [
      [1, 1],
      [2, 2],
      [3, 3],
    ]) +
    switcher(prefix + 'toggle:shuffle', 'Случайный порядок', o.shuffle, 'shuffle') +
    deck('cats', 0) +
    deck('evidence', 1) +
    '<p>Обвинение и улика выпадают независимо. Цифры показывают, сколько карточек осталось.</p>' +
    (size && size < roster.length * o.circles
      ? '<p>На все круги не хватает карточек. Добавь категории или сократи число кругов.</p>'
      : '') +
    (counts.some((list) => list.some((n) => !n)) ? ghost(prefix + 'refill', 'Вернуть карточки суда') : '') +
    '<div class="sticky">' +
    main(
      prefix + 'start',
      roster.length < 2
        ? 'Нужны хотя бы два игрока'
        : !size
          ? 'Выбери обвинения и улики'
          : 'Начать суд · ' + size + ' ' + plural(size, 'дело', 'дела', 'дел'),
      !size || roster.length < 2
    ) +
    '</div>'
  );
}
export function trialHistory(e) {
  const ruling = e.skip ? 'Дело пропущено' : e.guilty ? 'Вина доказана' : 'Оправдание';
  return players[e.defendant].name + ' · ' + ruling;
}
const file = (label, text, cl, symbol) =>
  '<section class="casePaper ' +
  cl +
  '"><span>' +
  icon(symbol, 18) +
  label +
  '</span><b>' +
  text +
  '</b></section>';
export function trialView(g, roster, me, host, local = false, unlocked = false) {
  const own = me === g.defendant,
    control = local || host || own;
  const prefix = local ? 'court:' : 'net:';
  const count = roster.length - 1,
    person = players[g.defendant];
  let html =
    '<div class="caseHeading"><b>Дело № ' +
    g.turn +
    ' из ' +
    g.limit +
    '</b>' +
    '<span>' +
    (local ? 'Один телефон' : me < 0 ? 'Суд присяжных' : own ? 'Ты на защите' : 'Ты в жюри') +
    '</span></div>';
  if (g.phase === 'jury' && local && !unlocked)
    return (
      html +
      '<div class="pass">' +
      ava(me, 138) +
      '<h2>Передайте телефон<br><em>' +
      players[me].to +
      '</em></h2><p>Присяжный ' +
      (g.count + 1) +
      ' из ' +
      count +
      ' · Голосуй тайно</p></div>' +
      main('court:unlock', icon('lock') + 'Мой голос')
    );
  html +=
    '<div class="casePerson">' +
    ava(g.defendant, 52) +
    '<div><small>На скамье подсудимых</small><h2>' +
    person.name +
    '</h2></div>' +
    (g.phase === 'plea' ? '<strong id="caseClock"></strong>' : img('games/jury')) +
    '</div>';
  const papers =
    '<div class="casePapers">' +
    file('Обвинение', exhibit(g.card), 'charge', 'cards') +
    file('Улика', exhibit(g.clue), 'clue', 'eye') +
    (g.twist ? file('Отягчающее обстоятельство', exhibit(g.twist), 'twist', 'spark') : '') +
    '</div>';
  if (g.phase === 'result') {
    const tie = !g.skip && g.convict * 2 === count;
    return (
      html +
      '<section class="ruling ' +
      (g.skip ? 'skipped' : g.guilty ? 'guilty' : '') +
      '">' +
      '<b>' +
      (g.skip ? 'Дело пропущено' : g.guilty ? 'Вина доказана' : 'Оправдать!') +
      '</b>' +
      (g.skip
        ? ''
        : '<div>Оправдать <strong>' +
          (count - g.convict) +
          '</strong> · Обвинить <strong>' +
          g.convict +
          '</strong></div>' +
          (tie ? '<small>Голоса поровну. Сомнения в пользу защиты.</small>' : '')) +
      '</section>' +
      preview(g.delta) +
      '<details><summary>Материалы дела</summary>' +
      papers +
      '</details>' +
      (host || local
        ? main(prefix + 'next', g.last ? (local ? 'Итоги суда' : 'В комнату') : 'Следующее дело')
        : me < 0
          ? ''
          : caption('Ждём ведущего'))
    );
  }
  if (g.phase === 'brief')
    return (
      html +
      papers +
      '<p class="center">' +
      (own || local
        ? 'Придумай оправдание и объясни улику.'
        : 'Слушайте защиту. Затем присяжные проголосуют.') +
      (g.time ? ' На защиту ' + g.time + ' секунд.' : '') +
      '</p>' +
      (control ? main(prefix + 'plead', icon('play') + 'Начать защиту') : caption('Ждём начала защиты'))
    );
  if (g.phase === 'plea')
    return (
      html + papers + (control ? main(prefix + 'deliberate', 'Завершить защиту') : caption('Слово защите'))
    );
  const progress =
    '<div class="netProgress"><b>' +
    (g.voted ? 'Голос принят' : 'Голоса присяжных') +
    ' · ' +
    g.count +
    ' из ' +
    count +
    '</b><div>' +
    ids
      .slice(0, count)
      .map((i) => '<i class="' + (i < g.count ? 'on' : '') + '"></i>')
      .join('') +
    '</div></div>';
  return (
    html +
    (!local && (me < 0 || own || g.voted)
      ? progress + papers
      : '<h2 class="center">Защита убедила?</h2><div class="pair courtBallot">' +
        main(prefix + 'verdict:0', 'Оправдать') +
        main(prefix + 'verdict:1', 'Обвинить') +
        '</div>' +
        progress +
        '<details><summary>Материалы дела</summary>' +
        papers +
        '</details>')
  );
}
// The server supplies a fresh projection at both time boundaries, even without a new revision.
export function trialClock(g, now) {
  if (g.phase !== 'plea') return false;
  const ms = Math.max(0, now - g.started);
  const sec = g.time ? Math.max(0, g.time - Math.floor(ms / 1000)) : Math.floor(ms / 1000);
  const el = document.getElementById('caseClock');
  if (el) {
    el.textContent = Math.floor(sec / 60) + ':' + String(sec % 60).padStart(2, '0');
    el.classList.toggle('urgent', !!g.time && sec <= 10);
  }
  return (g.surprise && !g.twist && ms >= revealDelay) || (g.time && !sec);
}
