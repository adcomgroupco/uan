/* Tablero de pauta de UAN: lectura, homologación y render. La capa visual está en assets/ds. */

const { MESES, num, iso, per, norm, pkey, esc, fCOP, fN, fD, fP, div, fDate, days, addDays, weekStart, msBog, msIso, isoBog, todayISO, cls, bgc, difCls, fuenteDe, nivelDe } = UAN.util;
const { GENERAL, META_PER, opt, RAW, METAS, MENS, FUE, MATP, PERIODOS, FAC_BY_PROG, disp, D, Z, LCM, lcKey, add, M, share, entradas, metaMensual, filasRango, groupRows } = UAN.pauta;
let SORT = {col: 'inv', dir: -1}, OPEN = {}, CHART = null, CHART_INV = null, CHART_MAT = null, QUICK = '', EVO = 'mes';

const fail = msg => { document.getElementById('ld-msg').textContent = msg };
UAN.cargar('pauta').then(() => { prepare(); document.getElementById('loading').style.display = 'none' }).catch(e => fail(e.message));
function prepare(){
  const t = UAN.pauta.estado.ultima;
  document.getElementById('last-upd').textContent = t ? 'Cruce actualizado: ' + t : '';
  document.getElementById('last-upd-side').textContent = t || '—';
  // selects fijos
  fill('f-medio', [...new Set(RAW.map(r => r.medio))].sort(), '');
  // atajos de fecha
  const q = [['sem','Esta semana'],['semAnt','Semana pasada'],['mes','Este mes']];
  document.getElementById('quick').innerHTML = q.map(([k,l]) => `<button class="qbtn" data-q="${k}" onclick="setQuick('${k}')">${l}</button>`).join('')
    + `<span class="f-sep"></span><button class="qbtn" data-mt onclick="toggleMetaTotal()" title="Meta total del periodo ${META_PER}; las fechas no cambian">Meta ${META_PER}</button>`;
  // con fechas libres (QUICK vacío) se respetan las que ya estén puestas
  // desde el Resumen llegan las fechas, el nivel y el tipo de meta por la URL
  const qs = new URLSearchParams(location.search);
  if(qs.get('desde') && qs.get('hasta')){ document.getElementById('f-desde').value = qs.get('desde'); document.getElementById('f-hasta').value = qs.get('hasta'); QUICK = '';
    if(qs.get('nivel')) document.getElementById('f-nivel').value = qs.get('nivel'); if(qs.get('meta') === 'rango') opt.metaTotal = false }
  if(!QUICK && document.getElementById('f-desde').value && document.getElementById('f-hasta').value){ cascade(); render() }
  else setQuick(QUICK || 'mes');
}

// ── Filtros ──────────────────────────────────────────────────────────────────
function fill(id, opts, sel, labelFn){ const el = document.getElementById(id), first = el.options[0].outerHTML;
  el.innerHTML = first + opts.map(o => `<option value="${esc(o)}"${o===sel?' selected':''}>${esc(labelFn ? labelFn(o) : o)}</option>`).join('');
  if(sel && !opts.includes(sel)) el.value = '' }
function setQuick(k){
  const hoy = todayISO(); let a, b = hoy;
  if(k === 'sem'){ a = weekStart(hoy) }
  else if(k === 'semAnt'){ a = addDays(weekStart(hoy), -7); b = addDays(a, 6) }
  else if(k === 'mes'){ a = hoy.slice(0,8) + '01' }
  else { const p = PERIODOS[k.slice(1)]; a = p[0]; b = p[1] < hoy ? p[1] : hoy }
  document.getElementById('f-desde').value = a; document.getElementById('f-hasta').value = b;
  QUICK = k; cascade(); render() }
function toggleMetaTotal(){ opt.metaTotal = !opt.metaTotal; render() }
function onDate(){ QUICK = ''; cascade(); render() }
function onSel(which){ cascade(which); render() }
function F(){ const g = id => document.getElementById(id).value;
  return { desde: g('f-desde'), hasta: g('f-hasta'), niv: g('f-nivel'), medio: g('f-medio'), ciu: g('f-ciudad'), fac: g('f-facultad'), prog: g('f-programa'), per: '' } }
function cascade(){
  const f = F(), base = RAW.filter(r => r.d >= f.desde && r.d <= f.hasta && r.prog !== GENERAL && (!f.niv || r.niv === f.niv));
  fill('f-ciudad', [...new Set(base.map(r => r.ciu))].sort(), f.ciu, D);
  const b2 = base.filter(r => !f.ciu || r.ciu === f.ciu);
  fill('f-facultad', [...new Set(b2.map(r => r.fac))].sort(), f.fac, D);
  const b3 = b2.filter(r => !f.fac || r.fac === f.fac);
  fill('f-programa', [...new Set(b3.map(r => r.pk))].sort((x,y) => x.localeCompare(y)), f.prog, k => (b3.find(r => r.pk === k) || {}).prog || k);
}
function resetFilters(){ ['f-nivel','f-medio','f-ciudad','f-facultad','f-programa'].forEach(id => document.getElementById(id).value = '');
  document.getElementById('q').value = ''; QUICK = 'mes'; prepare() }

// ── Render ───────────────────────────────────────────────────────────────────
let ENT = [];
function render(){
  const f = F(); if(!f.desde || !f.hasta) return;
  document.querySelectorAll('.qbtn').forEach(b => b.classList.toggle('on', b.dataset.q === QUICK));
  document.querySelectorAll('.qbtn[data-mt]').forEach(b => b.classList.toggle('on', opt.metaTotal));
  ENT = entradas(f);
  const T = M(ENT.reduce((a, e) => add(a, e), Z()));
  document.getElementById('rango-note').textContent = `${fDate(f.desde)} – ${fDate(f.hasta)} ${f.hasta.slice(0,4)} · ${days(f.desde, f.hasta)} días`;
  const nac = RAW.filter(r => r.d >= f.desde && r.d <= f.hasta && r.prog === GENERAL && (r.ciu === 'COLOMBIA' || r.niv === 'General') && (!f.niv || r.niv === f.niv) && (!f.medio || r.medio === f.medio)).reduce((a, r) => (a.inv += r.inv, a.lp += r.lp, a), {inv:0, lp:0});
  document.getElementById('nac-note').textContent = nac.inv ? `Campañas generales nacionales: ${fCOP(nac.inv)} y ${fN(nac.lp)} leads plataforma, en la fila "Nacional"` : '';
  renderKPIs(T); renderMedios(f); renderFunnel(T); renderFuentes(f, (r, f) => r.d >= f.desde && r.d <= f.hasta && (!f.niv || r.niv === f.niv)); renderNivel(); renderMedio(f); renderSemana(f); renderDetalle();
}

// Tarjetas por medio del resumen: mismas filas y reglas que la tabla "Por nivel y medio" (medios con datos en el rango)
const MEDIO_CARD = [['Facebook','Meta',ADC.c.meta],['Google','Google',ADC.c.google],['TikTok','TikTok',ADC.c.tiktok],['LinkedIn','LinkedIn',ADC.c.otro]];
const T_SHARE = (inv, g) => { const t = Object.values(g).reduce((a, x) => a + x.inv, 0); return t ? ' · ' + fP(inv / t) + ' del total' : '' };
function renderMedios(f){
  const g = groupRows(filasRango(f), r => r.medio);
  const cards = MEDIO_CARD.filter(([k]) => f.medio === k || (g[k] && ['inv','lp','lc','adm','mat'].some(x => g[k][x])));
  const row = (l, v, sub) => `<div class="med-row"><span>${l}</span><b>${v}${sub ? `<i>${sub}</i>` : ''}</b></div>`;
  document.getElementById('med-grid').innerHTML = cards.map(([k, lbl, col]) => {
    const e = M(g[k] || Z());
    return `<div class="card med-card"><div class="med-head"><span class="med-dot" style="background:${col}${col === ADC.c.google ? ";box-shadow:inset 0 0 0 1px " + ADC.c.googleB : ""}"></span>${lbl}</div>
      <div class="med-inv">${fCOP(e.inv)}</div><div class="kpi-sub">inversión${T_SHARE(e.inv, g)}</div>
      ${row('Leads plataforma', fN(e.lp), 'CPL ' + fCOP(e.cplP))}
      ${row('Leads CRM', fN(e.lc), 'CPL ' + fCOP(e.cplC))}
      ${row('Admisiones', fN(e.adm), fP(div(e.adm, e.lc)) + ' de leads')}
      ${row('Matrículas', fN(e.mat), fP(div(e.mat, e.adm)) + ' de admisiones')}
      ${row('Lead → matrícula', fP(e.conv))}</div>` }).join('') }

function bar(p, lbl){ if(p === null) return '';
  return `<div class="kpi-bwrap"><div class="kpi-brow"><span>${lbl}</span><span class="${cls(p)}">${fP(p)}</span></div><div class="kpi-bar"><div class="kpi-bfill ${bgc(p)}" style="width:${Math.min(p*100,100)}%"></div></div></div>` }
function renderKPIs(T){
  const cplMeta = div(T.ppto, T.lm);
  const hero = (l, v, sub, extra) => `<div class="stat"><div class="stat-l">${l}</div><div class="stat-n">${v}</div>${sub ? `<div class="stat-s">${sub}</div>` : ''}${extra || ''}</div>`;
  const st = (l, v, sub) => `<div class="stat"><div class="stat-l">${l}</div><div class="stat-n">${v}</div>${sub ? `<div class="stat-s">${sub}</div>` : ''}</div>`;
  document.getElementById('kpi-grid').innerHTML =
    '<div class="stats-hero">' + [
      hero('Inversión', fCOP(T.inv), T.invG ? `incluye ${fCOP(T.invG)} de campañas generales` : 'presupuesto meta ' + fCOP(T.ppto), bar(T.cumI, (opt.metaTotal ? 'Ejecución vs presupuesto del periodo ' : 'Ejecución vs presupuesto proporcional al rango ') + fCOP(T.ppto))),
      hero('Leads CRM', fN(T.lc), `<span class="${difCls(T.dif)}">${T.dif === null ? '' : (T.dif > 0 ? '+' : '') + fP(T.dif) + ' vs plataforma'}</span>`, bar(T.cumL, 'Meta ' + fN(T.lm))),
      hero('Matrículas', '<span class="ad-fill">' + fN(T.mat) + '</span>', fP(T.conv) + ' de los leads CRM', bar(T.cumM, 'Meta ' + fN(T.mm))),
    ].join('') + '</div>' +
    '<div class="stats-row">' + [
      st('Leads plataforma', fN(T.lp), 'CPL plataforma ' + fCOP(T.cplP)),
      st('CPL CRM', fCOP(T.cplC), cplMeta ? 'CPL meta ' + fCOP(cplMeta) : ''),
      st('Admisiones', fN(T.adm), fP(div(T.adm, T.lc)) + ' de los leads CRM'),
      st('Costo por matrícula', fCOP(T.cpm), T.mm ? 'meta ' + fCOP(div(T.ppto, T.mm)) : ''),
      st('Programas', new Set(ENT.filter(e => (e.inv || e.lc) && e.prog !== GENERAL).map(e => e.ciu + e.pk)).size, 'ciudad · programa activos'),
      st(opt.metaTotal ? 'Meta de matrículas del periodo' : 'Meta de matrículas del rango', fN(T.mm), opt.metaTotal ? 'meta completa del periodo' : 'proporcional a los días elegidos'),
    ].join('') + '</div>';
}
function renderFunnel(T){
  // costo por etapa = inversión del rango / volumen de la etapa; se colorea contra el costo meta cuando existe
  const cplMeta = div(T.ppto, T.lm), cpmMeta = div(T.ppto, T.mm);
  const steps = [['Leads plataforma', T.lp, '', null], ['Leads CRM', T.lc, T.lp ? fP(div(T.lc, T.lp)) + ' de plataforma' : '', cplMeta],
    ['Admisiones', T.adm, fP(div(T.adm, T.lc)) + ' de leads CRM', null], ['Matrículas', T.mat, fP(div(T.mat, T.adm)) + ' de admisiones', cpmMeta]];
  const mx = Math.max(...steps.map(s => s[1]), 1);
  const costo = (v, meta) => { const c = div(T.inv, v); if(c === null) return '<span class="t-mute">—</span>';
    const k = meta ? (c <= meta ? 't-pos' : c <= meta * 1.25 ? 't-mid' : 't-neg') : '';
    return `<b class="${k}">${fCOP(c)}</b>${meta ? `<span class="t-mute">meta ${fCOP(meta)}</span>` : ''}` };
  document.getElementById('funnel').innerHTML =
    '<div class="f-row f-head"><div></div><div></div><div class="f-val"><span>Volumen</span><span>Tasa vs etapa anterior</span></div><div class="f-cost"><span>Costo por etapa</span></div></div>' +
    steps.map(([l, v, c, meta], i) => `<div class="f-row"><div class="f-lbl">${l}</div>
    <div class="f-track"><div class="f-fill${i === steps.length - 1 ? ' dark' : ''}" style="width:${Math.max(v/mx*100, .4)}%"></div></div>
    <div class="f-val"><b>${fN(v)}</b><span class="t-mute">${c}</span></div><div class="f-cost">${costo(v, meta)}</div></div>`).join('');
}
// Por nivel: una fila por nivel con lo principal; el chip abre una fila con el detalle del embudo y otras fuentes
const COLS_NIV = [['inv','Inversión','cop'],['cumI','Ejec. ppto','cum'],['lc','Leads CRM','n',1],['cplC','CPL CRM','cop'],['cumL','Cumpl. leads','cum'],
  ['adm','Admisiones','n',1],['mat','Matrículas','n'],['cpm','Costo / mat.','cop'],['cumM','Cumpl. mat.','cum']];
let OPEN_NIV = {};
function togNiv(n){ OPEN_NIV[n] = !OPEN_NIV[n]; renderNivel() }
function renderNivel(){
  const v = (l, x, c) => `<span>${l} <i class="${c||''}">${x}</i></span>`;
  const grp = (t, items) => `<div class="nv-det-grp"><b>${t}</b>${items.join('')}</div>`;
  const fila = (niv, tag, e) => {
    const open = !!OPEN_NIV[niv], n = FU_NIV[niv], cv = k => fP(div(n[k].mat, n[k].lc));
    let h = `<tr${tag ? '' : ' class="tr-total"'}><td>${tag ? `<span class="nv-chip${open ? ' open' : ''}" onclick="togNiv('${niv}')"><span class="car">▶</span><span class="nivel-tag ${tag}" style="margin:0">${niv}</span></span>` : 'Total'}</td>` +
      COLS_NIV.map(c => cell(e, c)).join('') + '</tr>';
    if(tag && open) h += `<tr class="nv-det"><td colspan="${COLS_NIV.length + 1}"><div class="nv-det-grid">` +
      grp('Plataforma', [v('Leads', fN(e.lp)), v('CPL', fCOP(e.cplP)), v('CRM vs plat.', e.dif === null ? '—' : (e.dif > 0 ? '+' : '') + fP(e.dif), difCls(e.dif))]) +
      grp('Embudo', [v('Costo / adm.', fCOP(e.cpa)), v('Lead → adm.', fP(div(e.adm, e.lc))), v('Adm. → mat.', fP(div(e.mat, e.adm))), v('Lead → mat.', fP(e.conv))]) +
      grp('Metas', [v('Meta ppto', fCOP(e.ppto)), v('Meta leads', fN(e.lm)), v('Meta mat.', fN(e.mm))]) +
      (n ? grp('Orgánico', [v('Leads', fN(n['Orgánico'].lc)), v('Mat.', fN(n['Orgánico'].mat)), v('Conv.', cv('Orgánico'))]) +
           grp('Otras fuentes', [v('Leads', fN(n['Otras fuentes'].lc)), v('Mat.', fN(n['Otras fuentes'].mat)), v('Conv.', cv('Otras fuentes'))]) : '') +
      '</div></td></tr>';
    return h };
  const tot = niv => M(ENT.filter(x => x.niv === niv).reduce((a, x) => add(a, x), Z()));
  const pre = tot('Pregrado'), pos = tot('Posgrado'), T = M(add(add(Z(), pre), pos));
  document.getElementById('nivel-head').innerHTML = head('Nivel', COLS_NIV, false);
  document.getElementById('nivel-body').innerHTML = fila('Pregrado', 'tag-pre', pre) + fila('Posgrado', 'tag-pos', pos) + fila('Total', '', T);
}
const COLS_BASE = [['inv','Inversión','cop'],['lp','Leads plat.','n'],['lc','Leads CRM','n'],['dif','CRM vs plat.','dif'],['cplP','CPL plat.','cop'],['cplC','CPL CRM','cop'],
  ['adm','Admisiones','n'],['mat','Matrículas','n'],['cpm','Costo / mat.','cop'],['conv','Lead → mat.','pct']];
const COLS_MES = [['pm','Ppto meta','cop',1],['cumP','Ejec. ppto','cum'],['lmm','Meta leads','n'],['cumLm','Cumpl. leads','cum'],['cplM','CPL meta','cop']];
const COLS_META = [['lm','Meta leads','n',1],['cumL','Cumpl. leads','cum'],['mm','Meta mat.','n'],['cumM','Cumpl. mat.','cum']];
function cell(e, [k, , t, grp]){ const v = e[k], g = grp ? ' grp' : '';
  if(t === 'cop') return `<td class="r${g}">${fCOP(v)}</td>`;
  if(t === 'n') return `<td class="r${g}">${fN(v)}</td>`;
  if(t === 'pct') return `<td class="r${g}">${fP(v)}</td>`;
  if(t === 'dif') return `<td class="r${g} ${difCls(v)}">${v === null ? '—' : (v > 0 ? '+' : '') + fP(v)}</td>`;
  if(t === 'cum') return `<td class="r${g} ${cls(v)}">${fP(v)}</td>` }
function head(first, cols, sortable){ return '<tr><th>' + first + '</th>' + cols.map(c => {
  const act = SORT.col === c[0]; return `<th class="r${c[3] ? ' grp' : ''}${sortable ? ' sortable' : ''}${sortable && act ? ' sort-act' : ''}"${sortable ? ` onclick="sortBy('${c[0]}')"` : ''}>${c[1]}${sortable && act ? (SORT.dir > 0 ? ' ↑' : ' ↓') : ''}</th>` }).join('') + '</tr>' }

let MEDIO_VISTA = 'niv';
function setMedioVista(k){ MEDIO_VISTA = k; document.querySelectorAll('[data-mv]').forEach(b => b.classList.toggle('on', b.dataset.mv === k)); renderMedio(F()) }
function renderMedio(f){
  const rows = filasRango(f);
  const lbl = {Landing:'Landing (CRM)', Otro:'Otros canales (CRM)'};
  const orden = (a, b) => (['Facebook','Google','TikTok','LinkedIn','Landing','Otro'].indexOf(a) + 1 || 9) - (['Facebook','Google','TikTok','LinkedIn','Landing','Otro'].indexOf(b) + 1 || 9);
  const conDatos = g => k => Object.keys(Z()).some(x => g[k][x]);
  const cols = COLS_BASE;
  const porNivel = MEDIO_VISTA === 'niv';
  document.getElementById('medio-head').innerHTML = head(porNivel ? 'Nivel / medio' : 'Medio', cols, false);
  const fila = (cl, lab, e) => `<tr${cl ? ` class="${cl}"` : ''}><td>${lab}</td>` + cols.map(c => cell(M(e), c)).join('') + '</tr>';
  const medios = (rs, cl) => { const g = groupRows(rs, r => r.medio); return Object.keys(g).filter(conDatos(g)).sort(orden).map(k => fila(cl, lbl[k] || esc(k), g[k])).join('') };
  let h = '';
  if(porNivel){
    // cada nivel con su subtotal y debajo sus medios
    const nv = groupRows(rows, r => r.niv);
    ['Pregrado','Posgrado','General'].filter(n => nv[n]).forEach(n => { h += fila('lv1', esc(n), nv[n]) + medios(rows.filter(r => r.niv === n), 'lv3') });
  } else h = medios(rows, '');
  document.getElementById('medio-body').innerHTML = h + fila('tr-total', 'Total', rows.reduce((a, r) => add(a, r), Z()));
}
function setEvo(k){ EVO = k; document.querySelectorAll('[data-ev]').forEach(b => b.classList.toggle('on', b.dataset.ev === k)); renderSemana(F()) }
function renderSemana(f){
  const mes = EVO === 'mes', rows = filasRango(f), g = groupRows(rows, r => mes ? r.d.slice(0,7) : weekStart(r.d)), ks = Object.keys(g).sort();
  // metas mensuales: solo por nivel; con filtro de medio, ciudad, facultad o programa no aplican
  const conMeta = !f.medio && !f.ciu && !f.fac && !f.prog && f.niv !== 'General';
  if(conMeta) ks.forEach(k => {
    let a = k, b = mes ? addDays(new Date(Date.UTC(+k.slice(0,4), +k.slice(5,7), 1)).toISOString().slice(0,10), -1) : addDays(k, 6);
    if(mes) a = k + '-01';
    if(!(mes && opt.metaTotal)) { if(f.desde > a) a = f.desde; if(f.hasta < b) b = f.hasta }
    Object.assign(g[k], metaMensual(a, b, f.niv)) });
  document.getElementById('semana-note').textContent = [(f.fac || f.prog) ? 'con filtro de facultad o programa la inversión es solo la directa del programa' : (mes ? 'por mes calendario' : 'semanas de lunes a domingo'),
    conMeta ? (mes && opt.metaTotal ? 'meta del mes completo' : 'meta mensual proporcional a los días del rango') : 'metas mensuales solo sin filtro de medio, ciudad, facultad o programa'].join(' · ');
  const lab = k => mes ? MESES[+k.slice(5,7)].replace(/^./, c => c.toUpperCase()) + ' ' + k.slice(0,4) : `${fDate(k)} – ${fDate(addDays(k, 6))}`;
  const cols = COLS_BASE.concat(COLS_MES);
  document.getElementById('sem-head').innerHTML = head(mes ? 'Mes' : 'Semana', cols, false);
  const T = M(ks.reduce((a, k) => add(a, g[k]), Z()));
  document.getElementById('sem-body').innerHTML = ks.slice().reverse().map(k => '<tr><td>' + lab(k) + '</td>' + cols.map(c => cell(M(g[k]), c)).join('') + '</tr>').join('') +
    '<tr class="tr-total"><td>Total</td>' + cols.map(c => cell(T, c)).join('') + '</tr>';
  const C = ADC.c, labels = ks.map(k => mes ? lab(k) : fDate(k));
  const base = { responsive:true, maintainAspectRatio:false, interaction:{mode:'index', intersect:false},
    scales:{ x:{grid:{display:false}, ticks:{maxRotation:0, autoSkip:true}}, y:{beginAtZero:true, border:{display:false}, ticks:{maxTicksLimit:5}} } };
  const pr = ks.length < 4 ? 4 : 0;
  if(CHART_INV) CHART_INV.destroy(); if(CHART) CHART.destroy(); if(CHART_MAT) CHART_MAT.destroy();
  CHART_INV = new Chart(document.getElementById('chart-inv'), { type:'bar', data:{ labels, datasets:[ { label:'Inversión', data: ks.map(k => Math.round(g[k].inv)), backgroundColor:C.sec, maxBarThickness:28 } ] },
    options:{ ...base, plugins:{ legend:{display:false}, tooltip:{callbacks:{label: c => 'Inversión: ' + fCOP(c.raw)}} },
      scales:{ ...base.scales, y:{...base.scales.y, ticks:{maxTicksLimit:5, callback: v => '$' + (v/1e6).toLocaleString('es-CO') + 'M'}} } } });
  CHART = new Chart(document.getElementById('chart-sem'), { type:'line', data:{ labels, datasets:[
    { label:'Leads plataforma', data: ks.map(k => g[k].lp), borderColor:C.otro, backgroundColor:C.otro, tension:.25, pointRadius:pr },
    { label:'Leads CRM', data: ks.map(k => g[k].lc), borderColor:C.sumi, backgroundColor:C.sumi, tension:.25, pointRadius:pr } ] },
    options:{ ...base, plugins:{ legend:{position:'bottom'}, tooltip:{callbacks:{label: c => c.dataset.label + ': ' + fN(c.raw)}} } } });
  CHART_MAT = new Chart(document.getElementById('chart-mat'), { type:'line', data:{ labels, datasets:[
    { label:'Matrículas', data: ks.map(k => g[k].mat), borderColor:C.tiktok, backgroundColor:C.tiktok, borderDash:[5,3], tension:.25, pointRadius:pr } ] },
    options:{ ...base, plugins:{ legend:{position:'bottom'}, tooltip:{callbacks:{label: c => c.dataset.label + ': ' + fN(c.raw)}} } } });
}

function sortBy(col){ SORT.dir = SORT.col === col ? -SORT.dir : -1; SORT.col = col; renderDetalle() }
function sorter(a, b){ const x = a.m[SORT.col], y = b.m[SORT.col];
  if(x === null && y === null) return 0; if(x === null) return 1; if(y === null) return -1; return SORT.dir * (x - y) }
function renderDetalle(){
  const cols = COLS_BASE.filter(c => c[0] !== 'dif' && c[0] !== 'cplP'); cols.splice(cols.findIndex(c => c[0] === 'cpm'), 0, ['cpa','Costo / adm.','cop']); cols.push(...COLS_META);
  const lcCols = LCM.filter(([k]) => ENT.some(e => e[k])).map(([k, l]) => [k, 'CRM ' + l, 'n']);
  cols.splice(cols.findIndex(c => c[0] === 'lc') + 1, 0, ...lcCols);
  const q = norm(document.getElementById('q').value);
  document.getElementById('det-head').innerHTML = head('Ciudad / facultad / programa', cols, true);
  const ents = ENT.filter(e => !q || norm(e.prog + ' ' + D(e.ciu) + ' ' + D(e.fac)).includes(q));
  const tree = {};
  ents.forEach(e => { const c = tree[e.ciu] = tree[e.ciu] || {t: Z(), facs: {}}; add(c.t, e);
    const fa = c.facs[e.fac] = c.facs[e.fac] || {t: Z(), progs: []}; add(fa.t, e); fa.progs.push(e) });
  const nvTag = n => n === 'Pregrado' ? '<span class="nv nv-pre">PRE</span>' : n === 'Posgrado' ? '<span class="nv nv-pos">POS</span>' : '<span class="nv nv-gen">GRAL</span>';
  const cityNm = c => c === 'COLOMBIA' ? 'Nacional (campañas sin ciudad)' : D(c);
  let h = '';
  Object.entries(tree).map(([k, v]) => ({k, v, m: M(v.t)})).sort(sorter).forEach(({k, v, m}) => {
    const cid = 'c_' + k.replace(/\W/g, '_'), oc = q ? true : !!OPEN[cid];
    h += `<tr class="lv1" onclick="tog('${cid}')"><td><span class="tog${oc ? ' open' : ''}" id="t-${cid}">▶</span>${esc(cityNm(k))}</td>` + cols.map(c => cell(m, c)).join('') + '</tr>';
    Object.entries(v.facs).map(([fk, fv]) => ({fk, fv, m: M(fv.t)})).sort(sorter).forEach(({fk, fv, m}) => {
      const fid = cid + '__' + fk.replace(/\W/g, '_'), of = q ? true : !!OPEN[fid];
      h += `<tr class="lv2${oc ? '' : ' hidden'}" data-p="${cid}" onclick="tog('${fid}')"><td><span class="tog${of ? ' open' : ''}" id="t-${fid}">▶</span>${esc(D(fk))}</td>` + cols.map(c => cell(m, c)).join('') + '</tr>';
      fv.progs.map(e => ({e, m: M(e)})).sort(sorter).forEach(({e, m}) => {
        const nm = e.prog === GENERAL ? 'Anuncios generales (sin programa)' : e.prog;
        h += `<tr class="lv3${oc && of ? '' : ' hidden'}" data-p="${fid}" data-c="${cid}"><td>${esc(nm)}${nvTag(e.niv)}</td>` + cols.map(c => cell(m, c)).join('') + '</tr>' }) }) });
  const T = M(ents.reduce((a, e) => add(a, e), Z()));
  h += '<tr class="tr-total"><td>Total</td>' + cols.map(c => cell(T, c)).join('') + '</tr>';
  document.getElementById('det-body').innerHTML = h;
}
// ── Pauta vs orgánico y otras fuentes (CRM de todas las fuentes) ─────────────
const FUENTES = ['Pauta', 'Orgánico', 'Otras fuentes'];
const FU_COLOR = {'Pauta':ADC.c.sumi, 'Orgánico':ADC.c.organico, 'Otras fuentes':ADC.c.borde};
const FU_TAG = {'Pauta':'tag-pau', 'Orgánico':'tag-org', 'Otras fuentes':'tag-otr'};
let CHART_FU = null, CHART_FU2 = null, FU_NIV = {};
function renderFuentes(f, enR){
  const rows = FUE.filter(r => enR(r, f)), Zf = () => ({lc:0, mat:0});
  const T = {}, MES = {}; FU_NIV = {};
  FUENTES.forEach(k => T[k] = Zf());
  rows.forEach(r => { const m = r.d.slice(0,7); MES[m] = MES[m] || Object.fromEntries(FUENTES.map(k => [k, Zf()]));
    [T[r.fu], MES[m][r.fu]].forEach(x => { x.lc += r.lc; x.mat += r.mat });
    const n = FU_NIV[r.niv] = FU_NIV[r.niv] || Object.fromEntries(FUENTES.map(k => [k, Zf()])); n[r.fu].lc += r.lc; n[r.fu].mat += r.mat });
  const tl = FUENTES.reduce((a, k) => a + T[k].lc, 0), tm = FUENTES.reduce((a, k) => a + T[k].mat, 0);
  const it = (l, v, c) => `<div><div class="nm-label">${l}</div><div class="nm-value ${c||''}">${v}</div></div>`;
  document.getElementById('fuente-cards').innerHTML = FUENTES.map(k => `<div class="card nivel-card"><span class="nivel-tag ${FU_TAG[k]}">${k}</span><div class="nm-grid">
    ${it('Leads CRM', fN(T[k].lc))}${it('% de los leads', fP(div(T[k].lc, tl)))}${it('Matrículas', fN(T[k].mat))}${it('% de las matrículas', fP(div(T[k].mat, tm)))}
    ${it('Conversión', fP(div(T[k].mat, T[k].lc)))}</div></div>`).join('');
  const ks = Object.keys(MES).sort(), MESES_C = ks.map(k => MESES[+k.slice(5,7)].replace(/^./, c => c.toUpperCase()) + ' ' + k.slice(0,4));
  document.getElementById('fu-head').innerHTML = '<tr><th>Mes</th>' + FUENTES.map(k => `<th class="r grp">Leads ${k.toLowerCase()}</th><th class="r">Matrículas</th><th class="r">Conversión</th>`).join('') + '<th class="r grp">% leads de pauta</th></tr>';
  const tr = (lab, x, tot) => `<tr${tot ? ' class="tr-total"' : ''}><td>${lab}</td>` + FUENTES.map(k => `<td class="r grp">${fN(x[k].lc)}</td><td class="r">${fN(x[k].mat)}</td><td class="r">${fP(div(x[k].mat, x[k].lc))}</td>`).join('') +
    `<td class="r grp">${fP(div(x['Pauta'].lc, FUENTES.reduce((a, k) => a + x[k].lc, 0)))}</td></tr>`;
  document.getElementById('fu-body').innerHTML = ks.slice().reverse().map((k, i) => tr(MESES_C[ks.length - 1 - i], MES[k])).join('') + tr('Total', T, true);
  const base = { responsive:true, maintainAspectRatio:false, interaction:{mode:'index', intersect:false}, plugins:{ legend:{position:'bottom'} } };
  if(CHART_FU) CHART_FU.destroy(); if(CHART_FU2) CHART_FU2.destroy();
  CHART_FU = new Chart(document.getElementById('chart-fu'), { type:'bar', data:{ labels: MESES_C, datasets: FUENTES.map(k => ({ label: k, data: ks.map(m => MES[m][k].lc), backgroundColor: FU_COLOR[k], stack:'leads', maxBarThickness:36 })) },
    options:{ ...base, plugins:{ ...base.plugins, tooltip:{callbacks:{label: c => c.dataset.label + ': ' + fN(c.raw)}} },
      scales:{ x:{stacked:true, grid:{display:false}, ticks:{maxRotation:0, autoSkip:true}}, y:{stacked:true, beginAtZero:true, border:{display:false}, ticks:{maxTicksLimit:5}} } } });
  CHART_FU2 = new Chart(document.getElementById('chart-fu2'), { type:'line', data:{ labels: MESES_C, datasets: FUENTES.map(k => ({ label: k, data: ks.map(m => MES[m][k].lc ? MES[m][k].mat / MES[m][k].lc * 100 : null), borderColor: FU_COLOR[k], backgroundColor: FU_COLOR[k], borderWidth:2, tension:.25, spanGaps:true })) },
    options:{ ...base, plugins:{ ...base.plugins, tooltip:{callbacks:{label: c => c.dataset.label + ': ' + (c.raw === null ? '—' : c.raw.toLocaleString('es-CO', {maximumFractionDigits:1}) + '%')}} },
      scales:{ x:{grid:{display:false}, ticks:{maxRotation:0, autoSkip:true}}, y:{beginAtZero:true, border:{display:false}, ticks:{maxTicksLimit:5, callback: v => v + '%'}} } } });
}
// fila extra de las tarjetas por nivel
function tog(id){
  OPEN[id] = !OPEN[id]; const ic = document.getElementById('t-' + id); if(ic) ic.classList.toggle('open', OPEN[id]);
  document.querySelectorAll(`tr[data-p="${id}"]`).forEach(tr => {
    tr.classList.toggle('hidden', !OPEN[id]);
    if(tr.classList.contains('lv2')){ const sub = tr.querySelector('.tog').id.slice(2);
      document.querySelectorAll(`tr[data-p="${sub}"]`).forEach(x => x.classList.toggle('hidden', !(OPEN[id] && OPEN[sub]))) } });
}
function expandAll(on){ document.querySelectorAll('#det-body .tog').forEach(t => OPEN[t.id.slice(2)] = on); renderDetalle() }
