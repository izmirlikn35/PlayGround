(() => {
  const app = document.getElementById('app');
  const toast = document.getElementById('toast');
  const catalog = CardLore.cards;
  const $ = (selector, root = document) => root.querySelector(selector);
  const storedId = sessionStorage.getItem('yanki-player-id') || (crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`);
  sessionStorage.setItem('yanki-player-id', storedId);
  let playerId = storedId, playerIndex = null, roomCode = '', roomState = null, pollTimer = null, lastEventId = 0, toastTimer;
  let busy = false;

  function notify(message) {
    toast.textContent = message; toast.classList.add('show'); clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove('show'), 2600);
  }
  async function request(path, options = {}) {
    const response = await fetch(path, { ...options, headers: { 'Content-Type': 'application/json', ...(options.headers || {}) } });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || 'Bağlantı kurulamadı.');
    return data;
  }
  const post = (path, body) => request(path, { method: 'POST', body: JSON.stringify(body) });
  function setPlayer(result) {
    roomCode = result.room.code; playerId = result.playerId; playerIndex = result.playerIndex; roomState = result.room;
    sessionStorage.setItem('yanki-player-id', playerId); sessionStorage.setItem('yanki-room', roomCode);
    lastEventId = roomState.eventId || 0;
    history.replaceState({}, '', `${location.pathname}?room=${roomCode}`);
    renderGame(); startPolling();
  }
  function stopPolling() { if (pollTimer) clearInterval(pollTimer); pollTimer = null; }
  function startPolling() {
    stopPolling(); pollTimer = setInterval(loadRoom, 900); loadRoom();
  }
  async function loadRoom() {
    if (!roomCode || document.hidden) return;
    try {
      const result = await request(`/api/rooms/${roomCode}?playerId=${encodeURIComponent(playerId)}`);
      playerIndex = result.playerIndex;
      updateRoom(result.room);
    } catch (error) {
      stopPolling(); roomCode = ''; sessionStorage.removeItem('yanki-room'); renderLobby(); notify(error.message);
    }
  }
  function updateRoom(next) {
    if (!next) return;
    const changed = !roomState || JSON.stringify(next) !== JSON.stringify(roomState);
    const oldEvent = lastEventId;
    roomState = next;
    if (changed) renderGame();
    if (next.event && next.eventId > oldEvent) {
      lastEventId = next.eventId;
      if (next.event.type === 'attack') animateAttack(next.event);
      if (next.event.type === 'joined') notify('Rakibin arenaya katıldı. Düello başlıyor!');
      if (next.event.type === 'turn') notify(next.event.actor === playerIndex ? 'Sıra sende — kristallerin yenilendi.' : 'Rakibin turu başladı.');
    }
  }
  async function createRoom(name) {
    if (busy) return; busy = true;
    try { setPlayer(await post('/api/rooms', { name, playerId })); }
    catch (error) { notify(error.message); }
    finally { busy = false; }
  }
  async function joinRoom(code, name) {
    if (busy) return; busy = true;
    try { setPlayer(await post(`/api/rooms/${encodeURIComponent(code.toUpperCase())}/join`, { name, playerId })); }
    catch (error) { notify(error.message); }
    finally { busy = false; }
  }
  function nameField() { return $('#player-name')?.value.trim() || 'Gezgin'; }

  function renderLobby() {
    stopPolling(); roomState = null; playerIndex = null; roomCode = '';
    const paramCode = new URLSearchParams(location.search).get('room') || '';
    app.innerHTML = `<section class="lobby">
      <div class="lobby-copy"><span class="eyebrow">İKİ KAHRAMAN. TEK ARENA.</span><h1>YANKI<br><span>ARENASI</span></h1><p class="lead">Karttan doğan kahramanlar, sahada gerçek bir çarpışmaya dönüşüyor. Rakibinle aynı ağda buluş, hamleni yap ve efsaneni yaz.</p>
      <div class="feature-row"><span><b>✦</b> 150 özgün kahraman</span><span><b>◇</b> Taktik düello</span></div>
      <div class="lobby-art" aria-label="Özgün kahraman kartları"></div></div>
      <section class="lobby-panel"><span class="eyebrow">YENİ BİR DÜELLO</span><h2 class="panel-heading">Arena kapısı açık</h2><p class="panel-sub">Bir oda kur ya da arkadaşının koduyla katıl.</p>
        <label class="field-label" for="player-name">Arenadaki adın</label><input class="text-field" id="player-name" maxlength="18" placeholder="Örn. Yıldız Gezgini" autocomplete="nickname">
        <button class="button-primary" id="create-room">✦ &nbsp; Yeni oda kur</button>
        <div class="divider">VEYA ODAYA KATIL</div>
        <div class="join-row"><input class="text-field" id="room-code-input" maxlength="4" placeholder="KOD" value="${escapeAttr(paramCode.toUpperCase())}" aria-label="Oda kodu"><button class="button-secondary" id="join-room">Katıl&nbsp; →</button></div>
        <button class="archive-button" id="open-archive">✧ &nbsp; Kahraman arşivi <b>150</b> <span>Göz at →</span></button>
        <p class="network-note">Arkadaşınla aynı Wi-Fi ağında, bu adresi paylaşarak oyna.</p>
      </section></section>`;
    const art = $('.lobby-art');
    [catalog[1], catalog[74], catalog[128]].forEach(card => art.insertAdjacentHTML('beforeend', `<div class="preview-card"><div class="preview-inner"><div class="preview-art">${CardLore.portrait(card)}</div><div class="preview-name">${card.name}</div><div class="preview-role">${card.role}</div><div class="preview-stats"><span>⚔ ${card.attack}</span><span>♥ ${card.health}</span></div><span class="preview-cost">${card.cost}</span><span class="preview-count">ARENA KAHRAMANI</span></div></div>`));
    $('#create-room').onclick = () => createRoom(nameField());
    $('#join-room').onclick = () => {
      const code = $('#room-code-input').value.trim().toUpperCase();
      if (code.length !== 4) return notify('Dört harfli oda kodunu gir.');
      joinRoom(code, nameField());
    };
    $('#room-code-input').addEventListener('input', event => { event.target.value = event.target.value.replace(/[^a-z0-9]/gi, '').toUpperCase(); });
    $('#room-code-input').addEventListener('keydown', event => { if (event.key === 'Enter') $('#join-room').click(); });
    $('#open-archive').onclick = openArchive;
  }
  function escapeAttr(value) { return String(value).replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]); }
  function openArchive() {
    const modal = $('#modal');
    modal.innerHTML = `<section class="archive-modal"><button class="modal-close" id="archive-close" aria-label="Kapat">×</button><span class="eyebrow">KAHRAMAN KATALOĞU · 150 KART</span><h2>Yüzlerce kader, tek arena.</h2><p>Her kart; portresi, unvanı ve kendine özgü saldırı gücüyle özgün bir kahramandır.</p><input class="text-field archive-search" id="archive-search" placeholder="İsim veya unvan ara…" aria-label="Kahraman ara"><div class="archive-count" id="archive-count"></div><div class="archive-grid" id="archive-grid"></div></section>`;
    modal.classList.remove('hidden');
    const search = $('#archive-search');
    const paint = () => {
      const term = search.value.trim().toLocaleLowerCase('tr');
      const results = catalog.filter(card => `${card.name} ${card.role}`.toLocaleLowerCase('tr').includes(term));
      $('#archive-count').textContent = `${results.length} kahraman`;
      $('#archive-grid').innerHTML = results.map(card => `<article class="archive-card"><div class="archive-portrait">${CardLore.portrait(card)}</div><div class="archive-card-name">${card.name}</div><div class="archive-role">${card.role}</div><div class="archive-stats"><span>◈ ${card.cost}</span><span>⚔ ${card.attack}</span><span>♥ ${card.health}</span></div></article>`).join('');
    };
    paint(); search.oninput = paint; $('#archive-close').onclick = () => modal.classList.add('hidden');
  }
  function strip(index, player, opponent) {
    const mine = index === playerIndex, count = roomState.mana[index] || 0, max = roomState.maxMana[index] || 0;
    const playingTurn = roomState.status === 'playing' && roomState.current === index;
    const mana = Array.from({ length: Math.max(1, max) }, (_, i) => `<i class="mana-gem ${i < count ? 'full' : ''}"></i>`).join('');
    return `<div class="player-strip"><div class="avatar-seal">${escapeAttr((player.name || '?').slice(0, 1).toLocaleUpperCase('tr'))}</div><div class="player-info"><div class="player-name">${escapeAttr(player.name || (opponent ? 'Rakip bekleniyor' : 'Gezgin'))}</div><div class="player-caption">${mine ? 'ARENA KAHRAMANIN' : 'KARŞI ARENA'} · ${mine ? player.deckCount : player.handCount} KART</div></div><div class="hp-pill"><span class="hp-icon">♥</span>${roomState.hp[index]}</div><div class="mana-row" aria-label="Kristal ${count}/${max}">${mana}</div><div class="turn-note ${playingTurn ? 'active' : ''}">${playingTurn ? 'SENİN TURUN' : roomState.status === 'waiting' && opponent ? 'RAKİP BEKLENİYOR' : 'BEKLEMEDE'}</div></div>`;
  }
  function unitMarkup(unit, isOpponent) {
    const card = CardLore.byId[unit.cardId];
    return `<article class="unit-slot ${isOpponent ? 'enemy-unit' : ''}" title="${escapeAttr(card.name)} · ${unit.attack} saldırı / ${unit.health} can"><div class="unit-portrait">${CardLore.portrait(card)}</div><div class="unit-name">${card.name}</div><div class="unit-role">${card.role}</div><span class="unit-stat">${unit.attack}</span><span class="unit-stat health">${unit.health}</span></article>`;
  }
  function boardRow(index, isOpponent) {
    const units = roomState.boards[index] || [];
    return `<div class="board-row ${isOpponent ? 'opponent' : 'mine'}">${units.map(unit => unitMarkup(unit, isOpponent)).join('')}${Array.from({ length: Math.max(0, 5 - units.length) }, () => '<div class="empty-slot">✧</div>').join('')}</div>`;
  }
  function handCard(id) {
    const card = CardLore.byId[id];
    if (!card) return '';
    const playable = roomState.current === playerIndex && roomState.status === 'playing' && roomState.mana[playerIndex] >= card.cost && roomState.boards[playerIndex].length < 5;
    return `<button class="hand-card ${playable ? '' : 'unplayable'}" data-card-id="${id}" title="${escapeAttr(card.name)} · Bedel ${card.cost} · Saldırı ${card.attack} · Can ${card.health}" ${playable ? '' : 'aria-disabled="true"'}><span class="card-cost">${card.cost}</span><div class="card-inner"><div class="card-art">${CardLore.portrait(card)}</div><div class="card-title">${card.name}</div><div class="card-role">${card.role}</div><div class="card-stats"><span class="card-stat">${card.attack}</span><span class="card-stat health">${card.health}</span></div><div class="card-footer">ARENA KAHRAMANI</div></div></button>`;
  }
  function renderGame() {
    if (!roomState || playerIndex === null) return renderLobby();
    const topIndex = 1 - playerIndex, mine = roomState.players[playerIndex], enemy = roomState.players[topIndex];
    const hasEnemy = Boolean(enemy), active = roomState.status === 'playing' && roomState.current === playerIndex && roomState.winner === null;
    app.innerHTML = `<section class="game-wrap"><div class="game-head"><div class="room-label">ARENA KODU <b>${roomState.code}</b></div><div class="room-actions"><button class="small-btn share-btn" id="share-room">↗ <span>DAVETİ PAYLAŞ</span></button><button class="small-btn" id="leave-room">ÇIKIŞ</button></div></div>
      <section class="table">${strip(topIndex, enemy || { name: 'Rakip bekleniyor', handCount: 0, deckCount: 0 }, true)}
        ${boardRow(topIndex, true)}<div class="center-ribbon"><div class="round-chip">${roomState.status === 'playing' ? `DÜELLO · TUR ${roomState.round}` : 'ARENA HAZIR'}<span class="arena-status">${roomState.status === 'playing' ? '✦' : '· RAKİP BEKLENİYOR ·'}</span></div></div>
        <div class="board-divider"></div>${boardRow(playerIndex, false)}${strip(playerIndex, mine, false)}
        <div class="hand-area"><div class="hand-head"><span>ELİNDEKİ KAHRAMANLAR</span><span class="hand-count">${mine.handCount} / ${mine.deckCount} DESTEDEN</span></div><div class="hand">${mine.hand.map(handCard).join('')}</div></div>
        <span class="action-hint">${active ? 'Hamleni tamamladığında' : roomState.status === 'waiting' ? 'Arkadaşın katılınca başlayacak' : 'Rakibin hamlesi bekleniyor'}</span><button class="end-turn" id="end-turn" ${active ? '' : 'disabled'}>${roomState.winner !== null ? 'DÜELLO BİTTİ' : 'TURU BİTİR  →'}</button>
        ${roomState.status === 'waiting' ? `<div class="waiting-banner"><span class="eyebrow">ARKADAŞINI DAVET ET</span><h3>Arena hazır</h3><p>Aynı Wi-Fi ağındaki arkadaşına oda kodunu ya da bu sayfanın adresini gönder.</p><div class="room-code">${roomState.code}</div><button class="button-secondary" id="waiting-share">↗ &nbsp; Davet bağlantısını kopyala</button></div>` : ''}
        ${roomState.status === 'finished' ? `<div class="waiting-banner finish-banner"><span class="eyebrow">DÜELLO SONUCU</span><h3>${roomState.winner === playerIndex ? 'Zafer senin!' : 'Rakibin kazandı'}</h3><p>${roomState.winner === playerIndex ? 'Arenanın yankısı senin adını taşıyor.' : 'Bir sonraki düelloda kaderi değiştir.'}</p><button class="button-secondary" id="back-lobby">Yeni oda kur</button></div>` : ''}
      </section></section>`;
    $('.hand').querySelectorAll('[data-card-id]').forEach(button => button.addEventListener('click', () => {
      if (button.classList.contains('unplayable')) return;
      playCard(Number(button.dataset.cardId));
    }));
    $('#end-turn').onclick = endTurn;
    $('#share-room').onclick = shareRoom; $('#waiting-share')?.addEventListener('click', shareRoom);
    $('#leave-room').onclick = () => { stopPolling(); sessionStorage.removeItem('yanki-room'); history.replaceState({}, '', location.pathname); renderLobby(); };
    $('#back-lobby')?.addEventListener('click', () => { stopPolling(); sessionStorage.removeItem('yanki-room'); history.replaceState({}, '', location.pathname); renderLobby(); });
  }
  async function shareRoom() {
    const link = `${location.origin}${location.pathname}?room=${roomCode}`;
    try { await navigator.clipboard.writeText(link); notify('Davet bağlantısı kopyalandı.'); }
    catch { notify(`Oda kodun: ${roomCode} · Bu adresi arkadaşınla paylaş.`); }
  }
  async function performAction(action, cardId) {
    if (busy) return; busy = true;
    try {
      const result = await post(`/api/rooms/${roomCode}/action`, { playerId, action, cardId });
      updateRoom(result.room);
    } catch (error) { notify(error.message); loadRoom(); }
    finally { busy = false; }
  }
  function playCard(cardId) { performAction('play', cardId); }
  function endTurn() { performAction('end'); }
  function animateAttack(event) {
    const card = CardLore.byId[event.cardId]; if (!card) return;
    const fx = document.createElement('div'); fx.className = `combat-fx ${event.actor !== playerIndex ? 'enemy' : ''}`;
    fx.innerHTML = `<div class="fx-frame">${CardLore.portrait(card)}<span class="fx-title">${card.name}</span><span class="fx-attack">⚔ ${card.attack}</span></div>`;
    document.body.appendChild(fx); setTimeout(() => fx.remove(), 1050);
    const hit = document.createElement('div'); hit.className = `impact ${event.actor !== playerIndex ? 'enemy-impact' : ''}`; hit.textContent = event.direct ? `−${event.direct} ♥` : event.damage ? `⚔ ${event.damage}` : '⚔';
    document.body.appendChild(hit); setTimeout(() => hit.remove(), 800);
  }
  $('#help-button').onclick = () => $('#modal').classList.remove('hidden');
  $('#modal-close').onclick = () => $('#modal').classList.add('hidden');
  $('#modal').addEventListener('click', event => { if (event.target.id === 'modal') event.currentTarget.classList.add('hidden'); });
  document.addEventListener('keydown', event => { if (event.key === 'Escape') $('#modal').classList.add('hidden'); });
  const savedCode = new URLSearchParams(location.search).get('room') || sessionStorage.getItem('yanki-room');
  if (savedCode && sessionStorage.getItem('yanki-room') === savedCode) {
    roomCode = savedCode.toUpperCase(); request(`/api/rooms/${roomCode}?playerId=${encodeURIComponent(playerId)}`).then(setPlayer).catch(() => renderLobby());
  } else renderLobby();
})();
