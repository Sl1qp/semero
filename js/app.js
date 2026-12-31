import { setupTrial, localOptions, editTrial, beginTrial, localTrial, tickTrial, playTrial, lockTrial } from './jury-local.js';
import { D, save, replace, backup, validate, newNight, append } from './storage.js';
import { ids, zero, uid, toggle, gameName } from './players.js';
import { main, ghost, title, preview, toast, celebrate, $ } from './ui.js';
import { home, navigation, settings } from './navigation.js';
import {
  pool,
  roundList,
  cOptions,
  selectMode,
  startC,
  deal,
  crocView,
  secret,
  finishTurn,
  suggestedC,
} from './crocodile.js';
import { what } from '../data/crocodile-what.js';
import {
  questionList,
  wOptions,
  startW,
  nextQuestion,
  whoView,
  cast,
  suggestedW,
  finishQuestion,
} from './who.js';
import { tick, pause, unlockSound, ping, chime } from './timer.js';
import { bindPad, drawing, drawAction } from './drawing.js';
import { profile, ranking, journal, undoable, makeDraft, editor, manualEntry } from './scoring.js';
import { finish, places, revealPlace, finalView, makePoster, sharePoster } from './results.js';
import { connect, offlineStatus } from './offline.js';

import { launchOnline, onlineAction, quitOnline, validRoute } from './online.js';

let person = 0,
  page = 'home',
  category = 0,
  cats = [],
  tab = 'all',
  locked = true,
  ballot = null,
  archive = D,
  awardIndex = 0;
let confirmAction = null,
  poster,
  posterURL;
const app = $('#app'),
  nav = $('#nav'),
  modal = $('#dialog');
const screens = {
  home,
  trial: localOptions,
  j: localTrial,
  rounds: roundList,
  cOptions: () => cOptions(category),
  c: () => crocView(locked),
  draw: drawing,
  cats: () => questionList(cats),
  wOptions: () => wOptions(cats),
  w: () => whoView(ballot),
  rank: () => ranking(tab),
  profile: () => profile(person),
  history: () => journal(archive),
  settings,
  draft: editor,
  award: () => revealPlace(places(D)[awardIndex]),
  final: () => finalView(archive),
};
function hidePeek() {
  const box = $('#secret');
  if (box) {
    box.hidden = true;
    box.replaceChildren();
  }
}
function privacy() {
  lockTrial();
  if (page === 'j' && D.j.phase === 'jury') render();
  hidePeek();
  ballot = null;
  locked = true;
  if (page === 'draw' || (page === 'c' && ['card', 'clock'].includes(D.c.phase))) {
    dismiss();
    page = 'c';
    render();
  }
  if (page === 'w' && D.w.phase === 'pass') render();
}
function dismiss() {
  confirmAction = null;
  modal.replaceChildren();
  app.inert = false;
  nav.inert = false;
}
function confirmBox(t, desc, yes, fn) {
  hidePeek();
  confirmAction = fn;
  modal.innerHTML =
    '<div class="shade"><div role="alertdialog" aria-modal="true" class="modal">' +
    title(t) +
    '<p>' +
    desc +
    '</p>' +
    main('ok', yes) +
    ghost('dismiss', 'Отменить') +
    '</div></div>';
  app.inert = true;
  nav.inert = true;
  $('#dialog button:last-child').focus({ preventScroll: true });
}
function go(next) {
  lockTrial();
  if (page === 'online') quitOnline();
  hidePeek();
  dismiss();
  ballot = null;
  if (next === 'rank') tab = 'all';
  if (next === 'history' || next === 'final') archive = D;
  if (next === 'cats') cats = [];
  if (page === 'draw' || next === 'draw') app.getAnimations?.().forEach((a) => a.cancel());
  page = next;
  render();
}
function render(keep = false) {
  hidePeek();
  const y = keep ? window.scrollY : 0;
  const sections = keep ? [...app.querySelectorAll('details')].map((el) => el.open) : [];
  const old = new Map(
    [...document.querySelectorAll('[data-pos]')].map((e) => [e.dataset.pos, e.getBoundingClientRect()])
  );
  document.body.classList.toggle('still', !D.prefs.motion);
  document.body.dataset.page = page;
  document.body.dataset.theme =
    ['j', 'trial'].includes(page) ? 'jury' :
    ['cats', 'w', 'wOptions'].includes(page) || (page === 'draft' && D.draft?.g === 'w')
      ? 'purple'
      : ['rank', 'award', 'final'].includes(page)
        ? 'gold'
        : 'green';
  const showNav = ['home', 'rank', 'history', 'settings', 'rounds', 'cats'].includes(page);
  nav.hidden = !showNav;
  nav.innerHTML = showNav ? navigation(['rounds', 'cats'].includes(page) ? 'home' : page) : '';
  app.className = (showNav ? 'withNav ' : '') + (page === 'home' ? 'home' : 'inner') + (keep ? '' : ' enter');
  app.innerHTML = screens[page]();
  if (keep) app.querySelectorAll('details').forEach((el, i) => (el.open = !!sections[i]));
  if (page === 'draw') bindPad();
  if (page === 'settings') $('#offlineStatus').textContent = offlineStatus();
  if (page === 'final') preparePoster();
  if (!keep && page !== 'draw' && D.prefs.motion && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    app.animate?.(
      [
        { opacity: 0.55, transform: 'translateY(5px)' },
        { opacity: 1, transform: 'none' },
      ],
      { duration: 190, easing: 'ease-out' }
    );
  }
  window.scrollTo(0, y);
  if (page === 'rank' && D.prefs.motion && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    for (const el of app.querySelectorAll('[data-pos]')) {
      const from = old.get(el.dataset.pos),
        to = el.getBoundingClientRect();
      if (from)
        el.animate?.(
          [
            { transform: 'translate(' + (from.x - to.x) + 'px,' + (from.y - to.y) + 'px)' },
            { transform: 'none' },
          ],
          { duration: 340, easing: 'ease-out' }
        );
      const num = el.querySelector('[data-from]'),
        a = +num.dataset.from,
        b = +num.textContent,
        t = performance.now();
      function frame(now) {
        const f = Math.min(1, Math.max(0, (now - t) / 320));
        num.textContent = Math.round(a + (b - a) * f);
        if (f < 1 && num.isConnected) requestAnimationFrame(frame);
      }
      if (a !== b) requestAnimationFrame(frame);
    }
  }
  if (['c', 'draw', 'w', 'j'].includes(page)) clock();
}
async function preparePoster() {
  const box = $('#poster');
  poster = null;
  try {
    const blob = await makePoster(archive);
    if (!box.isConnected) return;
    poster = blob;
    if (posterURL) URL.revokeObjectURL(posterURL);
    posterURL = URL.createObjectURL(blob);
    box.innerHTML = '<img alt="Итоговая открытка с результатами" src="' + posterURL + '">';
  } catch {
    toast('Не удалось создать открытку');
  }
}
// The interval only refreshes the UI. The persisted wall clock is authoritative.
function clock() {
  if (page === 'j' && tickTrial()) {
    ping(770, 200);
    save();
    render();
    return;
  }
  if ((page === 'draw' || (page === 'c' && !locked)) && D.c?.phase === 'clock') {
    if (tick(D.c)) {
      dismiss();
      page = 'c';
      save();
      render();
    }
  }
  if (page === 'w' && D.w?.phase === 'count') {
    const left = Date.now() - D.w.started,
      n = 3 - Math.floor(left / 1000);
    if (left >= 4200) {
      D.w.phase = 'choose';
      save();
      render();
      return;
    }
    const el = $('#count'),
      txt = n <= 0 ? 'ПОКАЗЫВАЕМ!' : String(n);
    if (el && el.textContent !== txt) {
      el.textContent = txt;
      el.classList.toggle('word', n <= 0);
      if (D.prefs.motion && !matchMedia('(prefers-reduced-motion: reduce)').matches)
        el.animate?.([{ transform: 'scale(.55)' }, { transform: 'scale(1)' }], { duration: 240 });
      ping(n > 0 ? 570 : 880, 170);
    }
  }
}
setInterval(clock, 100);
function toastPoints(delta) {
  if (!delta.some(Boolean)) return;
  chime();
  const float = document.createElement('div');
  float.className = 'floatPoints';
  float.innerHTML = preview(delta);
  document.body.append(float);
  setTimeout(() => float.remove(), 1350);
}
function resume(g) {
  D.current = g;
  locked = true;
  if (D.draft && D.draft.origin === g) return go('draft');
  go(g);
}
function start(g, action) {
  if (D.draft) return pending();
  if (D[g] && D[g].phase !== 'end')
    return confirmBox(
      'Сменить раунд?',
      'Незавершённый ход будет закрыт. Уже начисленные очки сохранятся.',
      'Сменить',
      action
    );
  action();
}
function pending() {
  confirmBox(
    'Остались несохранённые очки',
    'Подтвердите или отмените текущее распределение.',
    'К распределению',
    () => go('draft')
  );
}
function postC(delta) {
  finishTurn(delta);
  save();
  locked = true;
  go('c');
  toastPoints(delta);
  if (D.c.phase === 'end') celebrate();
}
function postW(delta) {
  finishQuestion(delta);
  save();
  go('w');
  toastPoints(delta);
}
function notice(label) {
  append({ id: uid(), g: 'm', notice: true, label });
}
function undo(event) {
  if (!undoable(event)) return;
  confirmBox('Отменить начисление?', event.label + preview(event.delta), 'Отменить начисление', () => {
    event.void = true;
    notice('Отмена · ' + event.label);
    save();
    render(true);
  });
}
function clearScores(type, value) {
  const all = type === 'resetScores',
    game = type === 'resetGame';
  const label = all ? 'общего счёта' : game ? gameName(value) : D.rounds.find((x) => x.id === value).title;
  confirmBox(
    'Сбросить данные?',
    all
      ? 'Очки и статистика обнулятся. Использованные карточки останутся в колоде отмеченными.'
      : label + '. Очки, прогресс и использованные карточки этого раздела будут сброшены.',
    'Сбросить',
    () => {
      const matches = (x) => all || (game ? x.g === value : x.round === value);
      const released = new Set();
      for (const e of D.events)
        if (matches(e)) {
          e.reset = true;
          released.add(e.card);
        }
      if (D.draft && matches(D.draft)) D.draft = null;
      if (!all) {
        for (const g of ['c', 'w', 'j']) {
          const s = D[g];
          if (!s || !(game ? g === value : s.id === value)) continue;
          released.add(g === 'j' ? s.card : g === 'c' ? s.what : s.deck[s.index]);
          D[g] = null;
          if (D.current === g) D.current = D.c ? 'c' : D.w ? 'w' : D.j ? 'j' : null;
        }
        const resetRound = D.rounds.find((r) => r.id === value);
        resetRound?.drawn?.forEach((id) => released.add(id));
        D.used = D.used.filter((id) =>
          game ? !id.startsWith(value === 'w' ? 'q' : value) : !released.has(id)
        );
        D.rounds = D.rounds.filter((r) => (game ? r.g !== value : r.id !== value));
      }
      notice('Сброс · ' + label);
      save();
      render(true);
    }
  );
}
function resetCards(g) {
  confirmBox('Вернуть карточки в колоду?', 'Набранные очки и история сохранятся.', 'Вернуть', () => {
    D.used = D.used.filter((id) => g !== 'all' && !id.startsWith(g === 'w' ? 'q' : g));
    if ((g === 'c' || g === 'all') && D.c) {
      D.c.recent = [];
      if (D.c.what && D.c.phase !== 'end') D.used.push(D.c.what);
    }
    if ((g === 'w' || g === 'all') && D.w && D.w.phase !== 'end') D.used.push(D.w.deck[D.w.index]);
    if ((g === 'j' || g === 'all') && D.j && D.j.phase !== 'end')
      D.used.push(...[D.j.card, D.j.clue, D.j.twist].filter(Boolean));
    notice('Карточки возвращены · ' + (g === 'all' ? 'все игры' : gameName(g)));
    save();
    render(true);
    toast('Колода обновлена');
  });
}
function newEvening() {
  confirmBox(
    'Начать новый вечер?',
    D.finished
      ? 'Результаты завершённого вечера останутся в истории.'
      : 'Текущая игра, очки и история этого вечера будут удалены.',
    'Начать заново',
    () => {
      try {
        newNight();
        go('home');
      } catch {
        toast('Не удалось начать вечер. Проверьте свободное место.');
      }
    }
  );
}
function enterOnline(route) {
  dismiss();
  page = 'online';
  nav.hidden = true;
  nav.replaceChildren();
  document.body.dataset.page = page;
  app.className = 'inner net';
  launchOnline(() => go('home'), confirmBox, route);
}
function handle(full) {
  if (full.startsWith('net:')) {
    if (page === 'online') return onlineAction(full);
    if (full !== 'net:home') enterOnline(full === 'net:tv' ? '#tv' : '#room');
    return;
  }
  const [a, v, x] = full.split(':'),
    n = Number(v);
  const { c, w, draft: d, prefs: p } = D;
  if (D.finished && ['trial', 'rounds', 'cats', 'resetCards', 'resetGame', 'resetRound', 'resetScores'].includes(a))
    return newEvening();
  if (a === 'ok') {
    const fn = confirmAction;
    dismiss();
    fn?.();
    return;
  }
  if (a === 'dismiss') return dismiss();
  if (['home', 'settings', 'rank', 'history', 'rounds', 'cats', 'draft', 'final'].includes(a)) return go(a);
  switch (a) {
    case 'trial':
      setupTrial();
      return go('trial');
    case 'court': {
      if (page === 'trial') {
        if (v === 'refill') return resetCards('j');
        if (v === 'start') return start('j', () => {
          if (beginTrial()) resume('j');
        });
        editTrial(v, x, full.split(':')[3]);
        return render(true);
      }
      if (page !== 'j') return;
      const proceed = () => {
        const delta = playTrial(v, x);
        render();
        if (delta?.some(Boolean)) chime();
        if (D.j.phase === 'end') celebrate();
      };
      if (v === 'skip') return confirmBox('Пропустить дело?', 'Очки за него не начислятся.', 'Пропустить', proceed);
      return proceed();
    }
    // Charades and shared preferences
    case 'resume':
      resume(v);
      break;
    case 'profile':
      person = n;
      go('profile');
      break;
    case 'toRanking':
      page = 'rank';
      render();
      break;
    case 'tab':
      tab = v;
      render(true);
      break;
    case 'round':
      category = n;
      if (!pool(n).length) return resetCards('c');
      go('cOptions');
      break;
    case 'mode':
      selectMode(n);
      render(true);
      break;
    case 'pref':
      p[v] = x === 'true' ? true : x === 'false' ? false : Number(x);
      render(true);
      break;
    case 'switch':
      p[v] = !p[v];
      if (v === 'sound' && p.sound) {
        unlockSound();
        ping();
      }
      render(true);
      break;
    case 'startC':
      start('c', () => {
        startC(category);
        resume('c');
      });
      break;
    case 'actor':
      c.actor = n;
      c.phase = 'pass';
      locked = true;
      render();
      break;
    case 'reveal':
      if (page === 'w') {
        ballot = { step: 0, pick: null };
        render();
        break;
      }
      if (c.phase === 'pass') deal();
      locked = false;
      render();
      break;
    case 'swap':
      deal(v);
      render(true);
      break;
    case 'run':
      c.running = Date.now();
      c.phase = 'clock';
      ping();
      render();
      break;
    case 'pause':
      if (c.running === null) c.running = Date.now();
      else pause(c);
      render(true);
      break;
    case 'draw':
      go('draw');
      break;
    case 'color':
    case 'undoStroke':
      drawAction(a, n);
      render(true);
      break;
    case 'wipe':
      confirmBox('Очистить холст?', 'Все штрихи этого хода будут удалены.', 'Очистить', () => {
        drawAction(a);
        render();
      });
      break;
    case 'returnTimer':
      go('c');
      break;
    case 'guessed':
      pause(c);
      c.phase = 'guess';
      render();
      break;
    case 'giveup':
    case 'nobody':
      if (c.phase === 'clock') pause(c);
      c.guesser = null;
      postC(zero());
      break;
    case 'guess':
      c.guesser = n;
      render(true);
      break;
    case 'payC':
      postC(suggestedC());
      break;
    // Live and private voting
    case 'cat':
      cats = n === 7 ? (cats.length === 7 ? [] : [...ids]) : toggle(cats, n);
      render(true);
      break;
    case 'catsBack':
      page = 'cats';
      render();
      break;
    case 'wOptions':
      go('wOptions');
      break;
    case 'startW':
      start('w', () => {
        if (startW(cats)) resume('w');
      });
      break;
    case 'count':
      w.phase = 'count';
      w.started = Date.now();
      render();
      break;
    case 'ask':
      w.phase = 'ask';
      render();
      break;
    case 'winner':
      w.selected = toggle(w.selected, n);
      render(true);
      break;
    case 'toPredict':
      if (!w.opt.predict) postW(zero());
      else {
        w.phase = 'predict';
        render();
      }
      break;
    case 'backVote':
      w.phase = 'choose';
      render();
      break;
    case 'right':
      w.correct = toggle(w.correct, n);
      render(true);
      break;
    case 'payW':
      postW(suggestedW());
      break;
    case 'noneW':
      w.correct = [];
      postW(zero());
      break;
    case 'skip':
      w.skip = true;
      w.selected = [];
      w.correct = [];
      postW(zero());
      break;
    case 'vote':
      ballot.pick = n;
      render(true);
      break;
    case 'redo':
      ballot = { step: 0, pick: null };
      render();
      break;
    case 'submitVote':
    case 'abstain': {
      if (!ballot) break;
      const choice = a === 'abstain' ? null : ballot.pick;
      if (ballot.step === 0) ballot = { step: 1, prediction: choice, pick: null };
      else {
        cast(ballot.prediction, choice);
        ballot = null;
        if (w.phase === 'result') toastPoints(suggestedW());
      }
      render();
      break;
    }
    case 'next':
      nextQuestion();
      render();
      if (w.phase === 'end') celebrate();
      break;
    case 'more':
      if (d) return pending();
      if (page === 'c') {
        if (!pool(c.cat).length) return resetCards('c');
        startC(c.cat, c);
        resume('c');
      } else if (startW(w.cats, w.opt)) resume('w');
      else resetCards('w');
      break;
    // Scores are posted once, after a preview or a manual edit.
    case 'manual':
    case 'correct':
    case 'editC':
    case 'editW':
      if (d) return pending();
      if (a === 'editC' || a === 'editW') makeDraft(page, page, page === 'c' ? suggestedC() : suggestedW());
      else makeDraft(page, v, zero(), a === 'correct');
      go('draft');
      break;
    case 'focus':
    case 'dec':
    case 'inc':
    case 'add':
      if (a !== 'add') d.focus = n;
      d.delta[d.focus] += a === 'dec' ? -1 : a === 'inc' ? 1 : a === 'add' ? n : 0;
      render(true);
      break;
    case 'clearDraft':
      d.delta = zero();
      render(true);
      break;
    case 'leaveDraft':
      go('home');
      break;
    case 'cancelDraft':
      D.draft = null;
      go(d.origin);
      break;
    case 'apply': {
      const turn = d.origin === 'c' && c.phase === 'guess',
        vote = d.origin === 'w' && w.phase === 'predict';
      if (!turn && !vote && !d.delta.some(Boolean)) return toast('Выберите очки хотя бы одному игроку');
      if (!turn && !vote) manualEntry();
      D.draft = null;
      if (turn) postC(d.delta);
      else if (vote) postW(d.delta);
      else {
        save();
        go(d.origin);
        toastPoints(d.delta);
      }
      break;
    }
    case 'undo':
      undo(D.events.find((e) => e.id === v));
      break;
    case 'last':
      undo([...D.events].reverse().find(undoable));
      break;
    // Storage, archived evenings and awards
    case 'export':
      backup();
      break;
    case 'import':
      $('#file').click();
      break;
    case 'resetGame':
    case 'resetRound':
    case 'resetScores':
      clearScores(a, v);
      break;
    case 'resetCards':
      resetCards(v);
      break;
    case 'refill':
      confirmBox(
        'Вернуть задания раунда?',
        'В этом раунде больше нет новых заданий. Перемешаем их ещё раз, очки сохранятся.',
        'Перемешать',
        () => {
          const ids = new Set(what.filter((q) => q.cat === c.cat || c.cat === 5).map((q) => q.id));
          D.used = D.used.filter((id) => !ids.has(id));
          notice('Задания раунда возвращены');
          save();
          render();
        }
      );
      break;
    case 'retry':
      connect(true);
      break;
    case 'new':
      newEvening();
      break;
    case 'finish':
      if (d) return pending();
      confirmBox(
        'Завершить вечер?',
        'Текущие ходы закроются. Результаты и история сохранятся.',
        'К награждению',
        () => {
          finish();
          awardIndex = 0;
          save();
          go('award');
          celebrate();
          chime();
        }
      );
      break;
    case 'nextPlace':
      awardIndex++;
      if (awardIndex >= places(D).length) go('final');
      else render();
      celebrate();
      chime();
      break;
    case 'soul':
      D.finished.awards[6] = toggle(D.finished.awards[6], n);
      render(true);
      break;
    case 'picture':
    case 'share':
      if (!poster) {
        toast('Готовим открытку…');
        break;
      }
      sharePoster(poster, a === 'share').catch(() => toast('Удерживайте картинку, чтобы сохранить её'));
      break;
    case 'archive':
    case 'archiveResult':
      archive = D.archive[n];
      page = a === 'archive' ? 'history' : 'final';
      render();
      break;
  }
}
let lastAction = '',
  lastWhen = 0,
  lastX = 0,
  lastY = 0;
document.addEventListener('click', (e) => {
  const target = e.target.closest('button[data-a]');
  if (
    !target ||
    target.disabled ||
    !target.isConnected ||
    target.dataset.a === 'peek' ||
    (confirmAction && !modal.contains(target))
  )
    return;
  const full = target.dataset.a,
    now = performance.now();
  if (
    full === lastAction &&
    now - lastWhen < 400 &&
    /^(pay|apply|ok|next|submitVote|abstain|nobody|swap|skip|more)/.test(full)
  )
    return;
  // A second tap in the same spot must never open the next player's task.
  if (
    full === 'reveal' &&
    now - lastWhen < 340 &&
    Math.hypot(lastX - e.clientX, lastY - e.clientY) < 38 &&
    /^(apply|pay|giveup|nobody|submitVote|abstain)/.test(lastAction)
  )
    return;
  lastAction = full;
  lastWhen = now;
  lastX = e.clientX;
  lastY = e.clientY;
  unlockSound();
  handle(full);
  if (page !== 'online') save();
});
function peek() {
  if (page !== 'c' || locked || D.c.phase !== 'clock') return;
  const box = $('#secret');
  if (!box) return;
  box.innerHTML = secret(D.c);
  box.hidden = false;
}
document.addEventListener('pointerdown', (e) => {
  const key = e.target.closest('[data-a="peek"]');
  if (key) {
    key.setPointerCapture(e.pointerId);
    peek();
  }
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    if (confirmAction) dismiss();
    else {
      privacy();
      go('home');
    }
  }
  if (!e.repeat && [' ', 'Enter'].includes(e.key) && e.target.dataset.a === 'peek') peek();
});
for (const event of ['pointerup', 'pointercancel', 'lostpointercapture', 'keyup', 'contextmenu'])
  document.addEventListener(event, hidePeek, true);
for (const event of ['pagehide', 'blur'])
  window.addEventListener(event, () => {
    privacy();
    save();
  });
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    privacy();
    save();
  } else clock();
});
window.addEventListener('pageshow', (e) => {
  if (e.persisted) privacy();
});
$('#file').addEventListener('change', async (e) => {
  const file = e.target.files[0];
  e.target.value = '';
  if (!file) return;
  try {
    const data = validate(JSON.parse(await file.text()));
    confirmBox(
      'Импортировать сохранение?',
      'Игра и архив на этом устройстве будут заменены содержимым файла.',
      'Загрузить',
      () => {
        try {
          replace(data);
          go('home');
          toast('Игра восстановлена');
        } catch {
          toast('Недостаточно места для сохранения');
        }
      }
    );
  } catch {
    toast('Файл повреждён или имеет другой формат');
  }
});
function route() {
  if (validRoute()) enterOnline(location.hash);
  else if (page === 'online') go('home');
  else render();
}
window.addEventListener('hashchange', route);
route();
connect();
