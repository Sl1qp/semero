import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { what } from '../data/crocodile-what.js';
import { how, methods } from '../data/crocodile-how.js';
import { questions } from '../data/who-questions.js';
import { D, fresh, append, validate } from '../js/storage.js';
import { ids, zero } from '../js/players.js';
import { startC, deal, suggestedC, finishTurn, pool } from '../js/crocodile.js';
import { startW, cast, nextQuestion } from '../js/who.js';
import { scores, stats, logEvents } from '../js/scoring.js';
import { finish, places } from '../js/results.js';

const clone = (obj) => JSON.parse(JSON.stringify(obj));
const verified = () => assert.deepEqual(validate(clone(D)), D);
const content = [...what, ...how, ...questions];
for (const [list, counts] of [
  [what, [25, 22, 15, 20, 28]],
  [how, [7, 12, 12, 7]],
  [questions, [15, 15, 9, 4, 13, 6, 7]],
]) {
  const grouped = Object.groupBy(list, (x) => x.cat);
  assert.deepEqual(
    Object.values(grouped).map((x) => x.length),
    counts
  );
}
assert.equal(new Set(content.map((x) => x.id)).size, 217);
assert.equal(new Set(what.map((x) => x.art)).size, 110);
assert.equal(methods([0, 1, 2, 3, 4, 5]).length, 38);
assert.equal(methods([4])[0].id, 'h2-11');
assert.equal(methods([5])[0].id, 'h2-12');
assert.equal(methods([1]).length, 10);
const sw = readFileSync('sw.js', 'utf8');
assert.equal(JSON.parse(sw.match(/^const SHELL=(.+);$/m)[1]), readFileSync('index.html', 'utf8'));
const files = new Map(JSON.parse(sw.match(/const FILES=([\s\S]*?);/)[1]));
for (const [path, hash] of files) {
  assert.equal(
    createHash('sha256').update(readFileSync(path)).digest('base64'),
    hash,
    'Rebuild sw.js for ' + path
  );
}
for (const { text, art } of content) {
  const path = 'assets/' + art + '.webp';
  assert(text && existsSync(path) && files.has(path), path);
}
console.log(content.length + ' unique IDs. ' + files.size + ' cached resources.');
D.prefs.modes = [2];
startC(2);
let seen = new Set(),
  actors = new Set();
for (let i = 0; i < 7; i++) {
  const c = D.c;
  assert.equal(c.phase, 'pass');
  assert.equal(c.what, null);
  actors.add(c.actor);
  deal();
  seen.add(c.what);
  assert.match(c.how, /^h3-/);
  if (!i) {
    const initial = c.how;
    deal('what');
    seen.add(c.what);
    deal('how');
    assert.equal(c.how, initial);
    assert.equal(c.swaps, 0);
  }
  c.phase = 'guess';
  c.ms = i ? 20001 : 20000;
  c.guesser = (c.actor + 1) % 7;
  const points = suggestedC();
  assert.equal(points[c.actor], i ? 2 : 3);
  assert.equal(points[c.guesser], 1);
  const id = c.op;
  finishTurn();
  assert.equal(append({ id, delta: zero() }), false);
  verified();
}
assert.equal(seen.size, 8);
assert.equal(actors.size, 7);
assert.equal(pool(2).length, 7);
assert.equal(D.c.phase, 'end');
assert.deepEqual(
  scores('c').map((r) => r.n),
  [4, 3, 3, 3, 3, 3, 3]
);
assert.equal(stats(logEvents()).fastest.ms, 20000);
D.prefs.private = true;
D.prefs.questionCount = 3;
D.prefs.random = false;
startW([3]);
for (let i = 0; i < 7; i++) {
  cast(i % 3, i === 6 ? null : i % 2);
  verified();
}
assert.deepEqual(D.w.selected, [0, 1]);
assert.deepEqual(D.w.forecasts, []);
assert.deepEqual(D.w.correct, [0, 1, 3, 4, 6]);
assert.deepEqual(D.events.at(-1).tally, [3, 3, 0, 0, 0, 0, 0]);
nextQuestion();
ids.forEach(() => cast(null, null));
assert.deepEqual(D.w.selected, []);
assert.deepEqual(D.w.correct, []);
verified();
finish();
verified();
assert.equal(places(D).at(-1), 1);
assert.throws(() => validate({ version: 1 }));
Object.assign(D, fresh());
assert.deepEqual(
  scores().map((r) => r.place),
  ids.map(() => 1)
);
console.log('Scoring, shared swap, timing, vote ties, abstentions, validation and final ranking passed.');
