import { D } from './storage.js';
import { main, btn, ghost, icon, $ } from './ui.js';

let audio;
export function unlockSound() {
  if (!D.prefs.sound) return;
  try {
    audio ??= new (window.AudioContext || window.webkitAudioContext)();
    if (audio.state === 'suspended') audio.resume().catch(() => {});
  } catch {}
}
export function ping(hz = 700, ms = 100, delay = 0) {
  if (!audio || !D.prefs.sound) return;
  const t = audio.currentTime + delay,
    osc = audio.createOscillator(),
    gain = audio.createGain();
  osc.frequency.value = hz;
  osc.type = 'sine';
  gain.gain.setValueAtTime(0.001, t);
  gain.gain.exponentialRampToValueAtTime(0.18, t + 0.009);
  gain.gain.exponentialRampToValueAtTime(0.001, t + ms / 1000);
  osc.connect(gain);
  gain.connect(audio.destination);
  osc.start(t);
  osc.stop(t + ms / 1000 + 0.01);
}
export const chime = () => [530, 670, 800].forEach((n, i) => ping(n, 200, 0.085 * i));
export const elapsed = (c) => Math.max(0, c.ms + (c.running === null ? 0 : Date.now() - c.running));
export function pause(c) {
  c.ms = elapsed(c);
  c.running = null;
  if (c.opt.time) c.ms = Math.min(c.ms, c.opt.time * 1000);
}
export function timerHTML(c, draw) {
  return `<div class="timer">
 <svg viewBox="0 0 220 220"><circle cx="110" cy="110" r="101"/><circle id="ring" cx="110" cy="110" r="101" pathLength="100" stroke-dasharray="100"/></svg>
 <div><strong id="digits"></strong><small>${c.running === null ? 'Пауза' : c.opt.time ? 'секунд' : 'без лимита'}</small></div></div>
 <div class="cue"></div>
 ${main('guessed', 'Угадали! ' + icon('check'))}
 <div class="pair">${ghost('giveup', 'Сдаюсь')}${ghost('pause', c.running === null ? icon('play') + 'Продолжить' : icon('pause') + 'Пауза')}</div>
 ${draw ? ghost('draw', icon('pen') + 'Рисовать') : ''}
 ${btn('peek', icon('eye') + 'Подсмотреть задание', 'peek')}
 <small class="center">Удерживайте, чтобы увидеть карточки</small><div id="secret" hidden></div>`;
}
let last = '';
export function tick(c) {
  const ms = elapsed(c),
    limit = c.opt.time * 1000,
    remaining = limit - ms;
  if (limit && remaining <= 0) {
    pause(c);
    c.phase = 'timeout';
    ping(340, 400);
    return true;
  }
  const seconds = limit ? Math.ceil(remaining / 1000) : Math.floor(ms / 1000);
  if (!$('#digits')) return false;
  $('#digits').textContent = seconds;
  const ring = $('#ring');
  if (ring) ring.style.strokeDashoffset = limit ? Math.min(100, (100 * ms) / limit) : 0;
  $('#digits').parentElement.parentElement.classList.toggle('urgent', !!limit && seconds <= 10);
  if (c.running && last !== c.op + ':' + seconds) {
    last = c.op + ':' + seconds;
    if (limit && seconds <= 5) ping(900, 125);
  }
  const cue = $('.cue');
  if (cue) {
    let msg = '';
    if (c.how === 'h4-3')
      msg =
        ['Слова', 'Жесты', 'Рисунок', 'Звуки'][Math.floor(ms / 15000) % 4] +
        ' · смена через ' +
        Math.ceil((15000 - (ms % 15000)) / 1000) +
        ' с';
    if (c.how === 'h4-6' && ms >= 10000 && ms % 10000 < 3500) msg = 'Назовите случайное слово!';
    if (c.how === 'h2-3') msg = 'Следующее слово через ' + Math.ceil((5000 - (ms % 5000)) / 1000) + ' с';
    if (cue.textContent !== msg) cue.textContent = msg;
  }
  return false;
}
