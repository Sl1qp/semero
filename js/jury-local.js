import { D, begin, append } from './storage.js';
import { ids, toggle, uid } from './players.js';
import { header, main, ghost, btn, ib, img, title, caption } from './ui.js';
import { scores, leaderboard } from './scoring.js';
import { exhibit } from '../data/jury.js';
import { trialView, trialOptions, trialHistory, trialClock } from './jury-view.js';
import {
  juryDefaults,
  caseLimit,
  juryCounts,
  caseOrder,
  openCase,
  jurors,
  startPlea,
  closePlea,
  publicCase,
  phaseAt,
  castVerdict,
  settleCase,
} from './jury-rules.js';

let options,
  unlocked = false,
  displayed;
export function setupTrial() {
  options = { ...juryDefaults(), roster: D.j?.roster ?? [...ids] };
}
export function localOptions() {
  return header('Новый раунд') + trialOptions(options, juryCounts(D.used), options.roster, true);
}
export function editTrial(action, key, value) {
  if (action === 'person') options.roster = toggle(options.roster, +key).sort();
  if (action === 'multi') options[key] = toggle(options[key], +value);
  if (action === 'set') options[key] = +value;
  if (action === 'toggle') options[key] = !options[key];
}
function dealTrial(opts, turn) {
  const g = (D.j = openCase(opts, D.used, turn));
  const round = D.rounds.find((r) => r.id === g.id);
  (round.drawn ??= []).push(g.card, g.clue);
}
export function beginTrial() {
  const { roster, shuffle } = options;
  const limit = caseLimit(options, juryCounts(D.used), roster.length);
  if (!limit || roster.length < 2) return false;
  const id = begin('j', 'Суд присяжных');
  dealTrial({ ...options, id, order: caseOrder(roster, shuffle), limit }, 1);
  return true;
}
export function lockTrial() {
  unlocked = false;
}
export function localTrial() {
  const g = D.j;
  if (g.phase === 'end') {
    const log = { events: D.events, participants: g.roster };
    return (
      header('Итоги суда') +
      '<div class="center">' +
      img('games/jury', 'courtJudge') +
      title('Суд окончен!') +
      caption('Дел рассмотрено · ' + g.turn) +
      '</div>' +
      leaderboard(scores(g.id, log)) +
      main('trial', 'Ещё один суд') +
      ghost('rank', 'Общий рейтинг') +
      ghost('home', 'К играм')
    );
  }
  const viewer =
    phaseAt(g, Date.now()) === 'jury' ? jurors(g).find((i) => !Object.hasOwn(g.ballots, i)) : -1;
  displayed = publicCase(g, viewer, Date.now());
  return (
    header('Суд присяжных', 'home', ib('rank', 'rank', 'Рейтинг')) +
    trialView(displayed, g.roster, viewer, false, true, unlocked) +
    (g.phase === 'result' ? '' : btn('court:skip', 'Пропустить дело', 'textBtn'))
  );
}
export function tickTrial() {
  const g = D.j,
    now = Date.now();
  if (g?.phase !== 'plea') return false;
  if (phaseAt(g, now) === 'jury') {
    closePlea(g, now);
    return true;
  }
  return displayed?.phase === 'plea' && trialClock(displayed, now);
}
export function playTrial(action, value) {
  const g = D.j,
    now = Date.now();
  if (action === 'next' && g.phase === 'result') {
    if (g.turn >= g.limit) g.phase = 'end';
    else {
      const { id, roster, order, cats, evidence, limit, time, surprise, type, acquitPoints, juryPoints } =
        g;
      dealTrial(
        { id, roster, order, cats, evidence, limit, time, surprise, type, acquitPoints, juryPoints },
        g.turn + 1
      );
    }
    return;
  }
  if (g.phase === 'end' || g.phase === 'result') return;
  if (action === 'skip') settleCase(g, now, true);
  if (action === 'plead' && g.phase === 'brief') startPlea(g, now);
  if (action === 'deliberate' && g.phase === 'plea') closePlea(g, now);
  if (action === 'unlock' && g.phase === 'jury') unlocked = true;
  if (action === 'verdict' && unlocked && g.phase === 'jury') {
    const seat = jurors(g).find((i) => !Object.hasOwn(g.ballots, i));
    castVerdict(g, seat, value === '1', now);
    unlocked = false;
  }
  if (g.phase === 'result') {
    unlocked = false;
    append({
      g: 'j',
      round: g.id,
      id: uid(),
      card: g.card,
      delta: g.delta,
      skip: g.skip,
      label: trialHistory(g),
      info: [exhibit(g.clue), exhibit(g.twist)].filter(Boolean).join(' '),
    });
    return g.delta;
  }
}
