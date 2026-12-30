import { btn, icon, ib, toast } from './ui.js';
export const colors = ['#171719', '#ef405f', '#267aff', '#008653', '#ff9e1d', '#ffffff'];
export function board(edit, brush) {
  return (
    '<div class="netBoard"><canvas width="1000" height="750" aria-label="Общий рисунок"></canvas>' +
    (edit
      ? '<div class="netTools">' +
        colors
          .map((c, i) =>
            btn(
              'net:color:' + i,
              i === 5 ? icon('pen', 17) : '',
              'dotBrush ' + (brush === i ? 'on' : ''),
              false,
              'style="--color:' +
                c +
                '" aria-label="' +
                ['Чёрный', 'Красный', 'Синий', 'Зелёный', 'Оранжевый', 'Ластик'][i] +
                '"'
            )
          )
          .join('') +
        ib('net:undo', 'undo', 'Убрать линию') +
        ib('net:clear', 'close', 'Очистить рисунок') +
        '</div>'
      : '') +
    '</div>'
  );
}
export function paint(canvas, lines) {
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, 1000, 750);
  ctx.lineJoin = ctx.lineCap = 'round';
  for (const [color, width, ...a] of lines) {
    ctx.strokeStyle = colors[color];
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(a[0], a[1]);
    for (let i = 0; i < a.length; i += 2) ctx.lineTo(a[i], a[i + 1]);
    ctx.stroke();
  }
}
export function attachBoard(canvas, lines, brush, changed) {
  paint(canvas, lines);
  if (brush === null) return;
  let stroke,
    points = lines.reduce((n, a) => n + a.length, 0);
  function point(e) {
    if (!stroke || !e.isPrimary || points >= 6000) return;
    const box = canvas.getBoundingClientRect();
    const x = Math.round(Math.min(1, Math.max(0, (e.clientX - box.left) / box.width)) * 1000);
    const y = Math.round(Math.min(1, Math.max(0, (e.clientY - box.top) / box.height)) * 750);
    if (stroke.length > 2 && Math.hypot(x - stroke.at(-2), y - stroke.at(-1)) < 4) return;
    stroke.push(x, y);
    points += 2;
    paint(canvas, lines);
    changed();
  }
  canvas.onpointerdown = (e) => {
    if (!e.isPrimary || stroke) return;
    if (lines.length >= 180 || points > 5996) return toast('Холст заполнен. Очисти его или отмени линию');
    canvas.setPointerCapture(e.pointerId);
    stroke = [brush, brush === 5 ? 44 : 9];
    lines.push(stroke);
    points += 2;
    point(e);
  };
  canvas.onpointermove = point;
  canvas.onlostpointercapture =
    canvas.onpointerup =
    canvas.onpointercancel =
      () => {
        stroke = null;
      };
}
