import { btn, ib, icon, $ } from './ui.js';
import { D, save } from './storage.js';
let color = '#151519',
  width = 5;
const colors = ['#151519', '#fa4066', '#207aff', '#008759', '#ffa51f', '#ffffff'];
export function drawing() {
  return `<div class="drawing"><div class="drawTop">${btn('returnTimer', icon('back') + 'К таймеру')}<span><b id="digits"></b> с</span>${ib('undoStroke', 'undo', 'Отмена действия')}${btn('wipe', 'Очистить')}</div><div class="cue"></div><canvas id="pad" aria-label="Холст"></canvas>
 <div class="tools">${colors.map((c, i) => btn('color:' + i, i === 5 ? 'Ластик' : '', 'ink ' + (color === c ? 'chosen' : ''), false, `aria-label="${['Чёрный', 'Красный', 'Синий', 'Зелёный', 'Оранжевый', 'Ластик'][i]}" style="--ink:${c}"`)).join('')}</div>
 <label>Толщина кисти<input aria-label="Толщина кисти" type="range" min="2" max="40" value="${width}"></label></div>`;
}
export function drawAction(a, n) {
  if (a === 'color') color = colors[n];
  if (a === 'undoStroke') D.c.strokes.pop();
  if (a === 'wipe') D.c.strokes = [];
}
export function bindPad() {
  const el = $('#pad');
  if (!el) return;
  const ctx = el.getContext('2d'),
    lines = D.c.strokes;
  const range = $('.drawing input');
  range.oninput = () => {
    width = +range.value;
  };
  let line;
  function paint(s, from = 0) {
    ctx.strokeStyle = s.color;
    ctx.lineWidth = s.width;
    ctx.lineCap = ctx.lineJoin = 'round';
    ctx.beginPath();
    const [x, y] = s.path[from];
    ctx.moveTo(x * el.clientWidth, y * el.clientHeight);
    for (const [a, b] of s.path.slice(from)) ctx.lineTo(a * el.clientWidth, b * el.clientHeight);
    ctx.stroke();
  }
  function fit() {
    if (!el.isConnected) return;
    const scale = Math.min(2, window.devicePixelRatio || 1);
    el.width = el.clientWidth * scale;
    el.height = el.clientHeight * scale;
    ctx.scale(scale, scale);
    lines.forEach((s) => paint(s));
  }
  fit();
  const observer = new ResizeObserver(() => (el.isConnected ? fit() : observer.disconnect()));
  observer.observe(el);
  function add(e) {
    if (!line) return;
    const box = el.getBoundingClientRect();
    line.path.push([
      +((e.clientX - box.x) / box.width).toFixed(4),
      +((e.clientY - box.y) / box.height).toFixed(4),
    ]);
    paint(line, Math.max(0, line.path.length - 2));
  }
  el.onpointerdown = (e) => {
    if (!e.isPrimary || line) return;
    el.setPointerCapture(e.pointerId);
    line = { color, width: color === '#ffffff' ? width * 2 : width, path: [] };
    lines.push(line);
    add(e);
  };
  el.onpointermove = (e) => {
    if (e.isPrimary) add(e);
  };
  el.onpointerup =
    el.onpointercancel =
    el.onlostpointercapture =
      () => {
        line = null;
        save();
      };
}
