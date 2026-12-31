// Server-only rules. No client submits a score, a deck order or a timestamp.
import { what } from '../../../data/crocodile-what.js';
import { methods } from '../../../data/crocodile-how.js';
import { questions } from '../../../data/who-questions.js';

import {
  juryCounts, caseLimit, juryTimes, caseOrder, openCase, startPlea, closePlea,
  publicCase, castVerdict, settleCase,
} from '../../../js/jury-rules.js';

const ids = [0, 1, 2, 3, 4, 5, 6];
const occupied = (s) => ids.filter((i) => s.seats[i]);
// Existing seven-player rounds predate the roster field.
const roster = (g) => g.roster ?? ids;
const standings = (s) => ids.filter((i) => s.seats[i] || s.played?.includes(i) || s.score[i]);
const zeros = () => ids.map(() => 0);
const valid = (n) => ids.includes(n);
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
export class Rule extends Error {}
function check(ok, error = 'Ситуация изменилась. Обновляем комнату…') {
  if (!ok) throw new Rule(error);
}
function choice(v, options) {
  check(options.includes(v), 'Проверь настройки раунда');
  return v;
}
function list(values, max = 6) {
  check(Array.isArray(values) && values.length <= 7 && values.every((v) => valid(v) && v <= max));
  return [...new Set(values)];
}
const points = (v) => choice(v, [0, 1, 2, 3, 5]);
export function create(device, seat) {
  check(valid(seat));
  return {
    seats: ids.map((i) => (i === seat ? device : null)),
    host: seat,
    joined: { [seat]: Date.now() },
    step: 1,
    game: null,
    score: zeros(),
    used: [],
    history: [],
    final: false,
  };
}
const available = (s, g) =>
  (g.type === 'w' ? questions : what).filter((c) => g.cats.includes(c.cat) && !s.used.includes(c.id));
function deal(s, g, kind = 'both') {
  if (kind !== 'method') {
    const deck = available(s, g);
    check(deck.length, 'В этой колоде закончились карточки');
    g.card = (g.random ? pick(deck) : deck[0]).id;
    s.used.push(g.card);
  }
  if (g.type === 'c' && kind !== 'card') {
    const deck = methods(g.modes).filter((v) => v.id !== g.method);
    check(deck.length || kind === 'both', 'Выбран только один способ');
    g.method = pick(deck)?.id ?? null;
  }
}
function next(s, opts) {
  const g = { ...opts, turn: opts.turn + 1, delta: zeros(), phase: opts.type === 'w' ? 'vote' : 'ready' };
  if (g.type === 'w') {
    g.tally = zeros();
    g.forecasts = {};
  } else {
    g.actor = g.order[(g.turn - 1) % g.order.length];
    g.elapsed = 0;
    g.started = null;
    g.buzz = [];
    g.swaps = g.changes;
    g.ink = [];
    g.frame = 0;
  }
  deal(s, g);
  s.game = g;
}
function startTrial(s, b) {
  const roster = occupied(s);
  check(roster.length >= 2, 'Нужны хотя бы два игрока');
  const o = {
    type: 'j', roster, order: caseOrder(roster, b.shuffle === true),
    cats: list(b.cats, 3), evidence: list(b.evidence, 3),
    time: choice(b.time, juryTimes), circles: choice(b.circles, [1, 2, 3]),
    surprise: b.surprise === true, acquitPoints: points(b.acquitPoints), juryPoints: points(b.juryPoints),
  };
  o.limit = caseLimit(o, juryCounts(s.used), roster.length);
  check(o.limit, 'Выбери категории с новыми обвинениями и уликами');
  s.played = standings(s);
  s.options = o;
  s.game = openCase(o, s.used, 1);
}
function logTrial(s, now) {
  const { card, clue, twist, delta, skip, guilty, convict, defendant } = s.game;
  log(s, { type: 'j', at: now, card, clue, twist, delta, skip, guilty, convict, defendant });
}
function start(s, b) {
  if (b.type === 'j') return startTrial(s, b);
  const w = choice(b.type, ['w', 'c']) === 'w';
  const o = { type: b.type, cats: list(b.cats, w ? 6 : 4), random: w ? !!b.random : true, turn: 0 };
  o.roster = occupied(s);
  check(o.roster.length >= 2, 'Нужны хотя бы два игрока');
  const count = available(s, o).length;
  check(count, 'В этих категориях нет новых карточек');
  if (w) {
    o.fast = !!b.fast;
    o.predict = points(b.predict);
    o.limit = Math.min(count, choice(b.count, [0, 1, 3, 5, 7, 10, 15]) || count);
  } else {
    check(Array.isArray(b.modes) && b.modes.length <= 8);
    o.modes = list(b.modes.filter((v) => v !== 7));
    if (!o.modes.length) o.modes = [7];
    o.time = choice(b.time, [0, 30, 45, 60, 90, 120]);
    o.changes = choice(b.changes, [0, 1, 2, 3, -1]);
    o.bonus = points(b.bonus);
    o.explain = points(b.explain);
    o.guess = points(b.guess);
    o.show = !!b.show;
    o.order = [...o.roster];
    if (b.shuffle)
      for (let i = o.order.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [o.order[i], o.order[j]] = [o.order[j], o.order[i]];
      }
    o.limit = Math.min(count, o.order.length * choice(b.circles, [1, 2, 3]));
  }
  s.played = standings(s);
  s.options = o;
  next(s, o);
}
function log(s, e) {
  s.score = s.score.map((n, i) => n + e.delta[i]);
  s.history.unshift(e);
  if (s.history.length > 250) s.history.pop();
}
function result(s, now, skip = false) {
  const g = s.game;
  g.phase = 'result';
  g.skip = skip;
  if (g.type === 'w') {
    const high = Math.max(...g.tally);
    if (!g.fast) g.leaders = roster(g).filter((i) => high > 0 && g.tally[i] === high);
    if (skip) {
      g.leaders = [];
      g.tally = zeros();
    }
    g.correct = roster(g).filter((i) => g.leaders.includes(g.forecasts[i]));
    for (const i of g.correct) g.delta[i] = g.predict;
    delete g.forecasts;
  }
  log(s, {
    type: g.type,
    card: g.card,
    delta: g.delta,
    at: now,
    skip,
    actor: g.actor,
    guesser: g.guesser,
    ms: g.elapsed,
    leaders: g.leaders,
    correct: g.correct,
  });
}
export function elapsed(g, now) {
  return g.elapsed + (g.started === null ? 0 : Math.max(0, now - g.started));
}
function stop(g, now) {
  g.elapsed = elapsed(g, now);
  g.started = null;
}
function validateInk(lines) {
  check(Array.isArray(lines) && lines.length <= 180, 'Холст заполнен. Очисти его или отмени линию');
  let n = 0;
  for (const a of lines) {
    check(
      Array.isArray(a) &&
        a.length >= 4 &&
        a.length % 2 === 0 &&
        a.every((x) => Number.isInteger(x) && x >= 0 && x <= 1000) &&
        a[0] <= 5 &&
        a[1] >= 1 &&
        a[1] <= 50
    );
    n += a.length;
  }
  check(n <= 6000, 'Холст заполнен. Очисти его или отмени линию');
}
export function move(s, device, b, now = Date.now()) {
  const i = s.seats.indexOf(device),
    host = i === s.host,
    g = s.game;
  const a = b.action;
  if (a === 'join') {
    check(valid(b.seat) && !s.final);
    if (i === b.seat) return;
    check(i < 0, 'Ты уже в комнате');
    check(!g || roster(g).includes(b.seat), 'Занять новое место можно после раунда');
    check(!s.seats[b.seat], 'Место уже занято');
    s.seats[b.seat] = device;
    (s.joined ??= {})[b.seat] = now;
    return;
  }
  check(i >= 0, 'Сначала выбери игрока');
  check(!s.final && b.step === s.step);
  const control = () => check(host, 'Только создатель комнаты');
  const actor = () => check(g?.type === 'c' && g.actor === i, 'Сейчас ход другого игрока');
  const phase = (p) => check(g?.phase === p);
  switch (a) {
    case 'transfer':
      control();
      check(valid(b.seat) && s.seats[b.seat]);
      s.host = b.seat;
      break;
    case 'free':
      control();
      check(valid(b.seat) && b.seat !== i && s.seats[b.seat]);
      s.seats[b.seat] = null;
      break;
    case 'leave':
      check(!host, 'Сначала передай управление комнатой');
      s.seats[i] = null;
      return;
    case 'start':
      control();
      check(!g);
      start(s, b);
      break;
    case 'refillCourt':
      control();
      check(!g);
      s.used = s.used.filter((id) => !id.startsWith('j'));
      break;
    case 'resetDeck':
      control();
      check(!g);
      s.used = [];
      break;
    case 'plead':
      check(g?.type === 'j' && (host || g.defendant === i));
      phase('brief');
      startPlea(g, now);
      break;
    case 'deliberate':
      check(g?.type === 'j' && (host || g.defendant === i));
      phase('plea');
      closePlea(g, now);
      break;
    case 'verdict':
      check(g?.type === 'j' && castVerdict(g, i, b.guilty, now), 'Голос не принят. Проверь этап и свою роль');
      if (g.phase !== 'result') return;
      logTrial(s, now);
      break;
    case 'swap':
      actor();
      phase('ready');
      check(g.swaps !== 0);
      deal(s, g, choice(b.kind, ['card', 'method']));
      if (g.swaps > 0) g.swaps--;
      break;
    case 'go':
      actor();
      check(['ready', 'paused'].includes(g.phase));
      check(!g.time || g.elapsed < g.time * 1000, 'Время вышло');
      g.phase = 'play';
      g.started = now;
      break;
    case 'pause':
      actor();
      phase('play');
      stop(g, now);
      g.phase = 'paused';
      break;
    case 'draw':
    case 'buzz':
      phase('play');
      check(!g.time || elapsed(g, now) < g.time * 1000, 'Время вышло');
      if (a === 'draw') {
        actor();
        check(Number.isSafeInteger(b.frame) && b.frame > g.frame);
        validateInk(b.ink);
        g.ink = b.ink;
        g.frame = b.frame;
      } else {
        check(i !== g.actor && !g.buzz.includes(i));
        g.buzz.push(i);
      }
      return;
    case 'stop':
      actor();
      check(['play', 'paused'].includes(g.phase));
      stop(g, now);
      g.phase = 'confirm';
      break;
    case 'award':
      actor();
      phase('confirm');
      check(b.seat === null || (roster(g).includes(b.seat) && b.seat !== i));
      g.guesser = b.seat;
      if (g.guesser !== null) {
        g.delta[i] = g.explain + (g.elapsed <= 20000 ? g.bonus : 0);
        g.delta[g.guesser] = g.guess;
      }
      result(s, now);
      break;
    case 'vote':
      phase('vote');
      check(!(i in g.forecasts), 'Голос уже принят');
      check(roster(g).includes(b.forecast) || b.forecast === null);
      g.forecasts[i] = b.forecast;
      if (!g.fast) {
        check(roster(g).includes(b.vote) || b.vote === null);
        if (b.vote !== null) g.tally[b.vote]++;
      }
      if (Object.keys(g.forecasts).length !== roster(g).length) return;
      if (g.fast) {
        g.phase = 'point';
        g.showAt = now + 4000;
      } else result(s, now);
      break;
    case 'point':
      control();
      phase('point');
      check(now >= g.showAt, 'Дождись отсчёта');
      const leaders = list(b.leaders);
      check(leaders.every((seat) => roster(g).includes(seat)));
      g.leaders = leaders;
      result(s, now);
      break;
    case 'skip':
      check(g && g.phase !== 'result' && (host || i === g.actor));
      if (g.type === 'j') {
        settleCase(g, now, true);
        logTrial(s, now);
        break;
      }
      if (g.type === 'c') stop(g, now);
      result(s, now, true);
      break;
    case 'next':
      control();
      phase('result');
      if (g.type === 'j') {
        s.game = g.turn >= g.limit ? null : openCase(s.options, s.used, g.turn + 1);
        break;
      }
      if (g.turn >= g.limit || !available(s, g).length) s.game = null;
      else next(s, { ...s.options, turn: g.turn });
      break;
    case 'lobby':
      control();
      check(g);
      s.game = null;
      break;
    case 'adjust':
      control();
      check(!g || g.phase === 'result');
      check(standings(s).includes(b.seat) && [-5, -2, -1, 1, 2, 5].includes(b.delta));
      log(s, { at: now, type: 'manual', delta: ids.map((n) => (n === b.seat ? b.delta : 0)) });
      break;
    case 'finish':
      control();
      check(!g || g.phase === 'result');
      s.game = null;
      s.final = true;
      s.finishedAt = now;
      break;
    default:
      throw new Rule('Неизвестная команда');
  }
  s.step++;
}
// Allowlist the response. Never send the draw pile, a vote, session hashes or
// a hidden card, even when the requesting device owns the room.
export function view(row, device, tv = false, now = Date.now()) {
  const { code, state: s, rev, channel, seen } = row;
  const me = tv ? -1 : s.seats.indexOf(device);
  const out = {
    code,
    rev,
    now,
    me,
    host: s.host,
    seats: s.seats.map(Boolean),
    roster: s.game ? roster(s.game) : null,
    step: s.step,
    final: s.final,
  };
  if (me < 0 && !tv) return out;
  out.channel = channel;
  out.live = ids.map(
    (i) =>
      !!s.seats[i] && (me === i || now - Math.max(Date.parse(seen[i]) || 0, s.joined?.[i] || 0) < 35000)
  );
  out.score = s.score;
  out.participants = standings(s);
  out.history = s.history;
  out.finishedAt = s.finishedAt;
  const g = s.game;
  if (!g) {
    out.juryCounts = juryCounts(s.used);
    out.left = [what, questions].map((deck) =>
      ids.map((cat) => deck.filter((c) => c.cat === cat && !s.used.includes(c.id)).length)
    );
    return out;
  }
  if (g.type === 'j') {
    out.game = publicCase(g, me, now);
    return out;
  }
  const done = g.phase === 'result';
  const z = (out.game = { type: g.type, turn: g.turn, limit: g.limit, phase: g.phase });
  if (done)
    Object.assign(z, { skip: g.skip, delta: g.delta, last: g.turn >= g.limit || !available(s, g).length });
  if (g.type === 'w') {
    Object.assign(z, { card: g.card, fast: g.fast, predict: g.predict, showAt: g.showAt });
    if (done) Object.assign(z, { tally: g.tally, leaders: g.leaders, correct: g.correct });
    else Object.assign(z, { voted: me in g.forecasts, count: Object.keys(g.forecasts).length });
  } else {
    Object.assign(z, {
      actor: g.actor,
      time: g.time,
      started: g.started,
      elapsed: g.elapsed,
      buzz: g.buzz,
      ink: g.ink,
      frame: g.frame,
    });
    if (me === g.actor || done)
      Object.assign(z, {
        card: g.card,
        method: g.method,
        swaps: g.swaps,
        guesser: g.guesser,
        canSwap: available(s, g).length > 0,
        canMethod: methods(g.modes).length > 1,
      });
    else if (g.show && g.phase !== 'ready') z.method = g.method;
  }
  return out;
}
