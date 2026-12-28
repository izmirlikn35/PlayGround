const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { cards } = require('./cards.js');
const root = __dirname;
const rooms = new Map();
const mime = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'application/javascript; charset=utf-8', '.svg': 'image/svg+xml' };

function shuffle(items) {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
function newGame() {
  const decks = [shuffle(Array.from({ length: 30 }, (_, i) => i + 1)), shuffle(Array.from({ length: 30 }, (_, i) => i + 61))];
  const hands = [decks[0].splice(0, 4), decks[1].splice(0, 4)];
  return { status: 'waiting', current: 0, round: 1, mana: [1, 0], maxMana: [1, 0], hp: [30, 30], decks, hands, boards: [[], []], event: null, eventId: 0, winner: null };
}
function roomView(room, playerId) {
  const viewer = room.players.findIndex(p => p.id === playerId);
  const game = room.game;
  return {
    code: room.code, status: game.status, current: game.current, round: game.round, mana: game.mana, maxMana: game.maxMana,
    hp: game.hp, boards: game.boards, event: game.event, eventId: game.eventId, winner: game.winner,
    players: room.players.map((p, i) => ({ name: p.name, index: i, hand: i === viewer ? game.hands[i] : [], handCount: game.hands[i].length, deckCount: game.decks[i].length }))
  };
}
function fail(res, status, message) { res.writeHead(status, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ error: message })); }
function send(res, status, body) { res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', 'Access-Control-Allow-Origin': '*' }); res.end(JSON.stringify(body)); }
function readBody(req) { return new Promise((resolve, reject) => { let raw = ''; req.on('data', c => { raw += c; if (raw.length > 20000) reject(new Error('Too large')); }); req.on('end', () => { try { resolve(JSON.parse(raw || '{}')); } catch { reject(new Error('Invalid JSON')); } }); req.on('error', reject); }); }
function codeFor() { let code; do { code = Math.random().toString(36).slice(2, 6).toUpperCase(); } while (rooms.has(code)); return code; }

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  if (req.method === 'OPTIONS') { res.writeHead(204, { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'Content-Type', 'Access-Control-Allow-Methods': 'GET,POST,OPTIONS' }); return res.end(); }
  try {
    if (url.pathname === '/api/rooms' && req.method === 'POST') {
      const body = await readBody(req), name = String(body.name || 'Gezgin').trim().slice(0, 18) || 'Gezgin';
      const room = { code: codeFor(), players: [{ id: String(body.playerId || crypto.randomUUID()), name }], game: newGame() };
      rooms.set(room.code, room);
      return send(res, 201, { room: roomView(room, room.players[0].id), playerId: room.players[0].id, playerIndex: 0 });
    }
    const match = url.pathname.match(/^\/api\/rooms\/([A-Z0-9]+)(?:\/(join|action))?$/i);
    if (match) {
      const code = match[1].toUpperCase(), operation = match[2], room = rooms.get(code);
      if (!room) return fail(res, 404, 'Bu oda bulunamadı.');
      if (req.method === 'GET' && !operation) {
        const playerId = url.searchParams.get('playerId'), index = room.players.findIndex(p => p.id === playerId);
        if (index < 0) return fail(res, 403, 'Bu odaya katılmanız gerekiyor.');
        return send(res, 200, { room: roomView(room, playerId), playerId, playerIndex: index });
      }
      if (req.method === 'POST' && operation === 'join') {
        const body = await readBody(req), existing = room.players.findIndex(p => p.id === body.playerId);
        if (existing >= 0) return send(res, 200, { room: roomView(room, body.playerId), playerId: body.playerId, playerIndex: existing });
        if (room.players.length >= 2) return fail(res, 409, 'Bu oda dolu.');
        const id = String(body.playerId || crypto.randomUUID()), name = String(body.name || 'Gezgin').trim().slice(0, 18) || 'Gezgin';
        room.players.push({ id, name }); room.game.status = 'playing'; room.game.maxMana[1] = 1; room.game.mana[1] = 1;
        room.game.event = { type: 'joined', actor: 1, id: ++room.game.eventId };
        return send(res, 200, { room: roomView(room, id), playerId: id, playerIndex: 1 });
      }
      if (req.method === 'POST' && operation === 'action') {
        const body = await readBody(req), actor = room.players.findIndex(p => p.id === body.playerId), game = room.game;
        if (actor < 0) return fail(res, 403, 'Bu odaya katılmanız gerekiyor.');
        if (game.status !== 'playing') return fail(res, 409, 'Rakibin odaya katılması bekleniyor.');
        if (game.winner !== null) return fail(res, 409, 'Oyun sona erdi.');
        if (actor !== game.current) return fail(res, 409, 'Sıra rakibinizde.');
        if (body.action === 'play') {
          const cardId = Number(body.cardId), hand = game.hands[actor], pos = hand.indexOf(cardId), card = cards[cardId - 1];
          if (!card || pos < 0) return fail(res, 400, 'Bu kart elinizde değil.');
          if (card.cost > game.mana[actor]) return fail(res, 400, 'Bu kart için yeterli kristaliniz yok.');
          if (game.boards[actor].length >= 5) return fail(res, 400, 'Sahanız dolu.');
          game.mana[actor] -= card.cost; hand.splice(pos, 1);
          const unit = { uid: `${game.eventId + 1}-${cardId}-${Date.now()}`, cardId, attack: card.attack, health: card.health, maxHealth: card.health };
          game.boards[actor].push(unit);
          const target = game.boards[1 - actor][0];
          let damage = 0, defeated = null, direct = 0;
          if (target) {
            target.health -= card.attack; damage = card.attack;
            unit.health -= target.attack;
            if (target.health <= 0) { defeated = target.uid; game.boards[1 - actor].shift(); }
            if (unit.health <= 0) game.boards[actor] = game.boards[actor].filter(x => x.uid !== unit.uid);
          } else { game.hp[1 - actor] = Math.max(0, game.hp[1 - actor] - card.attack); direct = card.attack; }
          if (game.hp[1 - actor] <= 0) { game.status = 'finished'; game.winner = actor; }
          game.event = { type: 'attack', actor, cardId, unitId: unit.uid, targetId: target?.uid || null, damage, direct, defeated, id: ++game.eventId };
        } else if (body.action === 'end') {
          const next = 1 - actor; game.current = next; game.round++;
          if (room.players[next]) {
            game.maxMana[next] = Math.min(10, game.maxMana[next] + 1); game.mana[next] = game.maxMana[next];
            if (game.decks[next].length) game.hands[next].push(game.decks[next].shift());
          }
          game.event = { type: 'turn', actor: next, id: ++game.eventId };
        } else return fail(res, 400, 'Geçersiz hamle.');
        return send(res, 200, { room: roomView(room, body.playerId) });
      }
    }
    if (req.method !== 'GET') return fail(res, 404, 'Bulunamadı.');
    const pathname = url.pathname === '/' ? '/index.html' : decodeURIComponent(url.pathname);
    const file = path.resolve(root, `.${pathname}`);
    if (!file.startsWith(root + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) return fail(res, 404, 'Dosya bulunamadı.');
    res.writeHead(200, { 'Content-Type': mime[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
    fs.createReadStream(file).pipe(res);
  } catch (error) { console.error(error); fail(res, 400, error.message || 'İstek işlenemedi.'); }
});
const crypto = require('node:crypto');
const port = Number(process.env.PORT || 3000);
server.listen(port, '0.0.0.0', () => console.log(`Yankı Arenası hazır: http://0.0.0.0:${port}`));
