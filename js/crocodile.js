import { rounds, what } from '../data/crocodile-what.js';
import { how, modes, methods } from '../data/crocodile-how.js';
import { players, ids, uid, pick, zero, shuffle, toggle } from './players.js';
import { D, begin, append } from './storage.js';
import {
  main,
  btn,
  ghost,
  field,
  header,
  title,
  caption,
  grid,
  pass,
  img,
  icon,
  ava,
  chips,
  switcher,
  preview,
} from './ui.js';
import { total, summary } from './scoring.js';
import { timerHTML } from './timer.js';

export const pool = (cat) => what.filter((v) => (v.cat === cat || cat === 5) && !D.used.includes(v.id));
export const cardFor = (c) => what.find((x) => x.id === c.what);
export const methodFor = (c) => how.find((x) => x.id === c.how);
export const times = [30, 45, 60, 90, 120, 0].map((v) => [v, v ? v + ' с' : '∞']);
const numbers = (arr) => arr.map((n) => [n, n < 0 ? '∞' : n]);
export function roundList() {
  return (
    header('Крокодил') +
    title('Выберите раунд') +
    (D.c
      ? D.c.phase === 'end'
        ? ghost('resume:c', 'Итоги · ' + rounds[D.c.cat])
        : main('resume:c', 'Продолжить игру · ' + rounds[D.c.cat])
      : '') +
    '<div class="tileGrid">' +
    rounds
      .map((t, i) => {
        const n = pool(i).length,
          all = what.filter((x) => i === 5 || x.cat === i).length;
        const level = [1, 2, 3, 4, 3, 0][i];
        return btn(
          'round:' + i,
          `${img('categories/c' + i)}<div><div class="difficulty">${i !== 5 ? '<span>Раунд ' + (i + 1) + '</span>' + [1, 2, 3, 4].map((v) => '<i class="' + (v <= level ? 'filled' : '') + '"></i>').join('') : icon('shuffle', 18) + ' Любая сложность'}</div>
   <b>${t}</b><small>Осталось ${n} из ${all}</small><div class="bar"><i style="width:${100 - (100 * n) / all}%"></i></div></div>${icon('next')}`,
          'tile t' + i
        );
      })
      .join('') +
    '</div>' +
    ghost('resetCards:c', 'Сбросить использованные задания')
  );
}
export function selectMode(n) {
  const p = D.prefs;
  if (n === 8) p.modes = [0, 1, 2, 3, 4, 5];
  else if (n >= 6 || p.modes.some((x) => x >= 6) || p.modes.length === 6) p.modes = [n];
  else {
    const arr = toggle(p.modes, n);
    p.modes = arr.length ? arr : [n];
  }
}
export function cOptions(cat) {
  const p = D.prefs;
  return (
    header('Настройки раунда', 'rounds') +
    title(rounds[cat]) +
    field(
      'Как объяснять?',
      '<div class="modeList">' +
        [0, 1, 2, 3, 4, 5, 6, 7]
          .map((n) => {
            const art = [
              'cheeks',
              'one',
              'acting',
              'interactive',
              'pencil',
              'gestures',
              'switch',
              'together',
            ][n];
            return btn(
              'mode:' + n,
              img('methods/' + art) + modes[n] + '<i>' + icon('check', 16) + '</i>',
              p.modes.includes(n) ? 'on' : ''
            );
          })
          .join('') +
        '</div>' +
        btn('mode:8', 'Выбрать все типы', 'textBtn')
    ) +
    field('Время на объяснение', chips('pref:time', times, p.time)) +
    field(
      'Количество кругов',
      chips(
        'pref:circles',
        [
          [1, 1],
          [2, 2],
          [3, 3],
          [0, '∞'],
        ],
        p.circles
      )
    ) +
    field(
      'Порядок участников',
      chips(
        'pref:order',
        [
          [0, 'Случайный'],
          [1, 'По списку'],
          [2, 'Вручную'],
        ],
        p.order
      )
    ) +
    field('Замен за ход', chips('pref:changes', numbers([0, 1, 2, -1]), p.changes)) +
    switcher('switch:speed', 'Бонус за первые 20 секунд', p.speed, 'clock') +
    '<div class="sticky">' +
    main('startC', 'Начать раунд ' + icon('arrow')) +
    '</div>'
  );
}
export function startC(cat, previous) {
  const opt = previous ? previous.opt : { ...D.prefs },
    circle = previous ? previous.circle + 1 : 1;
  if (opt.circles && circle > opt.circles) opt.circles = circle;
  D.c = {
    id: begin('c', rounds[cat] + ' · Круг ' + circle),
    cat,
    opt,
    circle,
    played: [],
    order: opt.order === 0 ? shuffle(ids) : [...ids],
    recent: previous?.recent || [],
  };
  nextTurn();
}
function nextTurn() {
  const c = D.c;
  Object.assign(c, {
    phase: c.opt.order === 2 ? 'choose' : 'pass',
    op: uid(),
    actor: c.opt.order === 2 ? null : c.order[c.played.length],
    what: null,
    how: null,
    guesser: null,
    swaps: c.opt.changes,
    strokes: [],
    ms: 0,
    running: null,
  });
}
function drawMethod(c) {
  const set = methods(c.opt.modes);
  if (!set.length) return null;
  let choices = set.filter((m) => !c.recent.includes(m.id));
  if (!choices.length) {
    c.recent = [];
    choices = set.filter((m) => m.id !== c.how);
  }
  const id = pick(choices.length ? choices : set).id;
  c.recent.push(id);
  return id;
}
export function deal(which = 'both') {
  const c = D.c;
  if (which !== 'both' && c.swaps === 0) return;
  if (which !== 'how') {
    const card = pick(pool(c.cat));
    if (!card) return;
    D.used.push(card.id);
    c.what = card.id;
    const r = D.rounds.find((r) => r.id === c.id);
    (r.drawn ??= []).push(card.id);
  }
  if (which !== 'what') c.how = drawMethod(c);
  if (which !== 'both' && c.swaps > 0) c.swaps--;
  c.phase = 'card';
}
export function secret(c) {
  const a = cardFor(c),
    b = methodFor(c);
  return `<div class="stack"><div class="task">${caption('Что объяснить')}${img(a.art)}<h2 class="${a.text.length > 49 ? 'long' : ''}">${a.text}</h2></div>
 <div class="how">${img(b?.art || 'methods/together')}<div>${caption('Как объяснить')}<b>${b?.text || 'Без дополнительных ограничений'}</b></div></div></div>`;
}
export function suggestedC() {
  const c = D.c,
    d = zero();
  if (c.guesser !== null) {
    d[c.actor] = c.opt.explain + (c.ms <= 20000 && c.opt.speed ? c.opt.bonus : 0);
    d[c.guesser] = c.opt.guess;
  }
  return d;
}
export function finishTurn(delta = suggestedC()) {
  const c = D.c,
    { actor, guesser, ms } = c;
  const name = players[actor].name,
    who = guesser !== null ? players[guesser].name : '';
  const info = who
    ? name +
      ' ' +
      ([1, 2].includes(actor) ? 'объяснила' : 'объяснил') +
      ' · ' +
      who +
      ' ' +
      ([1, 2].includes(guesser) ? 'угадала' : 'угадал') +
      ' за ' +
      (ms / 1000).toFixed(1) +
      ' с'
    : name + ' · Никто не угадал';
  if (
    !append({
      id: c.op,
      g: 'c',
      round: c.id,
      label: rounds[c.cat] + ' · Круг ' + c.circle,
      info,
      actor,
      guesser,
      ms,
      card: c.what,
      method: c.how,
      delta,
    })
  )
    return;
  c.played.push(actor);
  c.strokes = [];
  if (c.played.length === 7) c.phase = 'end';
  else nextTurn();
}
export function crocView(locked) {
  const c = D.c,
    p = players[c.actor];
  if (c.phase === 'end') return summary('c', c);
  const top =
    header('Крокодил', 'rounds') +
    `<div class="meta"><span>Круг ${c.circle}${c.opt.circles === 1 ? '' : ' / ' + (c.opt.circles || '∞')} · Ход ${c.played.length + 1}/7</span>${p ? '<b>' + ava(p.id, 27) + p.name + ' · ' + total(p.id) + '</b>' : ''}</div>` +
    caption(rounds[c.cat]);
  const bonus = c.played.length && !c.what ? btn('manual:c', 'Бонусные очки', 'textBtn') : '';
  if (!c.what && !pool(c.cat).length)
    return (
      top +
      title('Задания закончились') +
      '<p>Перемешайте колоду, чтобы завершить круг.</p>' +
      main('refill', 'Вернуть задания раунда') +
      bonus
    );
  if (c.phase === 'choose') return top + title('Кто объясняет?') + grid('actor', [], c.played) + bonus;
  if (c.phase === 'pass' || locked)
    return (
      top +
      pass(
        c.actor,
        'Я ' + p.name + (c.phase === 'pass' || c.phase === 'card' ? ', показать задание' : ', продолжить')
      ) +
      bonus
    );
  if (c.phase === 'card')
    return (
      top +
      secret(c) +
      `<div class="pair">${ghost('swap:what', icon('shuffle', 17) + 'Заменить задание', !c.swaps || !pool(c.cat).length)}${ghost('swap:how', icon('shuffle', 17) + 'Заменить способ', !c.swaps || methods(c.opt.modes).length < 2)}</div>` +
      caption('Осталось замен · ' + (c.swaps < 0 ? '∞' : c.swaps)) +
      main('run', icon('play') + 'Начать')
    );
  if (c.phase === 'clock') return top + timerHTML(c, methodFor(c)?.draw);
  if (c.phase === 'timeout')
    return (
      top +
      '<div class="center">' +
      img('categories/c1', 'miniCup') +
      title('Время вышло!') +
      '<p>Кто-нибудь успел угадать в последнюю секунду?</p></div>' +
      main('guessed', 'Да, угадали!') +
      ghost('nobody', 'Никто не угадал')
    );
  const g = c.guesser,
    fast = c.opt.speed && c.ms <= 20000;
  return (
    top +
    title('Кто угадал?') +
    grid('guess', g === null ? [] : [g], [c.actor]) +
    (g !== null
      ? `<div class="fact"><small>${p.name} · Объяснение +${c.opt.explain}${fast ? ' · Скорость +' + c.opt.bonus : ''}</small><small>${players[g].name} · Ответ +${c.opt.guess}</small>${preview(suggestedC())}</div>`
      : '') +
    main('payC', 'Начислить очки', g === null) +
    ghost('editC', 'Изменить результат') +
    ghost('nobody', 'Никто не угадал')
  );
}
