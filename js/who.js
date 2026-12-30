import { categories, questions } from '../data/who-questions.js';
import { players, ids, names, uid, zero, shuffle } from './players.js';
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
  preview,
  plural,
} from './ui.js';
import { summary } from './scoring.js';

export const available = (cats) => questions.filter((q) => cats.includes(q.cat) && !D.used.includes(q.id));
const qItem = (w) => questions.find((x) => x.id === w.deck[w.index]);
export function questionList(cats) {
  const n = available(cats).length;
  return (
    header('Кто из нас?') +
    title('Выберите категории') +
    (D.w
      ? D.w.phase === 'end'
        ? ghost('resume:w', 'Итоги последнего раунда')
        : main('resume:w', 'Продолжить игру')
      : '') +
    '<div class="tileGrid questions">' +
    [...categories, 'Смешать всё']
      .map((t, i) => {
        const count = available(i === 7 ? ids : [i]).length;
        const yes = i === 7 ? cats.length === 7 : cats.includes(i);
        return btn(
          'cat:' + i,
          img('categories/' + (i === 7 ? 'mix' : 'q' + i)) +
            '<div><b>' +
            t +
            '</b><small>' +
            count +
            ' ' +
            plural(count, 'вопрос', 'вопроса', 'вопросов') +
            '</small></div><i>' +
            icon('check', 16) +
            '</i>',
          'tile t' + i + (yes ? ' on' : ''),
          !count
        );
      })
      .join('') +
    '</div>' +
    ghost('resetCards:w', 'Сбросить использованные вопросы') +
    '<div class="sticky">' +
    main(
      'wOptions',
      'Дальше · ' + n + ' ' + plural(n, 'вопрос', 'вопроса', 'вопросов') + ' ' + icon('arrow'),
      !n
    ) +
    '</div>'
  );
}
export function wOptions(cats) {
  const p = D.prefs,
    n = available(cats).length;
  if (p.questionCount > n) p.questionCount = 0;
  return (
    header('Настройки раунда', 'catsBack') +
    `<div class="smallBanner">${img('categories/' + (cats.length > 1 ? 'mix' : 'q' + cats[0]))}<div><b>${cats.length === 1 ? categories[cats[0]] : 'Категорий · ' + cats.length}</b><small>Доступно вопросов · ${n}</small></div></div>` +
    field(
      'Количество вопросов',
      chips(
        'pref:questionCount',
        [3, 5, 7, 10, 15, 0].map((v) => [v, v || 'Все', v > n]),
        p.questionCount
      )
    ) +
    field(
      'Порядок',
      chips(
        'pref:random',
        [
          [true, 'Случайный'],
          [false, 'По списку'],
        ],
        p.random
      )
    ) +
    field(
      'Голосование',
      chips(
        'pref:private',
        [
          [false, 'Быстрое'],
          [true, 'Тайное'],
        ],
        p.private
      ) +
        '<p>' +
        (p.private
          ? 'Передавайте телефон по кругу. Каждый делает прогноз и голосует втайне.'
          : 'На счёт три все одновременно показывают пальцем. Затем внесите результат.') +
        '</p>'
    ) +
    field(
      'Очки за верный прогноз',
      chips(
        'pref:predict',
        [0, 1, 2, 3, 5].map((x) => [x, x || 'Без очков']),
        p.predict
      )
    ) +
    main('startW', 'Начать раунд ' + icon('arrow'), !n)
  );
}
export function startW(cats, opt = { ...D.prefs }) {
  const choices = available(cats);
  if (!choices.length) return false;
  const deck = (opt.random ? shuffle(choices) : choices)
    .slice(0, opt.questionCount || choices.length)
    .map((x) => x.id);
  D.w = {
    id: begin('w', cats.length === 1 ? categories[cats[0]] : 'Смешанные категории'),
    cats,
    deck,
    opt,
    index: -1,
  };
  nextQuestion();
  return true;
}
export function nextQuestion() {
  const w = D.w;
  if (w.index + 1 >= w.deck.length) {
    w.phase = 'end';
    return;
  }
  w.index++;
  Object.assign(w, {
    op: uid(),
    phase: w.opt.private ? 'pass' : 'ask',
    tally: zero(),
    forecasts: [],
    selected: [],
    correct: [],
    skip: false,
  });
  if (!D.used.includes(w.deck[w.index])) D.used.push(w.deck[w.index]);
}
export const suggestedW = () => ids.map((i) => (D.w.correct.includes(i) ? D.w.opt.predict : 0));
export function finishQuestion(delta = suggestedW()) {
  const w = D.w,
    q = qItem(w);
  const info = w.skip
    ? 'Пропущен'
    : w.selected.length
      ? 'Выбор компании · ' + names(w.selected)
      : 'Все воздержались';
  if (
    !append({
      id: w.op,
      g: 'w',
      label: categories[q.cat],
      round: w.id,
      card: q.id,
      info,
      selected: w.selected,
      correct: w.correct,
      tally: w.opt.private ? w.tally : null,
      skip: w.skip,
      delta,
    })
  )
    return;
  w.phase = 'result';
}
// Ballots increment counters immediately. Only forecasts exist until the last turn.
export function cast(prediction, vote) {
  const w = D.w;
  if (w.phase !== 'pass' || w.forecasts.length >= 7) return;
  if (vote !== null) w.tally[vote]++;
  w.forecasts.push(prediction);
  if (w.forecasts.length === 7) {
    const high = Math.max(...w.tally);
    w.selected = ids.filter((i) => high > 0 && w.tally[i] === high);
    w.correct = ids.filter((i) => w.selected.includes(w.forecasts[i]));
    w.forecasts = [];
    finishQuestion();
  }
}
export function whoView(ballot) {
  const w = D.w,
    q = qItem(w),
    n = w.forecasts.length;
  if (w.phase === 'end') return summary('w', w);
  const top =
    header('Кто из нас?', w.phase === 'predict' ? 'backVote' : w.phase === 'choose' ? 'ask' : 'cats') +
    caption(
      'Вопрос ' +
        (w.index + 1) +
        ' / ' +
        w.deck.length +
        (w.phase === 'pass' ? ' · Игрок ' + (n + 1) + ' / 7' : '')
    );
  const mini = '<div class="qMini">' + img(q.art) + '<b>' + q.text + '</b></div>';
  const skip = ghost('skip', 'Пропустить вопрос');
  switch (w.phase) {
    case 'pass':
      if (!ballot) return top + pass(n, 'Я ' + players[n].name);
      return (
        top +
        mini +
        title(ballot.step === 0 ? 'Кого выберет большинство?' : 'А ваш голос?') +
        caption(ballot.step === 0 ? 'Ваш прогноз' : 'Голос может отличаться от прогноза') +
        grid('vote', ballot.pick === null ? [] : [ballot.pick]) +
        main('submitVote', ballot.step === 0 ? 'Дальше' : 'Подтвердить голос', ballot.pick === null) +
        ghost('abstain', ballot.step === 0 ? 'Пропустить прогноз' : 'Воздержаться') +
        (ballot.step ? ghost('redo', 'Изменить прогноз') : '')
      );
    case 'ask':
      return (
        top +
        `<div class="task question">${caption(categories[q.cat])}${img(q.art)}<h2 class="${q.text.length > 66 ? 'long' : ''}">${q.text}</h2></div>` +
        (w.opt.predict ? '<p class="center">Запомните свой прогноз до отсчёта.</p>' : '') +
        main('count', 'Голосовать ' + icon('arrow')) +
        skip
      );
    case 'count':
      return top + '<div class="countdown"><strong id="count"></strong></div>';
    case 'choose':
      return (
        top +
        mini +
        title('Кого выбрали?') +
        '<p>При ничьей отметьте всех победителей.</p>' +
        grid('winner', w.selected) +
        main('toPredict', w.opt.predict ? 'Дальше' : 'Подтвердить результат', !w.selected.length) +
        skip
      );
    case 'predict':
      return (
        top +
        title('Кто угадал результат голосования?') +
        '<p>Выбор компании · ' +
        names(w.selected) +
        '</p>' +
        grid('right', w.correct, [], w.opt.predict) +
        preview(suggestedW()) +
        main('payW', 'Начислить очки', !w.correct.length) +
        ghost('editW', 'Изменить результат') +
        ghost('noneW', 'Никто не угадал') +
        skip +
        ghost('backVote', 'Назад')
      );
    case 'result': {
      const ev = D.events.find((e) => e.id === w.op);
      return (
        top +
        mini +
        title(w.skip ? 'Вопрос пропущен' : w.selected.length ? names(w.selected) : 'Все воздержались') +
        (w.skip
          ? ''
          : w.opt.private
            ? '<div class="tally">' +
              [...ids]
                .sort((a, b) => w.tally[b] - w.tally[a])
                .map(
                  (i) =>
                    `<div>${ava(i, 35)}<b>${players[i].name}</b><div class="bar"><i style="width:${(w.tally[i] / 7) * 100}%"></i></div><strong>${w.tally[i]}</strong></div>`
                )
                .join('') +
              '</div>'
            : caption('Выбор компании')) +
        (w.skip
          ? ''
          : caption(w.correct.length ? 'Верный прогноз · ' + names(w.correct) : 'Итоги голосования') +
            preview(!ev || ev.void || ev.reset ? zero() : ev.delta)) +
        main('next', w.index + 1 === w.deck.length ? 'Итоги раунда' : 'Следующий вопрос ' + icon('arrow')) +
        ghost('manual:w', 'Бонусные очки')
      );
    }
  }
}
