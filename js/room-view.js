import { trialView, trialOptions, trialHistory } from './jury-view.js';
import { exhibit } from '../data/jury.js';
import { players, ids, names } from './players.js';
import {
  icon,
  ava,
  btn,
  main,
  ghost,
  img,
  ib,
  caption,
  field,
  chips,
  switcher,
  grid,
  preview,
  scoreText,
  plural,
} from './ui.js';
import { rounds, what } from '../data/crocodile-what.js';
import { modes, how } from '../data/crocodile-how.js';
import { categories, questions } from '../data/who-questions.js';
import { times } from './crocodile.js';
import { awardsFor, labels } from './results.js';
import { board } from './board.js';
import qrcode from './vendor/qrcode.js';

const name = (i) => players[i].name;
const P = (a, label, off) => main('net:' + a, label, off);
const G = (a, label, off) => ghost('net:' + a, label, off);
const B = (a, label, cl = '', off = false, extra = '') => btn('net:' + a, label, cl, off, extra);
const pair = (...items) => '<div class="pair">' + items.join('') + '</div>';
const intro = (title, desc) =>
  '<section class="center netIntro"><h2>' + title + '</h2><p>' + desc + '</p></section>';
const gameTitles = { w: 'Кто из нас?', c: 'Крокодил', j: 'Суд присяжных' };
const card = (id) => [...questions, ...what].find((v) => v.id === id);
export const cheerSet = ['🔥', '😂', '👏', '💀'];
export const invite = (code) => location.origin + location.pathname + '#room/' + code;
let cachedQR;
function qr(code) {
  if (cachedQR?.code !== code) {
    const q = qrcode(0, 'M');
    q.addData(invite(code));
    q.make();
    cachedQR = { code, svg: q.createSvgTag({ cellSize: 4, margin: 16, scalable: true }) };
  }
  return '<span class="netQR" role="img" aria-label="QR-код для входа">' + cachedQR.svg + '</span>';
}
export function modeBar(active) {
  return (
    '<div class="modeBar" aria-label="Режим игры">' +
    [
      ['home', 'Один телефон', '<rect x="6" y="2" width="12" height="20" rx="3"/><path d="M11 18h2"/>'],
      [
        'online',
        'Онлайн',
        '<path d="M2 8q10-9 20 0M5 12q7-6 14 0M8 16q4-3 8 0"/><circle cx="12" cy="20" r="1"/>',
      ],
      ['tv', 'Экран', '<rect x="2" y="4" width="20" height="14" rx="3"/><path d="M8 22h8m-4-4v4"/>'],
    ]
      .map(([k, t, d]) =>
        B(
          k,
          '<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">' +
            d +
            '</svg>' +
            t,
          k === active ? 'on' : '',
          false,
          'aria-pressed="' + (k === active) + '"'
        )
      )
      .join('') +
    '</div>'
  );
}
const joinBox = (tv) =>
  '<form id="netJoin" class="netBox"><label for="roomCode">' +
  (tv ? 'Код комнаты с телефона' : 'Есть код комнаты?') +
  '</label><div class="netInput"><input id="roomCode" name="room" autocapitalize="characters" autocorrect="off" autocomplete="off" spellcheck="false" placeholder="Код из 7 знаков" maxlength="7" required><button class="primary">' +
  (tv ? 'Показать' : 'Войти') +
  icon('arrow', 19) +
  '</button></div></form>';
function front(u) {
  const tv = u.tv;
  return (
    '<header class="mast">' +
    img('games/logo', 'logo') +
    '<h1>Игрулики</h1></header>' +
    modeBar(tv ? 'tv' : 'online') +
    (u.last ? G('resume', 'Вернуться в комнату ' + u.last + icon('next')) : '') +
    '<section class="netHero ' +
    (tv ? 'tvHero' : '') +
    '">' +
    (tv
      ? img('games/cup')
      : '<div class="fan">' +
        [3, 5, 0, 2, 1]
          .map(
            (id, i) =>
              '<div style="--tilt:' +
              (i - 2) * 12 +
              'deg;--lift:' +
              Math.abs(i - 2) * 10 +
              'px">' +
              ava(id, 82) +
              '</div>'
          )
          .join('') +
        '</div>') +
    '<h2>' +
    (tv ? 'Большой экран' : 'Собери компанию') +
    '</h2><p>' +
    (tv
      ? 'Вопросы, рисунки и счёт для всей компании. Секреты останутся на телефонах.'
      : 'От 2 до 7 игроков. Пригласи друзей по QR-коду или ссылке. Каждый играет со своего телефона.') +
    '</p>' +
    (tv ? '' : P('create', 'Создать комнату ' + icon('plus'))) +
    '</section>' +
    joinBox(tv) +
    '<p class="center netFoot">' +
    icon(tv ? 'eye' : 'lock', 16) +
    (tv ? 'Режим зрителя · без места игрока' : 'Вход без регистрации · комната на 24 часа') +
    '</p>'
  );
}
function choose(r) {
  return (
    '<header class="sub">' +
    ib('net:back', 'back', 'Назад') +
    '<h1>' +
    (r ? 'Вход в комнату' : 'Новая комната') +
    '</h1></header>' +
    intro(
      r ? 'Комната ' + r.code : 'Кто ты?',
      r
        ? r.roster
          ? 'Раунд уже идёт. Новые места откроются после раунда. Пока можно смотреть игру.'
          : 'Выбери свой аватар. Занятые места затемнены.'
        : 'Ты будешь управлять игрой. В комнате можно передать эту роль другу.'
    ) +
    grid(
      'net:seat',
      [],
      ids.filter((i) => r?.seats[i] || (r?.roster && !r.roster.includes(i)))
    ) +
    (r ? G('watch', icon('eye') + 'Большой экран') : '')
  );
}
function top(r, u) {
  return (
    '<header class="netHead">' +
    ib('net:back', 'back', 'Назад') +
    '<div><b>' +
    (u.tv ? 'Большой экран' : r.me === r.host ? 'Твоя комната' : name(r.me)) +
    '</b>' +
    '<span><i class="signal"></i> ' +
    r.code +
    '</span></div>' +
    (u.tv
      ? ib('net:full', 'grid', 'На весь экран')
      : r.final
        ? ''
        : B('ranking', icon('rank', 19) + r.score[r.me], 'netRank', false, 'aria-label="Рейтинг"')) +
    (u.tv || r.final ? '' : ib('net:menu', 'settings', 'Управление комнатой')) +
    '</header>'
  );
}
function ticket(r, tv) {
  return (
    '<section class="ticket">' +
    (tv ? qr(r.code) : B('qr', qr(r.code), 'qrZoom', false, 'aria-label="Увеличить QR-код"')) +
    '<div>' +
    caption('Код комнаты') +
    '<strong>' +
    r.code +
    '</strong>' +
    (tv ? '<p>Сканируй с телефона</p>' : B('share', icon('up', 17) + 'Пригласить', 'ticketLink')) +
    '</div></section>'
  );
}
const gameButton = (k) =>
  B(
    'options:' + k,
    img('games/' + ({ c: 'croc', w: 'who', j: 'jury' })[k]) + '<b>' + gameTitles[k] + '</b>' + icon('arrow'),
    'netGame ' + k
  );
function members(r, u, manage = false) {
  return (
    '<div class="netRoster">' +
    ids
      .map(
        (i) =>
          '<div class="netMember ' +
          (!r.seats[i] ? 'empty' : '') +
          '">' +
          ava(i, 45) +
          '<div><b>' +
          name(i) +
          (i === r.host ? ' ' + icon('crown', 19) : '') +
          '</b>' +
          '<small>' +
          (!r.seats[i] ? 'Свободно' : i === r.me ? 'Это ты' : r.live[i] ? 'В сети' : 'Нет связи') +
          '</small></div>' +
          (manage && r.me === r.host && r.seats[i] && i !== r.me
            ? ib('net:transfer:' + i, 'crown', 'Передать управление · ' + name(i)) +
              ib('net:free:' + i, 'close', 'Освободить место · ' + name(i))
            : '<i class="' + (r.live[i] ? 'signal' : '') + '"></i>') +
          '</div>'
      )
      .join('') +
    '</div>'
  );
}
function lobby(r, u) {
  const n = r.seats.filter(Boolean).length,
    host = r.host === r.me;
  const total = '<div class="netRow"><h3>В комнате</h3><b>' + n + ' из 7</b></div>';
  let start = '';
  if (host) {
    if (n === ids.length || (n >= 2 && u.panel === 'games')) {
      start = '<h3>Во что играем?</h3><div class="netGames">' + gameButton('c') + gameButton('w') + gameButton('j') + '</div>';
    } else {
      start = P('games', icon('play') + 'Начать сейчас', n < 2) +
        '<p class="center">' + (n < 2 ? 'Пригласи ещё хотя бы одного игрока.' : 'Можно играть неполным составом.') + '</p>';
    }
  } else if (!u.tv) {
    start = '<p class="center">Игру запускает ' + name(r.host) + '.</p>';
  }
  return (
    start +
    ticket(r, u.tv) +
    total +
    members(r, u) +
    status +
    (host && r.history.length ? G('finish', icon('rank') + 'Завершить вечер') : '')
  );
}
function menu(r, u) {
  const host = r.me === r.host;
  return (
    '<h2>Комната ' +
    r.code +
    '</h2>' +
    ticket(r, false) +
    members(r, u, true) +
    (host && r.game ? G('lobby', 'Закончить раунд') : '') +
    (host && !r.game ? G('resetDeck', 'Вернуть все карточки в колоды') : '') +
    (host && (!r.game || r.game.phase === 'result') ? G('finish', 'Завершить вечер') : '') +
    (host
      ? '<p>Чтобы выйти и освободить своё место, передай корону другому игроку.</p>'
      : G('leave', 'Освободить своё место')) +
    G('online', 'К выбору комнат')
  );
}
function selection(r, u) {
  if (u.opts.type === 'j') return trialOptions(u.opts, r.juryCounts, ids.filter(i => r.seats[i]));
  const o = u.opts,
    w = o.type === 'w',
    counts = r.left[w ? 1 : 0],
    labels = w ? categories : rounds.slice(0, 5);
  const n = o.cats.reduce((a, i) => a + counts[i], 0);
  const seats = r.seats.filter(Boolean).length;
  const size = Math.min(n, w ? o.count || n : seats * o.circles);
  const option = (k, label, options) => field(label, chips('net:set:' + k, options, o[k]));
  const nums = (arr) => arr.map((n) => [n, n]);
  const points = nums([0, 1, 2, 3, 5]);
  const multi = (k, options) =>
    '<div class="netChoices">' +
    options
      .map(([i, t, imgPath, off]) =>
        B(
          'multi:' + k + ':' + i,
          (imgPath ? img(imgPath) : '') + '<span>' + t + '</span>' + icon('check', 18),
          o[k].includes(i) ? 'on' : '',
          off
        )
      )
      .join('') +
    '</div>';
  return (
    '<h2>' +
    gameTitles[o.type] +
    '</h2>' +
    '<div class="netRow"><h3>' +
    (w ? 'Категории' : 'Задания') +
    '</h3>' +
    B('all', o.cats.length === counts.filter(Boolean).length ? 'Снять все' : 'Выбрать все', 'netText') +
    '</div>' +
    multi(
      'cats',
      labels.map((t, i) => [i, t + ' · ' + counts[i], 'categories/' + (w ? 'q' : 'c') + i, !counts[i]])
    ) +
    (w
      ? option('count', 'Сколько вопросов?', [
          [1, 1],
          [3, 3],
          [5, 5],
          [7, 7],
          [10, 10],
          [15, 15],
          [0, 'Все'],
        ]) +
        option('fast', 'Голосование', [
          [0, 'Тайное'],
          [1, 'Быстрое'],
        ]) +
        '<p>' +
        (o.fast
          ? 'Прогноз на телефоне. На счёт три все показывают пальцем.'
          : 'Каждый отправляет прогноз и голос со своего телефона.') +
        '</p>' +
        option('predict', 'Очки за прогноз', points) +
        switcher('net:toggle:random', 'Случайный порядок', o.random, 'shuffle')
      : field(
          'Как объяснять?',
          multi(
            'modes',
            modes.map((t, i) => [i, t])
          )
        ) +
        option('time', 'Таймер', times) +
        option('changes', 'Замен за ход', [
          [0, 0],
          [1, 1],
          [2, 2],
          [3, 3],
          [-1, '∞'],
        ]) +
        option('circles', 'Круги', nums([1, 2, 3])) +
        switcher('net:toggle:shuffle', 'Случайный порядок', o.shuffle, 'shuffle') +
        switcher('net:toggle:show', 'Показывать способ зрителям и игрокам', o.show, 'eye') +
        '<details><summary>Начисление очков</summary>' +
        option('explain', 'Объяснение', points) +
        option('guess', 'Верный ответ', points) +
        option('bonus', 'Бонус за первые 20 секунд', points) +
        '</details>') +
    '<div class="sticky">' +
    P(
      'start',
      'Начать раунд · ' +
        size +
        ' ' +
        (w ? plural(size, 'вопрос', 'вопроса', 'вопросов') : plural(size, 'ход', 'хода', 'ходов')),
      !n || seats < 2
    ) +
    '</div>'
  );
}
function task(c, label) {
  return (
    '<section class="task netCard">' +
    caption(label) +
    img(c.art) +
    '<h2 class="' +
    (c.text.length > 49 ? 'long' : '') +
    '">' +
    c.text +
    '</h2></section>'
  );
}
function method(g) {
  const h = how.find((v) => v.id === g.method);
  return h
    ? '<div class="how">' +
        img(h.art) +
        '<div>' +
        caption('Как объяснять') +
        '<b>' +
        h.text +
        '</b></div></div>'
    : '';
}
function nextButton(r) {
  if (r.me < 0) return '';
  return r.host === r.me
    ? P(
        'next',
        (r.game.last ? 'В комнату' : r.game.type === 'w' ? 'Следующий вопрос' : 'Следующий ход') +
          icon('arrow')
      )
    : '<p class="center">Дальше игру ведёт ' + name(r.host) + '</p>';
}
function ballot(r, u) {
  const g = r.game, roster = r.roster ?? ids;
  let html = task(card(g.card), categories[card(g.card).cat]);
  if (g.phase === 'result') {
    html +=
      '<h2 class="center">' +
      (g.skip ? 'Вопрос пропущен' : g.leaders.length ? names(g.leaders) : 'Никто не выбран') +
      '</h2>';
    if (!g.fast && !g.skip)
      html +=
        '<section class="tally">' +
        [...roster]
          .sort((a, b) => g.tally[b] - g.tally[a])
          .filter((i) => g.tally[i])
          .map(
            (i) =>
              '<div>' +
              ava(i, 34) +
              '<b>' +
              name(i) +
              '</b><span><i style="width:' +
              (g.tally[i] / roster.length) * 100 +
              '%"></i></span>' +
              g.tally[i] +
              '</div>'
          )
          .join('') +
        '</section>';
    if (!g.skip && g.predict)
      html += caption(g.correct.length ? 'Точный прогноз' : 'Никто не угадал') + preview(g.delta);
    return html + nextButton(r);
  }
  if (g.phase === 'point')
    return (
      html +
      '<h2 class="center" id="pointTime"></h2>' +
      (r.me === r.host
        ? '<div id="pointPick" hidden><p class="center">Отметь всех лидеров при ничьей</p>' +
          grid('net:lead', u.leaders, [], 0, roster) +
          P('point', u.leaders.length ? 'Подтвердить' : 'Никто не выбран') +
          '</div>'
        : '')
    );
  if (!u.tv && !g.voted) {
    const f = u.forecast === undefined;
    html +=
      '<div class="netRow"><h3>' +
      (f ? 'Кого выберет компания?' : 'За кого ты голосуешь?') +
      '</h3><small>' +
      (g.fast ? 'Прогноз' : f ? '1 из 2' : '2 из 2') +
      '</small></div>' +
      grid('net:pick', u.pick >= 0 ? [u.pick] : [], [], 0, roster) +
      B('pick:-1', f ? 'Без прогноза' : 'Воздержаться', 'ghost ' + (u.pick === -1 ? 'selectedSkip' : '')) +
      P(
        'submit',
        f && !g.fast ? 'К голосованию' : g.fast ? 'Отправить прогноз' : 'Подтвердить голос',
        u.pick === undefined
      );
    if (!f) html += B('revote', 'Изменить прогноз', 'netText');
  }
  return (
    html +
    '<div class="netProgress"><b>' +
    (g.voted ? 'Принято! ' : '') +
    (g.fast ? 'Прогнозы' : 'Проголосовали') +
    ' · ' +
    g.count +
    ' из ' + roster.length + '</b><div>' +
    roster.map((_, i) => '<i class="' + (i < g.count ? 'on' : '') + '"></i>').join('') +
    '</div></div>'
  );
}
function croc(r, u) {
  const g = r.game,
    actor = g.actor === r.me;
  if (g.phase === 'result') {
    return (
      task(card(g.card), g.skip ? 'Ход пропущен' : 'Что объясняли') +
      method(g) +
      (g.skip
        ? ''
        : intro(
            g.guesser == null
              ? 'Никто не угадал'
              : 'Угадал' + ([1, 2].includes(g.guesser) ? 'а' : '') + ' ' + name(g.guesser),
            'Объяснение · ' + name(g.actor)
          ) + preview(g.delta)) +
      (g.ink.length && !u.tv ? board(false) : '') +
      nextButton(r)
    );
  }
  if (g.phase === 'ready' && actor)
    return (
      task(card(g.card), 'Только для тебя') +
      method(g) +
      (g.swaps !== 0
        ? caption('Замен осталось · ' + (g.swaps < 0 ? '∞' : g.swaps)) +
          pair(
            G('swap:card', icon('shuffle', 18) + 'Задание', !g.canSwap),
            G('swap:method', icon('shuffle', 18) + 'Способ', !g.canMethod)
          )
        : '') +
      P('go', icon('play') + 'Начать объяснение')
    );
  const who =
    '<div class="netActor">' +
    ava(g.actor, 64) +
    '<div>' +
    caption(actor ? 'Твой ход' : 'Объясняет') +
    '<h2>' +
    name(g.actor) +
    '</h2></div></div>';
  if (g.phase === 'ready')
    return (
      who +
      '<section class="netWait">' +
      img('games/croc') +
      intro('Сейчас начнём', 'Игрок изучает карточки') +
      '</section>'
    );
  const buzz = g.buzz.length
    ? '<div class="netBuzz">' +
      caption('Нажали «Я угадал!»') +
      g.buzz.map((i, n) => '<span>' + (n + 1) + '. ' + name(i) + '</span>').join('') +
      '</div>'
    : '';
  if (g.phase === 'confirm')
    return (
      who +
      buzz +
      (actor
        ? '<h2>Кто угадал?</h2>' +
          grid('net:guesser', u.guesser >= 0 ? [u.guesser] : [], [g.actor], 0, r.roster ?? ids) +
          P('award', 'Подтвердить', u.guesser === undefined) +
          G('nobody', 'Никто не угадал')
        : intro('Подводим итоги', 'Объясняющий подтверждает ответ'))
    );
  const live = g.phase === 'play';
  return (
    '<div class="netClock">' +
    who +
    '<strong id="netTime"></strong></div><div class="center" id="netCue"></div>' +
    (actor
      ? '<details class="netHint"><summary>Показать моё задание</summary><h2>' +
        card(g.card).text +
        '</h2>' +
        method(g) +
        '</details>'
      : method(g)) +
    (actor
      ? pair(
          G(live ? 'pause' : 'go', icon(live ? 'pause' : 'play') + (live ? 'Пауза' : 'Продолжить')),
          P('stop', 'Стоп')
        )
      : u.tv
        ? ''
        : P(
            'buzz',
            g.buzz.includes(r.me) ? 'Заявка принята' : 'Я угадал!',
            !live || g.buzz.includes(r.me)
          )) +
    (actor && !u.drawing && !g.ink.length ? G('draw', icon('pen') + 'Рисовать') : '') +
    (u.drawing || g.ink.length ? board(actor && live, u.brush) : '') +
    buzz
  );
}
export function posterLog(r) {
  const events = r.history.map((e) => ({ ...e, g: e.type, selected: e.leaders })).reverse();
  // Use the authoritative totals even if the room exceeded its 250-event history.
  const carry = r.score.map((n, i) => n - events.reduce((sum, e) => sum + e.delta[i], 0));
  const log = { events: [{ delta: carry }, ...events], participants: r.participants ?? ids };
  log.finished = { date: r.finishedAt || r.now, awards: awardsFor(log) };
  return log;
}
function awards(r) {
  const log = posterLog(r);
  const items = log.finished.awards
    .map((winners, i) =>
      i && winners.length
        ? '<div class="award"><div><b>' +
          labels[i] +
          '</b><strong>' +
          names(winners) +
          '</strong></div>' +
          ava(winners[0], 42) +
          '</div>'
        : ''
    )
    .join('');
  return (
    (items ? '<h3>Номинации</h3>' + items : '') +
    P('poster', icon('down') + 'Сохранить итоги') +
    (navigator.share ? G('sharePoster', icon('up') + 'Поделиться итогами') : '')
  );
}
function ranking(r, u) {
  const order = [...(r.participants ?? ids)].sort((a, b) => r.score[b] - r.score[a]);
  const winners = order.filter((i) => r.score[i] === r.score[order[0]]);
  const manage = !r.final && r.me === r.host && (!r.game || r.game.phase === 'result');
  const stats =
    r.me >= 0
      ? r.history.filter((e) => e.defendant === r.me || e.actor === r.me || e.guesser === r.me || e.correct?.includes(r.me))
      : null;
  return (
    (r.final
      ? '<div class="netFinal">' +
        img('games/cup') +
        caption('Итоги вечера') +
        '<h2>' +
        (order.length > 1 && winners.length === order.length ? 'Ничья!' : names(winners)) +
        '</h2><b>' +
        scoreText(r.score[winners[0]]) +
        '</b></div>'
      : '<h2>Рейтинг вечера</h2>') +
    '<section class="netScores">' +
    order
      .map(
        (i) =>
          '<div class="' +
          (i === r.me ? 'mine' : '') +
          '"><span>' +
          (1 + order.findIndex((j) => r.score[j] === r.score[i])) +
          '</span>' +
          ava(i, 42) +
          '<b>' +
          name(i) +
          '</b>' +
          (manage ? ib('net:minus:' + i, 'minus', 'Вычесть у ' + name(i)) : '') +
          '<strong>' +
          r.score[i] +
          '</strong>' +
          (manage ? ib('net:plus:' + i, 'plus', 'Добавить для ' + name(i)) : '') +
          '</div>'
      )
      .join('') +
    '</section>' +
    (stats
      ? '<div class="netFacts">' +
        [
          ['Ходы', stats.filter((e) => e.actor === r.me || e.defendant === r.me).length],
          ['Ответы', stats.filter((e) => e.guesser === r.me).length],
          ['Прогнозы', stats.filter((e) => e.correct?.includes(r.me)).length],
        ]
          .map(([t, n]) => '<div><strong>' + n + '</strong><small>' + t + '</small></div>')
          .join('') +
        '</div>'
      : '') +
    (r.final && !u.tv ? awards(r) : '') +
    (r.history.length && !u.tv
      ? '<details><summary>История очков</summary>' +
        r.history
          .map(
            (e) =>
              '<article class="netEvent"><b>' +
              (e.type === 'manual' ? 'Вручную' : e.type === 'j' ? trialHistory(e) : card(e.card).text) +
              '</b>' +
              (e.type === 'j' ? '<p>' + [e.card, e.clue, e.twist].filter(Boolean).map(exhibit).join('<br>') + '</p>' : '') +
              preview(e.delta) +
              '</article>'
          )
          .join('') +
        '</details>'
      : '') +
    (r.final ? G(u.tv ? 'tv' : 'online', 'К выбору комнат') : !u.tv ? P('return', 'К игре') : '')
  );
}
function game(r, u) {
  const g = r.game;
  const content = g.type === 'j'
    ? trialView(g, r.roster, r.me, r.me === r.host)
    : '<div class="netRow"><h3>' +
    gameTitles[g.type] +
    '</h3><b>' +
    (g.type === 'w' ? 'Вопрос' : 'Ход') +
    ' ' +
    g.turn +
    ' / ' +
    g.limit +
    '</b></div>' +
    (g.type === 'w' ? ballot(r, u) : croc(r, u));
  return (
    content +
    (r.me === r.host || r.me === g.actor
      ? g.phase !== 'result'
        ? B('skip', 'Пропустить ' + (g.type === 'w' ? 'вопрос' : g.type === 'j' ? 'дело' : 'ход'), 'netText')
        : ''
      : '') +
    (u.tv ? '' : '<div class="netCheers">' + cheerSet.map((s, i) => B('cheer:' + i, s)).join('') + '</div>')
  );
}
export function roomView(r, u) {
  if (u.error)
    return intro('Не получилось войти', u.error) + G('retry', 'Повторить') + G('online', 'К выбору комнат');
  if (u.panel === 'create') return choose(null);
  if (!u.code) return front(u);
  if (!r)
    return (
      '<div class="netWait">' +
      img('games/logo') +
      intro('Подключаемся…', u.code) +
      G('online', 'Назад') +
      '</div>'
    );
  if (!u.tv && r.me < 0)
    return r.final
      ? intro('Вечер завершён', 'Можно начать новую игру.') + G('online', 'К выбору комнат')
      : choose(r);
  let html = top(r, u);
  if (u.panel === 'qr')
    return (
      html +
      '<section class="netBigQR">' +
      qr(r.code) +
      '<h2>' +
      r.code +
      '</h2></section>' +
      P('share', 'Поделиться ссылкой') +
      G('return', 'Назад')
    );
  if (r.final || u.panel === 'ranking') return html + ranking(r, u);
  if (u.panel === 'menu') return html + menu(r, u);
  if (u.panel === 'options') return html + selection(r, u);
  const content = r.game ? game(r, u) : lobby(r, u);
  if (u.tv)
    return (
      html +
      '<div class="tvLayout ' +
      (r.game?.phase === 'result' ? 'tvResult' : '') +
      '"><section>' +
      content +
      '</section><aside>' +
      ranking(r, u) +
      '</aside></div>'
    );
  return html + content;
}
