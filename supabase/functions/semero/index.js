import { create, move, view, Rule } from './game.js';
const url = Deno.env.get('SUPABASE_URL') + '/rest/v1/';
const key = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
const headers = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Cache-Control': 'no-store',
  'Content-Type': 'application/json',
};
const send = (v, status = 200) => new Response(JSON.stringify(v), { headers, status });
async function db(path, body, method = 'POST') {
  const r = await fetch(url + path, {
    method,
    headers: {
      'Content-Type': 'application/json',
      apikey: key,
      Authorization: 'Bearer ' + key,
      Prefer: 'return=representation',
    },
    body: JSON.stringify(body),
  });
  if (!r.ok) {
    const error = await r.json();
    console.error('Database', r.status, error.code);
    throw Error('Database');
  }
  const [row] = await r.json();
  return row;
}
const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const code = () => Array.from(crypto.getRandomValues(new Uint8Array(7)), (v) => alphabet[v % 32]).join('');
async function digest(v) {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(v));
  return Array.from(new Uint8Array(bytes), (n) => n.toString(16).padStart(2, '0')).join('');
}
Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers });
  if (req.method !== 'POST') return send({ error: 'POST' }, 405);
  try {
    // Guest authentication. A random 256-bit bearer secret stays on the
    // device. Only its digest is stored, scoped to this room.
    const raw = await req.text();
    if (raw.length > 40000) return send({ error: 'Слишком большой запрос' }, 413);
    const b = JSON.parse(raw);
    if (!b || typeof b.token !== 'string' || !/^[a-f0-9]{64}$/.test(b.token))
      return send({ error: 'Сессия недействительна' }, 401);
    if (b.action === 'create') {
      for (let k = 0; k < 3; k++) {
        const c = code(),
          device = await digest(c + b.token);
        const row = await db('rpc/semero_create', { room_code: c, initial: create(device, b.seat) });
        if (row) return send(view(row, device));
      }
      return send({ error: 'Слишком много комнат. Попробуй позже' }, 429);
    }
    if (typeof b.code !== 'string' || !/^[A-Z2-9]{7}$/.test(b.code)) throw new Rule('Проверь код комнаты');
    const device = await digest(b.code + b.token);
    // Compare and swap on the room revision. Recheck all rules on conflict,
    // including the step number, seat ownership and whether this vote was cast.
    for (let n = 0; n < 10; n++) {
      const row = await db('rpc/semero_read', { room_code: b.code, device });
      if (!row) return send({ error: 'Комната не найдена или её время истекло' }, 404);
      if (b.action === 'sync') return send(view(row, device, b.screen === true));
      if (b.screen) throw new Rule('Режим просмотра');
      move(row.state, device, b);
      const saved = await db(
        'semero_rooms?code=eq.' + row.code + '&channel=eq.' + row.channel + '&rev=eq.' + row.rev,
        { state: row.state, rev: row.rev + 1 },
        'PATCH'
      );
      if (saved) return send(view(saved, device));
      await new Promise((resolve) => setTimeout(resolve, 10 + Math.random() * 40));
    }
    return send({ error: 'Повтори действие' }, 409);
  } catch (e) {
    if (e instanceof Rule) return send({ error: e.message }, 409);
    if (e instanceof SyntaxError || e instanceof TypeError) return send({ error: 'Неверные данные' }, 400);
    return send({ error: 'Сервер временно недоступен' }, 503);
  }
});
