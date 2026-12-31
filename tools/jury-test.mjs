import assert from 'node:assert/strict';
import { charges, clues, twists, juryCards } from '../data/jury.js';
import { juryDefaults, juryCounts, caseLimit } from '../js/jury-rules.js';
import { create, move, view, Rule } from '../supabase/functions/semero/game.js';
import { fresh, validate } from '../js/storage.js';
import { awardsFor } from '../js/results.js';

assert.deepEqual([charges.length, clues.length, twists.length], [70, 70, 12]);
assert.equal(new Set(juryCards.map((c) => c.id)).size, 152);
assert.equal(new Set(juryCards.map((c) => c.text)).size, 152);
assert.deepEqual(juryCounts([]), [
  [20, 20, 20, 10],
  [20, 20, 20, 10],
]);
assert.equal(caseLimit({ ...juryDefaults(), circles: 3, evidence: [3] }, juryCounts([]), 7), 10);
const legacy = fresh();
delete legacy.j;
validate(legacy);
for (let n = 2; n <= 7; n++) {
  const members = [6, 2, 4, 3, 5, 1, 0].slice(0, n);
  const state = create('p6', 6);
  let now = 0;
  const act = (i, action, fields = {}) =>
    move(state, 'p' + i, { step: state.step, action, ...fields }, now);
  const peek = (i) => view({ state, seen: {} }, 'p' + i, i === -1, now).game;
  const start = { ...juryDefaults(), shuffle: false, circles: 2, cats: [0], evidence: [2] };
  assert.throws(() => act(6, 'start', start), Rule);
  for (const seat of members.slice(1)) act(seat, 'join', { seat });
  assert.throws(() => act(2, 'start', start), Rule);
  assert.throws(() => act(6, 'start', { ...start, juryPoints: 100 }), Rule);
  act(6, 'start', start);
  const seen = new Set();
  for (let turn = 0; turn < n * 2; turn++) {
    const { defendant, card, clue, twist } = state.game;
    assert.equal(defendant, [...members].sort()[turn % n]);
    assert.equal(charges.find((c) => c.id === card).cat, 0);
    assert.equal(clues.find((c) => c.id === clue).cat, 2);
    assert(!seen.has(card) && !seen.has(clue));
    seen.add(card);
    seen.add(clue);
    const jury = members.filter((i) => i !== defendant);
    assert.throws(() => act(defendant, 'verdict', { guilty: false }), Rule);
    assert(!peek(-1).twist);
    act(defendant, 'plead');
    now += 29999;
    for (const i of [...members, -1]) assert(!JSON.stringify(peek(i)).includes(twist));
    assert.throws(() => act(jury[0], 'verdict', { guilty: true }), Rule);
    now++;
    for (const i of [...members, -1]) assert.equal(peek(i).twist, twist);
    now += 30000;
    assert.equal(peek(-1).phase, 'jury');
    assert.throws(() => act(defendant, 'verdict', { guilty: true }), Rule);
    for (const [k, i] of jury.entries()) {
      assert.equal(peek(-1).count, k);
      assert.throws(() => act(i, 'verdict', { guilty: 1 }), Rule);
      act(i, 'verdict', { guilty: !!(turn % 2) || k < Math.floor(jury.length / 2) });
      assert.throws(() => act(i, 'verdict', { guilty: false }), Rule);
      assert(!('ballots' in peek(i)));
      if (k < jury.length - 1) {
        assert(peek(i).voted);
        for (const key of ['convict', 'delta', 'guilty', 'ballots']) assert(!(key in peek(-1)));
      }
    }
    const result = peek(-1);
    assert(!('ballots' in state.game));
    assert.equal(result.phase, 'result');
    assert.deepEqual(
      result.delta,
      state.seats.map((_, i) => (turn % 2 ? Number(jury.includes(i)) : i === defendant ? 2 : 0))
    );
    assert.equal(state.history.length, turn + 1);
    act(6, 'next');
  }
  assert.equal(state.game, null);
  act(6, 'start', { ...start, surprise: false, time: 0 });
  act(6, 'plead');
  now += 90000;
  assert.equal(peek(-1).phase, 'plea');
  assert(!peek(6).twist);
  act(6, 'deliberate');
  act(6, 'skip');
  assert(peek(6).skip && peek(6).delta.every((v) => v === 0));
  act(6, 'lobby');
  act(6, 'refillCourt');
  assert.equal(state.used.length, 0);
  act(6, 'start', start);
  act(6, 'plead');
  act(6, 'deliberate');
  now += 60000;
  assert(!peek(6).twist);
  act(6, 'lobby');
  act(6, 'finish');
  awardsFor({ events: state.history.map((e) => ({ ...e, g: e.type })), participants: members });
}
console.log(
  'PASS: 152 cards, separate decks, 2–7 players, rotation, secrecy, 30s reveal, deadlines, votes and scores'
);
