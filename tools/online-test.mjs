import assert from 'node:assert/strict';
import { create, move, view, Rule } from '../supabase/functions/semero/game.js';
import { server, publicKey } from '../js/connection.js';
const live = process.argv.includes('--live');
const ids = [0, 1, 2, 3, 4, 5, 6];
const secrets = Array.from({ length: 10 }, () =>
  Array.from(crypto.getRandomValues(new Uint8Array(32)), (v) => v.toString(16).padStart(2, '0')).join('')
);
let code,
  row,
  step = 0;
async function act(i, action, params = {}, fail = false) {
  const b = { action, code, step, token: secrets[i], ...params };
  let v;
  if (live) {
    const res = await fetch(server + '/functions/v1/semero', {
      method: 'POST',
      headers: { apikey: publicKey, 'Content-Type': 'application/json' },
      body: JSON.stringify(b),
    });
    v = await res.json();
    if (fail) {
      assert.equal(res.status, 409, action);
      return;
    }
    assert.equal(res.status, 200, action + ' ' + v.error);
  } else {
    if (action === 'create')
      row = { state: create(b.token, b.seat), rev: 1, code: 'MOCK', channel: 'test', seen: {} };
    else if (action !== 'sync') {
      if (fail) {
        assert.throws(() => move(structuredClone(row.state), b.token, b), Rule);
        return;
      }
      move(row.state, b.token, b);
      row.rev++;
    }
    v = structuredClone(view(row, b.token, b.screen));
  }
  assert(!secrets.some((t) => JSON.stringify(v).includes(t)));
  code = v.code;
  step = Math.max(step, v.step);
  return v;
}
const sync = (i) => act(i, 'sync', i === 7 ? { screen: true } : {});
await act(0, 'create', { seat: 0 });
console.log(live ? 'Supabase' : 'Local', code);
await Promise.all(ids.slice(1).map((seat) => act(seat, 'join', { seat })));
await act(8, 'join', { seat: 1 }, true);
assert.equal((await sync(7)).me, -1);
const w = { type: 'w', fast: false, predict: 2, count: 1, random: true, cats: [0, 1] };
await act(3, 'start', w, true);
await act(0, 'start', w);
await act(0, 'vote', { forecast: 1, vote: 1 });
await act(0, 'vote', { forecast: 1, vote: 2 }, true);
for (const who of [0, 1, 7]) {
  const v = await sync(who);
  for (const key of ['tally', 'forecasts', 'leaders', 'correct']) assert(!(key in v.game));
}
await Promise.all(
  ids.slice(1).map((i) => act(i, 'vote', { forecast: i, vote: i === 6 ? null : i < 3 ? 1 : 2 }))
);
let v = await sync(7);
assert.deepEqual(v.game.leaders, [1, 2]);
assert.deepEqual(v.score, [2, 2, 2, 0, 0, 0, 0]);
assert.equal(v.game.phase, 'result');
assert(!('forecasts' in v.game));
await act(0, 'next');
await act(0, 'start', {
  type: 'c',
  cats: [3],
  modes: [4],
  time: 60,
  changes: 1,
  circles: 1,
  shuffle: false,
  guess: 1,
  bonus: 1,
  explain: 2,
});
const secret = (await sync(0)).game.card;
await act(0, 'swap', { kind: 'card' });
await act(0, 'swap', { kind: 'card' }, true);
v = await act(0, 'go');
assert.notEqual(v.game.card, secret);
const id = v.game.card;
for (const i of [1, 7]) assert(!JSON.stringify(await sync(i)).includes(id));
await act(1, 'draw', { ink: [], frame: 1 }, true);
const ink = [[2, 6, 43, 82, 500, 700]];
await act(0, 'draw', { ink, frame: 1 });
assert.deepEqual((await sync(7)).game.ink, ink);
await act(1, 'buzz');
await act(2, 'pause', {}, true);
await act(0, 'pause');
await act(0, 'go');
await act(0, 'stop');
const old = step;
v = await act(0, 'award', { seat: 1 });
await act(0, 'award', { seat: 1, step: old }, true);
assert.equal(v.score[1], 3);
assert.equal(v.history.length, 2);
assert.deepEqual((await sync(7)).score, v.score);
await act(0, 'lobby');
await act(0, 'start', { ...w, fast: true });
await Promise.all(ids.map((i) => act(i, 'vote', { forecast: 0 })));
v = await sync(0);
assert.equal(v.game.phase, 'point');
if (live) await new Promise((r) => setTimeout(r, 4200));
else row.state.game.showAt = 0;
v = await act(0, 'point', { leaders: [0] });
assert(v.game.delta.every((x) => x === 2));
await act(0, 'transfer', { seat: 1 });
await act(0, 'finish', {}, true);
await act(1, 'finish');
assert((await sync(7)).final);
console.log(
  'PASS: 7 players + display, reconnect, taken seats, authorization, duplicate ballots, tied votes, no secret leaks, drawing, timer, score, fast mode, handover, final'
);
if (!live) {
  const fresh = create('player0', 0);
  for (let i = 1; i < 7; i++) move(fresh, 'player' + i, { action: 'join', seat: i });
  const as = (i, action, options = {}, now = 10) =>
    move(fresh, 'player' + i, { step: fresh.step, action, ...options }, now);
  as(0, 'start', {
    type: 'c',
    cats: [0, 1, 2],
    modes: [7],
    explain: 2,
    guess: 1,
    bonus: 1,
    time: 30,
    changes: 2,
    circles: 1,
    shuffle: false,
  });
  const hidden = fresh.game.card;
  assert.equal(fresh.game.method, null);
  as(0, 'go');
  assert.throws(() => as(1, 'buzz', {}, 31000), Rule);
  assert.throws(() => as(0, 'draw', { ink: [[6, 2, 1, 2]], frame: 1 }), Rule);
  as(0, 'stop', {}, 32000);
  as(0, 'award', { seat: 1 });
  assert.equal(fresh.score[0], 2);
  as(0, 'next');
  assert.equal(fresh.game.actor, 1);
  assert.notEqual(hidden, fresh.game.card);
  const publicInfo = view({ code: 'TEST', state: fresh, seen: {}, rev: 1 }, 'player0');
  assert(!('card' in publicInfo.game), 'host must not see the next secret');
  as(0, 'lobby');
  as(0, 'start', w);
  for (const seat of ids) as(seat, 'vote', { forecast: 3, vote: null });
  assert.deepEqual(fresh.game.leaders, []);
  assert.deepEqual(
    fresh.game.delta,
    ids.map(() => 0)
  );
  console.log('PASS: deadlines, ink limits, distinct cards, hidden cards for host, abstentions');
}

// Non-contiguous seats must retain their original player IDs in both games.
if (!live) {
  for (let n = 2; n <= 6; n++) {
    const seats = [6, 2, 4, 0, 5, 1].slice(0, n);
    const s = create('p6', 6);
    const play = (i, action, params = {}) =>
      move(s, 'p' + i, { step: s.step, action, ...params }, 10);
    assert.throws(() => play(6, 'start', w), Rule);
    for (const seat of seats.slice(1)) play(seat, 'join', { seat });
    assert.throws(() => play(2, 'start', w), Rule);
    assert.throws(() => play(6, 'adjust', { seat: 3, delta: 1 }), Rule);
    for (const fast of [false, true]) {
      play(6, 'start', { ...w, fast });
      const screen = view({ state: s, seen: {} }, 'tv', true);
      assert.deepEqual(screen.roster, [...seats].sort());
      assert.deepEqual(screen.participants, screen.roster);
      assert.throws(() => play(3, 'join', { seat: 3 }), Rule);
      assert.throws(() => play(6, 'vote', { forecast: 3, vote: 2 }), Rule);
      for (const seat of seats) {
        assert.equal(s.game.phase, 'vote');
        play(seat, 'vote', { forecast: 2, vote: 2 });
      }
      if (fast) {
        assert.equal(s.game.phase, 'point');
        s.game.showAt = 0;
        assert.throws(() => play(6, 'point', { leaders: [3] }), Rule);
        play(6, 'point', { leaders: [2] });
      }
      assert.equal(s.game.phase, 'result');
      assert.deepEqual(s.game.delta, ids.map((i) => seats.includes(i) ? w.predict : 0));
      play(6, 'next');
    }
    play(6, 'start', {
      type: 'c', cats: [0, 1], modes: [7], explain: 2, guess: 1, bonus: 1,
      time: 30, changes: 1, circles: 2, shuffle: n % 2 === 0,
    });
    assert.equal(s.game.limit, 2 * n);
    for (let circle = 0; circle < 2; circle++) {
      const turns = [];
      for (let j = 0; j < n; j++) {
        const actor = s.game.actor;
        turns.push(actor);
        play(actor, 'go');
        play(actor, 'stop');
        assert.throws(() => play(actor, 'award', { seat: 3 }), Rule);
        play(actor, 'award', { seat: seats.find((i) => actor !== i) });
        play(6, 'next');
      }
      assert.deepEqual(turns.sort(), [...seats].sort());
    }
    assert.equal(s.game, null);
    play(3, 'join', { seat: 3 });
    play(6, 'start', w);
    assert.equal(s.game.roster.length, n + 1);
  }
  console.log('PASS: 2–6 players, sparse seats, both ballots, two circles, late join, host-only start');
}
