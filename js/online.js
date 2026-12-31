import { juryDefaults } from './jury-rules.js';
import { trialClock } from './jury-view.js';
import { players, ids, toggle } from './players.js';
import { toast, celebrate, $ } from './ui.js';
import { chime, ping } from './timer.js';
import { makePoster, sharePoster } from './results.js';
import { roomView, cheerSet, invite, posterLog } from './room-view.js';
import { listen, request } from './room-transport.js';
import { attachBoard, paint } from './board.js';

let u, room, link, exit, ask, ticker, drawTimer;
const lastKey = (tv) => 'semero.last.' + (tv ? 'tv' : 'player');
function address(hash) {
  history.replaceState(null, '', location.pathname + location.search + hash);
}
export function validRoute() {
  return /^#(room|tv)(\/[A-Z2-9]{7})?$/i.test(location.hash);
}
function clear() {
  link?.stop();
  link = null;
  clearInterval(ticker);
  clearTimeout(drawTimer);
  u = null;
  room = null;
  document.body.classList.remove('netBusy', 'tv');
}
export function quitOnline() {
  clear();
  if (validRoute()) address('');
}
export function launchOnline(quit, dialog, route = location.hash) {
  exit = quit;
  ask = dialog;
  const [mode, code] = route.slice(1).split('/');
  enter(code?.toUpperCase(), mode.toLowerCase() === 'tv');
}
function enter(code = '', tv = false, panel = '') {
  clear();
  let last;
  try {
    last = localStorage.getItem(lastKey(tv));
  } catch {}
  u = {
    code,
    tv,
    panel,
    last: /^[A-Z2-9]{7}$/.test(last) ? last : '',
    leaders: [],
    brush: 0,
    ink: [],
    lag: Infinity,
    offset: 0,
  };
  address('#' + (tv ? 'tv' : 'room') + (code ? '/' + code : ''));
  document.body.classList.toggle('tv', tv);
  redraw();
  ticker = setInterval(clock, 200);
  if (code) refresh();
}
function status() {
  const el = $('#netStatus');
  if (el) {
    const label = u.error
      ? ''
      : u.lost || !navigator.onLine
        ? room
          ? 'Нет связи. Переподключаемся…'
          : 'Нужен интернет'
        : u.busy
          ? 'Сохраняем…'
          : '';
    if (el.textContent !== label) el.textContent = label;
    el.hidden = !el.textContent;
  }
}
function redraw(keep = false) {
  if (!u) return;
  const app = $('#app'),
    y = keep ? scrollY : 0;
  const open = keep ? [...app.querySelectorAll('details')].map((e) => e.open) : [];
  const g = room?.game;
  document.body.dataset.theme =
    room?.final || u.panel === 'ranking'
      ? 'gold'
      : g?.type === 'j' || (u.opts?.type === 'j' && u.panel === 'options')
        ? 'jury'
      : g?.type === 'w' || (u.opts?.type === 'w' && u.panel === 'options') || (u.tv && !room)
        ? 'purple'
        : 'green';
  app.innerHTML = '<div id="netStatus" role="status" hidden></div>' + roomView(room, u);
  open.forEach((v, i) => {
    const d = app.querySelectorAll('details')[i];
    if (d) d.open = v;
  });
  const form = $('#netJoin');
  if (form)
    form.onsubmit = (e) => {
      e.preventDefault();
      const code = $('#roomCode').value.trim().toUpperCase();
      if (!/^[A-Z2-9]{7}$/.test(code)) return toast('Введи семь знаков из комнаты');
      enter(code, u.tv);
    };
  const canvas = $('.netBoard canvas');
  if (canvas) {
    const edit = g.actor === room.me && g.phase === 'play';
    canvas.classList.toggle('editable', edit);
    attachBoard(canvas, edit ? u.ink : g.ink, edit ? u.brush : null, queueDraw);
  }
  status();
  clock();
  window.scrollTo(0, y);
}
function clock() {
  if (!u) return;
  status();
  const g = room?.game,
    now = Date.now() + u.offset;
  if (!g) return;
  if (g.type === 'j') {
    if (trialClock(g, now) && !u.reading && now >= (u.checkTrial || 0)) {
      u.checkTrial = now + 1000;
      refresh();
    }
    return;
  }
  const point = $('#pointTime'),
    time = $('#netTime');
  if (point) {
    const n = Math.ceil((g.showAt - now) / 1000);
    point.textContent = n > 0 ? Math.min(n, 3) : 'Показываем!';
    if ($('#pointPick')) $('#pointPick').hidden = n > 0;
  }
  if (time) {
    const elapsed = g.elapsed + (g.started === null ? 0 : Math.max(0, now - g.started));
    const sec = g.time ? Math.max(0, Math.ceil(g.time - elapsed / 1000)) : Math.floor(elapsed / 1000);
    const ended = g.time > 0 && sec === 0;
    time.textContent = Math.floor(sec / 60) + ':' + String(sec % 60).padStart(2, '0');
    time.classList.toggle('urgent', !!g.time && sec <= 10);
    if (u.sec !== sec && g.time && sec <= 5 && g.phase === 'play') ping(sec ? 890 : 350, sec ? 110 : 500);
    u.sec = sec;
    let cue = ended ? 'Время вышло!' : g.phase === 'paused' ? 'Пауза' : '';
    if (!cue && g.method === 'h4-3')
      cue = ['Слова', 'Жесты', 'Рисунок', 'Звуки'][Math.floor(elapsed / 15000) % 4];
    if (!cue && g.method === 'h4-6' && elapsed >= 10000 && elapsed % 10000 < 3000)
      cue = 'Назовите случайное слово!';
    if (!cue && g.method === 'h2-3')
      cue = 'Следующее слово через ' + Math.ceil((5000 - (elapsed % 5000)) / 1000) + ' с';
    $('#netCue').textContent = cue;
    if (ended) {
      for (const el of document.querySelectorAll(
        '[data-a="net:buzz"],[data-a="net:go"],[data-a="net:pause"],[data-a="net:draw"]'
      ))
        el.disabled = true;
      $('.netBoard canvas')?.classList.remove('editable');
    }
  }
}
function error(e) {
  if (!e.status || e.status >= 500) {
    u.lost = true;
    if (!room) u.error = 'Проверь интернет и попробуй снова.';
  } else if (e.status === 404) {
    u.error = e.message;
    link?.stop();
    link = null;
    if (u.last === u.code)
      try {
        localStorage.removeItem(lastKey(u.tv));
      } catch {}
  } else if (!room) u.error = e.message;
  else toast(e.message);
  if (u.error) redraw();
  status();
}
async function refresh(rev) {
  const state = u;
  if (!state?.code || (rev && rev <= room?.rev)) return;
  if (state.reading) {
    state.pending = true;
    return;
  }
  state.reading = true;
  try {
    const res = await request({ action: 'sync', code: state.code, screen: state.tv });
    if (state === u) accept(res);
  } catch (e) {
    if (state === u) error(e);
  } finally {
    state.reading = false;
    if (state === u && state.pending) {
      state.pending = false;
      refresh();
    }
  }
}
function accept({ data: r, lag, offset }, force = false) {
  const prev = room;
  if (prev && (r.rev < prev.rev || (r.rev === prev.rev && r.now < prev.now))) return;
  if (lag < u.lag || Date.now() - u.sample > 60000) {
    u.lag = lag;
    u.offset = offset;
    u.sample = Date.now();
  }
  const recovered = u.lost || u.error;
  u.lost = false;
  u.error = '';
  if (!prev || r.channel !== prev.channel) {
    link?.stop();
    link = listen(r.channel, refresh, reaction);
    if (r.channel)
      try {
        localStorage.setItem(lastKey(u.tv), r.code);
      } catch {}
  }
  room = r;
  const g = r.game;
  if (!g && ['games', 'options'].includes(u.panel) && r.seats.filter(Boolean).length < 2) {
    u.panel = '';
    toast('Для старта нужны хотя бы два игрока');
  }
  if (r.final && r.me >= 0 && !u.poster) {
    const state = u;
    makePoster(posterLog(r))
      .then((blob) => {
        state.poster = blob;
      })
      .catch(() => {});
  }
  const revealed = g?.type === 'j' && g.twist && prev?.game?.phase === 'plea' && !prev.game.twist;
  if (revealed) {
    ping(440, 150);
    ping(770, 200, 0.14);
    navigator.vibrate?.(120);
    force = true;
  }
  const change = !prev || prev.step !== r.step || prev.me !== r.me || prev.game?.phase !== g?.phase;
  if (change) {
    if (
      !prev ||
      prev.game?.phase !== g?.phase ||
      prev.game?.card !== g?.card ||
      prev.game?.turn !== g?.turn ||
      r.me !== prev.me
    ) {
      u.panel = '';
      u.pick = u.forecast = u.guesser = undefined;
      u.leaders = [];
      u.sec = undefined;
      u.drawing = g?.type === 'c' && g.actor === r.me && g.method === 'h2-11';
      if (prev && (r.final || g?.phase === 'result')) {
        celebrate();
        chime();
      }
      if (g?.phase === 'ready' && r.me === g.actor) {
        ping();
        navigator.vibrate?.(100);
      }
    }
    if (prev?.host !== r.host) u.panel = '';
    u.ink = g?.ink || [];
    u.frame = g?.frame || 0;
    u.dirty = u.scheduled = false;
    clearTimeout(drawTimer);
  }
  if (!change && !force && !recovered) {
    const sameLive = String(prev.live) === String(r.live);
    if (prev.rev === r.rev && (sameLive || (g && u.panel !== 'menu'))) return;
    if (g?.phase === 'play' && String(prev.game.buzz) === String(g.buzz) && !u.panel) {
      const canvas = $('.netBoard canvas');
      if (g.actor === r.me) {
        if (g.frame > u.frame && !u.dirty && !u.sending) {
          u.frame = g.frame;
          u.ink = g.ink;
          redraw(true);
        }
        return;
      }
      if (canvas && g.ink.length) {
        paint(canvas, g.ink);
        return;
      }
    }
    if (!g && u.panel === 'options' && String(r.seats) === String(prev.seats) &&
        JSON.stringify(r.juryCounts) === JSON.stringify(prev.juryCounts)) return;
  }
  redraw(!change);
}
async function act(action, extra = {}) {
  const state = u;
  if (!state || state.busy) return;
  state.busy = true;
  document.body.classList.add('netBusy');
  status();
  const body = { action, code: u.code, step: room?.step, ...extra };
  try {
    const res = await request(body);
    if (state !== u) return;
    if (action === 'leave') {
      try {
        localStorage.removeItem(lastKey(false));
      } catch {}
      enter();
      return;
    }
    if (action === 'create') {
      u.code = res.data.code;
      address('#room/' + u.code);
    }
    if (action === 'start' || action === 'join' || action === 'lobby' || action === 'create') u.panel = '';
    if (action === 'vote') u.pick = u.forecast = undefined;
    accept(res, true);
  } catch (e) {
    if (state !== u) return;
    error(e);
    if (state.code) refresh();
  } finally {
    if (state === u) {
      state.busy = false;
      document.body.classList.remove('netBusy');
      status();
    }
  }
}
function queueDraw() {
  u.dirty = true;
  if (!u.scheduled && !u.sending) {
    u.scheduled = true;
    drawTimer = setTimeout(sendDraw, u.lost ? 2500 : 150);
  }
}
async function sendDraw() {
  const state = u;
  if (!state) return;
  state.scheduled = false;
  if (state.sending || !state.dirty || room?.game?.phase !== 'play') return;
  const step = room.step;
  state.dirty = false;
  state.sending = true;
  try {
    const res = await request({
      action: 'draw',
      code: state.code,
      step,
      frame: ++state.frame,
      ink: state.ink,
    });
    if (state === u) accept(res);
  } catch (e) {
    if (state === u && step === room?.step && !u.busy) {
      if (!e.status || e.status >= 500) state.dirty = true;
      error(e);
    }
  } finally {
    state.sending = false;
    if (state === u && state.dirty) queueDraw();
  }
}
function reaction(kind) {
  if (!Number.isInteger(kind) || !cheerSet[kind] || document.querySelectorAll('.netPop').length >= 8)
    return;
  const el = document.createElement('span');
  el.className = 'netPop';
  el.textContent = cheerSet[kind];
  el.style.left = 10 + Math.random() * 75 + 'vw';
  document.body.append(el);
  setTimeout(() => el.remove(), 1700);
}
async function share() {
  const url = invite(room.code);
  try {
    if (navigator.share) await navigator.share({ title: 'Игрулики', url });
    else {
      await navigator.clipboard.writeText(url);
      toast('Ссылка скопирована');
    }
  } catch (e) {
    if (e.name !== 'AbortError') window.prompt('Скопируй ссылку', url);
  }
}
function confirmMove(a, desc, params = {}) {
  const step = room.step;
  ask(desc, 'Комната обновится у всех игроков.', 'Подтвердить', () => {
    if (room?.step === step) act(a, params);
    else toast('Ситуация изменилась');
  });
}
export function onlineAction(full) {
  const [, a, k, x] = full.split(':'),
    n = Number(k),
    v = Number(x);
  if (!u || u.busy) return;
  const g = room?.game;
  switch (a) {
    case 'back':
      if (u.panel) {
        u.panel = '';
        return redraw();
      }
      if (u.code) return enter('', u.tv);
      return exit();
    case 'home':
      return exit();
    case 'online':
      return enter();
    case 'tv':
      return enter('', true);
    case 'resume':
      return enter(u.last, u.tv);
    case 'retry':
      return enter(u.code, u.tv, u.panel === 'create' ? 'create' : '');
    case 'create':
      u.panel = 'create';
      return redraw();
    case 'seat':
      return act(u.panel === 'create' ? 'create' : 'join', { seat: n });
    case 'watch':
      return enter(room.code, true);
    case 'share':
      return share();
    case 'poster':
    case 'sharePoster':
      if (!u.poster) return toast('Готовим открытку…');
      return sharePoster(u.poster, a === 'sharePoster').catch(() => toast('Не удалось сохранить итоги'));
    case 'full':
      if (!document.fullscreenEnabled) return toast('Используй полноэкранный режим браузера');
      return document.fullscreenElement
        ? document.exitFullscreen()
        : document.documentElement.requestFullscreen();
    case 'return':
      u.panel = '';
      return redraw();
    case 'games':
    case 'menu':
    case 'ranking':
    case 'qr':
      u.panel = u.panel === a ? '' : a;
      return redraw();
    case 'options':
      u.panel = 'options';
      if (k === 'j') {
        u.opts = juryDefaults();
        return redraw();
      }
      u.opts = {
        type: k,
        cats: ids.filter((i) => room.left[k === 'w' ? 1 : 0][i]),
        modes: [6],
        time: 60,
        changes: 1,
        circles: 1,
        shuffle: true,
        show: false,
        bonus: 1,
        guess: 1,
        explain: 2,
        predict: 1,
        count: 5,
        fast: 0,
        random: true,
      };
      return redraw();
    case 'all': {
      const all = ids.filter((i) => room.left[u.opts.type === 'w' ? 1 : 0][i]);
      u.opts.cats = u.opts.cats.length === all.length ? [] : all;
      break;
    }
    case 'multi': {
      const o = u.opts;
      if (k === 'modes' && (v >= 6 || o.modes.some((i) => i >= 6))) o.modes = [v];
      else o[k] = toggle(o[k], v);
      if (k === 'modes' && !o.modes.length) o.modes = [6];
      break;
    }
    case 'toggle':
      u.opts[k] = !u.opts[k];
      break;
    case 'set':
      u.opts[k] = v;
      break;
    case 'refill':
      return confirmMove('refillCourt', 'Вернуть все карточки суда?');
    case 'plead':
    case 'deliberate':
      return act(a);
    case 'verdict':
      return act('verdict', { guilty: n === 1 });
    case 'start':
      return act('start', u.opts);
    case 'pick':
      u.pick = n;
      break;
    case 'revote':
      u.pick = u.forecast;
      u.forecast = undefined;
      break;
    case 'submit':
      if (u.pick === undefined) return;
      if (u.forecast === undefined && !g.fast) {
        u.forecast = u.pick;
        u.pick = undefined;
        break;
      }
      return act('vote', {
        forecast: (g.fast ? u.pick : u.forecast) === -1 ? null : g.fast ? u.pick : u.forecast,
        vote: g.fast || u.pick === -1 ? null : u.pick,
      });
    case 'lead':
      u.leaders = toggle(u.leaders, n);
      break;
    case 'point':
      return act('point', { leaders: u.leaders });
    case 'swap':
      return act('swap', { kind: k });
    case 'guesser':
      u.guesser = n;
      break;
    case 'award':
    case 'nobody':
      return act('award', { seat: a === 'nobody' ? null : u.guesser });
    case 'draw':
      u.drawing = true;
      break;
    case 'color':
      u.brush = n;
      break;
    case 'undo':
    case 'clear':
      if (a === 'clear') u.ink.length = 0;
      else u.ink.pop();
      u.drawing = true;
      queueDraw();
      break;
    case 'plus':
    case 'minus':
      return act('adjust', { seat: n, delta: a === 'plus' ? 1 : -1 });
    case 'free':
    case 'transfer':
      return confirmMove(
        a,
        (a === 'free' ? 'Освободить место' : 'Передать управление') + ' · ' + players[n].name + '?',
        { seat: n }
      );
    case 'leave':
    case 'finish':
    case 'lobby':
    case 'resetDeck':
    case 'skip':
      return confirmMove(
        a,
        {
          leave: 'Освободить своё место?',
          finish: 'Завершить вечер?',
          lobby: 'Завершить раунд?',
          resetDeck: 'Вернуть все карточки?',
          skip: 'Пропустить без очков?',
        }[a]
      );
    case 'cheer':
      if (Date.now() - (u.cheered || 0) < 700) return;
      u.cheered = Date.now();
      if (link?.cheer(n)) reaction(n);
      else toast('Реакции доступны при прямом соединении');
      return;
    case 'next':
    case 'go':
    case 'buzz':
    case 'stop':
    case 'pause':
      return act(a);
    default:
      return;
  }
  redraw(true);
}
