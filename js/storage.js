import { juryCards, charges, clues, twists } from '../data/jury.js';
import { juryTimes, jurors } from './jury-rules.js';
import { players, ids, uid, zero } from './players.js';
import { what } from '../data/crocodile-what.js';
import { how } from '../data/crocodile-how.js';
import { questions } from '../data/who-questions.js';

const key = 'seven.party.v1';
export const config = {
  sound: true,
  motion: true,
  time: 60,
  circles: 1,
  order: 0,
  changes: 1,
  speed: true,
  explain: 2,
  guess: 1,
  bonus: 1,
  predict: 1,
  questionCount: 5,
  random: true,
  private: false,
  modes: [0, 1, 2, 3, 4, 5],
};
export const fresh = () => ({
  version: 1,
  players,
  prefs: { ...config },
  created: Date.now(),
  used: [],
  rounds: [],
  events: [],
  c: null,
  w: null,
  j: null,
  current: null,
  draft: null,
  finished: null,
  archive: [],
});
const validId = (s) => typeof s === 'string' && /^[a-z0-9-]{1,100}$/.test(s);
const int = Number.isSafeInteger;
const points = (a) => Array.isArray(a) && a.length === 7 && a.every((v) => int(v) && Math.abs(v) < 1e8);
const playerList = (a) => Array.isArray(a) && a.every((x) => ids.includes(x)) && new Set(a).size === a.length;
const card = (set, id) => set.some((x) => x.id === id);
export function validate(data) {
  function check(v) {
    if (!v) throw new Error('Файл повреждён или имеет другой формат');
  }
  function safe(o) {
    if (typeof o === 'string') check(!/[<>&"'\u0000-\u001f]/.test(o));
    if (o && typeof o === 'object')
      for (const [k, v] of Object.entries(o)) {
        check(/^[A-Za-z0-9_-]+$/.test(k) && !['__proto__', 'constructor', 'prototype'].includes(k));
        safe(v);
      }
  }
  safe(data);
  check(data.version === 1 && int(data.created) && Array.isArray(data.archive) && Array.isArray(data.used));
  data.players = players;
  check(data.used.every((id) => card(what, id) || card(questions, id) || card(juryCards, id)));
  check(data.current === null || (['c', 'w', 'j'].includes(data.current) && data[data.current]));
  check(!data.finished || (!data.c && !data.w && !data.j && !data.draft));
  function verifyLog(log) {
    check(Array.isArray(log.events) && Array.isArray(log.rounds));
    check(new Set(log.events.map((e) => e.id)).size === log.events.length);
    for (const r of log.rounds)
      check(validId(r.id) && ['c', 'w', 'j'].includes(r.g) && typeof r.title === 'string' && int(r.date));
    for (const e of log.events) {
      check(
        validId(e.id) &&
          points(e.delta) &&
          ['c', 'w', 'j', 'm'].includes(e.g) &&
          int(e.date) &&
          typeof e.label === 'string'
      );
      if (e.card) check(card(e.g === 'w' ? questions : e.g === 'j' ? charges : what, e.card));
      if (e.tally) check(points(e.tally));
      if (e.card && e.g === 'w') check(playerList(e.selected) && playerList(e.correct));
      if (e.card && e.g === 'c') check(ids.includes(e.actor) && int(e.ms) && e.ms >= 0);
      for (const field of ['selected', 'correct']) if (e[field]) check(playerList(e[field]));
      for (const field of ['actor', 'guesser']) if (e[field] != null) check(ids.includes(e[field]));
    }
    if (log.finished)
      check(
        int(log.finished.date) &&
          Array.isArray(log.finished.awards) &&
          log.finished.awards.length === 7 &&
          log.finished.awards.every(playerList)
      );
  }
  verifyLog(data);
  data.archive.forEach((log) => {
    check(!!log.finished);
    verifyLog(log);
  });
  function options(p) {
    for (const [k, v] of Object.entries(config))
      if (k !== 'modes')
        check(
          typeof p[k] === typeof v &&
            (typeof v !== 'number' || (int(p[k]) && p[k] >= (k === 'changes' ? -1 : 0) && p[k] <= 120))
        );
    check([30, 45, 60, 90, 120, 0].includes(p.time) && p.order <= 2 && [-1, 0, 1, 2].includes(p.changes));
    check(Array.isArray(p.modes) && p.modes.length && p.modes.every((m) => int(m) && m >= 0 && m <= 7));
  }
  options(data.prefs);
  const { c, w, draft } = data;
  for (const s of [c, w])
    if (s) {
      options(s.opt);
      check(validId(s.id) && validId(s.op) && data.rounds.some((r) => r.id === s.id));
    }
  if (c) {
    check(
      ['choose', 'pass', 'card', 'clock', 'timeout', 'guess', 'end'].includes(c.phase) &&
        int(c.cat) &&
        c.cat >= 0 &&
        c.cat <= 5
    );
    check(playerList(c.order) && playerList(c.played) && int(c.circle) && int(c.swaps));
    check(c.phase === 'choose' ? c.actor === null : ids.includes(c.actor));
    check(c.guesser === null || ids.includes(c.guesser));
    check(c.order.length === 7 && Array.isArray(c.recent) && c.recent.every((id) => card(how, id)));
    check(int(c.ms) && c.ms >= 0 && (c.running === null || int(c.running)));
    if (c.what) check(card(what, c.what));
    if (c.how) check(card(how, c.how));
    if (['card', 'clock', 'timeout', 'guess'].includes(c.phase)) check(!!c.what);
    check(
      Array.isArray(c.strokes) &&
        c.strokes.every(
          (s) =>
            Number.isFinite(s.width) &&
            typeof s.color === 'string' &&
            Array.isArray(s.path) &&
            s.path.length &&
            s.path.every((pt) => pt.length === 2 && pt.every(Number.isFinite))
        )
    );
  }
  if (w) {
    if (w.phase === 'count') check(int(w.started));
    if (w.phase === 'pass') check(w.forecasts.length < 7);
    check(
      ['ask', 'count', 'choose', 'predict', 'pass', 'result', 'end'].includes(w.phase) &&
        playerList(w.cats) &&
        w.cats.length
    );
    check(
      Array.isArray(w.deck) &&
        w.deck.length &&
        w.deck.every((id) => card(questions, id)) &&
        int(w.index) &&
        w.index >= 0 &&
        w.index < w.deck.length
    );
    check(
      playerList(w.correct) &&
        playerList(w.selected) &&
        points(w.tally) &&
        Array.isArray(w.forecasts) &&
        w.forecasts.every((v) => v === null || ids.includes(v))
    );
  }
  if (data.j) {
    const j = data.j;
    check(j.type === 'j' && data.rounds.some((r) => r.g === 'j' && r.id === j.id));
    check(playerList(j.roster) && j.roster.length >= 2 && playerList(j.order) &&
      j.order.length === j.roster.length && j.order.every(i => j.roster.includes(i)));
    check(int(j.turn) && int(j.limit) && j.turn > 0 && j.turn <= j.limit && j.limit <= 21);
    check(j.defendant === j.order[(j.turn - 1) % j.order.length]);
    check(card(charges, j.card) && card(clues, j.clue) && (j.twist === null || card(twists, j.twist)));
    for (const list of [j.cats, j.evidence]) check(playerList(list) && list.length && list.every(i => i < 4));
    check([j.acquitPoints, j.juryPoints].every((n) => [0,1,2,3,5].includes(n)));
    check(typeof j.surprise === 'boolean' && juryTimes.includes(j.time) && points(j.delta));
    check(['brief', 'plea', 'jury', 'result', 'end'].includes(j.phase));
    check(j.started === null || int(j.started));
    if (['plea', 'jury'].includes(j.phase)) check(int(j.started));
    if (j.phase !== 'result' && j.phase !== 'end') {
      check(j.ballots && typeof j.ballots === 'object' && !Array.isArray(j.ballots));
      check(Object.keys(j.ballots).length < jurors(j).length &&
        Object.entries(j.ballots).every(([i, vote]) => jurors(j).map(String).includes(i) && typeof vote === 'boolean'));
    }
  }
  if (draft)
    check(
      (draft.origin === 'rank' || (['c', 'w', 'j'].includes(draft.origin) && data[draft.origin])) &&
        validId(draft.id) &&
        points(draft.delta) &&
        ['c', 'w', 'j', 'm'].includes(draft.g) &&
        ids.includes(draft.focus)
    );
  return data;
}
let state = fresh(),
  failed = false;
try {
  const raw = localStorage.getItem(key);
  if (raw) state = validate(JSON.parse(raw));
} catch {
  failed = true;
  if (typeof document !== 'undefined')
    document.getElementById('saveWarning').textContent =
      'Не удалось открыть сохранение. Импортируйте резервную копию или начните новый вечер.';
}
export const D = state;
export function save() {
  try {
    if (failed) throw Error();
    localStorage.setItem(key, JSON.stringify(D));
    document.getElementById('saveWarning').textContent = '';
    return true;
  } catch {
    document.getElementById('saveWarning').textContent =
      'Не удалось сохранить данные. Экспортируйте игру в настройках и проверьте хранилище.';
    return false;
  }
}
export function replace(data) {
  localStorage.setItem(key, JSON.stringify(data));
  Object.keys(D).forEach((k) => delete D[k]);
  Object.assign(D, data);
  failed = false;
}
export function newNight() {
  const data = fresh();
  data.archive = [...D.archive];
  data.prefs = { ...D.prefs };
  if (D.finished)
    data.archive.unshift({ created: D.created, events: D.events, rounds: D.rounds, finished: D.finished });
  replace(data);
}
export function begin(g, title) {
  const id = uid();
  D.rounds.push({ id, g, title, date: Date.now() });
  D.current = g;
  return id;
}
export function append(event) {
  if (D.events.some((e) => e.id === event.id)) return false;
  D.events.push({ date: Date.now(), delta: zero(), ...event });
  return true;
}
export function download(blob, name) {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = name;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(link.href), 30000);
}
export function backup() {
  const copy = JSON.parse(JSON.stringify(D));
  // An unfinished local trial includes the accepted juror choices until the verdict.
  download(
    new Blob([JSON.stringify(copy)], { type: 'application/json' }),
    'igruliki-' + new Date().toISOString().slice(0, 10) + '.json'
  );
}
