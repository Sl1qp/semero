export const players = [
  ['Максим', 'Максиму', '#78D9FF'],
  ['Саша', 'Саше', '#FF86B5'],
  ['Катя', 'Кате', '#FFD864'],
  ['Олег', 'Олегу', '#B49AFF'],
  ['Вадим', 'Вадиму', '#FF925C'],
  ['Даниил', 'Даниилу', '#CCF65C'],
  ['Виталя', 'Витале', '#69e3bf'],
].map(([name, to, color], id) => ({ name, to, color, id }));
export const ids = players.map((p) => p.id);
export const names = (list) => list.map((i) => players[i].name).join(', ');
export const zero = () => ids.map(() => 0);
export const uid = () =>
  Array.from(crypto.getRandomValues(new Uint32Array(4)), (x) => x.toString(36)).join('-');
export const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
export function shuffle(list) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
export const toggle = (arr, id) => (arr.includes(id) ? arr.filter((i) => i !== id) : [...arr, id]);
export const gameName = (g) => ({ c: 'Крокодил', w: 'Кто из нас?', j: 'Суд присяжных', m: 'Вечер' })[g];
