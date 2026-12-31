import { modeBar } from './room-view.js';
import { D } from './storage.js';
import { players, gameName } from './players.js';
import {
  icon,
  btn,
  ib,
  ava,
  img,
  main,
  ghost,
  header,
  chips,
  field,
  switcher,
  actionRow,
  plural,
} from './ui.js';
import { times } from './crocodile.js';
import { scores } from './scoring.js';

export function navigation(page) {
  return [
    ['home', 'Игры', 'games'],
    ['rank', 'Рейтинг', 'rank'],
    ['history', 'История', 'history'],
    ['settings', 'Настройки', 'settings'],
  ]
    .map(([p, label, key]) =>
      btn(
        p,
        icon(key, 25) + label,
        page === p ? 'selected' : '',
        false,
        page === p ? 'aria-current="page"' : ''
      )
    )
    .join('');
}
function banner(c) {
  const tag = c ? '5 раундов' : '7 категорий',
    label = c ? 'Крокодил' : 'Кто из нас?',
    sub = c ? 'Объясни необъяснимое' : 'Узнай, что о тебе думают друзья';
  return btn(
    c ? 'rounds' : 'cats',
    `
 <span class="dots"></span><span class="heroArt">${img('games/' + (c ? 'croc' : 'who'))}</span>
 <svg class="marks" viewBox="0 0 270 250" fill="none" stroke="#18181a" stroke-linecap="round" stroke-width="3">
 ${
   c
     ? `<path d="M88 23q-4 14-13 16 11 1 14 15 1-13 13-16-12-2-14-15Z" fill="#fffdf3"/><path d="M37 178q0 12-10 15 8 0 10 14 2-12 11-14-10-2-11-15Z" fill="#171719"/>
 <path d="M97 202q6 17 20 9t-6-4q-5 20 27 15" stroke-width="4"/> `
     : `<path d="M102 32q0 14-12 17 10 1 12 16 3-14 13-17-11-2-13-16Z" fill="#151519"/><path d="M55 150q3 19 15 21-14 4-15 20-2-17-15-20 13-4 15-21Z" fill="#fffdf3"/><path d="M86 207l7-9 5 10 8-11" stroke-width="4"/>`
 }
 </svg>
 <span class="bannerText"><span class="tag">${icon(c ? 'cards' : 'grid', 17)}${tag}</span>
 <span class="gameTitle">${label}</span>
 <span class="subtitle">${sub}</span>
 <span class="play">Играть ${icon('arrow', 23)}</span></span>`,
    'banner ' + (c ? 'lime' : 'lilac')
  );
}
export function home() {
  const top = scores().slice(0, 3);
  return (
    `<header class="mast">${img('games/logo', 'logo')}<h1>Игрулики</h1>${ib('settings', 'settings', 'Настройки')}</header>` +
    modeBar('home') +
    (D.finished ? main('final', icon('rank') + 'Итоги вечера') : '') +
    (D.draft ? main('draft', icon('pen') + 'Продолжить начисление') : '') +
    ['c', 'w', 'j']
      .filter((g) => D[g] && D[g].phase !== 'end')
      .map((g) => main('resume:' + g, icon('play') + 'Продолжить игру · ' + gameName(g)))
      .join('') +
    banner(true) +
    banner(false) +
    btn('trial', `
      <span class="dots"></span><span class="heroArt">${img('games/jury')}</span>
      <span class="bannerText"><span class="tag">${icon('cards', 17)}70 дел · 18+</span>
      <span class="gameTitle">Суд <br> присяжных</span>
      <span class="subtitle">Оправдайся, если сможешь</span>
      <span class="play">Играть ${icon('arrow', 23)}</span></span>`, 'banner court') +
    btn(
      'rank',
      `<span class="ratingTitle">${img('games/cup')}<b>Рейтинг вечера</b></span>
 <span class="leaders">${top.map(({ i, n }) => `<span class="leader">${ava(i, 51)}<span>${players[i].name}<strong>${n} ${plural(Math.abs(n), 'очко', 'очка', 'очков')}</strong></span></span>`).join('')}</span>
 <span class="goRank">${icon('next', 20)}</span>`,
      'ratingPreview'
    )
  );
}
export function settings() {
  const p = D.prefs;
  return (
    header('Настройки', 'home', ib('history', 'history', 'История')) +
    '<div class="group">' +
    switcher('switch:sound', 'Звуки', p.sound, 'sound') +
    switcher('switch:motion', 'Анимации', p.motion, 'spark') +
    '</div>' +
    '<details><summary>Таймер и начисление очков</summary><p>Для следующих раундов</p>' +
    field('Время на объяснение', chips('pref:time', times, p.time)) +
    [
      ['explain', 'Объяснение'],
      ['guess', 'Правильный ответ'],
      ['bonus', 'Бонус за скорость'],
      ['predict', 'Точный прогноз'],
    ]
      .map(([k, t]) =>
        field(
          t,
          chips(
            'pref:' + k,
            [0, 1, 2, 3, 5].map((x) => [x, x]),
            p[k]
          )
        )
      )
      .join('') +
    switcher('switch:speed', 'Бонус за первые 20 секунд', p.speed) +
    '</details>' +
    '<div class="group">' +
    actionRow('export', 'Экспорт сохранения', 'down') +
    actionRow('import', 'Импорт из JSON', 'up') +
    '</div>' +
    '<div class="group offline"><b>Игра без интернета</b><p id="offlineStatus"></p>' +
    ghost('retry', 'Проверить и дозагрузить') +
    '</div>' +
    '<details><summary>Сброс данных</summary>' +
    actionRow('resetCards:all', 'Использованные карточки') +
    actionRow('resetGame:c', 'Крокодил') +
    actionRow('resetGame:w', 'Кто из нас?') +
    actionRow('resetGame:j', 'Суд присяжных') +
    actionRow('resetScores', 'Общий счёт') +
    (D.rounds.length
      ? '<h3>Отдельные раунды</h3>' +
        [...D.rounds]
          .reverse()
          .map((r, i) =>
            actionRow(
              'resetRound:' + r.id,
              '№ ' + (D.rounds.length - i) + ' · ' + gameName(r.g) + ' · ' + r.title
            )
          )
          .join('')
      : '') +
    '</details>' +
    (D.finished ? main('final', 'Итоги вечера') : main('finish', icon('rank') + 'Завершить вечер')) +
    ghost('new', 'Начать новый игровой вечер')
  );
}
