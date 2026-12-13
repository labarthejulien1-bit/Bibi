'use strict';
/* Bibi – un appui = une tétée notée. Données stockées sur l'appareil (localStorage). */

const KEY = 'bibi.v1';           // même clé qu'avant : l'historique existant est conservé
const MIN = 60000, HOUR = 3600000, DAY = 86400000;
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
// Rappel : délai sans tétée en journée et la nuit (heures, 0 = désactivé), plage de nuit (heures pleines)
function norm() {
  const st = S.settings || {};
  S.settings = { dayH: 3, nightH: 5, nightFrom: 22, nightTo: 9, ...st };
  // v2 : nouveaux délais standard (3 h le jour, 5 h la nuit), appliqués une fois aux réglages existants
  if (!S.settings.v) Object.assign(S.settings, { dayH: 3, nightH: 5, v: 2 });
  delete S.settings.remindH;
  S.notified = S.notified || {};
}
norm();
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
const isNight = ts => {
  const h = new Date(ts).getHours(), { nightFrom: a, nightTo: b } = S.settings;
  return a > b ? (h >= a || h < b) : (h >= a && h < b);
};
const limitAt = ts => (isNight(ts) ? S.settings.nightH : S.settings.dayH);   // délai en vigueur à cet instant
// Premier instant où le temps écoulé depuis la tétée dépasse le délai de la période (jour/nuit) en cours.
function dueAt(last) {
  if (!last) return null;
  for (let t = last.start + 15 * MIN; t <= last.start + 2 * DAY; t += MIN) {
    const h = limitAt(t);
    if (h && t - last.start >= h * HOUR) return t;
  }
  return null;
}
const fmtH = h => { const m = Math.round(h * 60); return Math.floor(m / 60) + ' h' + (m % 60 ? ' ' + p2(m % 60) : ''); };
const dayStart = (ts = now()) => { const d = new Date(ts); d.setHours(0, 0, 0, 0); return d.getTime(); };

// Tétées au sein (anciennes données comprises : le sein est dans « first »)
const feeds = () => S.events.filter(e => e.type === 'feed' && (e.first === 'L' || e.first === 'R')).sort((a, b) => a.start - b.start);
const lastFeed = () => feeds().pop();
// Biberons, et repas (tétée ou biberon) : c'est le dernier repas qui compte pour le rappel
const bottles = () => S.events.filter(e => e.type === 'bottle').sort((a, b) => a.start - b.start);
const lastMeal = () => [...feeds(), ...bottles()].sort((a, b) => a.start - b.start).pop();
const nextSide = () => { const l = lastFeed(); return l ? (l.first === 'L' ? 'R' : 'L') : null; };

/* ---------- Page 1 : les deux boutons ---------- */
function viewHome() {
  const last = lastFeed(), meal = lastMeal(), next = nextSide(), st = S.settings, due = dueAt(meal);
  const late = due && now() >= due;
  const off = !st.dayH && !st.nightH;
  const btn = s => `<button class="side ${next === s ? 'reco' : ''}" data-act="feed" data-side="${s}">
      <span class="lbl">Sein</span>${SIDE[s]}</button>`;
  const bottleLast = meal && meal.type === 'bottle';
  return `<div class="home">
    <button class="bibi" data-act="bottle">🍼 Bibi</button>
    <div class="sides">${btn('L')}${btn('R')}</div>
    <div class="advice">
      ${next ? `<p class="next">Prochaine tétée : <b>sein ${SIDE[next]}</b></p>` : ''}
      ${meal ? `<p class="muted">${bottleLast
          ? `Dernier biberon${meal.ml ? ' (' + meal.ml + ' ml)' : ''} à ${fmtTime(meal.start)}`
          : `Dernière tétée sein ${SIDE[last.first]} à ${fmtTime(last.start)}`} · <span id="ago">${fmtAgo(now() - meal.start)}</span></p>`
        : `<p class="muted">Touchez le sein utilisé pour noter la tétée.</p>`}
      ${late ? `<p class="late">⏰ Plus de ${fmtH(Math.floor((now() - meal.start) / MIN) / 60)} sans tétée ni biberon</p>` : ''}
    </div>
    <button class="forgot" data-act="forgot">＋ Ajouter une tétée oubliée</button>
    <button class="remind" data-act="settings"><span class="txt">⏰ ${off ? 'Rappel désactivé'
      : `Rappel ☀️ ${st.dayH ? fmtH(st.dayH) : 'non'} · 🌙 ${st.nightH ? fmtH(st.nightH) : 'non'}${due && !late ? `<br>Prochain vers ${fmtTime(due)}` : ''}`}</span><span>Modifier</span></button>
  </div>`;
}

/* ---------- Page 2 : la semaine ---------- */
function viewStats() {
  // weekOff = 0 : les 7 derniers jours ; 1 : les 7 jours d'avant, etc. (midi + dayStart : juste au changement d'heure)
  const days = [...Array(7)].map((_, i) => dayStart(dayStart() - (6 - i + 7 * weekOff) * DAY + 12 * 3600e3));
  const label = d => d === dayStart() ? 'Auj.'
    : new Date(d).toLocaleDateString('fr-FR', { weekday: 'short' }).replace('.', '') + (weekOff ? '<br>' + new Date(d).getDate() : '');
  const short = d => new Date(d).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
  const title = weekOff === 0 ? '7 derniers jours' : weekOff === 1 ? 'Semaine précédente' : `Il y a ${weekOff} semaines`;
  const oldest = S.events.length ? Math.min(...S.events.map(e => e.start)) : now();
  const canOlder = days[0] > dayStart(oldest);
  const f = feeds(), bt = bottles();
  const rows = days.map(d => {
    const list = f.filter(e => e.start >= d && e.start < d + DAY);
    const bl = bt.filter(e => e.start >= d && e.start < d + DAY);
    return { d, L: list.filter(e => e.first === 'L').length, R: list.filter(e => e.first === 'R').length, B: bl.length, ml: bl.reduce((s, e) => s + (e.ml || 0), 0) };
  });
  const totals = rows.map(r => r.L + r.R + r.B);
  const sumB = rows.reduce((s, r) => s + r.B, 0), sumMl = rows.reduce((s, r) => s + r.ml, 0);
  const max = Math.max(1, ...totals);
  const sumL = rows.reduce((s, r) => s + r.L, 0), sumR = rows.reduce((s, r) => s + r.R, 0);
  const week = sumL + sumR;
  const h = (v, m) => Math.round(v / m * 100);

  const chart1 = rows.map((r, i) => `<div class="col">
      <b>${totals[i] || ''}</b>
      ${r.B ? `<i class="bar bottle stack-top" style="height:${h(r.B, max)}%"></i>` : ''}
      <i class="bar ${r.B ? 'stack-bottom' : ''}" style="height:${h(r.L + r.R, max)}%"></i><small>${label(r.d)}</small></div>`).join('');

  const maxSide = Math.max(1, ...rows.map(r => Math.max(r.L, r.R)));
  const chart2 = rows.map(r => `<div class="col">
      <div class="pair">
        <div><b>${r.L || ''}</b><i class="bar left" style="height:${h(r.L, maxSide)}%"></i></div>
        <div><b>${r.R || ''}</b><i class="bar right" style="height:${h(r.R, maxSide)}%"></i></div>
      </div><small>${label(r.d)}</small></div>`).join('');

  return `<div class="weeknav">
      <button data-act="week" data-d="1" ${canOlder ? '' : 'disabled'} aria-label="Semaine précédente">‹</button>
      <div><h1>${title}</h1><small>du ${short(days[0])} au ${short(days[6])}</small></div>
      <button data-act="week" data-d="-1" ${weekOff ? '' : 'disabled'} aria-label="Semaine suivante">›</button>
    </div>
    <p class="swipehint muted small">${weekOff ? '<button class="link" data-act="week" data-d="0">Revenir à cette semaine</button>' : 'Glissez le doigt vers la droite pour voir les semaines passées'}</p>
    <section class="card">
      <h2>Tétées${sumB ? ' et biberons' : ''} par jour</h2>
      ${sumB ? `<div class="legend"><span><i class="dot" style="background:var(--primary)"></i>Tétées <b>${week}</b></span><span><i class="dot bottle"></i>Biberons <b>${sumB}</b>${sumMl ? ' · ' + sumMl + ' ml' : ''}</span></div>` : ''}
      <div class="chart">${chart1}</div>
      <p class="muted small">${week} tétée${week > 1 ? 's' : ''}${sumB ? ` et ${sumB} biberon${sumB > 1 ? 's' : ''}` : ''} sur la semaine · ${((week + sumB) / 7).toFixed(1).replace('.', ',')} repas par jour en moyenne</p>
    </section>
    <section class="card">
      <h2>Par sein</h2>
      <div class="legend"><span><i class="dot left"></i>Gauche <b>${sumL}</b></span><span><i class="dot right"></i>Droit <b>${sumR}</b></span></div>
      <div class="chart">${chart2}</div>
      ${week ? `<div class="split"><span class="left" style="flex:${sumL || 0.001}">${Math.round(sumL / week * 100)} %</span><span class="right" style="flex:${sumR || 0.001}">${Math.round(sumR / week * 100)} %</span></div>` : ''}
    </section>`;
}

/* ---------- Navigation de semaine en semaine (boutons et glissement du doigt) ---------- */
let weekOff = 0;
function goWeek(delta) {
  const next = delta === 0 ? 0 : Math.max(0, weekOff + delta);
  if (next === weekOff) return;
  const btn = document.querySelector(`.weeknav button[data-d="${delta > 0 ? 1 : -1}"]`);
  if (delta > 0 && btn && btn.disabled) return;
  const dir = next > weekOff ? 'from-left' : 'from-right';
  weekOff = next; render(); scrollTo(0, 0);
  const v = $('#view'); v.classList.remove('from-left', 'from-right'); void v.offsetWidth; v.classList.add(dir);
}
let touch = null;
$('#view').addEventListener('touchstart', e => {
  if (tab !== 'stats' || e.touches.length !== 1) return;
  touch = { x: e.touches[0].clientX, y: e.touches[0].clientY, t: now() };
}, { passive: true });
$('#view').addEventListener('touchend', e => {
  if (!touch || tab !== 'stats') return;
  const dx = e.changedTouches[0].clientX - touch.x, dy = e.changedTouches[0].clientY - touch.y, dt = now() - touch.t;
  touch = null;
  if (Math.abs(dx) > 60 && Math.abs(dx) > 1.5 * Math.abs(dy) && dt < 800) goWeek(dx > 0 ? 1 : -1);   // vers la droite = semaine passée
}, { passive: true });

/* ---------- Page 3 : l'historique ---------- */
let histDays = 7;
function viewHistory() {
  const meals = [...feeds(), ...bottles()].sort((a, b) => b.start - a.start);
  if (!meals.length) return `<h1>Historique</h1><section class="card muted">Rien de noté pour l'instant.</section>`;
  const oldest = dayStart(meals[meals.length - 1].start);
  const label = d => {
    const diff = Math.round((dayStart() - d) / DAY);
    const txt = new Date(d).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
    return diff === 0 ? "Aujourd'hui" : diff === 1 ? 'Hier' : txt.charAt(0).toUpperCase() + txt.slice(1);
  };
  let html = '<h1>Historique</h1>';
  for (let i = 0; i < histDays; i++) {
    const d = dayStart(dayStart() - i * DAY + 12 * 3600e3);   // minuit juste, même au changement d'heure
    if (d < oldest) break;
    // dayStart sur chaque jour pour rester juste aux changements d'heure
    const end = dayStart(d + DAY + 3 * 3600e3);
    const list = meals.filter(e => e.start >= d && e.start < end);
    const nL = list.filter(e => e.first === 'L').length, nR = list.filter(e => e.first === 'R').length, nB = list.filter(e => e.type === 'bottle').length;
    const sum = [nL + nR ? `${nL + nR} tétée${nL + nR > 1 ? 's' : ''} (G ${nL} · D ${nR})` : '', nB ? `${nB} biberon${nB > 1 ? 's' : ''}` : ''].filter(Boolean).join(' · ') || 'Rien de noté';
    // Frise 0h → 24h
    const dots = list.map(e => `<i class="${e.type === 'bottle' ? 'bottle' : e.first === 'L' ? 'left' : 'right'}" style="left:${((e.start - d) / (end - d) * 100).toFixed(2)}%"></i>`).join('');
    // Écart moyen : chaque repas du jour comparé au précédent (y compris le dernier de la veille).
    // Les écarts de plus de 12 h sont ignorés (oubli de saisie probable).
    const gaps = list.map(e => { const prev = meals[meals.indexOf(e) + 1]; return prev ? e.start - prev.start : 0; })
      .filter(g => g > 0 && g <= 12 * 3600e3);
    const avg = gaps.length ? gaps.reduce((a, b) => a + b, 0) / gaps.length : 0;
    const fmtGap = g => g < 3600e3 ? Math.round(g / MIN) + ' min' : fmtH(Math.round(g / MIN) / 60);
    const gapStat = avg ? `<div class="gapstat"><span>⏱️ Écart moyen entre 2 ${nB ? 'repas' : 'tétées'}</span><b>${fmtGap(avg)}</b>
      ${gaps.length > 1 ? `<small>de ${fmtGap(Math.min(...gaps))} à ${fmtGap(Math.max(...gaps))}</small>` : ''}</div>` : '';
    const rows = list.map(e => {
      const prev = meals[meals.indexOf(e) + 1];
      const gap = prev ? e.start - prev.start : 0;
      const what = e.type === 'bottle'
        ? `<span class="tag bottle">🍼 Biberon${e.ml ? ' ' + e.ml + ' ml' : ''}</span>`
        : `<span class="tag ${e.first === 'L' ? 'left' : 'right'}">Sein ${SIDE[e.first]}</span>`;
      return `<li><b>${fmtTime(e.start)}</b>${what}<small>${gap ? '+' + (gap < 3600e3 ? Math.round(gap / MIN) + ' min' : fmtH(Math.round(gap / MIN) / 60)) : ''}</small>
        <button class="del" data-act="del" data-id="${e.id}" aria-label="Supprimer">✕</button></li>`;
    }).join('');
    html += `<section class="card day">
      <h2>${label(d)}</h2><p class="muted small">${sum}</p>
      ${gapStat}
      <div class="frise">${dots}<span style="left:25%"></span><span style="left:50%"></span><span style="left:75%"></span></div>
      <div class="frise-l"><small>0h</small><small>6h</small><small>12h</small><small>18h</small><small>24h</small></div>
      ${rows ? `<ul class="hist">${rows}</ul>` : ''}
    </section>`;
  }
  if (dayStart() - histDays * DAY >= oldest) html += `<button class="btn" data-act="more">Voir les jours précédents</button>`;
  return html;
}

/* ---------- Rendu & actions ---------- */
function render() {
  $('#view').innerHTML = tab === 'home' ? viewHome() : tab === 'stats' ? viewStats() : tab === 'growth' ? viewGrowth() : viewHistory();
  scheduleReminder();
  document.querySelectorAll('#tabs button').forEach(b => b.classList.toggle('on', b.dataset.tab === tab));
}

let toastTimer;
function toast(html) {
  const t = $('#toast');
  t.innerHTML = html; t.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { t.hidden = true; }, 6000);
}

/* ---------- Rappel ---------- */
// Sans serveur, le navigateur ne peut réveiller l'app : le rappel part tant que l'app
// tourne (ouverte ou en arrière-plan récent) et s'affiche au plus tard à la réouverture.
let remindTimer;
function scheduleReminder() {
  clearTimeout(remindTimer);
  const last = lastMeal(), at = dueAt(last);
  if (!at || S.notified.feed === last.id) return;
  if (now() >= at) return fireReminder(last);
  remindTimer = setTimeout(() => fireReminder(last), Math.min(at - now(), 2 ** 31 - 1));
}
async function fireReminder(last) {
  S.notified.feed = last.id; save();
  if (tab === 'home') render();
  const title = 'Pas de tétée depuis ' + fmtH(Math.floor((now() - last.start) / MIN) / 60);
  const side = nextSide();
  const body = `${last.type === 'bottle' ? 'Dernier biberon' : 'Dernière tétée'} à ${fmtTime(last.start)}.` + (side ? ` Proposez le sein ${SIDE[side]}.` : '');
  if (navigator.vibrate) navigator.vibrate([300, 150, 300]);
  if (!('Notification' in window) || Notification.permission !== 'granted') return;
  const opt = { body, tag: 'bibi-feed', renotify: true, requireInteraction: true, icon: 'icons/icon-192.png', badge: 'icons/icon-192.png', vibrate: [300, 150, 300] };
  try {
    const reg = navigator.serviceWorker && await navigator.serviceWorker.getRegistration();
    if (reg) await reg.showNotification(title, opt); else new Notification(title, opt);
  } catch (e) { /* notifications indisponibles */ }
}
function notifState() {
  if (!('Notification' in window)) return { txt: 'Ce navigateur ne gère pas les notifications. L\'alerte s\'affichera dans l\'app.', btn: false };
  if (Notification.permission === 'granted') return { txt: 'Notifications autorisées ✅', btn: false };
  if (Notification.permission === 'denied') return { txt: 'Notifications bloquées ❌ : autorisez-les dans les réglages du téléphone (Chrome → Paramètres des sites → Notifications).', btn: false };
  return { txt: 'Autorisez les notifications pour être prévenu(e).', btn: true };
}
function openSettings() {
  const st = S.settings, ns = notifState();
  const opts = cur => [0, 1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5, 5.5, 6, 6.5, 7, 8, 9, 10, 12]
    .map(h => `<option value="${h}" ${h === cur ? 'selected' : ''}>${h ? 'Après ' + fmtH(h) + ' sans tétée' : 'Pas de rappel'}</option>`).join('');
  const hours = cur => [...Array(24)].map((_, h) => `<option value="${h}" ${h === cur ? 'selected' : ''}>${p2(h)}h00</option>`).join('');
  const d = $('#settings');
  d.innerHTML = `<form method="dialog">
    <h2>⏰ Rappel de tétée</h2>
    <label for="rDay">☀️ En journée</label>
    <select id="rDay">${opts(st.dayH)}</select>
    <label for="rNight">🌙 La nuit</label>
    <select id="rNight">${opts(st.nightH)}</select>
    <div class="range"><span>Nuit de</span><select id="nFrom" aria-label="Début de la nuit">${hours(st.nightFrom)}</select>
      <span>à</span><select id="nTo" aria-label="Fin de la nuit">${hours(st.nightTo)}</select></div>
    <p class="muted small">${ns.txt}</p>
    ${ns.btn ? '<button type="button" class="btn" data-act="askNotif">Autoriser les notifications</button>' : ''}
    <p class="muted small">Le rappel est fiable quand l'app est ouverte ou utilisée récemment. Si le téléphone la ferme en arrière-plan, l'alerte s'affiche à la réouverture.</p>
    <button class="btn primary" value="ok">Enregistrer</button>
  </form>`;
  d.returnValue = '';
  if (!d.open) d.showModal();
}

/* ---------- Tétée oubliée ---------- */
const toInput = ts => { const d = new Date(ts); return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}T${p2(d.getHours())}:${p2(d.getMinutes())}`; };
function openForgot(bottle) {
  const side = nextSide() || 'L';
  const d = $('#forgotDlg');
  d.dataset.mode = bottle ? 'bottle' : 'feed';
  const lastMl = (bottles().filter(e => e.ml).pop() || {}).ml || '';
  const chips = (bottle ? [[0, 'Maintenant']] : []).concat([[15, '15 min'], [30, '30 min'], [60, '1 h'], [90, '1 h 30'], [120, '2 h'], [180, '3 h']]
    .map(([m, l]) => [m, 'il y a ' + l]));
  const def = bottle ? 0 : 30;
  d.innerHTML = `<form method="dialog">
    ${bottle ? `<h2>🍼 Biberon</h2>
    <label for="fMl">Quantité (facultatif)</label>
    <div class="ml"><input type="number" id="fMl" inputmode="numeric" min="0" max="500" step="5" placeholder="Ex. 90" value="${lastMl}"><span>ml</span></div>`
    : `<h2>＋ Tétée oubliée</h2>
    <label>Sein</label>
    <div class="seg">
      <label><input type="radio" name="side" value="L" ${side === 'L' ? 'checked' : ''}><span>Gauche</span></label>
      <label><input type="radio" name="side" value="R" ${side === 'R' ? 'checked' : ''}><span>Droit</span></label>
    </div>`}
    <label for="fAt">Heure</label>
    <div class="chips">${chips.map(([m, l]) => `<button type="button" class="chip ${m === def ? 'on' : ''}" data-act="ago" data-min="${m}">${l}</button>`).join('')}</div>
    <input type="datetime-local" id="fAt" value="${toInput(now() - def * MIN)}" max="${toInput(now() + MIN)}" required>
    <div class="row2">
      <button type="button" class="btn" data-act="closeForgot">Annuler</button>
      <button class="btn primary" value="ok">Ajouter</button>
    </div>
  </form>`;
  d.returnValue = '';
  d.showModal();
}
function addFeed(side, start, msg, extra) {
  const ev = { id: now().toString(36) + Math.random().toString(36).slice(2, 6), type: 'feed', start, first: side, ...extra };
  S.events.push(ev); save(); lastId = ev.id;
  render();
  toast(`<span>${msg}</span><button data-act="undo">Annuler</button>`);
}

let lastId = null;
const A = {
  forgot() { openForgot(false); },
  bottle() { openForgot(true); },
  closeForgot() { $('#forgotDlg').close(); },
  ago(d) {
    $('#fAt').value = toInput(now() - d.min * MIN);
    document.querySelectorAll('#forgotDlg .chip').forEach(c => c.classList.toggle('on', c.dataset.min === d.min));
  },
  settings: openSettings,
  async askNotif() { await Notification.requestPermission(); openSettings(); },
  tab(d) { tab = d.tab; weekOff = 0; render(); scrollTo(0, 0); },
  week(d) { goWeek(+d.d); },
  feed(d) {
    if ((S.settings.dayH || S.settings.nightH) && 'Notification' in window && Notification.permission === 'default') Notification.requestPermission();
    if (navigator.vibrate) navigator.vibrate(40);
    addFeed(d.side, now(), `Tétée sein ${SIDE[d.side]} notée à ${fmtTime(now())}`);
  },
  more() { histDays += 7; render(); },
  gset(d) { G[d.k] = d.v; render(); },
  gadd: openMeasure,
  gprofile() { S.baby = { ...(S.baby || {}), sex: null, _edit: true }; render(); },
  mday(d) {
    $('#mDate').value = toInput(now() - d.d * DAY).slice(0, 10);
    document.querySelectorAll('#forgotDlg .chip').forEach(c => c.classList.toggle('on', c.dataset.d === d.d));
  },
  gdel(d) {
    const e = S.events.find(x => x.id === d.id);
    if (!e || !confirm(`Supprimer la mesure du ${fmtDate(e.start)} ?`)) return;
    S.events = S.events.filter(x => x.id !== d.id); save(); render();
    toast(`<span>Mesure supprimée</span><button data-act="restore">Annuler</button>`);
    A.restore = () => { S.events.push(e); save(); $('#toast').hidden = true; render(); };
  },
  gundo(d) { S.events = S.events.filter(x => x.id !== d.id); save(); $('#toast').hidden = true; render(); },
  del(d) {
    const e = S.events.find(x => x.id === d.id);
    if (!e) return;
    const what = e.type === 'bottle' ? 'le biberon' : 'la tétée sein ' + SIDE[e.first];
    if (!confirm(`Supprimer ${what} de ${fmtTime(e.start)} ?`)) return;
    S.events = S.events.filter(x => x.id !== d.id); save(); lastId = null; render();
    toast(`<span>Supprimé</span><button data-act="restore">Annuler</button>`);
    A.restore = () => { S.events.push(e); save(); $('#toast').hidden = true; render(); };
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
$('#settings').addEventListener('close', () => {
  const d = $('#settings');
  if (d.returnValue === 'ok') {
    Object.assign(S.settings, { dayH: +$('#rDay').value, nightH: +$('#rNight').value, nightFrom: +$('#nFrom').value, nightTo: +$('#nTo').value });
    S.notified.feed = null; save(); render();
  }
});
$('#forgotDlg').addEventListener('close', () => {
  const d = $('#forgotDlg');
  if (d.returnValue !== 'ok') return;
  if (d.dataset.mode === 'measure') return;
  const start = Math.min(now(), new Date($('#fAt').value).getTime());
  if (!start) return;
  const day = dayStart(start) === dayStart() ? '' : new Date(start).toLocaleDateString('fr-FR', { weekday: 'long' }) + ' ';
  if (d.dataset.mode === 'bottle') {
    const ml = Math.round(+$('#fMl').value) || undefined;
    addFeed(undefined, start, `Biberon${ml ? ' de ' + ml + ' ml' : ''} noté (${day}${fmtTime(start)})`, { type: 'bottle', ml, first: undefined });
    return;
  }
  const side = d.querySelector('input[name=side]:checked').value;
  addFeed(side, start, `Tétée sein ${SIDE[side]} ajoutée (${day}${fmtTime(start)})`);
});
// Mesure : on valide avant de fermer pour pouvoir signaler une saisie invalide
$('#forgotDlg').addEventListener('submit', e => {
  const d = $('#forgotDlg');
  if (d.dataset.mode !== 'measure') return;
  if (!saveMeasure()) { e.preventDefault(); $('#mErr').textContent = 'Saisissez un poids (0,5 à 40 kg) et/ou une taille (25 à 130 cm).'; }
});
document.addEventListener('submit', e => {
  if (e.target.dataset.form !== 'baby') return;
  e.preventDefault();
  const sex = e.target.querySelector('input[name=sex]:checked');
  S.baby = { ...(S.baby || {}), birth: $('#gBirth').value, sex: sex && sex.value };
  delete S.baby._edit;
  save(); render();
});
$('#forgotDlg').addEventListener('click', e => { if (e.target.id === 'forgotDlg') e.target.close(); });
$('#settings').addEventListener('click', e => { if (e.target.id === 'settings') e.target.close(); });
document.addEventListener('visibilitychange', () => { if (!document.hidden) { S = load(); norm(); render(); } });
setInterval(() => {
  const last = lastMeal(), el = $('#ago');
  if (el && last) el.textContent = fmtAgo(now() - last.start);
  scheduleReminder();
}, 30000);

/* Mise à jour automatique : on vérifie s'il existe une nouvelle version à l'ouverture et à chaque retour
   dans l'app ; dès qu'elle est installée, la page se recharge d'elle-même (sauf fenêtre de saisie ouverte). */
if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  const hadController = !!navigator.serviceWorker.controller;
  let reloading = false;
  const reloadNow = () => {
    if (reloading) return;
    if (document.querySelector('dialog[open]')) { setTimeout(reloadNow, 5000); return; }
    reloading = true;
    try { sessionStorage.setItem('bibi.updated', '1'); } catch (e) { /* stockage indisponible */ }
    location.reload();
  };
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (hadController) reloadNow(); });
  navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(reg => {
    const check = () => reg.update().catch(() => {});
    document.addEventListener('visibilitychange', () => { if (!document.hidden) check(); });
    setInterval(check, 30 * MIN);
  }).catch(() => {});
  try {
    if (sessionStorage.getItem('bibi.updated')) {
      sessionStorage.removeItem('bibi.updated');
      setTimeout(() => toast('<span>✨ Bibi a été mise à jour</span>'), 300);
    }
  } catch (e) { /* stockage indisponible */ }
}
render();
