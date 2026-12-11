/* Semáforo de gestión de UAN: lectura del CRM y render. La capa visual está en assets/ds. */

const { MESES, num, iso, per, norm, pkey, esc, fCOP, fN, fD, fP, div, fDate, days, addDays, weekStart, msBog, msIso, isoBog, todayISO, cls, bgc, difCls, fuenteDe, nivelDe } = UAN.util;
const { DESDE_DATOS, PAR_DEF, P, S, ACT, ETAPAS, AFASES, ACERR, LEADS, CONV, ADM, TAR, calcSem, calcAdm, pasa, Z, addLead, median, M, AZ, addAdm, AM } = UAN.sem;
let AROWS = [], AOPEN = {sede:{}, own:{}}, ASORT = {sede:{col:'r', dir:-1}, own:{col:'r', dir:-1}};
let OPEN = {sede:{}, own:{}}, SORT = {sede:{col:'rTot', dir:-1}, own:{col:'rTot', dir:-1}}, QUICK = 'per', CHART = null, CHART2 = null;
const fail = msg => { document.getElementById('ld-msg').textContent = msg };
UAN.cargar('sem').then(() => { prepare(); document.getElementById('loading').style.display = 'none' }).catch(e => fail(e.message));
function prepare(){
  const t = UAN.sem.S.ultima;
  if(t){ document.getElementById('last-upd').textContent = 'Última sincronización del CRM: ' + t; document.getElementById('last-upd-side').textContent = t }
  const q = [['per','Periodo 2027-1'],['30','Últimos 30 días'],['mes','Este mes'],['sem','Esta semana']];
  document.getElementById('quick').innerHTML = q.map(([k,l]) => `<button class="qbtn" data-q="${k}" onclick="setQuick('${k}')">${l}</button>`).join('');
  fillPar();
  // desde el Resumen llegan las fechas y el nivel por la URL
  const qs = new URLSearchParams(location.search);
  if(qs.get('desde') && qs.get('hasta')){ document.getElementById('f-desde').value = qs.get('desde'); document.getElementById('f-hasta').value = qs.get('hasta'); QUICK = '';
    if(qs.get('nivel')) document.getElementById('f-nivel').value = qs.get('nivel'); cascade(); render() }
  else setQuick(QUICK);
}

// ── Semáforo ────────────────────────────────────────────────────────────────
function fillPar(){ ['nA','nR','sA','sR'].forEach(k => document.getElementById('p-' + k).value = P[k]);
  document.getElementById('lbl-nA').textContent = P.nA; document.getElementById('lbl-sA').textContent = P.sA }
// Si se mueve el inicio del amarillo, el rojo se corre lo mismo (el rango amarillo conserva su ancho).
// Si se mueve el rojo, solo cambia el rojo; nunca queda por debajo del amarillo.
function onPar(el){ const g = k => Math.max(1, +document.getElementById('p-' + k).value || PAR_DEF[k]);
  const nA = g('nA'), sA = g('sA');
  let nR = g('nR'), sR = g('sR');
  if(el && el.id === 'p-nA') nR = P.nR + (nA - P.nA);
  if(el && el.id === 'p-sA') sR = P.sR + (sA - P.sA);
  Object.assign(P, { nA, nR: Math.max(nR, nA + 1), sA, sR: Math.max(sR, sA + 1) });
  try { localStorage.setItem('uan-semaforo-par', JSON.stringify(P)) } catch (e) {}
  fillPar(); calcSem(); calcAdm(); render() }
function resetPar(){ Object.assign(P, PAR_DEF); try { localStorage.removeItem('uan-semaforo-par') } catch (e) {} fillPar(); calcSem(); calcAdm(); render() }
// ── Filtros ──────────────────────────────────────────────────────────────────
function fill(id, opts, sel){ const el = document.getElementById(id), first = el.options[0].outerHTML;
  el.innerHTML = first + opts.map(o => `<option value="${esc(o)}"${o === sel ? ' selected' : ''}>${esc(o)}</option>`).join('');
  if(sel && !opts.includes(sel)) el.value = '' }
function F(){ const g = id => document.getElementById(id).value;
  return { desde: g('f-desde'), hasta: g('f-hasta'), niv: g('f-nivel'), fu: g('f-fuente'), sede: g('f-sede'), fac: g('f-fac'), prog: g('f-prog'), own: g('f-own') } }
function setQuick(k){
  const hoy = todayISO(); let a = DESDE_DATOS, b = hoy;
  if(k === '30') a = addDays(hoy, -29); else if(k === 'mes') a = hoy.slice(0,8) + '01'; else if(k === 'sem') a = weekStart(hoy);
  document.getElementById('f-desde').value = a; document.getElementById('f-hasta').value = b;
  QUICK = k; cascade(); render() }
function onDate(){ QUICK = ''; cascade(); render() }
function onSel(){ cascade(); render() }
function cascade(){
  const f = F(), uniq = (rs, k) => [...new Set(rs.map(r => r[k]))].sort((x,y) => x.localeCompare(y, 'es'));
  let b = LEADS.filter(r => r.d >= f.desde && r.d <= f.hasta && (!f.niv || r.niv === f.niv) && (!f.fu || r.fu === f.fu));
  fill('f-sede', uniq(b, 'sede'), f.sede); b = b.filter(r => !f.sede || r.sede === f.sede);
  fill('f-fac', uniq(b, 'fac'), f.fac); b = b.filter(r => !f.fac || r.fac === f.fac);
  fill('f-prog', uniq(b, 'prog'), f.prog); b = b.filter(r => !f.prog || r.prog === f.prog);
  fill('f-own', uniq(b, 'own'), f.own) }
function resetFilters(){ ['f-nivel','f-fuente','f-sede','f-fac','f-prog','f-own'].forEach(id => document.getElementById(id).value = '');
  ['q-sede','q-own','q-asede','q-aown'].forEach(id => document.getElementById(id).value = ''); setQuick('per') }

// ── Render ───────────────────────────────────────────────────────────────────
let ROWS = [], CROWS = [];
function render(){
  const f = F(); if(!f.desde || !f.hasta) return;
  document.querySelectorAll('.qbtn[data-q]').forEach(b => b.classList.toggle('on', b.dataset.q === QUICK));
  ROWS = LEADS.filter(r => pasa(r, f)); CROWS = CONV.filter(r => pasa(r, f));
  const T = M(ROWS.reduce(addLead, Z())); T.ad = CROWS.reduce((a, r) => a + r.n, 0);
  document.getElementById('rango-note').textContent = `leads creados del ${fDate(f.desde)} al ${fDate(f.hasta)} ${f.hasta.slice(0,4)}`;
  renderKPIs(T); renderFunnel(); renderTree('sede'); renderTree('own'); renderEvo();
  renderAdm(f);
}
function stack(e){ const t = e.v + e.a + e.r; if(!t) return '<span class="t-mute">—</span>';
  return `<span class="stack" title="Verde ${e.v} · Amarillo ${e.a} · Rojo ${e.r}"><i class="v" style="width:${e.v/t*100}%"></i><i class="a" style="width:${e.a/t*100}%"></i><i class="r" style="width:${e.r/t*100}%"></i></span>` }
function renderKPIs(T){
  const k = (l, v, sub, cl) => `<div class="card kpi-card ${cl||''}"><div class="kpi-label">${l}</div><div class="kpi-value">${v}</div>${sub ? `<div class="kpi-sub">${sub}</div>` : ''}</div>`;
  const grp = (t, s) => `<div class="kpi-grp">${t}<span>${s}</span></div>`;
  const pc = (x, tot) => tot ? fP(x / tot) : '—';
  const total = T.n + T.ad;
  const pg = M(ROWS.filter(r => r.et === 'pg').reduce(addLead, Z()));
  const gest = total - pg.n, desc = ROWS.filter(r => r.et === 'de' || r.et === 'po').length;
  const sg = M(ROWS.filter(r => /^(i\d|vc|in)$/.test(r.et)).reduce(addLead, Z()));
  const tres = (e, u, a, b) => k('<span class="dot d-v"></span>Menos de ' + a + ' ' + u, fN(e.v), pc(e.v, e.act), 'k-v') +
    k('<span class="dot d-a"></span>Entre ' + a + ' y ' + b + ' ' + u, fN(e.a), pc(e.a, e.act), 'k-a') +
    k('<span class="dot d-r"></span>Más de ' + b + ' ' + u, fN(e.r), pc(e.r, e.act), 'k-r');
  document.getElementById('kpi-grid').innerHTML =
    grp('1. Total de leads', 'leads que entraron en el rango de fechas') +
    k('Total de leads', fN(total), '100%') +
    k('No gestionados', fN(pg.n), pc(pg.n, total) + ' · nunca los han llamado', 'k-r') +
    k('Gestionados', fN(gest), pc(gest, total) + ' · ya tuvieron al menos una gestión', 'k-v') +
    grp(`2. No gestionados (${fN(pg.n)})`, 'tiempo desde que entró el lead, sin ninguna gestión') +
    tres(pg, 'h', P.nA, P.nR) +
    grp(`3. Gestionados (${fN(gest)})`, 'dónde están hoy los leads que ya tuvieron gestión') +
    k('En gestión', fN(sg.n), pc(sg.n, gest) + ' · siguen abiertos (seguimiento o contactado)', 'k-a') +
    k('Cerrados', fN(desc), pc(desc, gest) + ' · descartados o próxima oportunidad', '') +
    k('Pasaron a admisión', fN(T.ad), pc(T.ad, gest) + ' · ya se convirtieron', 'k-v') +
    grp(`4. En gestión (${fN(sg.n)})`, 'tiempo desde la última gestión · no incluye cerrados ni admisiones') +
    (S.tarOk ? tres(sg, 'días', P.sA, P.sR) +
      (sg.sinT ? `<div class="kpi-grp"><span>Incluye ${fN(sg.sinT)} leads que pasaron a gestión por un proceso automático y ningún asesor ha gestionado: para ellos el tiempo se cuenta desde que entraron.</span></div>` : '')
    : `<div class="card kpi-card" style="grid-column:1/-1"><div class="kpi-sub" style="margin:0">Todavía no se puede calcular: la fecha de la última gestión de cada lead no está en la hoja de datos.</div></div>`);
}
function renderFunnel(){
  const g = {}; ETAPAS.forEach(([k]) => g[k] = Z());
  ROWS.forEach(r => { if(g[r.et]) addLead(g[r.et], r) });
  g.ad.n = CROWS.reduce((a, r) => a + r.n, 0);
  // solo los leads abiertos (por gestionar y en gestión); cerrados y admisiones ya están en el resumen
  const ET = ETAPAS.filter(([k]) => ACT.has(k));
  const total = ET.reduce((a, [k]) => a + g[k].n, 0);
  const mx = Math.max(...ET.map(([k]) => g[k].n), 1);
  // cantidad y % de cada color dentro del estado, debajo de la barra
  const leg = e => { const t = e.v + e.a + e.r; if(!t) return '';
    const it = (c, n) => `<span><span class="dot d-${c}"></span><b>${fN(n) === '—' ? 0 : fN(n)}</b> · ${fP(n / t)}</span>`;
    return `<div class="sf-leg">${it('v', e.v)}${it('a', e.a)}${it('r', e.r)}</div>` };
  let h = '<div class="sf-row sf-head"><div>Estado</div><div>Leads · % de los abiertos</div><div>Semáforo · cantidad y % del estado</div><div class="sf-r">Días sin gestión (prom.)</div><div class="sf-r">Días a 1ra gestión (prom.)</div></div>';
  ET.forEach(([k, est, det]) => {
    const e = M(g[k]), act = ACT.has(k), cl = k === 'ad' ? 'dark' : act ? '' : 'gray', w = Math.max(e.n/mx*100, .4);
    h += `<div class="sf-row"><div class="sf-lbl">${est}<small>${det}</small></div>
      <div class="sf-bar"><div class="f-track"><div class="f-fill ${cl}" style="width:${w}%"></div></div>
        <span class="${cl === 'dark' && w > 30 ? 'on-dark' : ''}"><b>${fN(e.n) === '—' ? 0 : fN(e.n)}</b> · ${fP(div(e.n, total))}</span></div>
      <div class="sf-sem">${act ? stack(e) + leg(e) : '<span class="t-mute">no aplica</span>'}</div>
      <div class="sf-r">${act ? fD(e.dsg) : '—'}</div>
      <div class="sf-r">${S.tarOk && k !== 'pg' && k !== 'ad' ? fD(e.dPri) : '—'}</div></div>` });
  document.getElementById('sfun').innerHTML = h;
}
// Tablas desplegables: sede > facultad > programa y responsable > programa
const DV = '<span class="dot d-v"></span>', DA = '<span class="dot d-a"></span>', DR = '<span class="dot d-r"></span>';
// Igual que el resumen: no gestionados (horas desde que entró) y en gestión (días desde la última gestión), cada uno con sus colores
const COLS = [['tot','Total leads','n'],
  ['pg','No gestionados','n',1],['ppg','% no gestionados','p'],['gv',DV + '< 24 h','v'],['ga',DA + '24–36 h','a'],['gr',DR + '> 36 h','r'],
  ['eg','En gestión','n',1],['peg','% en gestión','p'],['sv',DV + '< 3 d','v'],['sa',DA + '3–5 d','a'],['sr',DR + '> 5 d','r'],['dsgS','Días sin gestión (prom.)','d'],
  ['dPri','Días a 1ra gestión (prom.)','dt',1],['cer','Cerrados','n',1],['ad','Admisiones','n']];
function cell(e, [k, , t, grp]){ const v = e[k], g = grp ? ' grp' : '';
  if(t === 'bar') return `<td>${stack(e)}</td>`;
  if(t === 'n') return `<td class="r${g}">${fN(v)}</td>`;
  if(t === 'v' || t === 'a' || t === 'r') return `<td class="r${g}">${v ? `<span class="c-${t}">${fN(v)}</span>` : '—'}</td>`;
  if(t === 'pr') return `<td class="r${g} ${v === null ? 't-mute' : v >= .5 ? 'c-r' : v >= .25 ? 'c-a' : 'c-v'}">${fP(v)}</td>`;
  if(t === 'd') return `<td class="r${g}">${fD(v)}</td>`;
  if(t === 'p') return `<td class="r${g}">${fP(v)}</td>`;
  if(t === 'dt') return `<td class="r${g}">${S.tarOk ? fD(v) : '—'}</td>`;
  if(t === 'pct') return `<td class="r${g}">${S.tarOk ? fP(v) : '—'}</td>` }
function head(first, which){ const s = SORT[which];
  return '<tr><th>' + first + '</th>' + COLS.map(c => { const act = s.col === c[0], so = c[2] !== 'bar';
    return `<th class="r${c[3] ? ' grp' : ''}${so ? ' sortable' : ''}${act ? ' sort-act' : ''}"${so ? ` onclick="sortBy('${which}','${c[0]}')"` : ''}>${c[1]}${act ? (s.dir > 0 ? ' ↑' : ' ↓') : ''}</th>` }).join('') + '</tr>' }
function sortBy(which, col){ const s = SORT[which]; s.dir = s.col === col ? -s.dir : -1; s.col = col; renderTree(which) }
function sorter(which){ const s = SORT[which]; return (a, b) => { const x = a.m[s.col], y = b.m[s.col];
  if(x == null && y == null) return 0; if(x == null) return 1; if(y == null) return -1; return s.dir * (x - y) } }
function renderTree(which){
  const levels = which === 'sede' ? ['sede','fac','prog'] : ['own','prog'];
  const q = norm(document.getElementById('q-' + which).value);
  const ok = r => !q || norm(levels.map(l => r[l]).join(' ')).includes(q);
  // árbol: nodo = {t: totales, ch: hijos}
  const root = {t: Z(), ch: {}};
  const node = (r, depth) => { let n = root; for(let i = 0; i < depth; i++){ const k = r[levels[i]]; n = n.ch[k] = n.ch[k] || {t: Z(), ch: {}} } return n };
  ROWS.filter(ok).forEach(r => { for(let d = 0; d <= levels.length; d++) addLead(node(r, d).t, r) });
  // las admisiones se suman solo a filas que ya tienen leads del rango (no se crean filas vacías)
  CROWS.filter(ok).forEach(r => { let n = root; n.t.ad += r.n;
    for(let i = 0; i < levels.length; i++){ n = n.ch[r[levels[i]]]; if(!n) break; n.t.ad += r.n } });
  document.getElementById(which + '-head').innerHTML = head(which === 'sede' ? 'Sede / facultad / programa' : 'Responsable / programa', which);
  let h = '';
  const walk = (n, depth, pid, visible) => {
    Object.entries(n.ch).map(([k, v]) => ({k, v, m: M(v.t)})).sort(sorter(which)).forEach(({k, v, m}) => {
      const id = pid + '__' + k.replace(/\W/g, '_'), leaf = depth === levels.length - 1, open = q ? true : !!OPEN[which][id];
      const cls = depth === 0 ? 'lv1' : leaf ? 'lv3' : 'lv2';
      h += `<tr class="${cls}${visible ? '' : ' hidden'}" data-p="${pid}"${leaf ? '' : ` onclick="tog('${which}','${id}')"`}><td>${leaf ? '' : `<span class="tog${open ? ' open' : ''}">▶</span>`}${esc(k)}</td>` + COLS.map(c => cell(m, c)).join('') + '</tr>';
      if(!leaf) walk(v, depth + 1, id, visible && open) }) };
  walk(root, 0, which, true);
  const T = M(root.t);
  h += '<tr class="tr-total"><td>Total</td>' + COLS.map(c => cell(T, c)).join('') + '</tr>';
  document.getElementById(which + '-body').innerHTML = h;
}
function tog(which, id){ OPEN[which][id] = !OPEN[which][id]; renderTree(which) }
function expandAll(which, on){
  const levels = which === 'sede' ? ['sede','fac'] : ['own'];
  ROWS.forEach(r => { let id = which; levels.forEach(l => { id += '__' + r[l].replace(/\W/g, '_'); OPEN[which][id] = on }) });
  if(!on) OPEN[which] = {}; renderTree(which) }
// Evolución por semana de llegada
function renderEvo(){
  const g = {};
  ROWS.forEach(r => addLead(g[weekStart(r.d)] = g[weekStart(r.d)] || Z(), r));
  CROWS.forEach(r => { const k = weekStart(r.d); (g[k] = g[k] || Z()).ad += r.n });
  const ks = Object.keys(g).sort(), E = ks.map(k => M(g[k]));
  const lab = k => `${fDate(k)} – ${fDate(addDays(k, 6))}`;
  const cols = [['n','Leads creados'],['pg','Aún por gestionar'],['r','En rojo hoy'],['pr','% en rojo'],['dPri','Días a 1ra gestión (prom.)'],['pc24','1er contacto ≤ 24 h'],['ad','Admisiones']];
  document.getElementById('evo-head').innerHTML = '<tr><th>Semana</th>' + cols.map(c => `<th class="r">${c[1]}</th>`).join('') + '</tr>';
  const fmt = (m, k) => k === 'pr' ? fP(m.pr) : k === 'pc24' ? (S.tarOk ? fP(m.pc24) : '—') : k === 'dPri' ? (S.tarOk ? fD(m.dPri) : '—') : fN(m[k]);
  document.getElementById('evo-body').innerHTML = ks.map((k, i) => ({k, m: E[i]})).reverse()
    .map(({k, m}) => `<tr><td>${lab(k)}</td>` + cols.map(c => `<td class="r">${fmt(m, c[0])}</td>`).join('') + '</tr>').join('');
  const C = ADC.c, labels = ks.map(fDate);
  const base = { responsive:true, maintainAspectRatio:false, interaction:{mode:'index', intersect:false}, plugins:{ legend:{position:'bottom'} } };
  const ds = [
    { label:'Verde', data: E.map(e => e.v), backgroundColor:getComputedStyle(document.documentElement).getPropertyValue('--est-ok-barra').trim() || '#2f9e5f', stack:'s', maxBarThickness:36 },
    { label:'Amarillo', data: E.map(e => e.a), backgroundColor:getComputedStyle(document.documentElement).getPropertyValue('--est-medio-barra').trim() || '#e3a600', stack:'s', maxBarThickness:36 },
    { label:'Rojo', data: E.map(e => e.r), backgroundColor:getComputedStyle(document.documentElement).getPropertyValue('--est-mal-barra').trim() || '#d9483b', stack:'s', maxBarThickness:36 },
    { label:'Fuera del semáforo / admisión', data: E.map(e => e.n - e.act + e.ad), backgroundColor:C.borde, stack:'s', maxBarThickness:36 } ];
  if(CHART) CHART.destroy(); if(CHART2) CHART2.destroy(); CHART2 = null;
  CHART = new Chart(document.getElementById('chart-evo'), { type:'bar', data:{ labels, datasets: ds },
    options:{ ...base, plugins:{ ...base.plugins, tooltip:{callbacks:{label: c => c.dataset.label + ': ' + fN(c.raw)}} },
      scales:{ x:{stacked:true, grid:{display:false}, ticks:{maxRotation:0, autoSkip:true}}, y:{stacked:true, beginAtZero:true, border:{display:false}, ticks:{maxTicksLimit:5}} } } });
  const c2 = document.getElementById('chart-evo2-card'); if(c2) c2.style.display = S.tarOk ? '' : 'none';
  if(S.tarOk) CHART2 = new Chart(document.getElementById('chart-evo2'), { type:'line', data:{ labels, datasets:[ { label:'1er contacto en 24 h o menos', data: E.map(e => e.pc24 === null ? null : +(e.pc24*100).toFixed(1)), borderColor:C.sumi, backgroundColor:C.sumi, tension:.25, spanGaps:true, pointRadius: ks.length < 4 ? 4 : 0 } ] },
    options:{ ...base, plugins:{ legend:{display:false}, tooltip:{callbacks:{label: c => c.dataset.label + ': ' + (c.raw === null ? '—' : c.raw.toLocaleString('es-CO') + '%')}} },
      scales:{ x:{grid:{display:false}, ticks:{maxRotation:0, autoSkip:true}}, y:{min:0, max:100, border:{display:false}, ticks:{maxTicksLimit:5, callback: v => v + '%'}} } } });
}

// ── Admisiones ───────────────────────────────────────────────────────────────
function renderAdm(f){
  AROWS = ADM.filter(r => pasa(r, f));
  const T = AM(AROWS.reduce(addAdm, AZ())), cer = T.mat + T.des;
  document.getElementById('adm-note').textContent = `admisiones creadas del ${fDate(f.desde)} al ${fDate(f.hasta)} ${f.hasta.slice(0,4)}`;
  document.getElementById('adm-lim').textContent = `verde menos de ${P.sA} días · amarillo de ${P.sA} a ${P.sR} · rojo desde ${P.sR}`;
  const k = (l, v, sub, cl) => `<div class="card kpi-card ${cl||''}"><div class="kpi-label">${l}</div><div class="kpi-value">${v}</div>${sub ? `<div class="kpi-sub">${sub}</div>` : ''}</div>`;
  const grp = (t, s) => `<div class="kpi-grp">${t}<span>${s}</span></div>`;
  const pc = (x, tot) => tot ? fP(x / tot) : '—';
  document.getElementById('adm-kpi').innerHTML =
    grp('1. Total de admisiones', 'admisiones creadas en el rango de fechas') +
    k('Total de admisiones', fN(T.n), '100%') +
    k('Abiertas', fN(T.ab), pc(T.ab, T.n) + ' · inscrito, pendiente info. académica o admitido', 'k-a') +
    k('Cerradas', fN(cer), pc(cer, T.n) + ` · ${fN(T.mat)} matriculadas y ${fN(T.des)} descartadas`, 'k-v') +
    grp(`2. Abiertas (${fN(T.ab)})`, 'días sin movimiento: desde la última modificación de la admisión') +
    (S.admOk ? k('<span class="dot d-v"></span>Menos de ' + P.sA + ' días', fN(T.v), pc(T.v, T.act), 'k-v') +
      k('<span class="dot d-a"></span>Entre ' + P.sA + ' y ' + P.sR + ' días', fN(T.a), pc(T.a, T.act), 'k-a') +
      k('<span class="dot d-r"></span>Más de ' + P.sR + ' días', fN(T.r), pc(T.r, T.act), 'k-r')
    : `<div class="card kpi-card" style="grid-column:1/-1"><div class="kpi-sub" style="margin:0">Todavía no se puede calcular: la hoja de admisiones no trae la hora de modificación. Se llena en la próxima sincronización.</div></div>`);
  // embudo por fase (solo abiertas)
  const g = {}; AFASES.forEach(([x]) => g[x] = AZ());
  AROWS.forEach(r => { if(g[r.fase]) addAdm(g[r.fase], r) });
  const total = AFASES.reduce((a, [x]) => a + g[x].n, 0), mx = Math.max(...AFASES.map(([x]) => g[x].n), 1);
  const leg = e => { const t = e.v + e.a + e.r; if(!t) return '';
    const it = (c, n) => `<span><span class="dot d-${c}"></span><b>${n ? fN(n) : 0}</b> · ${fP(n / t)}</span>`;
    return `<div class="sf-leg">${it('v', e.v)}${it('a', e.a)}${it('r', e.r)}</div>` };
  let h = '<div class="sf-row sf-head"><div>Fase</div><div>Admisiones · % de las abiertas</div><div>Semáforo · cantidad y % de la fase</div><div class="sf-r">Días sin movimiento (prom.)</div><div class="sf-r">Con resultado de seguimiento</div></div>';
  AFASES.forEach(([x, lbl]) => { const e = AM(g[x]), w = Math.max(e.n/mx*100, .4);
    h += `<div class="sf-row"><div class="sf-lbl">${lbl}</div>
      <div class="sf-bar"><div class="f-track"><div class="f-fill" style="width:${w}%"></div></div><span><b>${e.n ? fN(e.n) : 0}</b> · ${fP(div(e.n, total))}</span></div>
      <div class="sf-sem">${S.admOk ? stack(e) + leg(e) : '<span class="t-mute">sin dato</span>'}</div>
      <div class="sf-r">${S.admOk ? fD(e.dsm) : '—'}</div>
      <div class="sf-r">${e.n ? (e.res ? fN(e.res) : 0) + ' · ' + fP(e.pres) : '—'}</div></div>` });
  document.getElementById('adm-fun').innerHTML = h;
  admTree('sede'); admTree('own');
}
function acols(){ return [['n','Total admisiones','n'],['ab','Abiertas','n',1],['pab','% abiertas','p'],
  ['v', DV + '< ' + P.sA + ' d','v'],['a', DA + P.sA + '–' + P.sR + ' d','a'],['r', DR + '> ' + P.sR + ' d','r'],['dsm','Días sin movimiento (prom.)','d'],
  ['res','Con resultado','n',1],['pres','% con resultado','p'],['mat','Matriculadas','n',1],['des','Descartadas','n']] }
function admTree(which){
  const levels = which === 'sede' ? ['sede','fac','prog'] : ['own','prog'], cols = acols(), s = ASORT[which];
  const q = norm(document.getElementById('q-a' + which).value);
  const ok = r => !q || norm(levels.map(l => r[l]).join(' ')).includes(q);
  const root = {t: AZ(), ch: {}};
  AROWS.filter(ok).forEach(r => { let n = root; addAdm(n.t, r);
    levels.forEach(l => { n = n.ch[r[l]] = n.ch[r[l]] || {t: AZ(), ch: {}}; addAdm(n.t, r) }) });
  document.getElementById('a' + which + '-head').innerHTML = '<tr><th>' + (which === 'sede' ? 'Sede / facultad / programa' : 'Responsable / programa') + '</th>' +
    cols.map(c => `<th class="r${c[3] ? ' grp' : ''} sortable${s.col === c[0] ? ' sort-act' : ''}" onclick="admSort('${which}','${c[0]}')">${c[1]}${s.col === c[0] ? (s.dir > 0 ? ' ↑' : ' ↓') : ''}</th>`).join('') + '</tr>';
  const srt = (a, b) => { const x = a.m[s.col], y = b.m[s.col]; if(x == null && y == null) return 0; if(x == null) return 1; if(y == null) return -1; return s.dir * (x - y) };
  const td = (m, [k, , t, grp]) => { const v = m[k], g = grp ? ' grp' : '';
    if(t === 'v' || t === 'a' || t === 'r') return `<td class="r${g}">${!S.admOk ? '—' : v ? `<span class="c-${t}">${fN(v)}</span>` : '—'}</td>`;
    if(t === 'p') return `<td class="r${g}">${fP(v)}</td>`;
    if(t === 'd') return `<td class="r${g}">${S.admOk ? fD(v) : '—'}</td>`;
    return `<td class="r${g}">${fN(v)}</td>` };
  let h = '';
  const walk = (n, depth, pid, visible) => {
    Object.entries(n.ch).map(([k, v]) => ({k, v, m: AM(v.t)})).sort(srt).forEach(({k, v, m}) => {
      const id = pid + '__' + k.replace(/\W/g, '_'), leaf = depth === levels.length - 1, open = q ? true : !!AOPEN[which][id];
      h += `<tr class="${depth === 0 ? 'lv1' : leaf ? 'lv3' : 'lv2'}${visible ? '' : ' hidden'}"${leaf ? '' : ` onclick="admTog('${which}','${id}')"`}><td>${leaf ? '' : `<span class="tog${open ? ' open' : ''}">▶</span>`}${esc(k)}</td>` + cols.map(c => td(m, c)).join('') + '</tr>';
      if(!leaf) walk(v, depth + 1, id, visible && open) }) };
  walk(root, 0, 'a' + which, true);
  h += '<tr class="tr-total"><td>Total</td>' + cols.map(c => td(AM(root.t), c)).join('') + '</tr>';
  document.getElementById('a' + which + '-body').innerHTML = h;
}
function admSort(which, col){ const s = ASORT[which]; s.dir = s.col === col ? -s.dir : -1; s.col = col; admTree(which) }
function admTog(which, id){ AOPEN[which][id] = !AOPEN[which][id]; admTree(which) }
function admExpand(which, on){
  const levels = which === 'sede' ? ['sede','fac'] : ['own'];
  AOPEN[which] = {};
  if(on) AROWS.forEach(r => { let id = 'a' + which; levels.forEach(l => { id += '__' + r[l].replace(/\W/g, '_'); AOPEN[which][id] = true }) });
  admTree(which) }
