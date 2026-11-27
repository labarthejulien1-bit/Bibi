'use strict';
/* Bibi – suivi allaitement. Données stockées uniquement sur l'appareil (localStorage). */

const KEY = 'bibi.v1';
const MIN = 60000, H = 3600000, DAY = 86400000;
const $ = (s, r = document) => r.querySelector(s);
const now = () => Date.now();
const uid = () => now().toString(36) + Math.random().toString(36).slice(2, 7);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function defaults() {
  return {
    baby: null, events: [], meds: [],
    settings: { theme: 'auto', remind: true, lead: 0, interval: 'auto', medRemind: true, water: 8 },
    active: { feed: null, sleep: null }, notified: {}
  };
}
function load() {
  const d = defaults();
  try {
    const s = JSON.parse(localStorage.getItem(KEY));
    if (s && Array.isArray(s.events)) {
      return { ...d, ...s, settings: { ...d.settings, ...s.settings }, active: { ...d.active, ...s.active }, notified: s.notified || {} };
    }
  } catch (e) { /* données illisibles : on repart de zéro */ }
  return d;
}
let S = load();
const save = () => localStorage.setItem(KEY, JSON.stringify(S));
let tab = 'home', filter = 'all';

/* ---------- Formatage ---------- */
const p2 = n => String(n).padStart(2, '0');
const fmtTime = ts => { const d = new Date(ts); return p2(d.getHours()) + ':' + p2(d.getMinutes()); };
function fmtDur(ms) {
  const m = Math.max(0, Math.round(ms / MIN));
  if (m < 60) return m + ' min';
  return Math.floor(m / 60) + ' h ' + p2(m % 60);
}
function fmtClock(ms) {
  const s = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(s / 3600);
  return (h ? h + ':' + p2(Math.floor(s % 3600 / 60)) : Math.floor(s / 60)) + ':' + p2(s % 60);
}
const dayStart = (ts = now()) => { const d = new Date(ts); d.setHours(0, 0, 0, 0); return d.getTime(); };
function dayLabel(ts) {
  const diff = Math.round((dayStart() - dayStart(ts)) / DAY);
  if (diff === 0) return "Aujourd'hui";
  if (diff === 1) return 'Hier';
  return new Date(ts).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
}
const toInput = ts => { const d = new Date(ts); return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}T${p2(d.getHours())}:${p2(d.getMinutes())}`; };
const plural = (n, w) => n + ' ' + w + (n > 1 && !w.endsWith('s') ? 's' : '');

/* ---------- Bébé : âge et repères ---------- */
function ageDays() {
  if (!S.baby) return 0;
  return Math.max(0, Math.floor((dayStart() - dayStart(new Date(S.baby.birth + 'T00:00').getTime())) / DAY));
}
function ageLabel() {
  const d = ageDays();
  if (d < 14) return d === 0 ? "né(e) aujourd'hui" : plural(d, 'jour');
  if (d < 61) { const w = Math.floor(d / 7), r = d % 7; return plural(w, 'semaine') + (r ? ' et ' + plural(r, 'jour') : ''); }
  const b = new Date(S.baby.birth + 'T00:00'), t = new Date();
  let m = (t.getFullYear() - b.getFullYear()) * 12 + t.getMonth() - b.getMonth();
  if (t.getDate() < b.getDate()) m--;
  if (m < 24) return m + ' mois';
  const y = Math.floor(m / 12), r = m % 12;
  return plural(y, 'an') + (r ? ' et ' + r + ' mois' : '');
}
// Repères d'allaitement par âge (heures entre deux débuts de tétée).
const PROFILES = [
  { until: 7, name: 'Première semaine', feeds: '8 à 12', min: 2, max: 3, def: 2.5, night: 3,
    tips: ["Les premiers jours, proposez le sein dès les signes d'éveil (bouche qui cherche, mains à la bouche) sans attendre les pleurs.",
      "Tant que bébé n'a pas repris son poids de naissance, évitez de dépasser 3 h entre deux tétées, même la nuit.",
      'Le peau à peau stimule la lactation et aide bébé à réclamer.'] },
  { until: 30, name: 'Nouveau-né', feeds: '8 à 12', min: 2, max: 3, def: 2.5, night: 4,
    tips: ['8 à 12 tétées par 24 h sont habituelles le premier mois. Les tétées groupées en soirée sont normales.',
      "Alternez le sein de départ à chaque tétée : l'appli vous indique lequel proposer en premier.",
      'Vers 2–3 semaines, un pic de croissance peut rendre bébé plus demandeur pendant 2–3 jours.'] },
  { until: 90, name: '1 à 3 mois', feeds: '7 à 9', min: 2.5, max: 3.5, def: 3, night: 5,
    tips: ['Les tétées deviennent souvent plus courtes et plus efficaces : ce n\'est pas un manque de lait.',
      'Pics de croissance fréquents vers 6 semaines et 3 mois : la demande augmente quelques jours.',
      'Pensez à boire à chaque tétée, un verre d\'eau à portée de main.'] },
  { until: 180, name: '3 à 6 mois', feeds: '6 à 8', min: 3, max: 4, def: 3.5, night: 6,
    tips: ['Bébé est plus distrait : un endroit calme aide pour les tétées de journée.',
      'Les nuits peuvent s\'allonger, mais les réveils nocturnes restent fréquents et normaux.'] },
  { until: 365, name: '6 à 12 mois', feeds: '4 à 6', min: 3.5, max: 5, def: 4, night: 8,
    tips: ['Avec la diversification, le lait reste l\'aliment principal jusqu\'à 1 an : proposez le sein avant les repas solides.'] },
  { until: Infinity, name: 'Plus de 1 an', feeds: '3 à 5', min: 4, max: 6, def: 5, night: 10,
    tips: ['L\'allaitement se poursuit aussi longtemps que vous et votre enfant le souhaitez.'] }
];
const profile = () => PROFILES.find(p => ageDays() < p.until);
const feedRange = () => profile().feeds.split(' à ').map(Number);
const wetTarget = () => Math.min(6, Math.max(1, ageDays() + 1)); // J1 : 1 couche mouillée … J6+ : 6

/* ---------- Événements ---------- */
const TYPES = {
  feed: { ico: '🤱', name: 'Tétée' }, bottle: { ico: '🍼', name: 'Biberon' },
  diaper: { ico: '🧷', name: 'Couche' }, sleep: { ico: '😴', name: 'Sommeil' },
  pump: { ico: '🥛', name: 'Tire-lait' }, med: { ico: '💊', name: 'Médicament' },
  measure: { ico: '⚖️', name: 'Mesures' }, temp: { ico: '🌡️', name: 'Température' },
  water: { ico: '💧', name: "Verre d'eau" }, note: { ico: '📝', name: 'Note' }
};
const DIAPER = { pipi: '💧 Pipi', caca: '💩 Selle', mixte: '💧💩 Pipi + selle' };
const SIDE = { L: 'gauche', R: 'droit' };
const byType = t => S.events.filter(e => e.type === t);
const since = (list, ts) => list.filter(e => e.start >= ts);
const meals = () => S.events.filter(e => e.type === 'feed' || e.type === 'bottle').sort((a, b) => a.start - b.start);

function addEvent(ev, msg) {
  ev.id = uid();
  S.events.push(ev);
  save(); render();
  if (msg) toast(msg, () => { S.events = S.events.filter(e => e.id !== ev.id); save(); render(); });
  return ev;
}
function describe(e) {
  switch (e.type) {
    case 'feed': {
      const parts = [];
      if (e.left) parts.push('G ' + fmtDur(e.left));
      if (e.right) parts.push('D ' + fmtDur(e.right));
      return fmtDur((e.left || 0) + (e.right || 0)) + (parts.length ? ' · ' + parts.join(' · ') : '');
    }
    case 'bottle': return (e.ml ? e.ml + ' ml · ' : '') + (e.kind === 'preparation' ? 'préparation' : 'lait maternel');
    case 'diaper': return DIAPER[e.kind] || '';
    case 'sleep': return e.end ? fmtDur(e.end - e.start) + ' · jusqu\'à ' + fmtTime(e.end) : 'en cours';
    case 'pump': return (e.ml ? e.ml + ' ml' : '') + (e.side ? ' · ' + ({ L: 'gauche', R: 'droit', B: 'les deux' }[e.side]) : '');
    case 'med': return [e.name, e.dose].filter(Boolean).join(' · ');
    case 'measure': return [e.weight && (e.weight / 1000).toFixed(2).replace('.', ',') + ' kg', e.height && e.height + ' cm', e.head && 'PC ' + e.head + ' cm'].filter(Boolean).join(' · ');
    case 'temp': return String(e.value).replace('.', ',') + ' °C';
    default: return '';
  }
}

/* ---------- Prochaine tétée (calcul intelligent) ---------- */
const isNight = ts => { const h = new Date(ts).getHours(); return h >= 22 || h < 6; };
function nextFeed() {
  const f = meals();
  if (!f.length) return null;
  const last = f[f.length - 1], p = profile(), night = isNight(last.start);
  let iv, why;
  if (S.settings.interval !== 'auto') {
    iv = +S.settings.interval * MIN; why = 'Intervalle choisi dans les réglages';
  } else {
    // Rythme réel de bébé sur 5 jours, sur la même période (jour / nuit), borné par les repères de son âge.
    const cut = now() - 5 * DAY, gaps = [];
    for (let i = 1; i < f.length; i++) {
      const g = f[i].start - f[i - 1].start;
      if (f[i - 1].start >= cut && g >= 45 * MIN && g <= 10 * H && isNight(f[i - 1].start) === night) gaps.push(g);
    }
    const max = (night ? p.night : p.max) * H, min = p.min * H * 0.75;
    if (gaps.length >= 3) {
      gaps.sort((a, b) => a - b);
      iv = Math.min(max, Math.max(min, gaps[gaps.length >> 1]));
      why = `Rythme ${night ? 'de nuit ' : ''}appris sur ses dernières tétées (≈ ${fmtDur(iv)})`;
    } else {
      iv = (night ? Math.min(p.night, p.def * 1.3) : p.def) * H;
      why = `Repère pour son âge : toutes les ${p.min} à ${p.max} h`;
    }
  }
  return { at: last.start + iv, iv, why, last };
}
function suggestedSide() {
  const f = byType('feed').sort((a, b) => a.start - b.start).pop();
  if (!f || !f.first) return null;
  return f.first === 'L' ? 'R' : 'L';
}

/* ---------- Tétée en cours ---------- */
function feedTimes() {
  const a = S.active.feed;
  const run = a.since ? now() - a.since : 0;
  return { L: a.L + (a.side === 'L' ? run : 0), R: a.R + (a.side === 'R' ? run : 0) };
}
function commitFeed() {
  const a = S.active.feed;
  if (a.since) { a[a.side] += now() - a.since; a.since = null; }
}

/* ---------- Médicaments ---------- */
const MED_PRESETS = [
  { name: 'Paracétamol', dose: '1 g', intervalH: 6, maxPerDay: 4, who: 'maman' },
  { name: 'Ibuprofène', dose: '400 mg', intervalH: 8, maxPerDay: 3, who: 'maman' },
  { name: 'Fer', dose: '1 comprimé', intervalH: 24, maxPerDay: 1, who: 'maman' },
  { name: 'Vitamines allaitement', dose: '1 gélule', intervalH: 24, maxPerDay: 1, who: 'maman' },
  { name: 'Vitamine D', dose: 'gouttes', intervalH: 24, maxPerDay: 1, who: 'bébé' }
];
function medStatus(m) {
  const takes = byType('med').filter(e => e.medId === m.id).sort((a, b) => a.start - b.start);
  const last = takes[takes.length - 1];
  const n24 = since(takes, now() - DAY).length;
  const nextAt = last ? last.start + m.intervalH * H : 0;
  const capped = m.maxPerDay && n24 >= m.maxPerDay;
  return { last, n24, nextAt, capped, ok: !capped && now() >= nextAt };
}

/* ---------- Rappels ---------- */
async function notify(title, body, tag) {
  toast('🔔 ' + title);
  if (!('Notification' in window) || Notification.permission !== 'granted') return;
  const opt = { body, tag, icon: 'icons/icon-192.png', badge: 'icons/icon-192.png', vibrate: [200, 100, 200], renotify: true };
  try {
    const reg = navigator.serviceWorker && await navigator.serviceWorker.getRegistration();
    if (reg) await reg.showNotification(title, opt); else new Notification(title, opt);
  } catch (e) { /* notifications indisponibles */ }
}
function checkReminders() {
  if (!S.baby) return;
  const name = S.baby.name;
  const n = nextFeed();
  if (S.settings.remind && n && !S.active.feed) {
    const key = n.last.id + ':' + S.settings.lead;
    if (now() >= n.at - S.settings.lead * MIN && S.notified.feed !== key) {
      S.notified.feed = key; save();
      const side = suggestedSide();
      notify(now() >= n.at ? `C'est l'heure de la tétée de ${name}` : `Tétée de ${name} dans ${S.settings.lead} min`,
        `Dernière tétée à ${fmtTime(n.last.start)}.` + (side ? ` Commencez par le sein ${SIDE[side]}.` : ''), 'feed');
    }
  }
  if (S.settings.medRemind) for (const m of S.meds) {
    const st = medStatus(m);
    if (!st.last || !m.remind) continue;
    const key = 'med:' + m.id;
    if (now() >= st.nextAt && !st.capped && S.notified[key] !== st.last.id) {
      S.notified[key] = st.last.id; save();
      notify(`💊 ${m.name}`, m.intervalH >= 24 ? `C'est l'heure de la prise (${m.who}).` : `Nouvelle prise possible si besoin (${m.who}).`, key);
    }
  }
}

/* ---------- Signaux d'attention ---------- */
function alerts() {
  const out = [], d = ageDays(), all = meals();
  const tracked = all.length && now() - all[0].start > DAY;
  if (tracked && d < 42) {
    const n = since(all, now() - DAY).length;
    if (n < 8) out.push(`Seulement ${plural(n, 'tétée')} sur les dernières 24 h. À cet âge on en vise 8 à 12 : proposez le sein plus souvent et parlez-en à votre sage-femme en cas de doute.`);
  }
  if (tracked && d >= 5 && d < 180) {
    const wet = since(byType('diaper'), now() - DAY).filter(e => e.kind !== 'caca').length;
    if (byType('diaper').length > 3 && wet < 5) out.push(`${plural(wet, 'couche')} mouillée${wet > 1 ? 's' : ''} sur 24 h. Moins de 5–6 couches bien mouillées peut indiquer que bébé ne boit pas assez : demandez conseil à un professionnel.`);
  }
  const t = since(byType('temp'), now() - 12 * H).sort((a, b) => a.start - b.start).pop();
  if (t && t.value >= 38) out.push(d < 90
    ? `Température de ${String(t.value).replace('.', ',')} °C : chez un bébé de moins de 3 mois, toute fièvre (≥ 38 °C) nécessite une consultation médicale sans attendre.`
    : `Température de ${String(t.value).replace('.', ',')} °C : surveillez bébé et contactez votre médecin si la fièvre persiste ou s'il vous inquiète.`);
  return out;
}

/* ---------- Vues ---------- */
function render() {
  const v = $('#view');
  document.documentElement.dataset.theme = theme();
  $('meta[name=theme-color]').content = theme() === 'dark' ? '#17121a' : '#fff6f3';
  $('#themeBtn').textContent = theme() === 'dark' ? '☀️' : '🌙';
  if (!S.baby) { $('#tabs').hidden = true; $('#top').hidden = true; v.innerHTML = viewWelcome(); return; }
  $('#tabs').hidden = false; $('#top').hidden = false;
  $('#title').textContent = S.baby.name;
  $('#subtitle').textContent = ageLabel() + ' · ' + profile().name.toLowerCase();
  document.querySelectorAll('#tabs button').forEach(b => b.classList.toggle('on', b.dataset.tab === tab));
  v.innerHTML = ({ home: viewHome, journal: viewJournal, stats: viewStats, mom: viewMom, more: viewMore })[tab]();
  tick();
}
function theme() {
  const t = S.settings.theme;
  return t === 'auto' ? (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light') : t;
}

function viewWelcome() {
  return `<div class="welcome">
    <div class="logo">🤱</div>
    <h1>Bienvenue sur Bibi</h1>
    <p class="muted">Tétées, couches, sommeil et médicaments de maman — simplement, même à 3 h du matin.</p>
    <form class="card" data-form="setup" style="text-align:left">
      <label for="bn">Prénom de bébé</label>
      <input id="bn" name="name" required maxlength="30" autocomplete="off" placeholder="Ex. Léa">
      <label for="bd">Date de naissance</label>
      <input id="bd" name="birth" type="date" required max="${toInput(now()).slice(0, 10)}">
      <div class="actions"><button class="btn primary">Commencer</button></div>
    </form>
    <p class="small muted">Vos données restent sur cet appareil. Aucune inscription.</p>
  </div>`;
}

function viewHome() {
  const a = S.active.feed, n = nextFeed(), side = suggestedSide(), p = profile();
  let head;
  if (a) {
    head = `<div class="label">Tétée en cours depuis ${fmtTime(a.start)}</div>
      <div class="big" id="feedTotal">0:00</div>
      <div class="small muted">${a.since ? 'Touchez le sein actif pour mettre en pause, l\'autre pour changer de côté.' : 'En pause — touchez un sein pour reprendre.'}</div>`;
  } else if (n) {
    head = `<div class="label">Prochaine tétée vers ${fmtTime(n.at)}</div>
      <div class="big" id="countdown"></div>
      <div class="bar"><i id="progress"></i></div>
      <div class="small muted">Dernière : ${fmtTime(n.last.start)} (<span id="ago"></span>) · ${esc(describe(n.last))}</div>
      <div class="small muted">${esc(n.why)}</div>`;
  } else {
    head = `<div class="label">Prête pour la première tétée ?</div>
      <div class="small muted" style="margin:8px 0">Touchez le sein proposé pour lancer le chrono. Bibi calculera ensuite l'heure de la prochaine tétée selon l'âge de ${esc(S.baby.name)} (${p.feeds} tétées par 24 h à cet âge).</div>`;
  }
  const sideBtn = s => `<button class="side ${a && a.side === s && a.since ? 'live' : ''} ${!a && side === s ? 'reco' : ''}" data-act="feedSide" data-side="${s}">
      Sein ${SIDE[s]}<small id="t${s}">${a ? '' : 'Démarrer'}</small></button>`;
  const feedCard = `<div class="card next">${head}
      <div class="sides">${sideBtn('L')}${sideBtn('R')}</div>
      ${a ? `<div class="actions"><button class="btn ghost" data-act="feedCancel">Annuler</button><button class="btn primary" data-act="feedStop">Terminer la tétée</button></div>`
        : `<button class="btn sm ghost block" style="margin-top:12px" data-act="add" data-type="feed">＋ Ajouter une tétée oubliée</button>`}
    </div>`;

  const t0 = dayStart(), today = since(S.events, t0);
  const cnt = f => today.filter(f).length;
  const nFeeds = cnt(e => e.type === 'feed' || e.type === 'bottle');
  const wet = cnt(e => e.type === 'diaper' && e.kind !== 'caca'), dirty = cnt(e => e.type === 'diaper' && e.kind !== 'pipi');
  const sleepMs = today.filter(e => e.type === 'sleep' && e.end).reduce((s, e) => s + e.end - e.start, 0);
  const [fMin] = feedRange(), wT = wetTarget();
  const sl = S.active.sleep;
  const dueMed = S.meds.map(m => ({ m, st: medStatus(m) })).filter(x => x.st.last && x.st.ok)[0];

  return `${alerts().map(t => `<div class="card alert small">⚠️ ${esc(t)}</div>`).join('')}
    ${feedCard}
    <div class="section-title">Couche — un seul geste</div>
    <div class="grid3">
      <button class="tile" data-act="diaper" data-kind="pipi"><span>💧</span>Pipi</button>
      <button class="tile" data-act="diaper" data-kind="caca"><span>💩</span>Selle</button>
      <button class="tile" data-act="diaper" data-kind="mixte"><span>💧💩</span>Les deux</button>
    </div>
    <div class="section-title">Autres suivis</div>
    <div class="grid">
      <button class="tile ${sl ? 'on' : ''}" data-act="sleep"><span>😴</span>${sl ? '<i id="sleepT" style="font-style:normal"></i>' : 'Dodo'}</button>
      <button class="tile" data-act="add" data-type="bottle"><span>🍼</span>Biberon</button>
      <button class="tile" data-act="add" data-type="pump"><span>🥛</span>Tire-lait</button>
      <button class="tile" data-act="tab" data-tab="mom"><span>💊</span>Médocs</button>
      <button class="tile" data-act="addPick"><span>➕</span>Oubli</button>
      <button class="tile" data-act="add" data-type="measure"><span>⚖️</span>Poids</button>
      <button class="tile" data-act="add" data-type="temp"><span>🌡️</span>Temp.</button>
      <button class="tile" data-act="add" data-type="note"><span>📝</span>Note</button>
    </div>
    ${dueMed ? `<div class="card row"><div class="grow"><b>💊 ${esc(dueMed.m.name)}</b><div class="small muted">Prise possible maintenant · ${esc(dueMed.m.who)}</div></div><button class="btn sm primary" data-act="takeMed" data-id="${dueMed.m.id}">Pris</button></div>` : ''}
    <div class="card">
      <h2>Aujourd'hui</h2>
      <div class="stats4">
        <div><b>${nFeeds}</b><small>tétées</small><em class="${nFeeds < fMin ? 'low' : ''}">repère ${p.feeds}</em></div>
        <div><b>${wet}</b><small>couches mouillées</small><em class="${wet < wT ? 'low' : ''}">repère ${wT}+</em></div>
        <div><b>${dirty}</b><small>selles</small></div>
        <div><b>${sleepMs ? fmtDur(sleepMs) : '–'}</b><small>sommeil</small></div>
      </div>
    </div>
    <div class="card tip small">💡 ${esc(p.tips[Math.floor(now() / DAY) % p.tips.length])}</div>`;
}

function viewJournal() {
  const chips = [['all', 'Tout'], ['feed', '🤱 Tétées'], ['diaper', '🧷 Couches'], ['sleep', '😴 Sommeil'], ['med', '💊 Médocs'], ['other', 'Autres']];
  const match = e => filter === 'all' || (filter === 'feed' ? e.type === 'feed' || e.type === 'bottle'
    : filter === 'other' ? !['feed', 'bottle', 'diaper', 'sleep', 'med'].includes(e.type) : e.type === filter);
  const list = S.events.filter(match).sort((a, b) => b.start - a.start).slice(0, 300);
  let html = `<div class="chips">${chips.map(([k, l]) => `<button class="chip ${filter === k ? 'on' : ''}" data-act="filter" data-f="${k}">${l}</button>`).join('')}</div>
    <button class="btn block primary" data-act="addPick">＋ Ajouter un oubli (tétée, couche…)</button>`;
  if (!list.length) return html + `<div class="card center muted">Rien pour l'instant.<br>Les événements enregistrés apparaîtront ici.</div>`;
  let cur = null;
  for (const e of list) {
    const d = dayStart(e.start);
    if (d !== cur) { html += (cur !== null ? '</div>' : '') + `<div class="section-title">${dayLabel(e.start)}</div><div class="card" style="padding:6px 16px">`; cur = d; }
    const T = TYPES[e.type];
    html += `<button class="item" data-act="edit" data-id="${e.id}">
      <span class="ico">${T.ico}</span>
      <span class="grow" style="min-width:0;flex:1"><b>${T.name}</b><small>${esc([describe(e), e.note].filter(Boolean).join(' — '))}</small></span>
      <span class="t">${fmtTime(e.start)}</span></button>`;
  }
  return html + '</div>';
}

function bars(vals, labels, color, fmt = v => v) {
  const max = Math.max(1, ...vals);
  return `<div class="bars" style="--c:${color}">${vals.map((v, i) => `<div><b>${v ? fmt(v) : ''}</b><i style="height:${Math.round(v / max * 75)}%"></i><small>${labels[i]}</small></div>`).join('')}</div>`;
}
function viewStats() {
  const days = [...Array(7)].map((_, i) => dayStart() - (6 - i) * DAY);
  const labels = days.map(d => new Date(d).toLocaleDateString('fr-FR', { weekday: 'short' }).slice(0, 3));
  const inDay = (d, f) => S.events.filter(e => e.start >= d && e.start < d + DAY && f(e));
  const feeds = days.map(d => inDay(d, e => e.type === 'feed' || e.type === 'bottle').length);
  const wet = days.map(d => inDay(d, e => e.type === 'diaper' && e.kind !== 'caca').length);
  const dirty = days.map(d => inDay(d, e => e.type === 'diaper' && e.kind !== 'pipi').length);
  const sleep = days.map(d => +(inDay(d, e => e.type === 'sleep' && e.end).reduce((s, e) => s + e.end - e.start, 0) / H).toFixed(1));
  const week = since(byType('feed'), days[0]);
  const L = week.reduce((s, e) => s + (e.left || 0), 0), R = week.reduce((s, e) => s + (e.right || 0), 0);
  const m = since(meals(), days[0]);
  const gaps = m.slice(1).map((e, i) => e.start - m[i].start).filter(g => g < 10 * H);
  const avgGap = gaps.length ? gaps.reduce((a, b) => a + b, 0) / gaps.length : 0;
  const avgDur = week.length ? (L + R) / week.length : 0;
  const ms = byType('measure').filter(e => e.weight).sort((a, b) => a.start - b.start);
  let growth = '<p class="muted small">Ajoutez au moins deux pesées pour voir la courbe.</p>';
  if (ms.length >= 2) {
    const ws = ms.map(e => e.weight), lo = Math.min(...ws), hi = Math.max(...ws), t0 = ms[0].start, t1 = ms[ms.length - 1].start;
    const pts = ms.map(e => [10 + (e.start - t0) / Math.max(1, t1 - t0) * 280, 90 - (e.weight - lo) / Math.max(1, hi - lo) * 75]);
    const gain = ws[ws.length - 1] - ws[0], nd = Math.max(1, (t1 - t0) / DAY);
    growth = `<svg viewBox="0 0 300 100" style="width:100%" role="img" aria-label="Courbe de poids">
      <polyline fill="none" stroke="var(--med)" stroke-width="2.5" stroke-linejoin="round" points="${pts.map(p => p.map(n => n.toFixed(1)).join(',')).join(' ')}"/>
      ${pts.map(p => `<circle cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="3.5" fill="var(--med)"/>`).join('')}</svg>
      <p class="small muted">${(ws[0] / 1000).toFixed(2).replace('.', ',')} kg → <b>${(ws[ws.length - 1] / 1000).toFixed(2).replace('.', ',')} kg</b> · ${gain >= 0 ? '+' : ''}${Math.round(gain / nd)} g/jour en moyenne</p>`;
  } else if (ms.length === 1) growth = `<p class="small">Dernière pesée : <b>${(ms[0].weight / 1000).toFixed(2).replace('.', ',')} kg</b></p>` + growth;
  return `<div class="section-title">7 derniers jours</div>
    <div class="card"><h2>🤱 Tétées par jour</h2>${bars(feeds, labels, 'var(--feed)')}
      <p class="small muted">Écart moyen : <b>${avgGap ? fmtDur(avgGap) : '–'}</b> · durée moyenne : <b>${avgDur ? fmtDur(avgDur) : '–'}</b> · repère : ${profile().feeds}/jour</p></div>
    <div class="card"><h2>Équilibre gauche / droit</h2>
      ${L + R ? `<div class="split"><span style="flex:${L || 1};background:var(--feed)">G ${Math.round(L / (L + R) * 100)}%</span><span style="flex:${R || 1};background:var(--sleep)">D ${Math.round(R / (L + R) * 100)}%</span></div>` : '<p class="muted small">Pas encore de tétée chronométrée.</p>'}</div>
    <div class="card"><h2>💧 Couches mouillées</h2>${bars(wet, labels, 'var(--diaper)')}</div>
    <div class="card"><h2>💩 Selles</h2>${bars(dirty, labels, 'var(--warn)')}</div>
    <div class="card"><h2>😴 Sommeil (heures)</h2>${bars(sleep, labels, 'var(--sleep)', v => String(v).replace('.', ','))}</div>
    <div class="card"><h2>⚖️ Poids</h2>${growth}<button class="btn sm" data-act="add" data-type="measure">Ajouter une pesée</button></div>`;
}

function viewMom() {
  const glasses = since(byType('water'), dayStart()).length, goal = S.settings.water;
  const meds = S.meds.map(m => {
    const st = medStatus(m);
    let line;
    if (!st.last) line = 'Aucune prise enregistrée';
    else if (st.capped) line = `<span style="color:var(--warn)">Maximum atteint (${st.n24}/${m.maxPerDay} sur 24 h)</span>`;
    else if (st.ok) line = `<span style="color:var(--ok)">Prise possible maintenant</span> · dernière à ${fmtTime(st.last.start)}`;
    else line = `Prochaine prise à <b>${fmtTime(st.nextAt)}</b> (dans ${fmtDur(st.nextAt - now())})`;
    return `<div class="card">
      <div class="row"><div class="grow"><b>${esc(m.name)}</b> <span class="muted small">${esc(m.dose || '')} · ${esc(m.who)}</span>
        <div class="small muted">${line}</div>
        <div class="small muted">Toutes les ${m.intervalH} h${m.maxPerDay ? ` · max ${m.maxPerDay}/24 h · ${st.n24} prise${st.n24 > 1 ? 's' : ''} sur 24 h` : ''}</div></div>
        <button class="btn sm ${st.ok ? 'primary' : ''}" data-act="takeMed" data-id="${m.id}">Pris</button></div>
      <div style="margin-top:8px"><button class="btn sm ghost" data-act="medForm" data-id="${m.id}">Modifier</button></div>
    </div>`;
  }).join('');
  return `<div class="section-title">Médicaments & compléments</div>
    ${meds || '<div class="card muted small">Ajoutez vos médicaments (antidouleurs, fer, vitamines…) ou la vitamine D de bébé : Bibi surveille le délai entre deux prises et le maximum par 24 h.</div>'}
    <button class="btn block primary" data-act="medForm">＋ Ajouter un médicament</button>
    <p class="small muted">Respectez toujours votre ordonnance. Tous les médicaments ne sont pas compatibles avec l'allaitement : en cas de doute, demandez à votre pharmacien ou consultez le site du CRAT.</p>
    <div class="section-title">Hydratation de maman</div>
    <div class="card row">
      <div class="grow"><b>${glasses} / ${goal} verres d'eau</b>
        <div class="bar"><i style="width:${Math.min(100, glasses / goal * 100)}%;background:var(--diaper)"></i></div>
        <div class="small muted">Astuce : un verre à chaque tétée.</div></div>
      <button class="btn primary" data-act="water">＋ 💧</button>
    </div>
    <div class="section-title">Tire-lait</div>
    <div class="card row"><div class="grow"><b>${since(byType('pump'), dayStart()).reduce((s, e) => s + (e.ml || 0), 0)} ml aujourd'hui</b>
      <div class="small muted">${since(byType('pump'), now() - 7 * DAY).reduce((s, e) => s + (e.ml || 0), 0)} ml sur 7 jours</div></div>
      <button class="btn" data-act="add" data-type="pump">＋ 🥛</button></div>`;
}

function viewMore() {
  const s = S.settings;
  const perm = !('Notification' in window) ? 'non prises en charge par ce navigateur' : { granted: 'autorisées ✅', denied: 'bloquées dans le navigateur ❌', default: 'pas encore autorisées' }[Notification.permission];
  const opt = (v, l, cur) => `<option value="${v}" ${String(cur) === String(v) ? 'selected' : ''}>${l}</option>`;
  return `<div class="section-title">Bébé</div>
    <form class="card" data-form="baby">
      <label for="bn">Prénom</label><input id="bn" name="name" required maxlength="30" value="${esc(S.baby.name)}">
      <label for="bd">Date de naissance</label><input id="bd" name="birth" type="date" required value="${S.baby.birth}" max="${toInput(now()).slice(0, 10)}">
      <div class="actions"><button class="btn">Enregistrer</button></div>
    </form>
    <div class="section-title">Rappels</div>
    <div class="card">
      <div class="switch"><span><b>Rappel de la prochaine tétée</b><br><span class="small muted">Notifications ${perm}</span></span>
        <input type="checkbox" data-set="remind" ${s.remind ? 'checked' : ''} aria-label="Rappel tétée"></div>
      <div class="switch"><span><b>Rappels de médicaments</b></span><input type="checkbox" data-set="medRemind" ${s.medRemind ? 'checked' : ''} aria-label="Rappels médicaments"></div>
      ${'Notification' in window && Notification.permission === 'default' ? '<button class="btn block primary" data-act="askNotif">Autoriser les notifications</button>' : ''}
      <label for="iv">Intervalle entre deux tétées</label>
      <select id="iv" data-set="interval">${opt('auto', 'Automatique (âge + rythme de bébé)', s.interval)}${[90, 120, 150, 180, 210, 240, 300, 360].map(m => opt(m, 'Toutes les ' + fmtDur(m * MIN), s.interval)).join('')}</select>
      <label for="ld">Me prévenir</label>
      <select id="ld" data-set="lead">${opt(0, "À l'heure prévue", s.lead)}${[5, 10, 15, 30].map(m => opt(m, m + ' min avant', s.lead)).join('')}</select>
      <p class="small muted">Les rappels fonctionnent lorsque l'app est installée sur l'écran d'accueil et ouverte ou récemment utilisée. Si le téléphone ferme l'app en arrière-plan, le rappel s'affichera à la réouverture.</p>
    </div>
    <div class="section-title">Apparence</div>
    <div class="card"><label for="th">Thème</label>
      <select id="th" data-set="theme">${opt('auto', 'Automatique (suit le téléphone)', s.theme)}${opt('light', 'Clair', s.theme)}${opt('dark', 'Nuit (sombre, doux pour les tétées nocturnes)', s.theme)}</select></div>
    <div class="section-title">Partage & sauvegarde</div>
    <div class="card" style="display:grid;gap:10px">
      <button class="btn block" data-act="share">📤 Partager le résumé du jour</button>
      <button class="btn block" data-act="exportCsv">📄 Exporter pour le pédiatre (CSV)</button>
      <button class="btn block" data-act="exportJson">💾 Sauvegarder mes données</button>
      <button class="btn block" data-act="importJson">📥 Restaurer une sauvegarde</button>
      <input type="file" id="importFile" accept="application/json,.json" hidden>
      <button class="btn block danger" data-act="reset">Tout effacer</button>
    </div>
    <p class="small muted center">Bibi est un aide-mémoire et ne remplace pas un avis médical. L'allaitement à la demande reste la référence : les horaires sont des repères.</p>`;
}

/* ---------- Rafraîchissement temps réel ---------- */
function tick() {
  if (!S.baby || tab !== 'home') return;
  const a = S.active.feed, set = (id, t) => { const el = $('#' + id); if (el) el.textContent = t; };
  if (a) {
    const t = feedTimes();
    set('feedTotal', fmtClock(t.L + t.R)); set('tL', fmtClock(t.L)); set('tR', fmtClock(t.R));
  } else {
    const n = nextFeed();
    if (n && $('#countdown')) {
      const left = n.at - now(), late = left < 0;
      set('countdown', late ? (left > -MIN ? 'Maintenant' : 'Retard ' + fmtDur(-left)) : 'dans ' + fmtDur(left));
      $('#countdown').classList.toggle('late', late);
      set('ago', 'il y a ' + fmtDur(now() - n.last.start));
      const bar = $('#progress');
      bar.style.width = Math.min(100, (now() - n.last.start) / n.iv * 100) + '%';
      bar.classList.toggle('late', late);
    }
  }
  if (S.active.sleep) set('sleepT', fmtClock(now() - S.active.sleep.start));
}

/* ---------- Feuilles & formulaires ---------- */
function openSheet(html) { $('#sheet').innerHTML = html; $('#sheetWrap').hidden = false; const f = $('#sheet input:not([type=hidden]):not([type=datetime-local]), #sheet textarea'); if (f && !f.value) f.focus(); }
function closeSheet() { $('#sheetWrap').hidden = true; $('#sheet').innerHTML = ''; }
let toastTimer, toastUndo;
function toast(msg, undo) {
  const t = $('#toast');
  toastUndo = undo;
  t.innerHTML = `<span>${esc(msg)}</span>${undo ? '<button data-act="undo">Annuler</button>' : ''}`;
  t.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { t.hidden = true; }, undo ? 6000 : 3500);
}

const sel = (name, opts, cur) => `<select name="${name}" id="f_${name}">${opts.map(([v, l]) => `<option value="${v}" ${cur === v ? 'selected' : ''}>${l}</option>`).join('')}</select>`;
const num = (name, val, attrs = '') => `<input name="${name}" id="f_${name}" type="number" inputmode="decimal" value="${val ?? ''}" ${attrs}>`;
function eventFields(type, e) {
  switch (type) {
    case 'feed': return `<div class="two"><div><label for="f_left">Sein gauche (min)</label>${num('left', e.left ? Math.round(e.left / MIN) : '', 'min="0" max="180"')}</div>
        <div><label for="f_right">Sein droit (min)</label>${num('right', e.right ? Math.round(e.right / MIN) : '', 'min="0" max="180"')}</div></div>
      <label for="f_first">Sein de départ</label>${sel('first', [['L', 'Gauche'], ['R', 'Droit']], e.first || suggestedSide() || 'L')}`;
    case 'bottle': return `<div class="two"><div><label for="f_ml">Quantité (ml)</label>${num('ml', e.ml, 'min="0" max="500" step="5"')}</div>
        <div><label for="f_kind">Contenu</label>${sel('kind', [['maternel', 'Lait maternel'], ['preparation', 'Préparation']], e.kind)}</div></div>`;
    case 'diaper': return `<label for="f_kind">Contenu</label>${sel('kind', Object.entries(DIAPER), e.kind)}`;
    case 'sleep': return `<label for="f_end">Fin</label><input name="end" id="f_end" type="datetime-local" value="${toInput(e.end || now())}">`;
    case 'pump': return `<div class="two"><div><label for="f_ml">Quantité (ml)</label>${num('ml', e.ml, 'min="0" max="1000" step="5"')}</div>
        <div><label for="f_side">Sein</label>${sel('side', [['B', 'Les deux'], ['L', 'Gauche'], ['R', 'Droit']], e.side)}</div></div>`;
    case 'med': return `<label for="f_name">Médicament</label><input name="name" id="f_name" value="${esc(e.name)}" required>
      <label for="f_dose">Dose</label><input name="dose" id="f_dose" value="${esc(e.dose)}">`;
    case 'measure': return `<label for="f_weight">Poids (g)</label>${num('weight', e.weight, 'min="500" max="30000" placeholder="Ex. 3650"')}
      <div class="two"><div><label for="f_height">Taille (cm)</label>${num('height', e.height, 'min="20" max="130" step="0.5"')}</div>
        <div><label for="f_head">Périmètre crânien (cm)</label>${num('head', e.head, 'min="20" max="60" step="0.5"')}</div></div>`;
    case 'temp': return `<label for="f_value">Température (°C)</label>${num('value', e.value, 'min="34" max="42" step="0.1" required placeholder="Ex. 37,2"')}`;
    default: return '';
  }
}
function eventForm(type, e) {
  const isNew = !e;
  e = e || { start: now() };
  const startLabel = type === 'sleep' ? 'Début' : 'Date et heure';
  openSheet(`<h2>${TYPES[type].ico} ${isNew && type === 'feed' ? 'Ajouter une tétée passée' : TYPES[type].name}</h2>
    <form data-form="event" data-type="${type}" data-id="${e.id || ''}">
      <label for="f_start">${startLabel}</label><input name="start" id="f_start" type="datetime-local" value="${toInput(type === 'sleep' && isNew ? now() - H : e.start)}" required>
      ${isNew && type !== 'sleep' ? `<div class="chips" style="padding-top:8px">${[[15, '15 min'], [30, '30 min'], [60, '1 h'], [120, '2 h'], [180, '3 h'], [240, '4 h']]
        .map(([m, l]) => `<button type="button" class="chip" data-act="ago" data-min="${m}">Il y a ${l}</button>`).join('')}</div>` : ''}
      ${eventFields(type, e)}
      <label for="f_note">Note${type === 'note' ? '' : ' (facultatif)'}</label><textarea name="note" id="f_note" rows="2" ${type === 'note' ? 'required' : ''}>${esc(e.note)}</textarea>
      <div class="actions">${isNew ? '<button type="button" class="btn ghost" data-act="closeSheet">Annuler</button>' : `<button type="button" class="btn danger" data-act="del" data-id="${e.id}">Supprimer</button>`}
        <button class="btn primary">Enregistrer</button></div>
    </form>`);
}
function medForm(m) {
  const e = m || { intervalH: 6, maxPerDay: 4, who: 'maman', remind: true };
  openSheet(`<h2>💊 ${m ? 'Modifier' : 'Nouveau médicament'}</h2>
    ${m ? '' : `<div class="chips">${MED_PRESETS.map((p, i) => `<button class="chip" data-act="preset" data-i="${i}">${p.name}${p.who === 'bébé' ? ' (bébé)' : ''}</button>`).join('')}</div>`}
    <form data-form="med" data-id="${e.id || ''}">
      <div class="two"><div><label for="f_name">Nom</label><input name="name" id="f_name" required maxlength="40" value="${esc(e.name)}"></div>
        <div><label for="f_dose">Dose</label><input name="dose" id="f_dose" maxlength="30" value="${esc(e.dose)}" placeholder="Ex. 1 g"></div></div>
      <div class="two"><div><label for="f_intervalH">Délai entre 2 prises (h)</label>${num('intervalH', e.intervalH, 'min="1" max="168" step="0.5" required')}</div>
        <div><label for="f_maxPerDay">Maximum par 24 h</label>${num('maxPerDay', e.maxPerDay, 'min="0" max="24"')}</div></div>
      <label for="f_who">Pour</label>${sel('who', [['maman', 'Maman'], ['bébé', 'Bébé']], e.who)}
      <div class="switch"><span>Me rappeler quand la prise est possible</span><input type="checkbox" name="remind" ${e.remind ? 'checked' : ''} aria-label="Rappel"></div>
      <div class="actions">${m ? `<button type="button" class="btn danger" data-act="delMed" data-id="${m.id}">Supprimer</button>` : '<button type="button" class="btn ghost" data-act="closeSheet">Annuler</button>'}
        <button class="btn primary">Enregistrer</button></div>
    </form>`);
}

/* ---------- Actions ---------- */
function download(name, text, mime) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type: mime }));
  a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
function summaryText() {
  const t = since(S.events, dayStart()), c = f => t.filter(f).length, n = nextFeed();
  const fe = t.filter(e => e.type === 'feed');
  return `${S.baby.name} (${ageLabel()}) – ${new Date().toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })}
🤱 ${plural(fe.length, 'tétée')} (${fmtDur(fe.reduce((s, e) => s + (e.left || 0) + (e.right || 0), 0))}) · 🍼 ${plural(c(e => e.type === 'bottle'), 'biberon')}
💧 ${c(e => e.type === 'diaper' && e.kind !== 'caca')} couches mouillées · 💩 ${plural(c(e => e.type === 'diaper' && e.kind !== 'pipi'), 'selle')}
😴 ${fmtDur(t.filter(e => e.type === 'sleep' && e.end).reduce((s, e) => s + e.end - e.start, 0))} de sommeil` +
    (n ? `\n⏰ Prochaine tétée vers ${fmtTime(n.at)}` : '');
}
function takeMed(m) {
  S.notified['med:' + m.id] = null;
  addEvent({ type: 'med', start: now(), medId: m.id, name: m.name, dose: m.dose }, `${m.name} noté à ${fmtTime(now())}`);
}

const A = {
  tab(d) { tab = d.tab; render(); scrollTo(0, 0); },
  filter(d) { filter = d.f; render(); },
  closeSheet,
  undo() { if (toastUndo) toastUndo(); $('#toast').hidden = true; },
  toggleNight() { S.settings.theme = theme() === 'dark' ? 'light' : 'dark'; save(); render(); },
  feedSide(d) {
    let a = S.active.feed;
    if (!a) {
      a = S.active.feed = { start: now(), first: d.side, side: d.side, since: now(), L: 0, R: 0 };
      if (S.settings.remind && 'Notification' in window && Notification.permission === 'default') Notification.requestPermission();
    } else if (a.side === d.side && a.since) commitFeed();          // pause
    else { commitFeed(); a.side = d.side; a.since = now(); }        // reprise ou changement de côté
    save(); render();
  },
  feedStop() {
    commitFeed();
    const a = S.active.feed;
    S.active.feed = null;
    const ev = addEvent({ type: 'feed', start: a.start, end: now(), left: a.L, right: a.R, first: a.first }, 'Tétée enregistrée');
    const n = nextFeed();
    if (n) toast(`Tétée de ${fmtDur(ev.left + ev.right)} enregistrée · prochaine vers ${fmtTime(n.at)}`);
  },
  feedCancel() { if (confirm('Annuler cette tétée sans l\'enregistrer ?')) { S.active.feed = null; save(); render(); } },
  diaper(d) { addEvent({ type: 'diaper', start: now(), kind: d.kind }, `Couche notée : ${DIAPER[d.kind]}`); },
  sleep() {
    if (S.active.sleep) {
      const st = S.active.sleep.start; S.active.sleep = null;
      addEvent({ type: 'sleep', start: st, end: now() }, `Dodo de ${fmtDur(now() - st)} enregistré`);
    } else { S.active.sleep = { start: now() }; save(); render(); toast('Dodo commencé — touchez à nouveau au réveil'); }
  },
  water() { addEvent({ type: 'water', start: now() }, "Verre d'eau noté 💧"); },
  add(d) { eventForm(d.type); },
  addPick() {
    openSheet(`<h2>Qu'avez-vous oublié de noter ?</h2><div class="choice">${['feed', 'diaper', 'sleep', 'bottle', 'pump', 'med', 'measure', 'temp', 'note']
      .map(t => `<button class="tile" data-act="add" data-type="${t}"><span>${TYPES[t].ico}</span>${TYPES[t].name}</button>`).join('')}</div>
      <div class="actions"><button class="btn ghost" data-act="closeSheet">Fermer</button></div>`);
  },
  ago(d) { const i = $('#f_start'); if (i) i.value = toInput(now() - d.min * MIN); },
  edit(d) { const e = S.events.find(x => x.id === d.id); if (e) eventForm(e.type, e); },
  del(d) {
    const e = S.events.find(x => x.id === d.id);
    S.events = S.events.filter(x => x.id !== d.id); save(); closeSheet(); render();
    toast('Supprimé', () => { S.events.push(e); save(); render(); });
  },
  medForm(d) { medForm(S.meds.find(m => m.id === d.id)); },
  preset(d) { const p = MED_PRESETS[d.i], f = $('#sheet form'); for (const k in p) if (f.elements[k]) f.elements[k].value = p[k]; },
  delMed(d) { if (confirm('Supprimer ce médicament ? L\'historique des prises est conservé.')) { S.meds = S.meds.filter(m => m.id !== d.id); save(); closeSheet(); render(); } },
  takeMed(d) {
    const m = S.meds.find(x => x.id === d.id), st = medStatus(m);
    if (st.capped && !confirm(`Attention : ${st.n24} prise(s) déjà notée(s) sur 24 h (maximum ${m.maxPerDay}). Enregistrer quand même ?`)) return;
    if (!st.capped && st.last && now() < st.nextAt && !confirm(`Attention : dernière prise il y a ${fmtDur(now() - st.last.start)} (délai prévu : ${m.intervalH} h). Enregistrer quand même ?`)) return;
    takeMed(m);
  },
  async askNotif() { await Notification.requestPermission(); render(); },
  async share() {
    const text = summaryText();
    try {
      if (navigator.share) await navigator.share({ text });
      else { await navigator.clipboard.writeText(text); toast('Résumé copié dans le presse-papiers'); }
    } catch (e) { /* partage annulé */ }
  },
  exportJson() { download(`bibi-sauvegarde-${toInput(now()).slice(0, 10)}.json`, JSON.stringify(S), 'application/json'); },
  exportCsv() {
    const q = s => '"' + String(s ?? '').replace(/"/g, '""') + '"';
    const rows = [...S.events].sort((a, b) => a.start - b.start).map(e =>
      [new Date(e.start).toLocaleDateString('fr-FR'), fmtTime(e.start), TYPES[e.type].name, describe(e), e.note].map(q).join(';'));
    download(`bibi-${S.baby.name}-${toInput(now()).slice(0, 10)}.csv`, '﻿Date;Heure;Type;Détail;Note\n' + rows.join('\n'), 'text/csv');
  },
  importJson() { $('#importFile').click(); },
  reset() { if (confirm('Effacer définitivement toutes les données de Bibi sur cet appareil ?')) { localStorage.removeItem(KEY); S = load(); tab = 'home'; render(); } }
};

document.addEventListener('click', ev => {
  const el = ev.target.closest('[data-act]');
  if (!el) return;
  if (el.tagName === 'BUTTON' && el.type !== 'submit' || el.id === 'backdrop') ev.preventDefault();
  A[el.dataset.act]?.(el.dataset, el);
});

document.addEventListener('submit', ev => {
  ev.preventDefault();
  const f = ev.target, d = Object.fromEntries(new FormData(f)), kind = f.dataset.form;
  const n = k => d[k] === '' || d[k] == null ? undefined : +String(d[k]).replace(',', '.');
  if (kind === 'setup' || kind === 'baby') {
    S.baby = { name: d.name.trim(), birth: d.birth };
    save(); render();
    if (kind === 'baby') toast('Profil mis à jour');
  } else if (kind === 'med') {
    const m = { name: d.name.trim(), dose: d.dose.trim(), intervalH: n('intervalH'), maxPerDay: n('maxPerDay') || 0, who: d.who, remind: !!d.remind };
    const old = S.meds.find(x => x.id === f.dataset.id);
    if (old) Object.assign(old, m); else S.meds.push({ id: uid(), ...m });
    save(); closeSheet(); render();
  } else if (kind === 'event') {
    const type = f.dataset.type, start = new Date(d.start).getTime();
    if (!start) return;
    const e = { type, start, note: d.note.trim() || undefined };
    if (type === 'feed') { e.left = (n('left') || 0) * MIN; e.right = (n('right') || 0) * MIN; e.first = d.first; e.end = start + e.left + e.right; }
    if (type === 'bottle') { e.ml = n('ml'); e.kind = d.kind; }
    if (type === 'diaper') e.kind = d.kind;
    if (type === 'sleep') { e.end = new Date(d.end).getTime(); if (!(e.end > start)) return toast('La fin doit être après le début'); }
    if (type === 'pump') { e.ml = n('ml'); e.side = d.side; }
    if (type === 'med') { e.name = d.name.trim(); e.dose = d.dose.trim(); }
    if (type === 'measure') { e.weight = n('weight'); e.height = n('height'); e.head = n('head'); if (!e.weight && !e.height && !e.head) return toast('Saisissez au moins une mesure'); }
    if (type === 'temp') e.value = n('value');
    const old = S.events.find(x => x.id === f.dataset.id);
    closeSheet();
    if (old) { Object.assign(old, { left: undefined, right: undefined }, e, { medId: old.medId }); save(); render(); toast('Modifié'); }
    else addEvent(e, TYPES[type].name + ' enregistré' + (['feed', 'temp', 'note'].includes(type) ? 'e' : ''));
  }
});

document.addEventListener('change', ev => {
  const el = ev.target;
  if (el.dataset.set) {
    const k = el.dataset.set;
    S.settings[k] = el.type === 'checkbox' ? el.checked : (k === 'lead' ? +el.value : el.value);
    save();
    if (el.type === 'checkbox' && el.checked && 'Notification' in window && Notification.permission === 'default') Notification.requestPermission().then(render);
    render();
  } else if (el.id === 'importFile' && el.files[0]) {
    el.files[0].text().then(t => {
      const d = JSON.parse(t);
      if (!d || !Array.isArray(d.events) || !d.baby) throw 0;
      if (!confirm(`Remplacer les données actuelles par la sauvegarde de ${d.baby.name} (${d.events.length} événements) ?`)) return;
      localStorage.setItem(KEY, JSON.stringify(d)); S = load(); render(); toast('Sauvegarde restaurée');
    }).catch(() => toast('Fichier de sauvegarde invalide'));
  }
});

document.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('#sheetWrap').hidden) closeSheet(); });
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', render);
document.addEventListener('visibilitychange', () => { if (!document.hidden) { render(); checkReminders(); } });

/* ---------- Démarrage ---------- */
if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(() => {});
render();
setInterval(tick, 1000);
setInterval(() => { checkReminders(); if (tab === 'home' && $('#sheetWrap').hidden && S.baby) render(); }, 30000);
checkReminders();
// Raccourcis de l'icône (appui long) : ?a=feed / ?a=diaper
const quick = new URLSearchParams(location.search).get('a');
if (quick && S.baby) {
  history.replaceState(null, '', location.pathname);
  if (quick === 'feed' && !S.active.feed) A.feedSide({ side: suggestedSide() || 'L' });
  if (quick === 'diaper') openSheet(`<h2>🧷 Quelle couche ?</h2><div class="choice">${Object.keys(DIAPER).map(k => `<button class="tile" data-act="diaperQuick" data-kind="${k}">${DIAPER[k]}</button>`).join('')}</div>`);
}
A.diaperQuick = d => { closeSheet(); A.diaper(d); };
