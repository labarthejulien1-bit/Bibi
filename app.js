'use strict';
/* Bibi – un appui = une tétée notée. Données stockées sur l'appareil (localStorage). */

const KEY = 'bibi.v1';           // même clé qu'avant : l'historique existant est conservé
const MIN = 60000, DAY = 86400000;
const $ = s => document.querySelector(s);
const now = () => Date.now();
const SIDE = { L: 'gauche', R: 'droit' };

function load() {
  try {
    const s = JSON.parse(localStorage.getItem(KEY));
    if (s && Array.isArray(s.events)) return s;
  } catch (e) { /* données illisibles : on repart de zéro */ }
  return { events: [] };
}
let S = load();
const save = () => localStorage.setItem(KEY, JSON.stringify(S));
let tab = 'home';

const p2 = n => String(n).padStart(2, '0');
const fmtTime = ts => { const d = new Date(ts); return p2(d.getHours()) + 'h' + p2(d.getMinutes()); };
function fmtAgo(ms) {
  const m = Math.max(0, Math.floor(ms / MIN));
  if (m < 1) return "à l'instant";
  if (m < 60) return 'il y a ' + m + ' min';
  return 'il y a ' + Math.floor(m / 60) + ' h ' + p2(m % 60);
}
const dayStart = (ts = now()) => { const d = new Date(ts); d.setHours(0, 0, 0, 0); return d.getTime(); };

// Tétées au sein (anciennes données comprises : le sein est dans « first »)
const feeds = () => S.events.filter(e => e.type === 'feed' && (e.first === 'L' || e.first === 'R')).sort((a, b) => a.start - b.start);
const lastFeed = () => feeds().pop();
const nextSide = () => { const l = lastFeed(); return l ? (l.first === 'L' ? 'R' : 'L') : null; };

/* ---------- Page 1 : les deux boutons ---------- */
function viewHome() {
  const last = lastFeed(), next = nextSide();
  const btn = s => `<button class="side ${next === s ? 'reco' : ''}" data-act="feed" data-side="${s}">
      <span class="lbl">Sein</span>${SIDE[s]}</button>`;
  return `<div class="home">
    <div class="sides">${btn('L')}${btn('R')}</div>
    <div class="advice">
      ${next
        ? `<p class="next">Prochaine tétée : <b>sein ${SIDE[next]}</b></p>
           <p class="muted">Dernière tétée sein ${SIDE[last.first]} à ${fmtTime(last.start)} · <span id="ago">${fmtAgo(now() - last.start)}</span></p>`
        : `<p class="muted">Touchez le sein utilisé pour noter la tétée.</p>`}
    </div>
  </div>`;
}

/* ---------- Page 2 : la semaine ---------- */
function viewStats() {
  const days = [...Array(7)].map((_, i) => dayStart() - (6 - i) * DAY);
  const label = d => d === dayStart() ? 'Auj.' : new Date(d).toLocaleDateString('fr-FR', { weekday: 'short' }).replace('.', '');
  const f = feeds();
  const rows = days.map(d => {
    const list = f.filter(e => e.start >= d && e.start < d + DAY);
    return { d, L: list.filter(e => e.first === 'L').length, R: list.filter(e => e.first === 'R').length };
  });
  const totals = rows.map(r => r.L + r.R);
  const max = Math.max(1, ...totals);
  const sumL = rows.reduce((s, r) => s + r.L, 0), sumR = rows.reduce((s, r) => s + r.R, 0);
  const week = sumL + sumR;
  const h = (v, m) => Math.round(v / m * 100);

  const chart1 = rows.map((r, i) => `<div class="col">
      <b>${totals[i] || ''}</b><i class="bar" style="height:${h(totals[i], max)}%"></i><small>${label(r.d)}</small></div>`).join('');

  const maxSide = Math.max(1, ...rows.map(r => Math.max(r.L, r.R)));
  const chart2 = rows.map(r => `<div class="col">
      <div class="pair">
        <div><b>${r.L || ''}</b><i class="bar left" style="height:${h(r.L, maxSide)}%"></i></div>
        <div><b>${r.R || ''}</b><i class="bar right" style="height:${h(r.R, maxSide)}%"></i></div>
      </div><small>${label(r.d)}</small></div>`).join('');

  return `<h1>7 derniers jours</h1>
    <section class="card">
      <h2>Tétées par jour</h2>
      <div class="chart">${chart1}</div>
      <p class="muted small">${week} tétée${week > 1 ? 's' : ''} sur la semaine · ${(week / 7).toFixed(1).replace('.', ',')} par jour en moyenne</p>
    </section>
    <section class="card">
      <h2>Par sein</h2>
      <div class="legend"><span><i class="dot left"></i>Gauche <b>${sumL}</b></span><span><i class="dot right"></i>Droit <b>${sumR}</b></span></div>
      <div class="chart">${chart2}</div>
      ${week ? `<div class="split"><span class="left" style="flex:${sumL || 0.001}">${Math.round(sumL / week * 100)} %</span><span class="right" style="flex:${sumR || 0.001}">${Math.round(sumR / week * 100)} %</span></div>` : ''}
    </section>`;
}

/* ---------- Rendu & actions ---------- */
function render() {
  $('#view').innerHTML = tab === 'home' ? viewHome() : viewStats();
  document.querySelectorAll('#tabs button').forEach(b => b.classList.toggle('on', b.dataset.tab === tab));
}

let toastTimer;
function toast(html) {
  const t = $('#toast');
  t.innerHTML = html; t.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { t.hidden = true; }, 6000);
}

let lastId = null;
const A = {
  tab(d) { tab = d.tab; render(); scrollTo(0, 0); },
  feed(d) {
    const ev = { id: now().toString(36) + Math.random().toString(36).slice(2, 6), type: 'feed', start: now(), first: d.side };
    S.events.push(ev); save(); lastId = ev.id;
    if (navigator.vibrate) navigator.vibrate(40);
    render();
    toast(`<span>Tétée sein ${SIDE[d.side]} notée à ${fmtTime(ev.start)}</span><button data-act="undo">Annuler</button>`);
  },
  undo() {
    S.events = S.events.filter(e => e.id !== lastId); save(); lastId = null;
    $('#toast').hidden = true; render();
  }
};

document.addEventListener('click', ev => {
  const el = ev.target.closest('[data-act]');
  if (el) A[el.dataset.act]?.(el.dataset);
});
document.addEventListener('visibilitychange', () => { if (!document.hidden) { S = load(); render(); } });
setInterval(() => {
  const last = lastFeed(), el = $('#ago');
  if (el && last) el.textContent = fmtAgo(now() - last.start);
}, 30000);

if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(() => {});
render();
