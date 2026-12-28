(function (root) {
  const given = ['Arel', 'Mira', 'Tavian', 'Sena', 'Orin', 'Liora', 'Daren', 'Neris', 'Eamon', 'Veya', 'Kael', 'Runa', 'Ilan', 'Sorel', 'Maelin'];
  const family = ['Veyr', 'Thorne', 'Calder', 'Morrow', 'Ashford', 'Vale', 'Rook', 'Dusk', 'Hallow', 'Merrow'];
  const roles = ['Gökyemin', 'Köz Bekçisi', 'Yol Bulucu', 'Fırtına Dokumacısı', 'Kalkan Ustası', 'Şafak Şifacısı', 'Gölge Avcısı', 'Demir Yeminli', 'Yıldız Kâşifi', 'Koruyucu'];
  const palettes = [
    ['#bb7451', '#442e40', '#e1b678'], ['#547b79', '#222f48', '#cfb177'], ['#9d7654', '#354450', '#d88e70'],
    ['#81627e', '#302b49', '#ddbd83'], ['#547092', '#28374f', '#c18b64'], ['#9b8658', '#3b3940', '#e4b894'],
    ['#735b4d', '#253b38', '#d5a475'], ['#aa665e', '#392e3a', '#d8b184']
  ];
  const cards = Array.from({ length: 150 }, (_, i) => {
    const n = i + 1, p = palettes[(n * 7 + Math.floor(n / 3)) % palettes.length];
    const attack = 1 + ((n * 7 + Math.floor(n / 4)) % 7);
    const health = 2 + ((n * 11 + Math.floor(n / 5)) % 8);
    return {
      id: n, name: `${given[Math.floor(i / 10)]} ${family[i % 10]}`, role: roles[(n * 3 + Math.floor(n / 10)) % roles.length],
      cost: Math.min(6, Math.max(1, Math.ceil((attack + health - 4) / 2.6))), attack, health,
      palette: p, hair: ['#241e25', '#543729', '#c4a26d', '#8e4c3c', '#373f4a', '#b9b8ae'][(n * 5) % 6],
      beard: n % 3 === 0, mark: n % 4 === 0, motif: ['✦', '◈', '✧', '⌁', '❋'][(n * 3) % 5]
    };
  });
  const byId = Object.fromEntries(cards.map(card => [card.id, card]));
  function portrait(card, large) {
    const [cloth, bg, skin] = card.palette;
    const hair = card.hair;
    const beard = card.beard ? `<path d="M39 70 Q50 83 61 70 L58 79 Q50 87 42 79Z" fill="${hair}"/>` : '';
    const mark = card.mark ? '<path d="M48 39l2-4 2 4 4 1-4 2-2 4-2-4-4-2z" fill="#efd49a"/>' : '';
    return `<svg viewBox="0 0 100 112" class="portrait ${large ? 'portrait-large' : ''}" role="img" aria-label="${card.name}"><defs><linearGradient id="g${card.id}" x2="0" y2="1"><stop stop-color="${bg}"/><stop offset="1" stop-color="#182535"/></linearGradient><radialGradient id="s${card.id}" cx="50%" cy="38%"><stop stop-color="${skin}"/><stop offset="1" stop-color="#a66f58"/></radialGradient></defs><path fill="url(#g${card.id})" d="M0 0h100v112H0z"/><circle cx="50" cy="48" r="34" fill="${cloth}" opacity=".28"/><path fill="${cloth}" d="M9 112q4-28 23-34l18-5 19 5q19 7 23 34z"/><path fill="#ddc38e" opacity=".86" d="M41 76l9 11 10-11-3-8H44z"/><path fill="url(#s${card.id})" d="M35 35q1-18 15-18t15 18v20q-2 19-15 22-13-3-15-22z"/><path fill="${hair}" d="M33 42q-8-28 17-31 23 2 19 29l-5-8-5-10q-13 10-26 9z"/><path fill="${hair}" d="M34 39q-9 9-4 22l6 4-1-17zm32 0q9 9 4 22l-6 4 1-17z"/><ellipse cx="42" cy="49" rx="3.4" ry="2.8" fill="#fff4d8"/><ellipse cx="58" cy="49" rx="3.4" ry="2.8" fill="#fff4d8"/><circle cx="42" cy="49" r="1.5" fill="#293541"/><circle cx="58" cy="49" r="1.5" fill="#293541"/><path d="M44 62q6 4 12 0" fill="none" stroke="#794b42" stroke-width="1.8" stroke-linecap="round"/>${beard}${mark}<path d="M27 102q23-12 46 0" fill="none" stroke="#f4d9a0" stroke-opacity=".4" stroke-width="1"/><text x="50" y="105" text-anchor="middle" fill="#f5d89a" font-size="10">${card.motif}</text></svg>`;
  }
  const api = { cards, byId, portrait };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.CardLore = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
