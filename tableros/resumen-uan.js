/* Resumen de UAN: dibuja lo importante de Pauta y Gestión comercial. Todo el cálculo está en datos-uan.js. */
const { MESES, fCOP, fN, fP, fD, div, fDate, days, addDays, weekStart, todayISO, cls, bgc, difCls, esc } = UAN.util;
const { GENERAL, opt, RAW, FUE, PERIODOS, META_PER, Z, M, add, entradas, filasRango, groupRows } = UAN.pauta;
const SEM = UAN.sem;
let QUICK = 'periodo', CH_INV = null, CH_LEAD = null, CH_MAT = null;
const $ = id => document.getElementById(id);
const fail = msg => { $('ld-msg').textContent = msg };
UAN.cargar('pauta', 'sem').then(() => { prepare(); $('loading').style.display = 'none' }).catch(e => fail(e.message));

function prepare(){
  const tp = UAN.pauta.estado.ultima, ts = UAN.sem.S.ultima;
  $('last-upd').textContent = ts ? 'Última sincronización del CRM: ' + ts : '';
  $('last-upd-side').textContent = ts || tp || '—';
  const q = [['periodo', 'Periodo ' + META_PER], ['mes', 'Este mes'], ['30', 'Últimos 30 días'], ['sem', 'Esta semana']];
  $('quick').innerHTML = q.map(([k, l]) => `<button class="qbtn" data-q="${k}" onclick="setQuick('${k}')">${l}</button>`).join('');
  const qs = new URLSearchParams(location.search);
  if(qs.get('desde') && qs.get('hasta')){ $('f-desde').value = qs.get('desde'); $('f-hasta').value = qs.get('hasta'); QUICK = '';
    if(qs.get('nivel')) $('f-nivel').value = qs.get('nivel'); opt.metaTotal = qs.get('meta') !== 'rango'; render() }
  else setQuick('periodo');
}
function setQuick(k){
  const hoy = todayISO(); let a, b = hoy;
  if(k === 'periodo'){ const p = PERIODOS[META_PER]; a = p[0]; b = p[1] < hoy ? p[1] : hoy }
  else if(k === '30') a = addDays(hoy, -29);
  else if(k === 'mes') a = hoy.slice(0, 8) + '01';
  else a = weekStart(hoy);
  $('f-desde').value = a; $('f-hasta').value = b; QUICK = k; render() }
function onDate(){ QUICK = ''; render() }
function resetFilters(){ $('f-nivel').value = ''; setQuick('periodo') }
const F = () => ({ desde: $('f-desde').value, hasta: $('f-hasta').value, niv: $('f-nivel').value, medio: '', ciu: '', fac: '', prog: '' });

function bar(p, lbl){ if(p === null) return '';
  return `<div class="kpi-bwrap"><div class="kpi-brow"><span>${lbl}</span><span class="${cls(p)}">${fP(p)}</span></div><div class="kpi-bar"><div class="kpi-bfill ${bgc(p)}" style="width:${Math.min(p*100,100)}%"></div></div></div>` }
const stack = e => { const t = e.v + e.a + e.r; if(!t) return '<div class="stack"></div>';
  return `<div class="stack" title="Verde ${e.v} · Amarillo ${e.a} · Rojo ${e.r}"><i class="v" style="width:${e.v/t*100}%"></i><i class="a" style="width:${e.a/t*100}%"></i><i class="r" style="width:${e.r/t*100}%"></i></div>` };

function render(){
  const f = F(); if(!f.desde || !f.hasta) return;
  document.querySelectorAll('.qbtn[data-q]').forEach(b => b.classList.toggle('on', b.dataset.q === QUICK));
  // con el periodo elegido la meta es la completa del periodo; con otras fechas, la parte proporcional a los días
  opt.metaTotal = QUICK === 'periodo' || (QUICK === '' && new URLSearchParams(location.search).get('meta') !== 'rango');
  const ENT = entradas(f), T = M(ENT.reduce((a, e) => add(a, e), Z()));
  $('rango-note').textContent = `${fDate(f.desde)} – ${fDate(f.hasta)} ${f.hasta.slice(0,4)} · ${days(f.desde, f.hasta)} días`;
  // enlaces a los detalles con las mismas fechas y nivel
  const qs = new URLSearchParams({ desde: f.desde, hasta: f.hasta }); if(f.niv) qs.set('nivel', f.niv); if(!opt.metaTotal) qs.set('meta', 'rango');
  $('ver-pauta').href = 'tablero-uan.html?' + qs; $('ver-sem').href = 'semaforo-gestion-uan.html?' + qs;
  document.querySelectorAll('[data-pg]').forEach(a => a.href = (a.dataset.pg === 'p' ? 'tablero-uan.html?' : 'semaforo-gestion-uan.html?') + qs);
  renderKPIs(T); renderFunnel(T); renderGestion(f); renderNivel(f); renderFuentes(f); renderSemana(f);
}
function renderKPIs(T){
  const cplMeta = div(T.ppto, T.lm);
  const hero = (l, v, sub, extra) => `<div class="stat"><div class="stat-l">${l}</div><div class="stat-n">${v}</div>${sub ? `<div class="stat-s">${sub}</div>` : ''}${extra || ''}</div>`;
  const st = (l, v, sub) => `<div class="stat"><div class="stat-l">${l}</div><div class="stat-n">${v}</div>${sub ? `<div class="stat-s">${sub}</div>` : ''}</div>`;
  const meta = opt.metaTotal ? 'meta completa del periodo' : 'meta proporcional a los días elegidos';
  $('kpi-grid').innerHTML =
    '<div class="stats-hero">' + [
      hero('Inversión', fCOP(T.inv), T.invG ? `incluye ${fCOP(T.invG)} de campañas generales` : 'presupuesto meta ' + fCOP(T.ppto), bar(T.cumI, 'Ejecución vs presupuesto ' + fCOP(T.ppto))),
      hero('Leads CRM', fN(T.lc), `<span class="${difCls(T.dif)}">${T.dif === null ? '' : (T.dif > 0 ? '+' : '') + fP(T.dif) + ' vs plataforma'}</span>`, bar(T.cumL, 'Meta ' + fN(T.lm))),
      hero('Matrículas', '<span class="ad-fill">' + fN(T.mat) + '</span>', fP(T.conv) + ' de los leads CRM', bar(T.cumM, 'Meta ' + fN(T.mm))),
    ].join('') + '</div>' +
    '<div class="stats-row">' + [
      st('CPL CRM', fCOP(T.cplC), cplMeta ? 'CPL meta ' + fCOP(cplMeta) : ''),
      st('Costo por matrícula', fCOP(T.cpm), T.mm ? 'meta ' + fCOP(div(T.ppto, T.mm)) : ''),
      st('Admisiones', fN(T.adm), fP(div(T.adm, T.lc)) + ' de los leads CRM'),
    ].join('') + '</div><p class="note" style="margin-top:var(--space-3);font-size:13px;color:var(--txt-suave)">Metas: ' + meta + '.</p>';
}
function renderFunnel(T){
  const cplMeta = div(T.ppto, T.lm), cpmMeta = div(T.ppto, T.mm);
  const steps = [['Leads CRM', T.lc, '', cplMeta], ['Admisiones', T.adm, fP(div(T.adm, T.lc)) + ' de leads CRM', null], ['Matrículas', T.mat, fP(div(T.mat, T.adm)) + ' de admisiones', cpmMeta]];
  const mx = Math.max(...steps.map(s => s[1]), 1);
  const costo = (v, meta) => { const c = div(T.inv, v); if(c === null) return '<span class="t-mute">—</span>';
    const k = meta ? (c <= meta ? 't-pos' : c <= meta * 1.25 ? 't-mid' : 't-neg') : '';
    return `<b class="${k}">${fCOP(c)}</b>${meta ? `<span class="t-mute">meta ${fCOP(meta)}</span>` : ''}` };
  $('funnel').innerHTML =
    '<div class="f-row f-head"><div></div><div></div><div class="f-val"><span>Volumen</span><span>Tasa vs etapa anterior</span></div><div class="f-cost"><span>Costo por etapa</span></div></div>' +
    steps.map(([l, v, c, meta], i) => `<div class="f-row"><div class="f-lbl">${l}</div>
    <div class="f-track"><div class="f-fill${i === steps.length - 1 ? ' dark' : ''}" style="width:${Math.max(v/mx*100, .4)}%"></div></div>
    <div class="f-val"><b>${fN(v)}</b><span class="t-mute">${c}</span></div><div class="f-cost">${costo(v, meta)}</div></div>`).join('');
}
// Semáforo de los leads creados en el rango y de las admisiones abiertas, con los tiempos de la página de gestión
function semaforo(f){
  const ff = { desde: f.desde, hasta: f.hasta, niv: f.niv, fu: '', sede: '', fac: '', prog: '', own: '' };
  const leads = SEM.LEADS.filter(r => SEM.pasa(r, ff)), adm = SEM.ADM.filter(r => SEM.pasa(r, ff));
  return { L: SEM.M(leads.reduce(SEM.addLead, SEM.Z())), A: SEM.AM(adm.reduce(SEM.addAdm, SEM.AZ())) };
}
function renderGestion(f){
  const { L, A } = semaforo(f), S = SEM.S, P = SEM.P;
  $('gest-note').textContent = `Leads de todas las fuentes (no solo pauta) creados en el rango que siguen abiertos (por gestionar o en gestión)${f.desde < SEM.DESDE_DATOS ? '. La gestión se cuenta desde el ' + fDate(SEM.DESDE_DATOS) + ' ' + SEM.DESDE_DATOS.slice(0,4) + ', inicio de los datos del CRM de gestión' : ''}. Verde: dentro del tiempo; amarillo: cerca del límite; rojo: ya pasó. Primer contacto: rojo desde ${P.nR} h; seguimiento: rojo desde ${P.sR} días (tiempos provisionales).`;
  const leg = e => `<div class="leg"><span><span class="dot d-v"></span><b>${fN(e.v) === '—' ? 0 : fN(e.v)}</b> verde</span><span><span class="dot d-a"></span><b>${fN(e.a) === '—' ? 0 : fN(e.a)}</b> amarillo</span><span><span class="dot d-r"></span><b>${fN(e.r) === '—' ? 0 : fN(e.r)}</b> rojo</span></div>`;
  const linea = (l, v) => `<div class="linea"><span>${l}</span><b>${v}</b></div>`;
  const pg = SEM.M(SEM.LEADS.filter(r => SEM.pasa(r, { desde: f.desde, hasta: f.hasta, niv: f.niv, fu: '', sede: '', fac: '', prog: '', own: '' }) && r.et === 'pg').reduce(SEM.addLead, SEM.Z()));
  $('gest').innerHTML =
    `<div class="card"><h3>Leads abiertos</h3><p class="nota">${fN(L.act)} de ${fN(L.n)} leads de todas las fuentes · ${fP(div(L.r, L.act))} en rojo</p>
      <div class="grande">${fN(L.r)} <span style="font-size:18px;letter-spacing:0;font-weight:400;color:var(--tinta-secundaria)">en rojo</span></div>
      ${stack(L)}${leg(L)}
      <div style="margin-top:var(--space-4)">${linea('Sin ninguna gestión (por gestionar)', fN(pg.n))}${linea('En rojo sin ninguna gestión', fN(pg.r))}
      ${linea('Primer contacto en 24 h o menos', S.tarOk ? fP(L.pc24) : 'sin dato')}${linea('Días sin gestión (promedio de los abiertos)', fD(L.dsg))}</div></div>` +
    `<div class="card"><h3>Admisiones abiertas</h3><p class="nota">${fN(A.ab)} abiertas de ${fN(A.n)} creadas en el rango</p>
      <div class="grande">${S.admOk ? fN(A.r) : '—'} <span style="font-size:18px;letter-spacing:0;font-weight:400;color:var(--tinta-secundaria)">en rojo</span></div>
      ${S.admOk ? stack(A) + leg(A) : '<p class="nota">Todavía no se puede calcular: la hoja de admisiones no trae la hora de modificación.</p>'}
      <div style="margin-top:var(--space-4)">${linea('Matriculadas', fN(A.mat))}${linea('Descartadas', fN(A.des))}${linea('Días sin movimiento (promedio)', S.admOk ? fD(A.dsm) : '—')}</div></div>`;
}
function renderNivel(f){
  const cols = [['inv','Inversión','cop'],['cumI','Ejec. ppto','cum'],['lc','Leads CRM','n'],['cplC','CPL CRM','cop'],['cumL','Cumpl. leads','cum'],['mat','Matrículas','n'],['cpm','Costo / mat.','cop'],['cumM','Cumpl. mat.','cum'],['rojo','Leads en rojo','n']];
  const fm = (v, t) => t === 'cop' ? fCOP(v) : t === 'cum' ? (v === null ? '<span class="t-mute">—</span>' : `<span class="${cls(v)}">${fP(v)}</span>`) : fN(v);
  const niveles = f.niv ? [f.niv] : ['Pregrado', 'Posgrado'];
  const fila = (niv) => { const ff = { ...f, niv }, T = M(entradas(ff).reduce((a, e) => add(a, e), Z()));
    const s = SEM.M(SEM.LEADS.filter(r => SEM.pasa(r, { desde: f.desde, hasta: f.hasta, niv, fu: '', sede: '', fac: '', prog: '', own: '' })).reduce(SEM.addLead, SEM.Z()));
    T.rojo = s.r; return T };
  const rows = niveles.map(n => [n, fila(n)]);
  const tot = M(rows.reduce((a, [, T]) => { add(a, T); a.rojo = (a.rojo || 0) + T.rojo; return a }, { ...Z(), rojo: 0 }));
  $('nivel-head').innerHTML = '<tr><th>Nivel</th>' + cols.map(c => `<th class="r">${c[1]}</th>`).join('') + '</tr>';
  const tr = (n, T, total) => `<tr${total ? ' class="tr-total"' : ''}><td>${esc(n)}</td>` + cols.map(([k, , t]) => `<td class="r">${fm(T[k], t)}</td>`).join('') + '</tr>';
  $('nivel-body').innerHTML = rows.map(([n, T]) => tr(n, T)).join('') + (rows.length > 1 ? tr('Total', tot, true) : '');
}
function renderFuentes(f){
  const FUENTES = ['Pauta', 'Orgánico', 'Otras fuentes'], TAG = { 'Pauta': 'tag-pau', 'Orgánico': 'tag-org', 'Otras fuentes': 'tag-otr' };
  const T = Object.fromEntries(FUENTES.map(k => [k, { lc: 0, mat: 0 }]));
  FUE.filter(r => r.d >= f.desde && r.d <= f.hasta && (!f.niv || r.niv === f.niv)).forEach(r => { T[r.fu].lc += r.lc; T[r.fu].mat += r.mat });
  const tl = FUENTES.reduce((a, k) => a + T[k].lc, 0), tm = FUENTES.reduce((a, k) => a + T[k].mat, 0);
  const it = (l, v) => `<div><div class="nm-label">${l}</div><div class="nm-value">${v}</div></div>`;
  $('fuente-cards').innerHTML = FUENTES.map(k => `<div class="card nivel-card"><span class="nivel-tag ${TAG[k]}">${k}</span><div class="nm-grid">
    ${it('Leads CRM', fN(T[k].lc))}${it('% de los leads', fP(div(T[k].lc, tl)))}${it('Matrículas', fN(T[k].mat))}${it('% de las matrículas', fP(div(T[k].mat, tm)))}${it('Conversión', fP(div(T[k].mat, T[k].lc)))}</div></div>`).join('');
}
function renderSemana(f){
  const g = {}; filasRango(f).forEach(r => { const k = weekStart(r.d); g[k] = g[k] || Z(); add(g[k], r) });
  const ks = Object.keys(g).sort(), C = ADC.c, labels = ks.map(fDate), pr = ks.length < 4 ? 4 : 0;
  const base = { responsive: true, maintainAspectRatio: false, interaction: { mode: 'index', intersect: false },
    scales: { x: { grid: { display: false }, ticks: { maxRotation: 0, autoSkip: true } }, y: { beginAtZero: true, border: { display: false }, ticks: { maxTicksLimit: 5 } } } };
  if(CH_INV) CH_INV.destroy(); if(CH_LEAD) CH_LEAD.destroy(); if(CH_MAT) CH_MAT.destroy();
  CH_INV = new Chart($('chart-inv'), { type: 'bar', data: { labels, datasets: [{ label: 'Inversión', data: ks.map(k => Math.round(g[k].inv)), backgroundColor: C.sec, maxBarThickness: 28 }] },
    options: { ...base, plugins: { legend: { display: false }, tooltip: { callbacks: { label: c => 'Inversión: ' + fCOP(c.raw) } } },
      scales: { ...base.scales, y: { ...base.scales.y, ticks: { maxTicksLimit: 5, callback: v => '$' + (v / 1e6).toLocaleString('es-CO') + 'M' } } } } });
  CH_LEAD = new Chart($('chart-lead'), { type: 'line', data: { labels, datasets: [
    { label: 'Leads CRM', data: ks.map(k => g[k].lc), borderColor: C.sumi, backgroundColor: C.sumi, tension: .25, pointRadius: pr } ] },
    options: { ...base, plugins: { legend: { display: false }, tooltip: { callbacks: { label: c => c.dataset.label + ': ' + fN(c.raw) } } } } });
  CH_MAT = new Chart($('chart-mat'), { type: 'line', data: { labels, datasets: [
    { label: 'Matrículas', data: ks.map(k => g[k].mat), borderColor: C.tiktok, backgroundColor: C.tiktok, borderDash: [5, 3], tension: .25, pointRadius: pr } ] },
    options: { ...base, plugins: { legend: { display: false }, tooltip: { callbacks: { label: c => c.dataset.label + ': ' + fN(c.raw) } } } } });
}
