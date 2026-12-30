import { server, publicKey } from './connection.js';
const deviceKey = 'semero.device.v1';
let device;
function identity() {
  if (!device) {
    try {
      device = localStorage.getItem(deviceKey);
    } catch {}
    if (!device || !/^[0-9a-f]{64}$/.test(device)) {
      device = Array.from(crypto.getRandomValues(new Uint8Array(32)), (v) =>
        v.toString(16).padStart(2, '0')
      ).join('');
      try {
        localStorage.setItem(deviceKey, device);
      } catch {}
    }
  }
  return device;
}
export async function request(body) {
  const abort = new AbortController(),
    timeout = setTimeout(() => abort.abort(), 14000);
  const started = Date.now();
  try {
    const response = await fetch(server + '/functions/v1/semero', {
      method: 'POST',
      headers: { apikey: publicKey, 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...body, token: identity() }),
      signal: abort.signal,
      cache: 'no-store',
      credentials: 'omit',
    });
    const data = await response.json();
    if (!response.ok) {
      const error = new Error(data.error || 'Не удалось выполнить действие');
      error.status = response.status;
      throw error;
    }
    const lag = Date.now() - started;
    return { data, lag, offset: data.now + lag / 2 - Date.now() };
  } finally {
    clearTimeout(timeout);
  }
}
// Realtime only signals a new revision. Never trust a broadcast as game state.
// A periodic read also updates presence and covers suspended or blocked sockets.
export function listen(channel, refresh, reaction) {
  let socket,
    stopped = false,
    ref = 0,
    joined = false,
    heartbeat,
    retry,
    last = 0;
  function send(topic, event, payload) {
    if (socket?.readyState === 1)
      socket.send(JSON.stringify({ topic, event, payload, ref: String(++ref), join_ref: '1' }));
  }
  const topic = 'realtime:' + channel;
  function open() {
    if (!channel || stopped || document.hidden || !navigator.onLine || socket) return;
    const s = new WebSocket(
      server.replace('https:', 'wss:') +
        '/realtime/v1/websocket?apikey=' +
        encodeURIComponent(publicKey) +
        '&vsn=1.0.0'
    );
    socket = s;
    s.onopen = () => {
      if (s !== socket) return;
      ref = 0;
      last = Date.now();
      send(topic, 'phx_join', {
        config: { broadcast: { self: false, ack: false }, presence: { enabled: false }, private: false },
      });
      heartbeat = setInterval(() => {
        if (Date.now() - last > 48000) return s.close();
        send('phoenix', 'heartbeat', {});
      }, 20000);
    };
    s.onmessage = (e) => {
      if (s !== socket) return;
      let msg;
      try {
        msg = JSON.parse(e.data);
      } catch {
        return;
      }
      last = Date.now();
      if (msg.topic !== topic) return;
      if (msg.event === 'phx_reply' && msg.ref === '1') {
        joined = msg.payload?.status === 'ok';
        if (!joined) return s.close();
        refresh();
      } else if (msg.event === 'broadcast') {
        const { event, payload } = msg.payload || {};
        if (event === 'changed' && Number.isInteger(payload?.rev)) refresh(payload.rev);
        if (event === 'cheer') reaction(payload?.kind);
      } else if (['phx_error', 'phx_close'].includes(msg.event)) s.close();
    };
    s.onclose = () => {
      if (s !== socket) return;
      close();
      if (!stopped) retry = setTimeout(open, 5000);
    };
  }
  function close() {
    clearTimeout(retry);
    clearInterval(heartbeat);
    joined = false;
    const s = socket;
    socket = null;
    s?.close();
  }
  function wake() {
    if (document.hidden || !navigator.onLine) close();
    else {
      refresh();
      open();
    }
  }
  let n = 0;
  const poll = setInterval(() => {
    if (!document.hidden && navigator.onLine && (++n % 6 === 0 || !joined)) refresh();
  }, 2000);
  document.addEventListener('visibilitychange', wake);
  window.addEventListener('online', wake);
  window.addEventListener('offline', wake);
  open();
  return {
    cheer(kind) {
      if (joined) send(topic, 'broadcast', { type: 'broadcast', event: 'cheer', payload: { kind } });
      return joined;
    },
    stop() {
      stopped = true;
      clearInterval(poll);
      close();
      document.removeEventListener('visibilitychange', wake);
      window.removeEventListener('online', wake);
      window.removeEventListener('offline', wake);
    },
  };
}
