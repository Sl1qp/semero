// Shared by the room server and pass-and-play. Only publicCase goes to spectators.
import { charges, clues, twists } from '../data/jury.js';

export const juryDefaults = () => ({
  type: 'j', cats: [0, 1, 2, 3], evidence: [0, 1, 2, 3], circles: 1,
  time: 60, surprise: true, shuffle: true, acquitPoints: 2, juryPoints: 1,
});
export const juryTimes = [45, 60, 90, 120, 0];
export const revealDelay = 30000;
const unused = (deck, used) => deck.filter((x) => !used.includes(x.id));
export const juryCounts = (used) => [charges, clues].map((deck) =>
  [0, 1, 2, 3].map((cat) => unused(deck, used).filter((x) => x.cat === cat).length)
);
export function caseLimit(opts, counts, n) {
  const size = (list, deck) => list.reduce((sum, cat) => sum + counts[deck][cat], 0);
  return Math.min(n * opts.circles, size(opts.cats, 0), size(opts.evidence, 1));
}
export function caseOrder(roster, shuffle) {
  const order = [...roster];
  if (shuffle) for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  return order;
}
function draw(deck) {
  return deck[Math.floor(Math.random() * deck.length)].id;
}
export function openCase(opts, used, turn) {
  const card = draw(unused(charges, used).filter((x) => opts.cats.includes(x.cat)));
  const clue = draw(unused(clues, used).filter((x) => opts.evidence.includes(x.cat)));
  used.push(card, clue);
  let twist = null;
  if (opts.surprise) {
    if (!unused(twists, used).length) {
      for (let i = used.length - 1; i >= 0; i--) if (used[i].startsWith('jt')) used.splice(i, 1);
    }
    twist = draw(unused(twists, used));
    used.push(twist);
  }
  return {
    ...opts, turn, card, clue, twist, defendant: opts.order[(turn - 1) % opts.order.length],
    phase: 'brief', started: null, ballots: {}, delta: Array(7).fill(0),
  };
}
export const jurors = (g) => g.roster.filter((i) => i !== g.defendant);
export function startPlea(g, now) {
  g.phase = 'plea';
  g.started = now;
}
export function phaseAt(g, now) {
  return g.phase === 'plea' && g.time && now >= g.started + g.time * 1000 ? 'jury' : g.phase;
}
export function closePlea(g, now) {
  if (g.started === null || now - g.started < revealDelay) g.twist = null;
  g.phase = 'jury';
}
export function publicCase(g, me, now) {
  const { card, clue, defendant, time, started, surprise, turn, limit } = g;
  const phase = phaseAt(g, now);
  const state = { type: 'j', card, clue, defendant, time, started, surprise, turn, limit, phase };
  if (g.twist && started !== null && now - started >= revealDelay) state.twist = g.twist;
  if (phase === 'jury') {
    state.voted = Object.hasOwn(g.ballots, me);
    state.count = Object.keys(g.ballots).length;
  }
  if (phase === 'result') {
    Object.assign(state, { skip: g.skip, guilty: g.guilty, convict: g.convict, delta: g.delta, last: turn >= limit });
  }
  return state;
}
export function castVerdict(g, seat, guilty, now) {
  if (phaseAt(g, now) !== 'jury' || !jurors(g).includes(seat) ||
      typeof guilty !== 'boolean' || Object.hasOwn(g.ballots, seat)) return false;
  g.phase = 'jury';
  g.ballots[seat] = guilty;
  if (Object.keys(g.ballots).length === jurors(g).length) settleCase(g, now);
  return true;
}
export function settleCase(g, now, skip = false) {
  closePlea(g, now);
  g.phase = 'result';
  g.skip = skip;
  if (!skip) {
    g.convict = Object.values(g.ballots).filter(Boolean).length;
    g.guilty = g.convict > jurors(g).length / 2;
    if (!g.guilty) g.delta[g.defendant] = g.acquitPoints;
    else for (const i of jurors(g)) if (g.ballots[i]) g.delta[i] = g.juryPoints;
  }
  delete g.ballots;
}
