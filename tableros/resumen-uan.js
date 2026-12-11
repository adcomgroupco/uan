/* Resumen de UAN: dibuja lo importante de Pauta y Gestión comercial. Todo el cálculo está en datos-uan.js. */
const { fCOP, fN, fP, fD, div, fDate, days, addDays, weekStart, todayISO, cls, bgc, difCls, esc } = UAN.util;
const { opt, FUE, Z, M, add, entradas, filasRango } = UAN.pauta;
const SEM = UAN.sem;
const FUENTES = ['Pauta', 'Orgánico', 'Otras fuentes'], KF = { 'Pauta': 'p', 'Orgánico': 'o', 'Otras fuentes': 'x' };
let QUICK = 'mes';
const CH = {};
const $ = id => document.getElementById(id);
const fail = msg => { $('ld-msg').textContent = msg };
UAN.cargar('pauta', 'sem').then(() => { prepare(); $('loading').style.display = 'none' }).catch(e => fail(e.message));

function prepare(){
  const ts = UAN.sem.S.ultima, tp = UAN.pauta.estado.ultima;
  $('last-upd').textContent = ts ? 'Última sincronización del CRM: ' + ts : '';
  $('last-upd-side').textContent = ts || tp || '—';
  const q = [['mes', 'Este mes'], ['30', 'Últimos 30 días'], ['sem', 'Esta semana']];
  $('quick').innerHTML = q.map(([k, l]) => `<button class="qbtn" data-q="${k}" onclick="setQuick('${k}')">${l}</button>`).join('');
  const qs = new URLSearchParams(location.search);
  if(qs.get('desde') && qs.get('hasta')){ $('f-desde').value = qs.get('desde'); $('f-hasta').value = qs.get('hasta'); QUICK = '';
    if(qs.get('nivel')) $('f-nivel').value = qs.get('nivel'); render() }
  else setQuick('mes');
}
function setQuick(k){
  const hoy = todayISO(); let a, b = hoy;
  if(k === '30') a = addDays(hoy, -29); else if(k === 'mes') a = hoy.slice(0, 8) + '01'; else a = weekStart(hoy);
  $('f-desde').value = a; $('f-hasta').value = b; QUICK = k; render() }
function onDate(){ QUICK = ''; render() }
function resetFilters(){ $('f-nivel').value = ''; setQuick('mes') }
const F = () => ({ desde: $('f-desde').value, hasta: $('f-hasta').value, niv: $('f-nivel').value, medio: '', ciu: '', fac: '', prog: '' });
const semF = (f, niv = f.niv) => ({ desde: f.desde, hasta: f.hasta, niv, fu: '', sede: '', fac: '', prog: '', own: '' });

function bar(p, lbl){ if(p === null) return '';
  return `<div class="kpi-bwrap"><div class="kpi-brow"><span>${lbl}</span><span class="${cls(p)}">${fP(p)}</span></div><div class="kpi-bar"><div class="kpi-bfill ${bgc(p)}" style="width:${Math.min(p*100,100)}%"></div></div></div>` }
const stack = e => { const t = e.v + e.a + e.r; if(!t) return '<div class="stack"></div>';
  return `<div class="stack" title="Verde ${e.v} · Amarillo ${e.a} · Rojo ${e.r}"><i class="v" style="width:${e.v/t*100}%"></i><i class="a" style="width:${e.a/t*100}%"></i><i class="r" style="width:${e.r/t*100}%"></i></div>` };
const sumar = f => M(entradas(f).reduce((a, e) => add(a, e), Z()));

function render(){
  const f = F(); if(!f.desde || !f.hasta) return;
  document.querySelectorAll('.qbtn[data-q]').forEach(b => b.classList.toggle('on', b.dataset.q === QUICK));
  opt.metaTotal = false;   // las metas se toman proporcionales a los días elegidos
  const T = sumar(f);
  $('rango-note').textContent = `${fDate(f.desde)} – ${fDate(f.hasta)} ${f.hasta.slice(0,4)} · ${days(f.desde, f.hasta)} días`;
  const qs = new URLSearchParams({ desde: f.desde, hasta: f.hasta, meta: 'rango' }); if(f.niv) qs.set('nivel', f.niv);
  $('ver-pauta').href = 'tablero-uan.html?' + qs; $('ver-sem').href = 'semaforo-gestion-uan.html?' + qs;
  document.querySelectorAll('[data-pg]').forEach(a => a.href = (a.dataset.pg === 'p' ? 'tablero-uan.html?' : 'semaforo-gestion-uan.html?') + qs);
  const FU = fuentes(f);
  renderFuentes(FU); renderKPIs(T); renderFunnel(T); renderGestion(f); renderNivel(f); renderMes(FU, f); renderMeta(f);
}
// leads y matrículas del CRM de todas las fuentes, en el rango y nivel elegidos
function fuentes(f){
  const T = Object.fromEntries(FUENTES.map(k => [k, { lc: 0, mat: 0 }])), MES = {};
  FUE.filter(r => r.d >= f.desde && r.d <= f.hasta && (!f.niv || r.niv === f.niv)).forEach(r => {
    const m = r.d.slice(0, 7); MES[m] = MES[m] || Object.fromEntries(FUENTES.map(k => [k, { lc: 0, mat: 0 }]));
    [T[r.fu], MES[m][r.fu]].forEach(x => { x.lc += r.lc; x.mat += r.mat }) });
  return { T, MES };
}
function renderFuentes({ T }){
  const tl = FUENTES.reduce((a, k) => a + T[k].lc, 0), tm = FUENTES.reduce((a, k) => a + T[k].mat, 0);
  const barra = (key, tot) => '<div class="stack fu">' + FUENTES.map(k => `<i class="${KF[k]}" style="width:${tot ? T[k][key] / tot * 100 : 0}%" title="${k}: ${fN(T[k][key]) === '—' ? 0 : fN(T[k][key])}"></i>`).join('') + '</div>';
  const fila = (k, v, pc) => `<div class="fu-row"><span class="sq ${KF[k]}"></span>${k}<b>${fN(v) === '—' ? 0 : fN(v)}</b><span class="pc">${fP(pc)}</span></div>`;
  const card = (tit, tot, key) => `<div class="card fu-card"><div class="stat-l">${tit}</div><div class="stat-n">${fN(tot)}</div>${barra(key, tot)}${FUENTES.map(k => fila(k, T[k][key], div(T[k][key], tot))).join('')}</div>`;
  const conv = `<div class="card fu-card"><div class="stat-l">Conversión lead → matrícula</div><div class="stat-n">${fP(div(tm, tl))}</div><div class="stack fu" style="visibility:hidden"></div>` +
    FUENTES.map(k => `<div class="fu-row"><span class="sq ${KF[k]}"></span>${k}<b>${fP(div(T[k].mat, T[k].lc))}</b></div>`).join('') + '</div>';
  $('fuente-cards').innerHTML = card('Leads CRM · todas las fuentes', tl, 'lc') + card('Matrículas · todas las fuentes', tm, 'mat') + conv;
}
function renderKPIs(T){
  const cplMeta = div(T.ppto, T.lm);
  const hero = (l, v, sub, extra) => `<div class="stat"><div class="stat-l">${l}</div><div class="stat-n">${v}</div>${sub ? `<div class="stat-s">${sub}</div>` : ''}${extra || ''}</div>`;
  const st = (l, v, sub) => `<div class="stat"><div class="stat-l">${l}</div><div class="stat-n">${v}</div>${sub ? `<div class="stat-s">${sub}</div>` : ''}</div>`;
  $('kpi-grid').innerHTML =
    '<div class="stats-hero">' + [
      hero('Inversión en pauta', fCOP(T.inv), T.invG ? `incluye ${fCOP(T.invG)} de campañas generales` : 'presupuesto meta ' + fCOP(T.ppto), bar(T.cumI, 'Ejecución vs presupuesto ' + fCOP(T.ppto))),
      hero('Leads CRM de pauta', fN(T.lc), `<span class="${difCls(T.dif)}">${T.dif === null ? '' : (T.dif > 0 ? '+' : '') + fP(T.dif) + ' vs plataforma'}</span>`, bar(T.cumL, 'Meta ' + fN(T.lm))),
      hero('Matrículas de pauta', '<span class="ad-fill">' + fN(T.mat) + '</span>', fP(T.conv) + ' de los leads CRM de pauta', bar(T.cumM, 'Meta ' + fN(T.mm))),
    ].join('') + '</div>' +
    '<div class="stats-row">' + [
      st('CPL de pauta', fCOP(T.cplC), cplMeta ? 'CPL meta ' + fCOP(cplMeta) : ''),
      st('Costo por matrícula de pauta', fCOP(T.cpm), T.mm ? 'meta ' + fCOP(div(T.ppto, T.mm)) : ''),
      st('Admisiones de pauta', fN(T.adm), fP(div(T.adm, T.lc)) + ' de los leads CRM de pauta'),
    ].join('') + '</div>';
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
function renderGestion(f){
  const ff = semF(f), leads = SEM.LEADS.filter(r => SEM.pasa(r, ff)), adm = SEM.ADM.filter(r => SEM.pasa(r, ff));
  const L = SEM.M(leads.reduce(SEM.addLead, SEM.Z())), A = SEM.AM(adm.reduce(SEM.addAdm, SEM.AZ())), S = SEM.S;
  const pg = SEM.M(leads.filter(r => r.et === 'pg').reduce(SEM.addLead, SEM.Z()));
  const z = n => fN(n) === '—' ? 0 : fN(n);
  const leg = e => `<div class="leg"><span><span class="dot d-v"></span><b>${z(e.v)}</b> verde</span><span><span class="dot d-a"></span><b>${z(e.a)}</b> amarillo</span><span><span class="dot d-r"></span><b>${z(e.r)}</b> rojo</span></div>`;
  const linea = (l, v) => `<div class="linea"><span>${l}</span><b>${v}</b></div>`;
  const rojo = '<span style="font-size:18px;letter-spacing:0;font-weight:400;color:var(--tinta-secundaria)">en rojo</span>';
  $('gest').innerHTML =
    `<div class="card"><h3>Leads abiertos</h3><p class="nota">${z(L.act)} de ${z(L.n)} · todas las fuentes</p>
      <div class="grande">${z(L.r)} ${rojo}</div>${stack(L)}${leg(L)}
      <div style="margin-top:var(--space-4)">${linea('Sin ninguna gestión', z(pg.n))}${linea('En rojo sin ninguna gestión', z(pg.r))}
      ${linea('Primer contacto en 24 h o menos', S.tarOk ? fP(L.pc24) : 'sin dato')}${linea('Días sin gestión (promedio)', fD(L.dsg))}</div></div>` +
    `<div class="card"><h3>Admisiones abiertas</h3><p class="nota">${z(A.ab)} de ${z(A.n)}</p>
      <div class="grande">${S.admOk ? z(A.r) : '—'} ${rojo}</div>${S.admOk ? stack(A) + leg(A) : ''}
      <div style="margin-top:var(--space-4)">${linea('Matriculadas', z(A.mat))}${linea('Descartadas', z(A.des))}${linea('Días sin movimiento (promedio)', S.admOk ? fD(A.dsm) : '—')}</div></div>`;
}
function renderNivel(f){
  const cols = [['inv','Inversión','cop'],['cumI','Ejec. ppto','cum'],['lc','Leads CRM pauta','n'],['cplC','CPL pauta','cop'],['cumL','Cumpl. leads','cum'],['mat','Matrículas pauta','n'],['cpm','Costo / mat.','cop'],['cumM','Cumpl. mat.','cum'],
    ['lcNo','Leads orgánico y otras','n'],['matNo','Matrículas orgánico y otras','n'],['rojo','Leads en rojo','n']];
  const fm = (v, t) => t === 'cop' ? fCOP(v) : t === 'cum' ? (v === null ? '<span class="t-mute">—</span>' : `<span class="${cls(v)}">${fP(v)}</span>`) : fN(v);
  const niveles = f.niv ? [f.niv] : ['Pregrado', 'Posgrado'];
  const fila = niv => { const T = sumar({ ...f, niv });
    const s = SEM.M(SEM.LEADS.filter(r => SEM.pasa(r, semF(f, niv))).reduce(SEM.addLead, SEM.Z())); T.rojo = s.r;
    T.lcNo = 0; T.matNo = 0;
    FUE.filter(r => r.d >= f.desde && r.d <= f.hasta && r.niv === niv && r.fu !== 'Pauta').forEach(r => { T.lcNo += r.lc; T.matNo += r.mat });
    return T };
  const rows = niveles.map(n => [n, fila(n)]);
  const tot = M(rows.reduce((a, [, T]) => { add(a, T); ['rojo', 'lcNo', 'matNo'].forEach(k => a[k] = (a[k] || 0) + T[k]); return a }, { ...Z(), rojo: 0, lcNo: 0, matNo: 0 }));
  $('nivel-head').innerHTML = '<tr><th>Nivel</th>' + cols.map(c => `<th class="r">${c[1]}</th>`).join('') + '</tr>';
  const tr = (n, T, total) => `<tr${total ? ' class="tr-total"' : ''}><td>${esc(n)}</td>` + cols.map(([k, , t]) => `<td class="r">${fm(T[k], t)}</td>`).join('') + '</tr>';
  $('nivel-body').innerHTML = rows.map(([n, T]) => tr(n, T)).join('') + (rows.length > 1 ? tr('Total', tot, true) : '');
}
const mk = (id, cfg) => { if(CH[id]) CH[id].destroy(); CH[id] = new Chart($(id), cfg) };
const MES_N = ['', 'Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
function renderMes({ MES }, f){
  const ks = Object.keys(MES).sort(), labels = ks.map(k => MES_N[+k.slice(5, 7)] + ' ' + k.slice(2, 4)), C = ADC.c;
  const col = { 'Pauta': C.sumi, 'Orgánico': C.organico, 'Otras fuentes': C.borde };
  const base = { responsive: true, maintainAspectRatio: false, interaction: { mode: 'index', intersect: false }, plugins: { legend: { position: 'bottom' } } };
  const apilada = (key, id) => mk(id, { type: 'bar', data: { labels, datasets: FUENTES.map(k => ({ label: k, data: ks.map(m => MES[m][k][key]), backgroundColor: col[k], stack: 's', maxBarThickness: 36 })) },
    options: { ...base, plugins: { ...base.plugins, tooltip: { callbacks: { label: c => c.dataset.label + ': ' + fN(c.raw) } } },
      scales: { x: { stacked: true, grid: { display: false }, ticks: { maxRotation: 0, autoSkip: true } }, y: { stacked: true, beginAtZero: true, border: { display: false }, ticks: { maxTicksLimit: 5 } } } } });
  apilada('lc', 'chart-fu-l'); apilada('mat', 'chart-fu-m');
  const inv = {}; filasRango(f).forEach(r => { const m = r.d.slice(0, 7); inv[m] = (inv[m] || 0) + r.inv });
  const km = [...new Set([...ks, ...Object.keys(inv)])].sort();
  mk('chart-inv-m', { type: 'bar', data: { labels: km.map(k => MES_N[+k.slice(5, 7)] + ' ' + k.slice(2, 4)), datasets: [{ label: 'Inversión', data: km.map(k => Math.round(inv[k] || 0)), backgroundColor: C.sec, maxBarThickness: 36 }] },
    options: { ...base, plugins: { legend: { display: false }, tooltip: { callbacks: { label: c => 'Inversión: ' + fCOP(c.raw) } } },
      scales: { x: { grid: { display: false }, ticks: { maxRotation: 0, autoSkip: true } }, y: { beginAtZero: true, border: { display: false }, ticks: { maxTicksLimit: 5, callback: v => '$' + (v / 1e6).toLocaleString('es-CO') + 'M' } } } } });
}
// ejecución de pauta contra su meta, semana a semana (la meta se prorratea a los días de cada semana dentro del rango)
function renderMeta(f){
  const sem = []; let ws = weekStart(f.desde);
  while(ws <= f.hasta){ const we = addDays(ws, 6); sem.push([ws, ws < f.desde ? f.desde : ws, we > f.hasta ? f.hasta : we]); ws = addDays(ws, 7) }
  const R = sem.map(([w, a, b]) => sumar({ ...f, desde: a, hasta: b })), labels = sem.map(([w]) => fDate(w)), C = ADC.c;
  const base = { responsive: true, maintainAspectRatio: false, interaction: { mode: 'index', intersect: false }, plugins: { legend: { position: 'bottom' } } };
  const graf = (id, kE, kM, fmt, escala) => mk(id, { type: 'bar', data: { labels, datasets: [
      { label: 'Meta', data: R.map(r => Math.round(r[kM])), backgroundColor: C.borde, maxBarThickness: 18 },
      { label: 'Ejecución', data: R.map(r => Math.round(r[kE])), backgroundColor: C.sumi, maxBarThickness: 18 } ] },
    options: { ...base, plugins: { ...base.plugins, tooltip: { callbacks: { label: c => c.dataset.label + ': ' + fmt(c.raw) } } },
      scales: { x: { grid: { display: false }, ticks: { maxRotation: 0, autoSkip: true } }, y: { beginAtZero: true, border: { display: false }, ticks: { maxTicksLimit: 5, callback: escala || (v => v) } } } } });
  graf('chart-m-inv', 'inv', 'ppto', fCOP, v => '$' + (v / 1e6).toLocaleString('es-CO') + 'M');
  graf('chart-m-lead', 'lc', 'lm', fN); graf('chart-m-mat', 'mat', 'mm', fN);
}
