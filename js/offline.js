let message = 'Проверяем файлы…',
  timer,
  listening = false;
export const offlineStatus = () => message;
function status(text, transient = true) {
  message = text;
  const label = document.getElementById('offlineStatus');
  if (label) label.textContent = text;
  const banner = document.getElementById('loading');
  clearTimeout(timer);
  banner.textContent = text;
  if (transient) timer = setTimeout(() => (banner.textContent = ''), 2600);
}
export async function connect(retry = false) {
  if (!('serviceWorker' in navigator)) {
    status('Для автономной игры откройте сайт через HTTPS.');
    return;
  }
  if (!listening) {
    navigator.serviceWorker.addEventListener('message', ({ data: d }) => {
      if (d?.type === 'progress')
        status('Подготавливаем игру для работы без интернета — ' + d.n + '%', false);
      if (d?.type === 'failed') status('Сохранены не все файлы. Повторите загрузку в настройках.');
      if (d?.type === 'ready') {
        const ready = 'Всё готово! Можно играть без интернета';
        if (d.changed || retry || sessionStorage.getItem('ready') !== d.version) {
          status(ready);
          sessionStorage.setItem('ready', d.version);
        } else {
          message = ready;
          document.getElementById('loading').textContent = '';
          const el = document.getElementById('offlineStatus');
          if (el) el.textContent = ready;
        }
      }
    });
    listening = true;
  }
  try {
    if (retry) status('Проверяем файлы…', false);
    const reg = await navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' });
    if (retry) await reg.update().catch(() => {});
    if (reg.installing)
      reg.installing.addEventListener('statechange', (e) => {
        if (e.target.state === 'redundant') status('Загрузка прервана. Повторите её в настройках.');
      });
    const worker = reg.installing || reg.waiting || reg.active;
    worker?.postMessage({ type: 'check', retry });
  } catch {
    status('Не удалось подготовить игру. Повторите загрузку в настройках.');
  }
}
