import { charges } from '../data/jury.js';
import { players, ids, names, zero, uid, gameName } from './players.js';
import { D, append } from './storage.js';
import {
  img,
  ava,
  btn,
  main,
  ghost,
  header,
  caption,
  title,
  signed,
  icon,
  ib,
  actionRow,
  chips,
  preview,
  scoreText,
} from './ui.js';
import { what } from '../data/crocodile-what.js';
import { questions } from '../data/who-questions.js';

export function scores(filter = 'all', log = D) {
  const round = filter === 'current' ? log[log.current]?.id : filter;
  const events = log.events.filter(
    (e) => !e.void && !e.reset && (filter === 'all' || e.g === filter || e.round === round)
  );
  let sum = zero(),
    before = zero();
  for (const e of events) {
    if (e.delta.some(Boolean)) before = [...sum];
    sum = sum.map((v, i) => v + e.delta[i]);
  }
  const roster = log.participants ?? ids;
  const position = (arr, i) => 1 + roster.filter((j) => arr[j] > arr[i]).length;
  return roster
    .map((i) => ({
      i,
      n: sum[i],
      before: before[i],
      place: position(sum, i),
      change: position(before, i) - position(sum, i),
    }))
    .sort((a, b) => b.n - a.n);
}
export const total = (i) => scores().find((v) => v.i === i).n;
export const logEvents = (round, log = D) =>
  log.events.filter((e) => !e.void && !e.reset && e.card && (!round || e.round === round));
export function stats(events) {
  const explain = zero(),
    guess = zero(),
    predict = zero(),
    chosen = zero(),
    participation = zero();
  let fastest, consensus;
  for (const e of events) {
    if (e.g === 'c') {
      participation[e.actor]++;
      if (e.guesser != null) {
        explain[e.actor]++;
        guess[e.guesser]++;
        if (!fastest || e.ms < fastest.ms) fastest = e;
      }
    } else if (e.g === 'w' && !e.skip) {
      for (const i of e.selected) chosen[i]++;
      for (const i of e.correct) predict[i]++;
      if (
        e.tally &&
        Math.max(...e.tally) > 0 &&
        (!consensus || Math.max(...e.tally) > Math.max(...consensus.tally))
      )
        consensus = e;
    }
  }
  const best = (a) => ids.filter((i) => a[i] > 0 && a[i] === Math.max(...a));
  return { explain, guess, predict, chosen, participation, fastest, consensus, best };
}
export function leaderboard(rows, full = false, compare = false) {
  return (
    '<div class="board">' +
    rows
      .map(
        ({ i, n, before, place, change }) =>
          `<${full ? 'button data-a="profile:' + i + '"' : 'div'} class="rankRow" data-pos="${i}"><strong>${place}</strong>${ava(i, 42)}<b>${players[i].name}</b>${full ? `<small class="${change < 0 ? 'negative' : ''}">${change ? (change > 0 ? '↑ ' : '↓ ') + Math.abs(change) : '–'}</small>` : ''}<strong data-from="${before}">${n}</strong>${compare ? `<span>${total(i)}</span>` : ''}</${full ? 'button' : 'div'}>`
      )
      .join('') +
    '</div>'
  );
}
export function summary(g, s) {
  const c = g === 'c',
    events = logEvents(s.id),
    { explain, guess, chosen, predict, best, fastest, consensus } = stats(events);
  const facts = c
    ? [
        ['Лучше всех объясняет', names(best(explain))],
        ['Чаще всех угадывает', names(best(guess))],
        [
          'Быстрее всех',
          fastest ? players[fastest.guesser].name + ' · ' + (fastest.ms / 1000).toFixed(1) + ' с' : '',
        ],
      ]
    : [
        ['Чаще всех выбирали', names(best(chosen))],
        ['Лучшие прогнозы', names(best(predict))],
        [
          'Самый единогласный вопрос',
          consensus
            ? questions.find((q) => q.id === consensus.card).text +
              ' (' +
              Math.max(...consensus.tally) +
              ' из 7)'
            : '',
        ],
      ];
  const amount = c ? s.played.length : s.deck.length;
  const next = c
    ? s.opt.circles === 0 || s.circle < s.opt.circles
      ? 'Следующий круг · ' + (s.circle + 1) + ' / ' + (s.opt.circles || '∞')
      : 'Ещё круг'
    : 'Продолжить';
  return (
    header('Итоги раунда', 'home', ib('rank', 'rank', 'Рейтинг')) +
    `<div class="center">${img('games/cup', 'miniCup')}${title(c ? 'Круг ' + s.circle + ' завершён' : 'Раунд завершён')}<p>${c ? 'Заданий сыграно' : 'Вопросов пройдено'} · ${amount}</p></div>
 <div class="tableHead"><span>Игроки</span>Раунд <span>Вечер</span></div>` +
    leaderboard(scores(s.id), false, true) +
    facts
      .filter((v) => v[1])
      .map(([t, v]) => `<div class="fact"><small>${t}</small><b>${v}</b></div>`)
      .join('') +
    ghost('manual:' + g, 'Бонусные очки') +
    main('more', next) +
    ghost(c ? 'rounds' : 'cats', c ? 'Другой раунд' : 'Другая категория') +
    ghost(c ? 'cats' : 'rounds', 'Сменить игру') +
    ghost('home', 'В главное меню')
  );
}
export const undoable = (e) => e && !e.void && !e.reset && e.delta.some(Boolean) && !e.notice;
export function ranking(tab) {
  const rows = scores(tab);
  return (
    header('Рейтинг', 'home', ib('history', 'history', 'История')) +
    chips(
      'tab',
      [
        ['all', 'Общий'],
        ['c', 'Крокодил'],
        ['w', 'Кто из нас?'],
        ['j', 'Суд присяжных'],
        ['current', 'Текущий раунд', !D[D.current]],
      ],
      tab
    ) +
    '<div class="podium">' +
    [1, 0, 2]
      .map((j) => {
        const { i, n, before, place, change } = rows[j];
        return `<button data-a="profile:${i}" data-pos="${i}" class="pod p${j}">${j === 0 ? icon('crown', 47) : ''}${ava(i, j ? 73 : 94, 'winner')}<b>${players[i].name}</b>
    <strong data-from="${before}">${n}</strong><div>${place}<small class="${change < 0 ? 'negative' : ''}">${change ? (change > 0 ? '↑' : '↓') + Math.abs(change) : ''}</small></div></button>`;
      })
      .join('') +
    '</div>' +
    leaderboard(rows.slice(3), true) +
    (D.finished
      ? main('final', 'Итоги вечера')
      : main('manual:' + tab, icon('plus') + 'Начислить очки') +
        ghost('correct:' + tab, 'Скорректировать счёт') +
        ghost('last', 'Отменить последнее начисление', !D.events.some(undoable))) +
    actionRow('history', 'История', 'history') +
    (!D.finished ? ghost('finish', 'Завершить вечер') : '')
  );
}
export function makeDraft(origin, g, delta = zero(), adjust = false) {
  if (g === 'current') g = D.current;
  if (g === 'all') g = 'm';
  D.draft = {
    origin,
    g,
    id: uid(),
    round: D[g]?.id || null,
    delta: [...delta],
    adjust,
    focus: Math.max(0, delta.findIndex(Boolean)),
  };
}
export function editor() {
  const { focus, delta, g, adjust } = D.draft;
  return (
    header(adjust ? 'Корректировка' : 'Распределение', 'cancelDraft', ib('leaveDraft', 'close', 'Отложить')) +
    title('Кому начислить очки?') +
    caption(g === 'm' ? 'Общий счёт' : gameName(g)) +
    '<div class="editList">' +
    players
      .map(
        ({ id: i, name }) =>
          `<div class="editRow ${i === focus ? 'focus' : ''}">${btn('focus:' + i, ava(i, 38) + name)}${ib('dec:' + i, 'minus', 'Убавить для ' + name)}<strong class="${delta[i] < 0 ? 'negative' : ''}">${signed(delta[i])}</strong>${ib('inc:' + i, 'plus', 'Добавить для ' + name)}</div>`
      )
      .join('') +
    '</div>' +
    caption('Быстрый выбор · ' + players[focus].name) +
    '<div class="chips">' +
    [1, 2, 3, 5, -1].map((n) => btn('add:' + n, signed(n))).join('') +
    '</div>' +
    main('apply', 'Подтвердить') +
    '<div class="pair">' +
    ghost('cancelDraft', 'Отменить') +
    ghost('clearDraft', 'Сбросить выбор') +
    '</div>'
  );
}
export function manualEntry() {
  const { g, round, delta, id, adjust } = D.draft;
  append({ g, round, delta, id, label: adjust ? 'Ручная корректировка' : 'Бонусные очки' });
}
export const date = (t) =>
  new Date(t).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' });
export function journal(log = D) {
  const old = log !== D;
  return (
    header(old ? 'Архив вечера' : 'История', old ? 'history' : 'home', ib('rank', 'rank', 'Рейтинг')) +
    (log.finished
      ? main(old ? 'archiveResult:' + D.archive.indexOf(log) : 'final', 'Итоги · ' + date(log.finished.date))
      : '') +
    (!old && D.archive.length
      ? '<details><summary>Прошлые вечера · ' +
        D.archive.length +
        '</summary>' +
        D.archive.map((v, i) => actionRow('archive:' + i, date(v.finished.date), 'history')).join('') +
        '</details>'
      : '') +
    (!log.events.length
      ? `<div class="center empty">${img('categories/c1', 'miniCup')}${title('Всё ещё впереди')}<p>Здесь появятся ходы, голоса и начисления.</p></div>`
      : '') +
    [...log.events]
      .reverse()
      .map((e) => {
        const card = e.card && (e.g === 'w' ? questions : e.g === 'j' ? charges : what).find((v) => v.id === e.card);
        return `<article class="event ${e.void || e.reset ? 'muted' : ''}"><small>${new Date(e.date).toLocaleString('ru-RU', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })} · ${gameName(e.g)}</small><h3>${e.label}</h3>
 ${card ? '<p>' + card.text + '</p>' : ''}${e.info ? '<p>' + e.info + '</p>' : ''}
 ${e.notice ? '' : preview(e.delta)}${e.void ? '<small>Отменено</small>' : e.reset ? '<small>Счёт сброшен</small>' : !old && !D.finished && undoable(e) ? btn('undo:' + e.id, icon('undo', 17) + ' Отменить', 'textBtn') : ''}</article>`;
      })
      .join('')
  );
}
export function profile(i) {
  const p = players[i],
    events = logEvents(),
    { explain, guess, chosen, predict, participation } = stats(events);
  const earned = (g) => scores(g).find((row) => row.i === i);
  const fastest = events.filter((e) => e.guesser === i).sort((a, b) => a.ms - b.ms)[0];
  const personal = [...D.events].reverse().filter((e) => e.delta[i] !== 0);
  const rounds = new Set(events.map((e) => e.round)).size;
  const values = [
    ['Крокодил', scoreText(earned('c').n)],
    ['Кто из нас?', scoreText(earned('w').n)],
    ['Суд присяжных', scoreText(earned('j').n)],
    ['Успешные объяснения', explain[i] + ' из ' + participation[i]],
    ['Угаданные задания', guess[i]],
    ['Самый быстрый ответ', fastest ? (fastest.ms / 1000).toFixed(1) + ' с' : '—'],
    ['Верные прогнозы', predict[i]],
    ['Выбор компании', chosen[i]],
    ['Раундов за вечер', rounds],
  ];
  return (
    header('Статистика', 'toRanking') +
    '<div class="center profile">' +
    ava(i, 104) +
    title(p.name) +
    caption(earned('all').place + ' место · ' + scoreText(total(i))) +
    '</div>' +
    '<div class="group">' +
    values.map(([k, v]) => '<div class="stat"><span>' + k + '</span><b>' + v + '</b></div>').join('') +
    '</div>' +
    (personal.length
      ? title('Начисления') +
        personal
          .map(
            (e) =>
              `<div class="event"><small>${date(e.date)} · ${gameName(e.g)}</small><b>${e.label} · ${signed(e.delta[i])}</b>${e.void || e.reset ? '<small>Отменено или сброшено</small>' : ''}</div>`
          )
          .join('')
      : '') +
    ghost('toRanking', 'Вернуться к рейтингу')
  );
}
