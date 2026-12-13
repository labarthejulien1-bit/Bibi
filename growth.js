'use strict';
/* Bibi – onglet Croissance : mesures de poids et de taille, courbes de référence P3–P97.
   Références : standards de croissance de l'OMS (2006), 0 à 24 mois, paramètres LMS mensuels
   (tables publiées par le CDC/NCHS). Les courbes AFPA-Inserm 2018 du carnet de santé ne sont
   pas publiées en données ouvertes. */
const GROWTH_LMS = {"Bw":[[0.3487,3.3464,0.14602],[0.2297,4.4709,0.13395],[0.197,5.5675,0.12385],[0.1738,6.3762,0.11727],[0.1553,7.0023,0.11316],[0.1395,7.5105,0.1108],[0.1257,7.934,0.10958],[0.1134,8.297,0.10902],[0.1021,8.6151,0.10882],[0.0917,8.9014,0.10881],[0.082,9.1649,0.10891],[0.073,9.4122,0.10906],[0.0644,9.6479,0.10925],[0.0563,9.8749,0.10949],[0.0487,10.0953,0.10976],[0.0413,10.3108,0.11007],[0.0343,10.5228,0.11041],[0.0275,10.7319,0.11079],[0.0211,10.9385,0.11119],[0.0148,11.143,0.11164],[0.0087,11.3462,0.11211],[0.0029,11.5486,0.11261],[-0.0028,11.7504,0.11314],[-0.0083,11.9514,0.11369],[-0.0137,12.1515,0.11426]],"Bh":[[1.0,49.8842,0.03795],[1.0,54.7244,0.03557],[1.0,58.4249,0.03424],[1.0,61.4292,0.03328],[1.0,63.886,0.03257],[1.0,65.9026,0.03204],[1.0,67.6236,0.03165],[1.0,69.1645,0.03139],[1.0,70.5994,0.03124],[1.0,71.9687,0.03117],[1.0,73.2812,0.03118],[1.0,74.5388,0.03125],[1.0,75.7488,0.03137],[1.0,76.9186,0.03154],[1.0,78.0497,0.03174],[1.0,79.1458,0.03197],[1.0,80.2113,0.03222],[1.0,81.2487,0.0325],[1.0,82.2587,0.03279],[1.0,83.2418,0.0331],[1.0,84.1996,0.03342],[1.0,85.1348,0.03376],[1.0,86.0477,0.0341],[1.0,86.941,0.03445],[1.0,87.8161,0.03479]],"Gw":[[0.3809,3.2322,0.14171],[0.1714,4.1873,0.13724],[0.0962,5.1282,0.13],[0.0402,5.8458,0.12619],[-0.005,6.4237,0.12402],[-0.043,6.8985,0.12274],[-0.0756,7.297,0.12204],[-0.1039,7.6422,0.12178],[-0.1288,7.9487,0.12181],[-0.1507,8.2254,0.12199],[-0.17,8.48,0.12223],[-0.1872,8.7192,0.12247],[-0.2024,8.9481,0.12268],[-0.2158,9.1699,0.12283],[-0.2278,9.387,0.12294],[-0.2384,9.6008,0.12299],[-0.2478,9.8124,0.12303],[-0.2562,10.0226,0.12306],[-0.2637,10.2315,0.12309],[-0.2703,10.4393,0.12315],[-0.2762,10.6464,0.12323],[-0.2815,10.8534,0.12335],[-0.2862,11.0608,0.1235],[-0.2903,11.2688,0.12369],[-0.2941,11.4775,0.1239]],"Gh":[[1.0,49.1477,0.0379],[1.0,53.6872,0.0364],[1.0,57.0673,0.03568],[1.0,59.8029,0.0352],[1.0,62.0899,0.03486],[1.0,64.0301,0.03463],[1.0,65.7311,0.03448],[1.0,67.2873,0.03441],[1.0,68.7498,0.0344],[1.0,70.1435,0.03444],[1.0,71.4818,0.03452],[1.0,72.771,0.03464],[1.0,74.015,0.03479],[1.0,75.2176,0.03496],[1.0,76.3817,0.03514],[1.0,77.5099,0.03534],[1.0,78.6055,0.03555],[1.0,79.671,0.03576],[1.0,80.7079,0.03598],[1.0,81.7182,0.0362],[1.0,82.7036,0.03643],[1.0,83.6654,0.03666],[1.0,84.604,0.03688],[1.0,85.5202,0.03711],[1.0,86.4153,0.03734]]};
const Z97 = 1.880794;           // 97e percentile (le 3e est symétrique)
const AVG_MONTH = 30.4375;
const G = { rw: 'month', rh: 'month' };   // plage affichée pour le poids et pour la taille

function lmsAt(key, days) {
  const t = GROWTH_LMS[key], m = days / AVG_MONTH;
  if (m < 0 || m > t.length - 1) return null;
  const i = Math.min(t.length - 2, Math.floor(m)), f = m - i;
  return t[i].map((v, k) => v + (t[i + 1][k] - v) * f);
}
const lmsValue = ([L, M, S], z) => (Math.abs(L) < 1e-6 ? M * Math.exp(S * z) : M * Math.pow(1 + L * S * z, 1 / L));
const lmsZ = ([L, M, S], x) => (Math.abs(L) < 1e-6 ? Math.log(x / M) / S : (Math.pow(x / M, L) - 1) / (L * S));
function pctFromZ(z) {   // fonction de répartition normale (approximation d'Abramowitz-Stegun)
  const t = 1 / (1 + 0.2316419 * Math.abs(z)), d = 0.3989423 * Math.exp(-z * z / 2);
  const p = d * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274))));
  return z > 0 ? 1 - p : p;
}

const birthTs = () => (S.baby && S.baby.birth ? new Date(S.baby.birth + 'T00:00').getTime() : null);
const ageDays = ts => Math.round((dayStart(ts) - dayStart(birthTs())) / DAY);
const measures = () => S.events.filter(e => e.type === 'measure' && (e.weight || e.height)).sort((a, b) => a.start - b.start);
const fmtNum = (v, d) => v.toFixed(d).replace('.', ',');
const fmtDate = ts => new Date(ts).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' });
function fmtAge(d) {
  if (d < 14) return d + ' j';
  if (d < 92) return Math.floor(d / 7) + ' sem' + (d % 7 ? ' ' + (d % 7) + ' j' : '');
  const m = Math.floor(d / AVG_MONTH);
  return m < 24 ? m + ' mois' : Math.floor(m / 12) + ' an' + (m >= 24 ? 's' : '') + (m % 12 ? ' ' + (m % 12) + ' mois' : '');
}

function viewGrowth() {
  const b = S.baby || {};
  if (!b.birth || !b.sex) return `<h1>Croissance</h1>
    <form class="card" data-form="baby">
      <h2>Profil de bébé</h2>
      <p class="muted small">Nécessaire pour tracer les courbes : l'âge part de la naissance et les normes dépendent du sexe.</p>
      <label class="fl" for="gBirth">Date de naissance</label>
      <input class="in" type="date" id="gBirth" required value="${b.birth || ''}" max="${toInput(now()).slice(0, 10)}">
      <label class="fl">Sexe</label>
      <div class="seg">
        <label><input type="radio" name="sex" value="G" ${b.sex === 'G' ? 'checked' : ''} required><span>Fille</span></label>
        <label><input type="radio" name="sex" value="B" ${b.sex === 'B' ? 'checked' : ''}><span>Garçon</span></label>
      </div>
      <button class="btn primary">Enregistrer</button>
    </form>`;

  const all = measures(), today = ageDays(now());
  const rows = all.slice().reverse().map(e => `<li><div class="md-d"><b>${fmtDate(e.start)}</b><small>${fmtAge(ageDays(e.start))}</small></div>
      <span>${[e.weight && fmtNum(e.weight / 1000, 2) + ' kg', e.height && fmtNum(e.height, 1) + ' cm'].filter(Boolean).join(' · ')}</span>
      <button class="del" data-act="gdel" data-id="${e.id}" aria-label="Supprimer">✕</button></li>`).join('');

  return `<h1>Croissance</h1>
    <p class="muted small sub">${b.sex === 'G' ? 'Fille' : 'Garçon'} · ${b.sex === 'G' ? 'née' : 'né'} le ${fmtDate(birthTs())} · ${fmtAge(today)} <button class="link" data-act="gprofile">Modifier</button></p>
    <button class="btn primary gadd" data-act="gadd">＋ Ajouter une mesure</button>
    ${growthChart('w', b, all, today)}
    ${growthChart('h', b, all, today)}
    ${today > 730 ? '<p class="muted small">Les normes affichées s\'arrêtent à 2 ans.</p>' : ''}
    ${rows ? `<section class="card"><h2>Mesures</h2><ul class="hist meas">${rows}</ul></section>` : ''}
    <p class="muted small">Normes : standards de croissance de l'OMS (3e et 97e percentiles, 0–2 ans), proches des courbes du carnet de santé. Un écart ponctuel n'est pas inquiétant ; parlez de la courbe avec votre médecin.</p>`;
}

// Graphique d'une mesure (w = poids, h = taille) avec sa propre plage de temps
function growthChart(metric, b, all, today) {
  const key = b.sex + metric, unit = metric === 'w' ? 'kg' : 'cm', range = G['r' + metric];
  const val = e => (metric === 'w' ? (e.weight ? e.weight / 1000 : null) : (e.height || null));
  const pts = all.filter(e => val(e) != null).map(e => ({ e, x: ageDays(e.start), y: val(e) }));
  const span = { week: 7, month: 31, year: 365 }[range];
  const x1 = Math.max(span, today), x0 = Math.max(0, x1 - span);

  // Normes P3 / médiane / P97 sur la fenêtre
  const step = Math.max(1, Math.round((x1 - x0) / 60)), band = [];
  for (let x = x0; x <= x1; x += step) { const l = lmsAt(key, x); if (l) band.push({ x, lo: lmsValue(l, -Z97), md: l[1], hi: lmsValue(l, Z97) }); }
  if (band.length && band[band.length - 1].x !== x1) { const l = lmsAt(key, x1); if (l) band.push({ x: x1, lo: lmsValue(l, -Z97), md: l[1], hi: lmsValue(l, Z97) }); }
  const vis = pts.filter(p => p.x >= x0 && p.x <= x1);
  const ys = [...band.flatMap(p => [p.lo, p.hi]), ...vis.map(p => p.y)];
  let y0 = Math.min(...ys), y1 = Math.max(...ys);
  if (!isFinite(y0)) { y0 = 0; y1 = 1; }
  const pad = (y1 - y0) * 0.08 || 0.5; y0 -= pad; y1 += pad;

  const W = 340, H = 220, L = 38, R = 10, T = 10, B = 26, pw = W - L - R, ph = H - T - B;
  const sx = x => L + (x - x0) / (x1 - x0) * pw, sy = y => T + (1 - (y - y0) / (y1 - y0)) * ph;
  const path = arr => arr.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ',' + p[1].toFixed(1)).join('');

  // Graduations
  const yStep = [0.1, 0.2, 0.25, 0.5, 1, 2, 5, 10].find(s => (y1 - y0) / s <= 6) || 10;
  let grid = '';
  for (let y = Math.ceil(y0 / yStep) * yStep; y <= y1; y += yStep)
    grid += `<line x1="${L}" x2="${W - R}" y1="${sy(y).toFixed(1)}" y2="${sy(y).toFixed(1)}" class="gl"/><text x="${L - 5}" y="${(sy(y) + 3.5).toFixed(1)}" class="yl">${fmtNum(y, yStep < 1 ? 1 : 0)}</text>`;
  const xs = range === 'week' ? 1 : range === 'month' ? 7 : AVG_MONTH * (x1 - x0 > 400 ? 3 : 2);
  for (let x = Math.ceil(x0 / xs) * xs; x <= x1 + 0.1; x += xs) {
    const X = sx(x).toFixed(1), lbl = range === 'week' ? 'J' + Math.round(x) : range === 'month' ? Math.round(x / 7) + ' sem' : Math.round(x / AVG_MONTH) + ' m';
    grid += `<line x1="${X}" x2="${X}" y1="${T}" y2="${T + ph}" class="gl"/><text x="${X}" y="${H - 8}" class="xl">${lbl}</text>`;
  }
  const norm = band.length > 1 ? `<path class="band" d="${path(band.map(p => [sx(p.x), sy(p.hi)]))}${path(band.slice().reverse().map(p => [sx(p.x), sy(p.lo)])).replace('M', 'L')}Z"/>
      <path class="pl" d="${path(band.map(p => [sx(p.x), sy(p.hi)]))}"/><path class="pl" d="${path(band.map(p => [sx(p.x), sy(p.lo)]))}"/>
      <path class="md" d="${path(band.map(p => [sx(p.x), sy(p.md)]))}"/>` : '';
  const line = vis.length > 1 ? `<path class="ml" d="${path(vis.map(p => [sx(p.x), sy(p.y)]))}"/>` : '';
  const dots = vis.map(p => `<circle cx="${sx(p.x).toFixed(1)}" cy="${sy(p.y).toFixed(1)}" r="4.5" class="mp"/>`).join('');
  const lastV = vis[vis.length - 1];
  const lastLbl = lastV ? `<text x="${Math.min(sx(lastV.x), W - R - 2).toFixed(1)}" y="${(sy(lastV.y) - 9).toFixed(1)}" class="vl" text-anchor="${sx(lastV.x) > W - 50 ? 'end' : 'middle'}">${fmtNum(lastV.y, metric === 'w' ? 2 : 1)}</text>` : '';

  // Position du dernier point par rapport aux normes
  const lastP = pts[pts.length - 1];
  let pos = '';
  if (lastP) {
    const l = lmsAt(key, lastP.x);
    if (l) {
      const p = Math.round(pctFromZ(lmsZ(l, lastP.y)) * 100);
      pos = p < 3 ? 'sous le 3e percentile' : p > 97 ? 'au-dessus du 97e percentile' : `≈ ${Math.max(3, Math.min(97, p))}e percentile`;
    }
  }

  const seg = (name, cur, opts) => `<div class="seg mini">${opts.map(([v, l]) => `<button class="${cur === v ? 'on' : ''}" data-act="gset" data-k="${name}" data-v="${v}">${l}</button>`).join('')}</div>`;
  const label = metric === 'w' ? 'Poids' : 'Taille';
  return `<section class="card">
      <h2>${metric === 'w' ? '⚖️' : '📏'} ${label}</h2>
      ${seg('r' + metric, range, [['week', 'Semaine'], ['month', 'Mois'], ['year', 'Année']])}
      <svg viewBox="0 0 ${W} ${H}" class="gchart" role="img" aria-label="Courbe de ${label.toLowerCase()}">${grid}${norm}${line}${dots}${lastLbl}</svg>
      <div class="legend small"><span><i class="dot mp"></i>${label} (${unit})</span><span><i class="sw band"></i>Normes 3e–97e</span><span><i class="sw md"></i>Médiane</span></div>
      ${lastP ? `<p class="small">Dernière mesure : <b>${fmtNum(lastP.y, metric === 'w' ? 2 : 1)} ${unit}</b> à ${fmtAge(lastP.x)}${pos ? ' · ' + pos : ''}</p>` : `<p class="muted small">Aucune mesure de ${label.toLowerCase()} pour l'instant.</p>`}
      ${!vis.length && pts.length ? '<p class="muted small">Aucune mesure sur cette période : essayez une plage plus longue.</p>' : ''}
    </section>`;
}

function openMeasure() {
  const d = $('#forgotDlg'), last = measures().pop() || {};
  d.dataset.mode = 'measure';
  d.innerHTML = `<form method="dialog">
    <h2>⚖️ Nouvelle mesure</h2>
    <label for="mDate">Date</label>
    <div class="chips"><button type="button" class="chip on" data-act="mday" data-d="0">Aujourd'hui</button><button type="button" class="chip" data-act="mday" data-d="1">Hier</button></div>
    <input type="date" id="mDate" class="in" value="${toInput(now()).slice(0, 10)}" min="${S.baby.birth}" max="${toInput(now()).slice(0, 10)}" required>
    <label for="mW">Poids</label>
    <div class="ml"><input type="text" id="mW" inputmode="decimal" placeholder="${last.weight ? fmtNum(last.weight / 1000, 2) : 'Ex. 4,25'}"><span>kg</span></div>
    <label for="mH">Taille</label>
    <div class="ml"><input type="text" id="mH" inputmode="decimal" placeholder="${last.height ? fmtNum(last.height, 1) : 'Ex. 54,5'}"><span>cm</span></div>
    <p class="muted small" id="mErr"></p>
    <div class="row2"><button type="button" class="btn" data-act="closeForgot">Annuler</button><button class="btn primary" value="ok">Ajouter</button></div>
  </form>`;
  d.returnValue = '';
  d.showModal();
}
function saveMeasure() {
  const num = id => { const v = parseFloat($(id).value.replace(',', '.')); return isFinite(v) ? v : null; };
  let w = num('#mW'); const h = num('#mH');
  if (w && w > 100) w = w / 1000;                       // saisi en grammes
  const okW = w == null || (w >= 0.5 && w <= 40), okH = h == null || (h >= 25 && h <= 130);
  const date = $('#mDate').value;
  if ((w == null && h == null) || !okW || !okH || !date) return false;
  const start = Math.min(now(), new Date(date + 'T12:00').getTime());
  const ev = { id: now().toString(36) + Math.random().toString(36).slice(2, 6), type: 'measure', start };
  if (w != null) ev.weight = Math.round(w * 1000);
  if (h != null) ev.height = Math.round(h * 10) / 10;
  S.events.push(ev); save(); render();
  toast(`<span>Mesure ajoutée (${fmtDate(start)})</span><button data-act="gundo" data-id="${ev.id}">Annuler</button>`);
  return true;
}
