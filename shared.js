// Shared by the host screen (host.html) and the players' phones (index.html).
import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js';
import {
  getDatabase, ref, set, get, update, remove, push, onValue, onChildAdded, onDisconnect,
  runTransaction, serverTimestamp, off
} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js';

export const db = getDatabase(initializeApp({
  databaseURL: 'https://la-gran-competencia-musical-default-rtdb.firebaseio.com',
  projectId: 'la-gran-competencia-musical'
}));
export { ref, set, get, update, remove, push, onValue, onChildAdded, onDisconnect, runTransaction, serverTimestamp, off };
export const R = (code, path = '') => ref(db, `rooms/${code}${path ? '/' + path : ''}`);

export const $ = (s, el = document) => el.querySelector(s);
export const $$ = (s, el = document) => [...el.querySelectorAll(s)];
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const norm = s => (s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]/g, '');
export const sleep = ms => new Promise(r => setTimeout(r, ms));
export const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
export const store = {
  get(k, d) { try { return JSON.parse(localStorage.getItem('lgcm-' + k)) ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem('lgcm-' + k, JSON.stringify(v)); } catch {} }
};
export function myId() {
  let id = store.get('pid', null);
  if (!id) { id = 'p' + Math.random().toString(36).slice(2, 10); store.set('pid', id); }
  return id;
}
export const CODE_RX = /^[A-Z0-9]{4,6}$/;
export const newCode = () => Array.from({ length: 4 }, () => 'ABCDEFGHJKLMNPQRSTUVWXYZ'[Math.random() * 24 | 0]).join('');

export const GENRES = {
  rock: 'Rock nacional', pop: 'Pop', urbano: 'Urbano argentino', reggaeton: 'Reggaetón latino',
  cumbia: 'Cumbia', cuarteto: 'Cuarteto', romantico: 'Románticos', folklore: 'Folklore', tango: 'Tango', alternativo: 'Alternativo'
};
export const GENRE_COLOR = {
  rock: '#e0483b', pop: '#ff5fb3', urbano: '#8b5cff', reggaeton: '#ff9a1f', cumbia: '#22c7a9',
  cuarteto: '#3fa2ff', romantico: '#ff4d6d', folklore: '#c9a227', tango: '#b86b3c', alternativo: '#9be15d'
};
export const EMOJIS = ['🔥', '😍', '🙌', '😂', '💀', '🤮', '😴', '🥵'];

// Deezer cover art: the catalog stores the cover hash ("al"), so covers load without an API call.
export const cover = (al, size = 500) => al ? `https://e-cdns-images.dzcdn.net/images/cover/${al}/${size}x${size}-000000-80-0-0.jpg` : '';

/* ---------- Deezer (JSONP: works from any static page) ---------- */
let jpN = 0;
export function getJSON(u) {
  return new Promise((ok, bad) => {
    const cb = '__jp' + Date.now().toString(36) + (++jpN), sc = document.createElement('script');
    const done = v => { clearTimeout(t); delete window[cb]; sc.remove(); v instanceof Error ? bad(v) : ok(v); };
    const t = setTimeout(() => done(new Error('timeout')), 10000);
    window[cb] = done; sc.onerror = () => done(new Error('net'));
    sc.src = u + (u.includes('?') ? '&' : '?') + 'output=jsonp&callback=' + cb; document.head.appendChild(sc);
  });
}
const DZ = 'https://api.deezer.com/';
const alOf = u => (String(u || '').match(/cover\/([0-9a-f]{32})\//) || [])[1] || '';
export const fromDz = r => ({ dz: r.id, t: r.title_short || r.title, a: r.artist && r.artist.name, al: r.album ? (r.album.md5_image || alOf(r.album.cover_medium)) : '' });
export async function searchSongs(q) {
  const r = await getJSON(`${DZ}search?q=${encodeURIComponent(q)}&limit=15`);
  return (r.data || []).filter(x => x.preview).map(fromDz);
}
// Preview links expire after ~15 minutes, so they are fetched right before playing.
// Songs whose 30 s Deezer clip starts too early: second of the clip to start at (Deezer id -> seconds).
const CLIP_START = {
  3246908721: 15, // Serú Girán - Viernes, 3AM
};
const prevCache = {};
export function preview(dz, force) {
  const c = prevCache[dz];
  if (c && !force && Date.now() - c.t < 8 * 60e3) return c.p;
  const p = getJSON(`${DZ}track/${dz}`).then(r => {
    const u = (r && r.preview) || '', s = CLIP_START[dz];
    return u && s ? `${u}#t=${s}` : u; // media fragment: the browser starts playing at that second
  }).catch(() => '');
  prevCache[dz] = { t: Date.now(), p };
  return p;
}

/* ---------- avatars: own stylized drawings, each a caricature of an artist's iconic look ---------- */
// Each avatar: n (display name), bg, sk (skin), hc (hair; hg = custom hair gradient), w (face half-width),
// f (face options) and layer functions: bk (back hair), bd (clothes), fx (facial hair), fr (front hair/hats), ac (accessories).
let avSeq = 0;
const avR = v => Math.round(v * 10) / 10;
const avSh = (c, p) => { const n = parseInt(c.slice(1), 16); return '#' + [n >> 16, n >> 8 & 255, n & 255].map(v => Math.round(p > 0 ? v + (255 - v) * p : v * (1 + p)).toString(16).padStart(2, '0')).join(''); };
const avMir = (d, a = '') => `<path d="${d}"${a}/><path d="${d}"${a} transform="matrix(-1 0 0 1 100 0)"/>`;
const avHL = (d, o = .3, w = 1.4, c = '#fff') => `<path d="${d}" fill="none" stroke="${c}" stroke-opacity="${o}" stroke-width="${w}" stroke-linecap="round"/>`;
const avBody = (c, x = '') => `<path d="M4 100C6 86 19 78.5 36 77.5H64C81 78.5 94 86 96 100V104H4Z" fill="${c}"/>${x}`;
const avCloud = (P, r = 1) => `M${P[0]}${P.slice(1).map(p => `A${r} ${r} 0 0 1 ${p}`).join('')}Z`; // clockwise points -> curly scalloped outline
const avCurls = (g, L, hl = 1) => `<g fill="${g.h}" stroke="${avSh(g.hc, -.5)}" stroke-width=".7">${L.map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}"/>`).join('')}</g>` +
  (hl ? avHL(L.map(([x, y, r]) => `M${avR(x - r * .55)} ${avR(y - r * .15)}q${avR(r * .3)} ${avR(-r * .5)} ${avR(r * .85)} ${avR(-r * .3)}`).join(''), .22, 1) : '');
const avHoops = (w, r = 4.5, c = '#f6c026') => `<g fill="none" stroke="${c}" stroke-width="1.6"><circle cx="${avR(50 - w)}" cy="${avR(51 + r)}" r="${r}"/><circle cx="${avR(50 + w)}" cy="${avR(51 + r)}" r="${r}"/></g>`;
const avRound = (r, f, s, sw = 1) => `<g fill="${f}" stroke="${s}" stroke-width="${sw}"><circle cx="43" cy="46.5" r="${r}"/><circle cx="57" cy="46.5" r="${r}"/></g><path d="M${avR(43 + r)} 46q${avR(7 - r)} -1.4 ${avR(14 - 2 * r)} 0" fill="none" stroke="${s}" stroke-width="${sw}"/>`;
const avStar = (x, y, s = 1, c = '#fff') => { const a = avR(s), b = avR(3 * s); return `<path d="M${x} ${avR(y - 4 * s)}l${a} ${b} ${b} ${a}-${b} ${a}-${a} ${b}-${a}-${b}-${b}-${a} ${b}-${a}z" fill="${c}"/>`; };
const avHeart = (x, y, s, c) => `<path transform="translate(${x} ${y}) scale(${s})" d="M0 3C-3 0-5-2.5-3.5-4.5S0-4.5 0-2.5C0-4.5 2-6.5 3.5-4.5S3 0 0 3Z" fill="${c}"/>`;
const avBraids = L => `<path d="${L.join('')}" stroke="#140c08" stroke-width="5" fill="none" stroke-linecap="round"/><path d="${L.join('')}" stroke="#4d3324" stroke-width="3.9" stroke-dasharray="2.4 1" fill="none"/>`;
const AV_LOCK = 'M36.5 43C32.5 50 35.5 56 32.5 62C29.5 68 33.5 74 29.5 80C28.5 84 30 88 33 90C35 86.5 37 84 38.5 80C36.5 74 40.5 68 38.5 62C37 56 39.5 50 36.5 43Z';
const AV_LONG = 'M50 20C39 20 33 28 33 42L32.5 62C32 74 30 86 27 100H37.5C37.5 88 38 76 37.5 64L37 46C38.5 35 43 28 50 26Z';
const avLongBk = g => `<path d="M28 100V44C28 26 37 16 50 16S72 26 72 44V100Z" fill="${g.h}"/>`;
const avLongFr = g => `<g fill="${g.h}">${avMir(AV_LONG)}</g>` + avHL('M31 52q-1 22-2.5 44M69 52q1 22 2.5 44', .22, 1.4) + avHL('M38 26q6-4 11-4.5M62 26q-6-4-11-4.5', .28, 1.3);

export const AVATARS = [
  { n: 'Say No More', bg: '#3d6e8c', sk: '#f2d2b6', hc: '#17110e', w: 13.5, f: { m: 'n', nz: 1 },
    bk: g => `<path d="M34 64L28 58 30 53 25 47 29 42 26 35 31 28C33 22 36 19 40 17L38 11 45 14.5 49 9.5 53 14.5 59 11 60 17.5C64 19.5 67 23 69 28L74 35 71 42 75 47 70 53 72 58 66 64 63 55H37Z" fill="${g.h}"/>`,
    bd: () => avBody('#1d1b22', `<path d="M41 77.5L50 93 59 77.5Z" fill="#f3f1ec"/><path d="M48.9 80h2.2l1.1 10.5-2.2 2.8-2.2-2.8Z" fill="#111"/>` + avMir('M41.5 77L46 83 49.2 78.5Z', ' fill="#fff" stroke="#bbb" stroke-width=".5"') + avHL('M38.5 78L50 95M61.5 78L50 95', .18, 1.6)),
    fx: () => `<path d="M50 54.2c-3.2-2.1-8.6-2.1-11.4 1.5-1 1.3-.4 3.5 1.4 3.1 3.2-1.1 6.7-1.5 10-1z" fill="#f6f1e6" stroke="#2a201b" stroke-width=".6"/><path d="M50 54.2c3.2-2.1 8.6-2.1 11.4 1.5 1 1.3.4 3.5-1.4 3.1-3.2-1.1-6.7-1.5-10-1z" fill="#120d0b"/><path d="M42.5 56.2l-.5 1.6M45.3 55.4l-.3 1.8M47.8 55.2l-.1 1.8" stroke="#c9bfae" stroke-width=".6"/>`,
    fr: g => `<path d="M35.5 46C33.5 31 40 22.5 50 22.5S66.5 31 64.5 46L61 37 59 41 56 35.5 53 40.5 50 35 47 40 44 35.5 41 41 39 37Z" fill="${g.h}"/>` + avHL('M39 30q5-5 11-5M56 26q5 2 7 7', .25, 1.4) },
  { n: 'Gracias Totales', bg: '#1b4f8a', sk: '#ecc29c', hc: '#1d1512', w: 15.5, f: { m: 'n', bw: 1.8 },
    bk: g => `<path d="M29 60L26 50 28 41C26 28 33 17 44 13.5L47 10 52 12.5 57 10.5 60 14C70 17 75 27 73 40L75 49 71 58 66 55 64 47H36L34 55Z" fill="${g.h}"/>`,
    bd: () => avBody('#25242c', `<path d="M42 77.5H58L50 91Z" fill="#0c0c10"/>` + avMir('M36 77.5H42L50 91 47 97Z', ' fill="#35343f"') + avHL('M14 92q8-9 20-12', .12, 2)),
    fr: g => `<path d="M33.5 47C31 34 36 22 47 19.5C58 17 69 24 67 47L65 39 62 34C58 37 52 36 48 33.5C45 36 40 37 37 36.5C35 39 34 43 33.5 47Z" fill="${g.h}"/><path d="M48 33.5C46 38 45 41 41.5 43.5C46 42.5 49.5 39 51.5 35Z" fill="${g.h}"/>` + avHL('M38 26q6-6 15-6M60 22q5 3 6 10M44 15q4-2 8-1', .3, 1.5),
    ac: () => `<g fill="#1b2433" stroke="#c9a94a" stroke-width=".8">${avMir('M36.2 43.2h11.6c.7 0 1 .4.9 1.2-.5 4.6-2.7 7.6-6.2 7.6-3.8 0-6.2-3-6.9-7.4-.1-.9.1-1.4.6-1.4z')}</g><path d="M48.6 44.2q1.4-1 2.8 0M46 43.2h8" stroke="#c9a94a" stroke-width=".8" fill="none"/>` + avHL('M38.5 45.5l2.5 4M52.7 45.5l2.5 4', .35, 1.1) },
  { n: 'El Flaco', bg: '#2f855a', sk: '#f0c8a2', hc: '#2a1a12', w: 13.5, f: { m: 's', bw: 1.8 },
    bk: g => `<path d="M50 15C36 15 27.5 24 27.5 38C27.5 46 23.5 50 25.5 56C27 61 22.5 66 24.5 72C26 77 22.5 81 24.5 86H75.5C77.5 81 74 77 75.5 72C77.5 66 73 61 74.5 56C76.5 50 72.5 46 72.5 38C72.5 24 64 15 50 15Z" fill="${g.h}"/>`,
    bd: g => avBody('#e6dccb', `<path d="M42 77.5L50 87 58 77.5Z" fill="${g.sk}"/>` + avMir('M41 77L50 87.5 46 89 39.5 78Z', ' fill="#cfc3ae"')),
    fx: () => `<path d="M37 53C38.5 63 44 68.5 50 68.5S61.5 63 63 53C61 58 57 58 53.5 57.5C51 57 49 57 46.5 57.5C43 58 39 58 37 53Z" fill="#3a2618" opacity=".3"/><path d="M45 56.4q5-1.6 10 0" stroke="#3a2618" stroke-opacity=".5" stroke-width="1.2" fill="none" stroke-linecap="round"/>`,
    fr: g => `<g fill="${g.h}">${avMir('M50 21C40 21 33 28 33.5 42C33 50 35.5 56 32.5 62C29.5 68 33.5 74 29.5 80C28.5 84 30 87 33 89C35 86 36.5 84 38.5 80C36.5 74 40.5 68 38.5 62C37 56 38.5 49 37 44C40 36 45 31 50 29Z')}</g>` + avHL('M37 34q4-8 12-10M33 64q-2 6 0 12M67 64q2 6 0 12', .25, 1.2) },
  { n: 'Rulos de Rosario', bg: '#c0392b', sk: '#ebbb93', hc: '#2b1b13', w: 15, f: { m: 's' },
    bk: g => `<ellipse cx="50" cy="38" rx="25" ry="22" fill="${g.h}"/>` + avCurls(g, [[29, 31, 9], [37, 21, 10], [50, 16, 11], [63, 21, 10], [71, 31, 9], [75, 43, 8.5], [25, 43, 8.5], [26, 55, 8], [74, 55, 8], [31, 64, 6.5], [69, 64, 6.5]]),
    bd: g => avBody('#1a1a1f', `<path d="M41 77.5H59L50 91Z" fill="#e0a526"/><path d="M45 77.5H55L50 85Z" fill="${g.sk}"/>` + avMir('M36 77.5H41L50 91 47 97Z', ' fill="#2a2a31"') + avMir('M41 77.5L46.5 84.5 44 87.5 39 78Z', ' fill="#f2bf45"')),
    fr: g => avCurls(g, [[37, 32, 5.5], [43, 27.5, 6], [50, 26, 6.2], [57, 27.5, 6], [63, 32, 5.5], [35.2, 38.5, 3.8], [64.8, 38.5, 3.8]]),
    ac: () => avRound(5.4, '#121212', '#3b3b3b', 1.1) + avHL('M40.4 44.6q1.4-1.6 3.6-1.8M54.4 44.6q1.4-1.6 3.6-1.8', .45, 1) },
  { n: 'El Indio', bg: '#6b1f2a', sk: '#e3b38c', hc: '#d4d4d4', hg: ['#f4f4f4', '#cfcfcf', '#8f8f8f'], w: 16, f: { m: 0, bc: '#9a9a9a', bw: 2 },
    bd: () => avBody('#141414', avHL('M14 91q8-9 20-12M86 91q-8-9-20-12', .1, 2)),
    fx: g => `<path d="M34 46C34 57 36 63 38.5 67C41 78 44.5 90 50 97C55.5 90 59 78 61.5 67C64 63 66 57 66 46C64 54 60.5 57.5 56.5 57C53.5 56.5 52 56 50 56S46.5 56.5 43.5 57C39.5 57.5 36 54 34 46Z" fill="${g.h}"/><path d="M42.5 58.5C45 55 48 55.5 50 56.5C52 55.5 55 55 57.5 58.5C55.5 61.5 53 60 50 60S44.5 61.5 42.5 58.5Z" fill="#b8b8b8"/><path d="M46.5 61.8q3.5 1.2 7 0" stroke="#6b3a30" stroke-width="1.3" fill="none" stroke-linecap="round"/>` + avHL('M44 68q1.5 10 4.5 20M56 68q-1.5 10-4.5 20M50 65v25', .5, 1, '#8a8a8a'),
    fr: () => `<path d="M33.8 43c.2-4 1.5-7 3-8.5l.6 11.5ZM66.2 43c-.2-4-1.5-7-3-8.5l-.6 11.5Z" fill="#c4c4c4"/><ellipse cx="42" cy="31" rx="6" ry="2.8" fill="#fff" opacity=".35" transform="rotate(-25 42 31)"/>`,
    ac: () => avRound(5.6, '#0d0d0d', '#2a2a2a', 1.1) + avHL('M40.2 44.6q1.4-1.6 3.6-1.8M54.2 44.6q1.4-1.6 3.6-1.8', .4, 1) },
  { n: 'Gorra y Lentes', bg: '#f2711c', sk: '#f0c9a4', hc: '#3a3d45', w: 15.5, f: { e: 0, b: 0, m: 'n' },
    bk: g => `<path d="M50 12C31 12 21.5 27 22.5 46C23.5 60 28 72 34 80H66C72 72 76.5 60 77.5 46C78.5 27 69 12 50 12Z" fill="${g.h}"/><path d="M50 19C38 19 30.5 30 31 46C31.5 58 38 68 50 70C62 68 68.5 58 69 46C69.5 30 62 19 50 19Z" fill="#141519"/>`,
    bd: () => avBody('#2e3137', `<path d="M31 80C34 72.5 42 70 50 72.5C58 70 66 72.5 69 80C63 77 57 77 50 79.5C43 77 37 77 31 80Z" fill="#40444c"/><path d="M45.5 79.5v11M54.5 79.5v13" stroke="#ededed" stroke-width="1.3" stroke-linecap="round"/>`),
    fr: () => `<path d="M33 41C32.5 27 40 19.5 50 19.5S67.5 27 67 41Z" fill="#111"/><path d="M50 19.5V40M42 22q-4 8-4.5 18M58 22q4 8 4.5 18" stroke="#2e2e2e" stroke-width=".8" fill="none"/><circle cx="50" cy="20" r="1.4" fill="#2c2c2c"/><path d="M29.5 41C37 37.5 63 37.5 70.5 41C71 44.5 67 46 60 45.8H40C33 46 29 44.5 29.5 41Z" fill="#1d1d1d"/>` + avHL('M33 40.6q17-3.6 34 0', .2, 1) + avHL('M38 28q4-6 10-7', .22, 1.5),
    ac: () => `<path d="M32.5 45.5H67.5V49C67.5 53.5 64.5 55 60 55C55.5 55 53 52 51.5 49.5H48.5C47 52 44.5 55 40 55C35.5 55 32.5 53.5 32.5 49Z" fill="#070707"/>` + avHL('M36 47.5l3.5 5M54.5 47.5l3.5 5', .3, 1.2) },
  { n: 'Duko', bg: '#3a2470', sk: '#f2cfae', hc: '#efe6c8', hg: ['#fffdf2', '#efe6c8', '#b8a77a'], w: 15, f: { m: 'n', bc: '#3a2a1e', bw: 1.8 },
    bd: g => avBody('#121214', avHL('M10 92C20 86 30 84 36 83.5M90 92C80 86 70 84 64 83.5M7 99C17 94 28 92 37 91.5M93 99C83 94 72 92 63 91.5', .14, 1.2) + `<path d="M39 77.5H61L59 100H41Z" fill="#f1f1f1"/><path d="M43.5 77.5Q50 83 56.5 77.5Z" fill="${g.sk}"/><path d="M43.5 77.5Q50 83 56.5 77.5" stroke="#cfcfcf" stroke-width="1.2" fill="none"/><path d="M42 79Q50 90 58 79" stroke="#f6c026" stroke-width="1.5" stroke-dasharray="1.4 .7" fill="none"/><path d="M40 79Q50 98 60 79" stroke="#f6c026" stroke-width="1.7" stroke-dasharray="1.6 .8" fill="none"/><circle cx="50" cy="90.5" r="2.4" fill="#f6c026" stroke="#b8860b" stroke-width=".6"/>`),
    fr: g => `<path d="M33.5 45C31 33 36 22.5 46 19.5L48.5 16.5 51.5 19 55.5 17 57.5 20.5C64 21.5 69.5 30 66.5 45C65.5 40 64 37 62 35.5L59.5 38.5 57 34.5 53.5 38 50 34 46.5 38 43 34.5 40 38.5 38 35.5C36 37.5 34.5 41 33.5 45Z" fill="${g.h}"/><path d="M44 24l2 6M51.5 22l.8 6.5M59 26l-1.2 5M39 30l2.4 4" stroke="#a8986b" stroke-width=".9" fill="none" stroke-linecap="round"/>`,
    ac: () => `<g fill="none" stroke="#e6edf5" stroke-width="1.3"><circle cx="35" cy="54" r="2.3"/><circle cx="65" cy="54" r="2.3"/></g><circle cx="65" cy="50.6" r="1" fill="#fff"/>` },
  { n: 'Pop Rosa', bg: '#ec4899', sk: '#f6d6bf', hc: '#f2e6c4', hg: ['#fffdf5', '#efe0b6', '#c9b282'], w: 15.5, f: { e: 'l', b: 0, m: 'r', bl: 1 },
    bk: g => `<path d="M28 63C27 52 28 44 29 38C31 24 39 17 50 17S69 24 71 38C72 44 73 52 72 63C67 65.5 62 65 59 62H41C38 65 33 65.5 28 63Z" fill="${g.h}"/>`,
    bd: g => avBody('#1d1a24', `<path d="M40 77.5Q50 87 60 77.5Z" fill="${g.sk}"/><g fill="#ff8ccb">${[[18, 90], [26, 84], [34, 95], [66, 95], [74, 84], [82, 90], [44, 96], [56, 96], [28, 97], [72, 97]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1"/>`).join('')}</g>`),
    fr: g => `<path d="M30 62C29.5 50 31 36 35 30C38.5 24 44 21 50 21S61.5 24 65 30C69 36 70.5 50 70 62C68 63 66 63 64.5 62C64 54 63.5 46 64 41H36C36.5 46 36 54 35.5 62C34 63 32 63 30 62Z" fill="${g.h}"/><path d="M42 34v6.5M50 33v7.5M58 34v6.5" stroke="#bda56f" stroke-width=".8" opacity=".6"/>` + avHL('M38 28q12-6 24 0', .6, 2),
    ac: () => avStar(73, 22, 1) + avStar(26, 72, .7, '#ffe066') },
  { n: 'Loba', bg: '#0f766e', sk: '#eebc92', hc: '#d9a13f', hg: ['#f8d987', '#d9a13f', '#9c6420'], w: 15, f: { m: 'g', bl: 1, bc: '#8a5a2b' },
    bk: g => `<path d="M50 14C33 14 23 25 23.5 40C24 47 19 52 21.5 59C24 66 18 71 21 78C23 84 19 89 22 95H78C81 89 77 84 79 78C82 71 76 66 78.5 59C81 52 76 47 76.5 40C77 25 67 14 50 14Z" fill="${g.h}"/>`,
    bd: g => avBody('#f7f2ea', `<path d="M39 77.5Q50 89 61 77.5Z" fill="${g.sk}"/>`),
    fr: g => `<g fill="${g.h}">${avMir('M50 20C38 20 31 28 31.5 42C31 50 28 55 30 61C32 67 27 72 29 79C31 85 27 90 30 96C34 96 37 92 39 88C37 82 41 76 39 70C37 64 40 57 37.5 50C38 40 43 32 50 27Z')}<path d="M51 20C43 22 37 30 35.5 42C40 33 47 29.5 58 29.5C56 25 54 22 51 20Z"/></g>` + avHL('M36 34q3-8 11-11M31 62q-2 7 0 14M69 62q2 7 0 14M33 82q-1.5 5 0 9', .35, 1.3),
    ac: g => avHoops(g.w + 1.5, 5.5) },
  { n: 'La Nena', bg: '#a21caf', sk: '#efc4a0', hc: '#1a110c', w: 15, f: { e: 'l', m: 'r', lc: '#c4475c', bl: 1 },
    bk: avLongBk,
    bd: g => avBody('#101012', `<path d="M38 77.5Q50 90 62 77.5Z" fill="${g.sk}"/>` + avHL('M14 92q8-9 20-12M86 92q-8-9-20-12', .15, 2)),
    fr: avLongFr,
    ac: g => avHoops(g.w + 1.5, 6.5) },
  { n: 'Trenzas', bg: '#a78bfa', sk: '#e3ad84', hc: '#2c1c13', w: 15, f: { m: 's', bl: 1 },
    bk: g => `<path d="M31 62C26 40 34 17 50 17S74 40 69 62Z" fill="${g.h}"/>` + avBraids(['M29 44Q25 70 27 99', 'M33.5 47Q30 72 32 99', 'M71 44Q75 70 73 99', 'M66.5 47Q70 72 68 99']),
    bd: () => avBody('#1c1c1f'),
    fr: g => `<path d="M33.5 45C32 28 40 19.5 50 19.5S68 28 66.5 45C64 36 58 29 50 27.5C42 29 36 36 33.5 45Z" fill="${g.h}"/><path d="M50 20v7.5M43 21.5q-6 6-8.5 17M57 21.5q6 6 8.5 17" stroke="#120b07" stroke-width=".8" fill="none"/>` + avBraids(['M34.5 44Q31 66 34 97', 'M38 51Q36 73 39 97', 'M65.5 44Q69 66 66 97', 'M62 51Q64 73 61 97']),
    ac: g => avHoops(g.w + 1, 4.5) },
  { n: 'El Niño', bg: '#65a30d', sk: '#d9a07a', hc: '#1e130d', w: 16, f: { m: 'g', bl: 1 },
    bk: g => avCurls(g, [[33, 37, 6.5], [67, 37, 6.5], [36, 27, 8], [64, 27, 8], [44, 21, 8.5], [56, 21, 8.5], [50, 19, 8]], 0),
    bd: () => avBody('#26272c', `<path d="M31 81C33 75 41 73 50 73S67 75 69 81C63 78 57 77.5 50 77.5S37 78 31 81Z" fill="#36383f"/><path d="M46 79v10M54 79v11" stroke="#f2f2f2" stroke-width="1.2" stroke-linecap="round"/>` + avHL('M18 92q6-6 14-8', .12, 2)),
    fr: g => avCurls(g, [[37, 32, 5], [42.5, 28, 5.5], [50, 27, 5.8], [57.5, 28, 5.5], [63, 32, 5], [40, 35.5, 3.6], [46.5, 34, 3.8], [53.5, 34, 3.8], [60, 35.5, 3.6]]) },
  { n: 'Bigote Deportivo', bg: '#f2c80f', sk: '#e8b993', hc: '#1a1410', w: 15.5, f: { m: 0, bw: 2 },
    bk: g => `<path d="M32 44C30 52 31 60 29.5 67C34 66 38 63 39.5 58H60.5C62 63 66 66 70.5 67C69 60 70 52 68 44Z" fill="${g.h}"/>`,
    bd: () => avBody('#2563eb', avMir('M5 97C10 86 22 80 36 78.5', ' stroke="#fff" stroke-width="2.2" fill="none"') + avMir('M8.5 100C13 90 24 83.5 37 82', ' stroke="#ef4444" stroke-width="2.2" fill="none"') + `<path d="M41 78L42.5 71.5C46 73 54 73 57.5 71.5L59 78Z" fill="#3b82f6"/><path d="M42.5 71.5C46 73 54 73 57.5 71.5M50 73V100" stroke="#fff" stroke-width="1.2" fill="none"/>`),
    fx: g => `<path d="M50 54.5C46 52.5 39.5 52.5 37.5 57C37 59.5 39 60.5 41 59.5C44 58 47 57.8 50 58.5C53 57.8 56 58 59 59.5C61 60.5 63 59.5 62.5 57C60.5 52.5 54 52.5 50 54.5Z" fill="${g.h}"/><path d="M46.5 62q3.5 1 7 0" stroke="#8a3a2e" stroke-width="1.5" fill="none" stroke-linecap="round"/>` + avHL('M41 55.5q4-1.5 7-.5', .25, 1),
    fr: g => `<path d="M33.5 38C31 27 37 19 44 17.5L45 13.5 49 17 53 13 54.5 17.5C63 19 69 27 66.5 38Z" fill="${g.h}"/><path d="M33 42L32.8 49 35.2 48 36 42ZM67 42L67.2 49 64.8 48 64 42Z" fill="${g.h}"/><path d="M33 36.5C40 33.5 60 33.5 67 36.5V42C60 39 40 39 33 42Z" fill="#e11d48"/><path d="M33 39.2C40 36.3 60 36.3 67 39.2" stroke="#fff" stroke-width="1.3" fill="none"/>` },
  { n: 'Corazón Valiente', bg: '#5aaee6', sk: '#ecbf98', hc: '#2b1a12', w: 15.5, f: { m: 'g', bl: 1 },
    bk: g => `<path d="M50 15C34 15 25 26 25 40C25 48 21 52 23 59C25 65 20 70 23 77C25 82 22 86 24 92H76C78 86 75 82 77 77C80 70 75 65 77 59C79 52 75 48 75 40C75 26 66 15 50 15Z" fill="${g.h}"/>`,
    bd: g => avBody('#fbfbfb', `<path d="M39 77.5Q50 90 61 77.5Z" fill="${g.sk}"/><path d="M39 77.5Q50 90 61 77.5" stroke="#dcdcdc" stroke-width="2.2" stroke-dasharray="2 1.2" fill="none"/>`),
    fr: g => `<g fill="${g.h}">${avMir(AV_LOCK)}<path d="M34 47C31 31 39 20 50 20C61 20 70 28 67 45C64 36 57 30 49 29C45 34 39 39 34 47Z"/></g>` + avHL('M38 30q5-6 12-7M33 64q-2 6 0 12M67 64q2 6 0 12', .25, 1.2),
    ac: () => `<g transform="translate(66.5 32)"><g fill="#ff4f6d" stroke="#c9184a" stroke-width=".5">${[0, 72, 144, 216, 288].map(a => `<ellipse rx="2.4" ry="3.8" transform="rotate(${a}) translate(0 -3.3)"/>`).join('')}</g><circle r="1.9" fill="#ffd166"/></g>` },
  { n: 'El Mandamás', bg: '#9a3412', sk: '#e9b48a', hc: '#e3bd57', hg: ['#f9e39a', '#e3bd57', '#a3741f'], w: 16, f: { m: 'g', bc: '#9c6d22' },
    bk: g => `<path d="${avCloud(['27 84', '23 76', '22 67', '21 58', '22 49', '23 40', '26 31', '31 23', '38 17', '46 14', '54 14', '62 17', '69 23', '74 31', '77 40', '78 49', '79 58', '78 67', '77 76', '73 84'])}" fill="${g.h}" stroke="#8a6118" stroke-width=".7"/>` + avHL('M24 50q2-3 5-2M25 64q2-3 5-2M71 50q2-3 5-2M70 64q2-3 5-2M36 21q3-3 7-2M56 18q3-2 6 0M71 35q2-2 4 0M24 36q2-3 5-2', .4, 1),
    bd: g => avBody('#f3f3f3', `<path d="M38 77.5L50 100 62 77.5Z" fill="${g.sk}"/>` + avMir('M38 77.5L41.5 72.5 47 87Z', ' fill="#fff" stroke="#cfcfcf" stroke-width=".7"') + `<path d="M42 79Q50 93 58 79" stroke="#f6c026" stroke-width="1.8" stroke-dasharray="1.6 .7" fill="none"/><circle cx="50" cy="86.5" r="2.6" fill="#f6c026" stroke="#b8860b" stroke-width=".6"/>`),
    fr: g => `<g fill="${g.h}" stroke="#8a6118" stroke-width=".7"><path d="${avCloud(['33.5 44', '33 34', '37 26', '44 21', '50 20', '56 21', '63 26', '67 34', '66.5 44', '63.5 36', '58 33', '52 34', '46 33', '41 35', '36.5 37'], 4.5)}"/>${avMir(avCloud(['34.5 44', '35.5 52', '34.5 60', '35.5 68', '34 76', '35 84', '32 92', '26 90', '25 82', '26.5 74', '25 66', '27 58', '28.5 50'], 5))}</g>` + avHL('M40 26q3-3 7-3M55 24q3 0 5 2M30 62q2-3 5-2M65 62q2-3 5-2M29 78q2-3 5-2M66 78q2-3 5-2', .4, 1) },
  { n: 'Triple T', bg: '#8b2fc9', sk: '#f3d0b5', hc: '#c69a66', hg: ['#8a5d3b', '#c69a66', '#f1dba6'], w: 15, f: { e: 'l', m: 'r', lc: '#e0457b', bl: 1, bc: '#6b4a2e' },
    bk: avLongBk,
    bd: g => avBody('#f5a3cf', `<path d="M39 77.5Q50 88 61 77.5Z" fill="${g.sk}"/><g fill="#fff">${[[16, 92], [24, 86], [32, 95], [68, 95], [76, 86], [84, 92], [44, 97], [56, 97]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r=".9"/>`).join('')}</g>`),
    fr: avLongFr,
    ac: () => avHeart(35, 57, .7, '#ff2d78') + avHeart(65, 57, .7, '#ff2d78') + avHeart(61, 53.5, .4, '#ff5c9a') + avStar(73, 23, 1.1) + avStar(27, 28, .8) + avStar(78, 66, .6) },
  { n: 'La Negra', bg: '#e0b26b', sk: '#b97f57', hc: '#120c09', w: 17, f: { m: 's', bw: 2 },
    bk: g => `<path d="M30 92V44C30 27 38 18 50 18S70 27 70 44V92Z" fill="${g.h}"/>`,
    bd: () => `<path d="M0 100C3 86 18 75 36 73.5L50 78 64 73.5C82 75 97 86 100 100V104H0Z" fill="#b3121d"/>` + avMir('M38 76Q25 81 13 93', ' stroke="#111" stroke-width="2.4" fill="none"') + `<path d="M0 87H100V94H0Z" fill="#141414"/><path d="M2 92${'l3-2.6 3 2.6'.repeat(16)}" stroke="#f4c430" stroke-width="1" fill="none"/><path d="M2 89${'l3 2.6 3-2.6'.repeat(16)}" stroke="#fff" stroke-width=".8" fill="none"/><path d="M38 75.5Q50 82 62 75.5L60.5 79.5Q50 85.5 39.5 79.5Z" fill="#141414"/>`,
    fr: g => `<path d="M32.5 52C31.5 34 38 23 50 22.5C62 23 68.5 34 67.5 52C65.5 41 60 31.5 50 29.5C40 31.5 34.5 41 32.5 52Z" fill="${g.h}"/>` + avHL('M40 27q4-3 8-3.5M60 27q-4-3-8-3.5', .25, 1.3) },
  { n: 'Bombín', bg: '#4f5d2f', sk: '#ebc09a', hc: '#4a4440', w: 14.5, f: { m: 'n', bc: '#3a3532' },
    bk: g => `<path d="M33.5 38C32 46 32.5 54 34.5 59L38 52 37.5 38ZM66.5 38C68 46 67.5 54 65.5 59L62 52 62.5 38Z" fill="${g.h}"/>`,
    bd: () => avBody('#1f1f25', `<path d="M42 77.5H58L50 90Z" fill="#f4f4f4"/>` + avMir('M36 77.5H42L50 90 47 96Z', ' fill="#2c2c34"') + avMir('M42 77.5L45.5 74.5 49 82.5Z', ' fill="#fff" stroke="#c8c8c8" stroke-width=".6"')),
    fx: () => `<path d="M43.5 57.5C46 55.5 54 55.5 56.5 57.5L55.5 59C52 58 48 58 44.5 59Z" fill="#5d5550"/><path d="M46 61.5H54C55 63 54.5 66 50 67.8C45.5 66 45 63 46 61.5Z" fill="#5d5550"/>` + avHL('M48 63.5v3M52 63.5v3', .35, .7),
    fr: () => `<path d="M35.6 38.6Q50 43 64.4 38.6V41Q50 45.5 35.6 41Z" fill="#000" opacity=".15"/><path d="M32.5 31C32.5 17 40 10 50 10S67.5 17 67.5 31Z" fill="#151515"/><path d="M32.5 27.5H67.5V31.5H32.5Z" fill="#30302f"/><path d="M24 30C27 33.5 37 34 50 34S73 33.5 76 30C77.5 34 75 37.5 71 38C63 39 57 38.6 50 38.6S37 39 29 38C25 37.5 22.5 34 24 30Z" fill="#1c1c1c"/>` + avHL('M38 20q4-7 12-7.5', .25, 2) + avHL('M27 33.5q23 4 46 0', .15, .8),
    ac: () => avRound(3.8, 'rgba(200,225,245,.18)', '#222', .9) },
  { n: 'El Salmón', bg: '#e9806e', sk: '#e6b791', hc: '#241b16', w: 15.5, f: { m: 0, bw: 1.9 },
    bk: g => `<path d="M31 60L27 50 30 43 27 34 32 27C35 19 42 14.5 50 14.5S65 18 68.5 26L73.5 32 70.5 40 74 47 70 55 68 60 64 50H36Z" fill="${g.h}"/>`,
    bd: () => avBody('#151517', `<path d="M43 77.5H57L50 91Z" fill="#e9e9e9"/>` + avMir('M36.5 77.5H43L50 91 45 100H39L43 88Z', ' fill="#28282d"') + avHL('M14 91q8-9 19-11M86 91q-8-9-19-11', .16, 2)),
    fx: g => `<path d="M34 45C33.5 58 38 72 50 74.5C62 72 66.5 58 66 45C64.5 52 62 55.5 58 56.5C55 55 52.5 55.3 50 55.3S45 55 42 56.5C38 55.5 35.5 52 34 45Z" fill="${g.h}"/><path d="M42.5 58.5C45 55.5 48 55.8 50 56.8C52 55.8 55 55.5 57.5 58.5C55 60 53 59.3 50 59.3S45 60 42.5 58.5Z" fill="#33271f"/><path d="M46.5 61.4q3.5 1.6 7 0" stroke="#9a4a3c" stroke-width="1.4" fill="none" stroke-linecap="round"/>` + avHL('M44 66q3 2.5 6 2M53 64q3 1 5-1M39 60q1 4 3 6', .35, .9, '#9a9a9a'),
    fr: g => `<path d="M34 45C32 31 39 21 50 21S68 30 66.5 45L64 36 62 39 60 33 56.5 37.5 54 32 50 36 47 31.5 44 36 41 32.5 38.5 38 36 35Z" fill="${g.h}"/>` + avHL('M39 27q5-5 12-5', .25, 1.4),
    ac: () => `<g fill="#0c0c0e" stroke="#000" stroke-width="1.4">${avMir('M35 43.2H48.6L47.6 50.4C47.2 52.4 45.8 53.2 43.8 53.2H39.2C37.2 53.2 36 52.3 35.6 50.5Z')}</g><path d="M48.6 44.6h2.8" stroke="#000" stroke-width="1.8"/>` + avHL('M38 45.5l3 5M52 45.5l3 5', .3, 1.1) },
  { n: 'El Potro', bg: '#2453c9', sk: '#e0a983', hc: '#1a110c', w: 15.5, f: { m: 'g', bl: 1 },
    bk: g => avCurls(g, [[31, 33, 7.5], [38, 24, 8.5], [50, 19, 9], [62, 24, 8.5], [69, 33, 7.5], [70.5, 43, 6.5], [29.5, 43, 6.5], [31, 52, 5.5], [69, 52, 5.5]], 0),
    bd: g => avBody('#e63946', `<path d="M39 77.5L50 97 61 77.5Z" fill="${g.sk}"/>` + avMir('M39 77.5L42.5 72.5 48 88Z', ' fill="#f0626d" stroke="#b81f2c" stroke-width=".7"') + `<path d="M42 79Q50 92 58 79" stroke="#f6c026" stroke-width="1.6" stroke-dasharray="1.5 .7" fill="none"/><path d="M49.2 85.2h1.6v2h2v1.6h-2v4h-1.6v-4h-2v-1.6h2z" fill="#f6c026" stroke="#b8860b" stroke-width=".4"/>`),
    fr: g => avCurls(g, [[37, 33, 5], [43, 29, 5.5], [50, 28, 5.5], [57, 29, 5.5], [63, 33, 5], [40.5, 36.5, 3.6], [47, 35, 3.8], [53.5, 35, 3.8], [59.5, 36.5, 3.6]]) },
  // Lali: long dark hair, red lips, sparkly silver stage top (appended last so earlier indices stay the same)
  { n: 'Disciplina', bg: '#d62839', sk: '#efc6a4', hc: '#2b1810', hg: ['#5a3522', '#2b1810', '#140b07'], w: 15, f: { e: 'l', m: 'r', lc: '#b0102a', bl: 1 },
    bk: avLongBk,
    bd: g => avBody('#c9ccd6', `<path d="M39 77.5Q50 89 61 77.5Z" fill="${g.sk}"/><g fill="#fff">${[[16, 91], [23, 85], [30, 94], [37, 88], [63, 88], [70, 94], [77, 85], [84, 91], [45, 97], [55, 97]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.1"/>`).join('')}</g>` + avHL('M14 92q8-9 20-12M86 92q-8-9-20-12', .35, 2)),
    fr: avLongFr,
    ac: () => avStar(74, 22, 1.2) + avStar(25, 30, .8) + avStar(79, 64, .7, '#ffe066') }
];
function avFace(g, o) {
  const k = '#2a1712', m = o.m === undefined ? 's' : o.m;
  let s = o.bl ? `<g fill="#ff6b81" opacity=".3"><ellipse cx="40.5" cy="54" rx="3.6" ry="2.2"/><ellipse cx="59.5" cy="54" rx="3.6" ry="2.2"/></g>` : '';
  if (o.e === 'l') s += `<g fill="#b5407a" opacity=".28"><ellipse cx="43" cy="44.6" rx="4.2" ry="2"/><ellipse cx="57" cy="44.6" rx="4.2" ry="2"/></g><path d="M39.6 46.8q3.4-3.4 7 0q-3.5 2.6-7 0zM53.4 46.8q3.6-3.4 7 0q-3.5 2.6-7 0z" fill="${k}"/><path d="M39.8 46.6l-2.8-1.8M60.2 46.6l2.8-1.8" stroke="${k}" stroke-width="1.2" stroke-linecap="round"/>`;
  else if (o.e !== 0) s += `<g fill="${k}"><ellipse cx="43" cy="46.5" rx="1.9" ry="2.4"/><ellipse cx="57" cy="46.5" rx="1.9" ry="2.4"/></g>`;
  if (o.e !== 0) s += `<g fill="#fff"><circle cx="43.6" cy="45.7" r=".6"/><circle cx="57.6" cy="45.7" r=".6"/></g>`;
  if (o.b !== 0) s += `<path d="M39.5 42.2q3.5-2.2 7-.8M60.5 42.2q-3.5-2.2-7-.8" stroke="${o.bc || g.hc}" stroke-width="${o.bw || 1.5}" fill="none" stroke-linecap="round"/>`;
  s += `<path d="${o.nz ? 'M50.6 44q-2.6 8-1 9.6' : 'M50.6 48.5q-1.6 5-1 6.2'}q1.6.8 3-.2" stroke="${g.d}" stroke-width="1.2" fill="none" stroke-linecap="round"/>`;
  return s + ({
    s: '<path d="M45 58.6q5 4 10 0" stroke="#8a3a2e" stroke-width="1.6" fill="none" stroke-linecap="round"/>',
    n: '<path d="M46.5 59.8q3.5 1 7 0" stroke="#8a3a2e" stroke-width="1.5" fill="none" stroke-linecap="round"/>',
    g: '<path d="M43.5 57.6q6.5 1 13 0q-1.4 7.4-6.5 7.4t-6.5-7.4z" fill="#5c1616"/><path d="M44.2 58q5.8 1 11.6 0l-.4 1.9q-5.4.9-10.8 0z" fill="#fff"/>',
    r: `<path d="M45.2 58.8q2.4-2 4.8-.8q2.4-1.2 4.8.8q-2.2 3.4-4.8 3.4t-4.8-3.4z" fill="${o.lc || '#d0142c'}"/><path d="M48 60.9h3" stroke="#fff" stroke-opacity=".55" stroke-width=".7" stroke-linecap="round"/>`
  }[m] || '');
}
// Illustrated avatars (Gemini, "afiche" style): av/01.jpg … one per AVATARS entry, same order.
// Entries without a picture fall back to the vector drawing below.
const AV_IMG_COUNT = 21;
const avIdx = i => { const N = AVATARS.length; return ((+i || 0) % N + N) % N; };
export function avatarURL(i) {
  const k = avIdx(i);
  return k < AV_IMG_COUNT ? new URL(`./av/${String(k + 1).padStart(2, '0')}.jpg`, import.meta.url).href : null;
}
export function avatarSVG(i, size = 96) {
  const src = avatarURL(i);
  if (!src) return avatarDrawn(i, size);
  const u = 'av' + (++avSeq).toString(36);
  return `<svg viewBox="0 0 100 100" width="${size}" height="${size}" aria-hidden="true" class="av"><defs><clipPath id="c${u}"><circle cx="50" cy="50" r="50"/></clipPath></defs>` +
    `<g clip-path="url(#c${u})"><rect width="100" height="100" fill="${AVATARS[avIdx(i)].bg}"/><image href="${src}" x="-7" y="-5" width="114" height="114" preserveAspectRatio="xMidYMid slice"/></g>` +
    `<circle cx="50" cy="50" r="49" fill="none" stroke="#000" stroke-opacity=".35" stroke-width="2"/></svg>`;
}
export function avatarDrawn(i, size = 96) {
  const N = AVATARS.length, A = AVATARS[((+i || 0) % N + N) % N], u = 'av' + (++avSeq).toString(36);
  const w = A.w || 15.5, sk = A.sk, hc = A.hc, d = avSh(sk, -.3), hg = A.hg || [avSh(hc, .2), hc, avSh(hc, -.4)];
  const g = { h: `url(#h${u})`, sk, hc, d, w }, L = avR(50 - w), Rt = avR(50 + w);
  const head = `M${L} 45C${L} 31 ${avR(50 - w * .6)} 25 50 25S${Rt} 31 ${Rt} 45C${Rt} 57 ${avR(50 + w * .55)} 68 50 68S${L} 57 ${L} 45Z`;
  return `<svg viewBox="0 0 100 100" width="${size}" height="${size}" aria-hidden="true" class="av"><defs>` +
    `<clipPath id="c${u}"><circle cx="50" cy="50" r="50"/></clipPath>` +
    `<radialGradient id="b${u}" cx=".5" cy=".36" r=".7"><stop offset="0" stop-color="${avSh(A.bg, .3)}"/><stop offset=".62" stop-color="${A.bg}"/><stop offset="1" stop-color="${avSh(A.bg, -.45)}"/></radialGradient>` +
    `<linearGradient id="s${u}"><stop offset=".1" stop-color="${avSh(sk, .12)}"/><stop offset=".6" stop-color="${sk}"/><stop offset="1" stop-color="${avSh(sk, -.15)}"/></linearGradient>` +
    `<linearGradient id="h${u}" x2=".3" y2="1"><stop offset="0" stop-color="${hg[0]}"/><stop offset=".5" stop-color="${hg[1]}"/><stop offset="1" stop-color="${hg[2]}"/></linearGradient></defs>` +
    `<g clip-path="url(#c${u})"><rect width="100" height="100" fill="url(#b${u})"/><circle cx="50" cy="50" r="25" fill="none" stroke="#fff" stroke-opacity=".07" stroke-width="50" stroke-dasharray="4.91 4.91"/>` +
    (A.bk ? A.bk(g) : '') +
    `<path d="M43.5 55h13v25.5c-4 2-9 2-13 0z" fill="${sk}"/><path d="M43.5 61q6.5 6.5 13 0v-6h-13z" fill="${d}" opacity=".45"/>` +
    `<g transform="translate(0 -2.5)">${A.bd(g)}</g>` +
    `<g fill="${sk}"><ellipse cx="${L}" cy="48" rx="3.2" ry="5"/><ellipse cx="${Rt}" cy="48" rx="3.2" ry="5"/></g><path d="${head}" fill="url(#s${u})"/>` +
    avFace(g, A.f || {}) + (A.fx ? A.fx(g) : '') + (A.fr ? A.fr(g) : '') + (A.ac ? A.ac(g) : '') +
    `</g><circle cx="50" cy="50" r="49" fill="none" stroke="#000" stroke-opacity=".3" stroke-width="2"/><path d="M6.8 34.3A46 46 0 0 1 34.3 6.8" fill="none" stroke="#fff" stroke-opacity=".35" stroke-width="1.6" stroke-linecap="round"/></svg>`;
}

/* ---------- tiny synth sound effects (no files to load) ---------- */
let ac = null;
export function sfx(kind) {
  try {
    ac = ac || new (window.AudioContext || window.webkitAudioContext)();
    const t = ac.currentTime, g = ac.createGain(); g.connect(ac.destination);
    const tone = (f, d, type = 'sine', v = .15, at = 0, f2) => {
      const o = ac.createOscillator(), gg = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, t + at);
      if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + at + d);
      gg.gain.setValueAtTime(v, t + at); gg.gain.exponentialRampToValueAtTime(.001, t + at + d);
      o.connect(gg); gg.connect(g); o.start(t + at); o.stop(t + at + d + .02);
    };
    if (kind === 'join') { tone(520, .12, 'triangle', .2); tone(780, .18, 'triangle', .2, .09); }
    if (kind === 'vote') tone(880, .08, 'square', .06);
    if (kind === 'reveal') { tone(300, .5, 'sawtooth', .08, 0, 900); tone(1200, .3, 'triangle', .1, .35); }
    if (kind === 'out') tone(400, .4, 'triangle', .12, 0, 120);
    if (kind === 'veto') { tone(90, .6, 'sawtooth', .3, 0, 50); tone(160, .4, 'square', .15, .05, 60); }
    if (kind === 'win') [523, 659, 784, 1047].forEach((f, i) => tone(f, .35, 'triangle', .18, i * .12));
    if (kind === 'tick') tone(1500, .03, 'square', .05);
  } catch {}
}

/* ================= new version warning ================= */
// version.txt holds the build id of the published site; each page knows its own build.
// If they differ, show a bar that reloads into the new version (new URL, so no stale cache).
export function watchUpdates(build, getCode = () => null) {
  let shown = false;
  async function check() {
    if (shown) return;
    try {
      const r = await fetch(`./version.txt?nc=${Date.now()}`, { cache: 'no-store' });
      if (!r.ok) return;
      const v = (await r.text()).trim();
      if (!v || !/^[\w.-]{1,40}$/.test(v) || v === build) return;
      shown = true;
      const st = document.createElement('style');
      st.textContent = '#upd{position:fixed;left:50%;top:calc(10px + env(safe-area-inset-top,0px));transform:translateX(-50%);z-index:99;max-width:calc(100vw - 24px);border:0;border-radius:999px;padding:11px 18px 10px;background:#f6c026;color:#1a1200;font:700 15px/1.2 system-ui,sans-serif;box-shadow:0 6px 24px rgba(0,0,0,.55),0 0 0 3px rgba(246,192,38,.35);animation:updin .5s cubic-bezier(.2,1.4,.4,1)}@keyframes updin{from{opacity:0;transform:translate(-50%,-30px)}}';
      document.head.appendChild(st);
      const b = document.createElement('button');
      b.id = 'upd'; b.type = 'button'; b.textContent = '🔄 Versión nueva · tocá para actualizar';
      b.onclick = () => { const u = new URL(location.href), c = getCode(); if (c) u.searchParams.set('c', c); u.searchParams.set('v', v); location.replace(u.href); };
      document.body.appendChild(b);
    } catch {}
  }
  setInterval(check, 60e3);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') check(); });
  setTimeout(check, 4000);
}

/* ================= keep the screen on ================= */
// Screen Wake Lock: phones don't dim or lock while the game page is open (needs HTTPS; re-taken when the page comes back).
export function keepAwake(active = () => true) {
  if (!('wakeLock' in navigator)) return;
  let lock = null, asking = false;
  async function take() {
    if (lock || asking || document.visibilityState !== 'visible' || !active()) return;
    asking = true;
    try { lock = await navigator.wakeLock.request('screen'); lock.addEventListener('release', () => { lock = null; }); } catch {}
    asking = false;
  }
  document.addEventListener('visibilitychange', take);
  document.addEventListener('pointerdown', take, { passive: true }); // some browsers only grant it after a tap
  setInterval(take, 15e3);
  take();
}
