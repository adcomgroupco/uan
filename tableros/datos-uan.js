/* Datos de UAN: la única lectura de la hoja "[UAN] Fuente de datos" y todos los cálculos de pauta y de gestión.
   Los tres tableros (Resumen, Pauta y Gestión comercial) usan este archivo y solo se ocupan de dibujar.
   UAN.cargar('pauta' | 'sem' | ambos) devuelve una promesa; luego se usan UAN.pauta y UAN.sem. */
const UAN = (() => {
const SHEET_ID = '1xD4bQUbtp3Dqc71jGaxsMQOZMSEPoiycce1lstj5DLE';
const GV = (gid, extra) => `https://docs.google.com/spreadsheets/d/${SHEET_ID}/gviz/tq?tqx=out:csv&gid=${gid}${extra||''}`;
const GVQ = (gid, tq) => GV(gid, '&tq=' + encodeURIComponent(tq));
const MESES = ['','ene','feb','mar','abr','may','jun','jul','ago','sep','oct','nov','dic'];
const csv = url => new Promise((ok, no) => Papa.parse(url, {download:true, header:false, skipEmptyLines:true, error:no, complete: r => ok(r.data)}));
const fatal = (p, msg) => p.catch(() => { throw new Error(msg) });
const tolerante = p => p.catch(() => []);

// ── Parsers y formato (compartidos) ──────────────────────────────────────────
function num(v){ const s = String(v ?? '').replace(/[$\s%]/g,''); if(!s) return 0;
  return parseFloat(s.indexOf(',') >= 0 ? s.replace(/\./g,'').replace(',','.') : s.replace(/\./g,'')) || 0 }
function iso(v){ const m = String(v||'').match(/(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  if(m) return `${m[3]}-${m[2].padStart(2,'0')}-${m[1].padStart(2,'0')}`;
  const i = String(v||'').match(/(\d{4})-(\d{1,2})-(\d{1,2})/);
  return i ? `${i[1]}-${i[2].padStart(2,'0')}-${i[3].padStart(2,'0')}` : '' }
function per(v){ const s = String(v||'').trim(); const m = s.match(/^(\d{4})-0?(\d{1,2})$/); return m ? m[1]+'-'+(+m[2]) : s }
function norm(s){ return String(s||'').trim().toUpperCase().normalize('NFD').replace(/[̀-ͯ]/g,'') }
const STOP = new Set(['EN','DE','Y','LA','LAS','DEL','E','EL','LOS','HIBRIDO','PRES','DIST','VIRT']);
function pkey(s){ return norm(s).replace(/\bING\.?\s/g,'INGENIERIA ').replace(/[^A-Z ]/g,' ').split(/\s+/).filter(w => w && !STOP.has(w)).sort().join(' ') }
const esc = s => String(s).replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const fCOP = n => (n && isFinite(n)) ? '$' + Math.round(n).toLocaleString('es-CO') : '—';
const fN = n => (n && isFinite(n)) ? (Math.abs(n) < 10 && n % 1 ? n.toLocaleString('es-CO',{maximumFractionDigits:1}) : Math.round(n).toLocaleString('es-CO')) : '—';
const fD = n => (n === null || !isFinite(n)) ? '—' : n.toLocaleString('es-CO', {maximumFractionDigits:1});
const fP = n => (n === null || !isFinite(n)) ? '—' : (n*100).toLocaleString('es-CO',{maximumFractionDigits:1}) + '%';
const div = (a,b) => b ? a/b : null;
const fDate = s => { const p = s.split('-'); return `${+p[2]} ${MESES[+p[1]]}` };
function days(a,b){ return Math.round((Date.parse(b) - Date.parse(a)) / 864e5) + 1 }
function addDays(s,n){ const d = new Date(Date.parse(s) + n*864e5); return d.toISOString().slice(0,10) }
function weekStart(s){ const d = new Date(Date.parse(s)); const w = (d.getUTCDay() + 6) % 7; return addDays(s, -w) }
// "d/MM/yyyy HH:mm:ss" (hora de Bogotá) -> ms UTC
function msBog(v){ const m = String(v||'').match(/(\d{1,2})\/(\d{1,2})\/(\d{4})(?:\s+(\d{1,2}):(\d{2})(?::(\d{2}))?)?/);
  return m ? Date.UTC(+m[3], +m[2]-1, +m[1], (+m[4]||0) + 5, +m[5]||0, +m[6]||0) : NaN }
// "yyyy-mm-dd HH:mm:ss" (hora de Bogotá) -> ms UTC
function msIso(v){ const m = String(v||'').match(/(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})(?::(\d{2}))?/);
  return m ? Date.UTC(+m[1], +m[2]-1, +m[3], +m[4] + 5, +m[5], +m[6]||0) : NaN }
const isoBog = ms => new Date(ms - 5*36e5).toISOString().slice(0,10);
const todayISO = () => isoBog(Date.now());   // fecha de hoy en Colombia
function cls(p){ return p === null ? 't-mute' : p >= .8 ? 't-pos' : p >= .5 ? 't-mid' : 't-neg' }
function bgc(p){ return p >= .8 ? 'bg-pos' : p >= .5 ? 'bg-mid' : 'bg-neg' }
function difCls(d){ return d === null ? 't-mute' : Math.abs(d) <= .1 ? 't-pos' : Math.abs(d) <= .25 ? 't-mid' : 't-neg' }
const fuenteDe = s => s === 'Digital - Pauta' ? 'Pauta' : s === 'Digital - Orgánico' ? 'Orgánico' : 'Otras fuentes';
const nivelDe = s => { const t = norm(s); return t === 'PREGRADO' ? 'Pregrado' : (t === 'POSGRADO' || t === 'POSTGRADO') ? 'Posgrado' : '' };
const util = { SHEET_ID, GV, GVQ, MESES, num, iso, per, norm, pkey, esc, fCOP, fN, fD, fP, div, fDate, days, addDays, weekStart, msBog, msIso, isoBog, todayISO, cls, bgc, difCls, fuenteDe, nivelDe };

// ════════════════════════════ PAUTA ════════════════════════════
const pauta = (() => {
const URL_CRUCE = GV(1948876709, '&range=A:M&headers=1');
const URL_CTRL  = GV(1948876709, '&range=O1:Q80&headers=0');
const URL_META  = GV(577768057);
// metas mensuales por nivel (MENSUAL, la llena el script del forecast)
const URL_MENS  = GV(234133784);
// CRM de todas las fuentes, agrupado por día para no descargar las pestañas completas
const URL_FU_LEADS = GVQ(409442000, 'select toDate(B), D, H, count(A) group by toDate(B), D, H');
// matrículas por fecha de pago (Fecha de cierre, col P), no por la fecha del lead
const URL_FU_MAT   = GVQ(775856729, "select P, I, M, count(A) where E = 'Matriculado' group by P, I, M");
const URL_MAT_PAU  = GVQ(775856729, "select P, J, K, L, M, count(A) where E = 'Matriculado' and I = 'Digital - Pauta' group by P, J, K, L, M");
const nivelFu = nivelDe;
const GENERAL = 'Anuncio General';
// Las metas y presupuestos salen solo de este periodo; las fechas del tablero no cambian con él.
const META_PER = '2027-1';
// Con el botón del periodo encendido la meta es la total del periodo; lo logrado se sigue contando por las fechas elegidas.
const opt = { metaTotal: true };
const RAW = [], METAS = [], MENS = [], FUE = [], MATP = [], PERIODOS = {}, FAC_BY_PROG = {}, DISP = {};
const estado = { ultima: '' };
function disp(s){ // muestra la versión con tildes de un mismo nombre
  const k = norm(s), t = x => (String(x).match(/[^\x00-\x7F]/g)||[]).length;
  if(!DISP[k] || t(s) > t(DISP[k])) DISP[k] = String(s).trim(); return k }
const D = k => DISP[k] || k;

function cargar(){
  const cruce = fatal(csv(URL_CRUCE), 'No se pudo leer CRUCE_UAN').then(rows => {
    if(rows.length && /fecha/i.test(rows[0][0])) rows.shift();
    RAW.length = 0;
    rows.map(x => ({ d: iso(x[0]), per: per(x[1]), medio: String(x[3]||'').trim() || 'Otro',
      ciu: disp(x[4]), niv: String(x[5]||'').trim(), facRaw: String(x[6]||'').trim(), prog: String(x[7]||'').trim(),
      inv: num(x[8]), lp: num(x[9]), lc: num(x[10]), adm: num(x[11]), mat: num(x[12]) }))
      .filter(x => x.d && (x.niv === 'Pregrado' || x.niv === 'Posgrado' || x.niv === 'General'))  // fuera educación continua / ETDH
      .forEach(r => { if(r.lc) r[lcKey(r.medio)] = r.lc; RAW.push(r) });
  });
  const metas = fatal(csv(URL_META), 'No se pudo leer METAS').then(rows => {
    if(rows.length && /periodo/i.test(rows[0][0])) rows.shift();
    METAS.length = 0;
    rows.map(x => ({ per: per(x[0]), ini: iso(x[1]), fin: iso(x[2]), ciu: disp(x[3]), fac: disp(x[5]), niv: String(x[6]||'').trim(),
      prog: String(x[8]||'').trim(), ppto: num(x[10]), lm: num(x[12]), mm: num(x[14]) }))
      .filter(m => m.ini && m.fin && m.prog).forEach(m => METAS.push(m));
    METAS.forEach(m => { PERIODOS[m.per] = PERIODOS[m.per] || [m.ini, m.fin];
      if(m.ini < PERIODOS[m.per][0]) PERIODOS[m.per][0] = m.ini; if(m.fin > PERIODOS[m.per][1]) PERIODOS[m.per][1] = m.fin;
      FAC_BY_PROG[pkey(m.prog)] = FAC_BY_PROG[pkey(m.prog)] || m.fac });
  });
  // MENSUAL: Periodo | Fecha (1.º del mes) | Mes | Nivel | % Mes | Presupuesto | Meta leads | CPL meta.
  // Tecnología cuenta como Pregrado, igual que en el CRUCE.
  const mens = tolerante(csv(URL_MENS)).then(rows => { MENS.length = 0;
    rows.slice(1).map(x => ({ mes: iso(x[1]).slice(0,7), niv: String(x[3]||'').trim() === 'Posgrado' ? 'Posgrado' : 'Pregrado',
      ppto: num(x[5]), lm: num(x[6]) })).filter(m => m.mes).forEach(m => MENS.push(m)) });
  // CRM agrupado: fecha | fuente | nivel | conteo (educación continua y ETDH quedan fuera, como en el resto del tablero)
  FUE.length = 0;
  const fu = [[URL_FU_LEADS, 'lc'], [URL_FU_MAT, 'mat']].map(([url, k]) => tolerante(csv(url)).then(rows => {
    rows.slice(1).forEach(x => { const d = iso(x[0]), niv = nivelFu(x[2]); if(!d || !niv) return;
      FUE.push({ d, niv, fu: fuenteDe(String(x[1]||'').trim()), lc: k === 'lc' ? num(x[3]) : 0, mat: k === 'mat' ? num(x[3]) : 0 }) }) }));
  MATP.length = 0;
  const matp = fatal(csv(URL_MAT_PAU), 'No se pudo leer CRM_ADMISIONES').then(rows => {
    rows.slice(1).forEach(x => { const d = iso(x[0]), niv = nivelFu(x[4]); if(!d || !niv) return;
      MATP.push({ d, canal: String(x[1]||'').trim(), sede: String(x[2]||'').trim(), prog: String(x[3]||'').trim(), niv, mat: num(x[5]) }) }) });
  const ctrl = tolerante(csv(URL_CTRL)).then(rows => {
    const row = rows.find(x => /actualizaci/i.test(x[0]||'')); estado.ultima = row ? row[1] : '' });
  return Promise.all([cruce, metas, mens, ...fu, matp, ctrl]).then(preparar);
}
// Sede del CRM -> ciudad del CRUCE ("BOGOTÁ - SUR" -> BOGOTÁ, "VIRTUAL" -> SEDE VIRTUAL)
function ciudadDe(sede, ciudades){ const t = norm(sede); if(ciudades.has(t)) return t;
  if(/VIRTUAL|DISTANCIA/.test(t)) return 'SEDE VIRTUAL';
  const b = t.split(/\s+-\s+|\s*\(/)[0].trim(); if(ciudades.has(b)) return b;
  return [...ciudades].find(c => b.startsWith(c) || c.startsWith(b)) || b }
function matriculasPorPago(){
  const ciudades = new Set([...RAW.map(r => r.ciu), ...METAS.map(m => m.ciu)]), medios = {}, sin = {};
  RAW.forEach(r => { r.mat = 0; const k = lcKey(r.medio); medios[k] = medios[k] || r.medio });
  MATP.forEach(m => { const ciu = ciudadDe(m.sede, ciudades); if(!ciudades.has(ciu)) sin[m.sede] = (sin[m.sede] || 0) + m.mat;
    RAW.push({ d: m.d, per: '', medio: medios[lcKey(m.canal)] || m.canal || 'Otro', ciu: disp(ciu), niv: m.niv, facRaw: '', prog: m.prog,
      inv: 0, lp: 0, lc: 0, adm: 0, mat: m.mat }) });
  if(Object.keys(sin).length) console.warn('Sedes del CRM sin ciudad en el CRUCE:', sin);
}

function preparar(){
  matriculasPorPago();
  RAW.forEach(r => { r.fac = r.prog === GENERAL ? disp(r.facRaw || 'General') : disp(r.facRaw || FAC_BY_PROG[pkey(r.prog)] || '(Sin facultad)'); r.pk = pkey(r.prog) });
}
// Parte de una meta que entra en el filtro: con un periodo elegido, la meta completa de ese periodo;
// con fechas libres, proporcional a los días del rango que caen dentro de la meta.
function share(m, f){
  if(opt.metaTotal) return m.per === META_PER ? 1 : 0;
  const a = m.ini > f.desde ? m.ini : f.desde, b = m.fin < f.hasta ? m.fin : f.hasta;
  return a > b ? 0 : days(a, b) / days(m.ini, m.fin) }

// ── Cálculo ──────────────────────────────────────────────────────────────────
const Z = () => ({inv:0, invG:0, lp:0, lc:0, adm:0, mat:0, ppto:0, lm:0, mm:0, pm:0, lmm:0, lcF:0, lcG:0, lcT:0, lcL:0, lcP:0, lcO:0});
// leads CRM por medio (columnas de la tabla de programas; no se reparten)
const LCM = [['lcF','Meta'],['lcG','Google'],['lcT','TikTok'],['lcL','LinkedIn'],['lcP','Programática'],['lcO','Otros']];
const lcKey = m => { const t = norm(m); return /FACE|META|INSTA/.test(t) ? 'lcF' : /GOOGLE/.test(t) ? 'lcG' : /TIKTOK/.test(t) ? 'lcT' : /LINKEDIN/.test(t) ? 'lcL' : /PROGRAM/.test(t) ? 'lcP' : 'lcO' };
function add(a, b){ for(const k in a) a[k] += b[k] || 0; return a }
function M(e){ return { ...e, dif: e.lp ? e.lc/e.lp - 1 : null, cplP: div(e.inv, e.lp), cplC: div(e.inv, e.lc), cpa: div(e.inv, e.adm), cpm: div(e.inv, e.mat),
  conv: div(e.mat, e.lc), cumL: div(e.lc, e.lm), cumM: div(e.mat, e.mm), cumI: div(e.inv, e.ppto),
  cumP: div(e.inv, e.pm), cumLm: div(e.lc, e.lmm), cplM: div(e.pm, e.lmm) } }

// Filas del rango + nivel/medio/ciudad (sin facultad/programa) -> entradas por ciudad·nivel·facultad·programa
function entradas(f){
  const base = RAW.filter(r => r.d >= f.desde && r.d <= f.hasta && (!f.niv || r.niv === f.niv) && (!f.medio || r.medio === f.medio) && (!f.ciu || r.ciu === f.ciu));
  const E = {}, get = (ciu, niv, fac, prog, pk) => { const k = [ciu, niv, pk].join('|');
    return E[k] = E[k] || { ...Z(), ciu, niv, fac, prog, pk } };
  // las campañas generales (sin programa) quedan en su propia fila con su inversión y leads de plataforma; no se reparten
  base.forEach(r => {
    const gen = r.prog === GENERAL, e = gen ? get(r.ciu, r.niv, r.fac, GENERAL, 'GENERAL|' + r.fac) : get(r.ciu, r.niv, r.fac, r.prog, r.pk);
    e.inv += r.inv; if(gen) e.invG += r.inv; e.lp += r.lp; e.lc += r.lc; e.adm += r.adm; e.mat += r.mat; LCM.forEach(([k]) => e[k] += r[k] || 0) });
  // metas prorrateadas al rango
  METAS.forEach(m => {
    if(m.per !== META_PER) return; if(f.niv && m.niv !== f.niv) return; if(f.ciu && m.ciu !== f.ciu) return;
    const s = share(m, f); if(!s) return;
    const pk = pkey(m.prog);
    const e = get(m.ciu, m.niv, m.fac, m.prog, pk);
    e.ppto += m.ppto * s; e.lm += m.lm * s; e.mm += m.mm * s });
  return Object.values(E).filter(e => (!f.fac || e.fac === f.fac) && (!f.prog || e.pk === f.prog));
}
// Meta mensual (MENSUAL) que cae entre a y b: cada mes aporta su meta × días del mes dentro del rango / días del mes
function metaMensual(a, b, niv){
  const out = {pm:0, lmm:0};
  MENS.forEach(m => { if(niv && m.niv !== niv) return;
    const ini = m.mes + '-01', fin = addDays(new Date(Date.UTC(+m.mes.slice(0,4), +m.mes.slice(5,7), 1)).toISOString().slice(0,10), -1);
    const x = a > ini ? a : ini, y = b < fin ? b : fin; if(x > y) return;
    const s = days(x, y) / days(ini, fin); out.pm += m.ppto * s; out.lmm += m.lm * s });
  return out }
function filasRango(f){ // filas diarias con todos los filtros (para semana y medio; sin reparto)
  return RAW.filter(r => r.d >= f.desde && r.d <= f.hasta && (!f.niv || r.niv === f.niv) && (!f.medio || r.medio === f.medio) &&
    (!f.ciu || r.ciu === f.ciu) && (!f.fac || r.fac === f.fac) && (!f.prog || r.pk === f.prog)) }

function groupRows(rows, keyFn){ const g = {}; rows.forEach(r => { const k = keyFn(r); g[k] = g[k] || Z(); add(g[k], r) }); return g }

return { URL_CRUCE, GENERAL, META_PER, opt, estado, RAW, METAS, MENS, FUE, MATP, PERIODOS, FAC_BY_PROG, disp, D, cargar,
  Z, LCM, lcKey, add, M, share, entradas, metaMensual, filasRango, groupRows };
})();

// ════════════════════════════ GESTIÓN COMERCIAL ════════════════════════════
const sem = (() => {
// Inicio del periodo 2027-1 (igual que el CRUCE del tablero de pauta)
const DESDE_DATOS = '2026-09-01';
// CRM_POSIBLES_ASPIRANTES: A id · B creación · C propietario · D fuente · F sede · G programa · H nivel · K estado · L detalle · N convertido
// Solo Pregrado y Posgrado (Postgrado se muestra como Posgrado); fuera Educación Continuada, ETDH y sin nivel
const NIV_OK = c => `(${c} = 'PREGRADO' or ${c} = 'POSGRADO' or ${c} = 'POSTGRADO')`;
const URL_LEADS = GVQ(409442000, `select A, B, C, D, F, G, H, K, L where N = 'No' and B >= date '${DESDE_DATOS}' and ${NIV_OK('H')}`);
const URL_CONV  = GVQ(409442000, `select toDate(B), C, D, F, G, H, count(A) where N = 'Sí' and B >= date '${DESDE_DATOS}' and ${NIV_OK('H')} group by toDate(B), C, D, F, G, H`);
// CRM_GESTION_LEADS (script "Procesa IA", vista de Analytics "ADCOM Gestion por lead UAN"):
// id lead · primera gestión del asesor · última gestión del asesor · cambios (historial de Detalle de estado, perfil Comercial)
const URL_TAR   = `https://docs.google.com/spreadsheets/d/${SHEET_ID}/gviz/tq?tqx=out:csv&sheet=CRM_GESTION_LEADS`;
const URL_META  = GV(577768057);
// CRM_ADMISIONES: A id · C creación · D propietario · E fase · G resultado de seguimiento · I fuente · K sede · L programa · M nivel · Q hora de modificación
const URL_ADM   = GVQ(775856729, `select A, C, D, E, G, I, K, L, M, Q where C >= date '${DESDE_DATOS}' and ${NIV_OK('M')}`);
// Última sincronización exitosa de cada parte (CRM_LOG lo escribe el script en cada corrida)
const URL_CTRL  = `https://docs.google.com/spreadsheets/d/${SHEET_ID}/gviz/tq?tqx=out:csv&sheet=CRM_LOG&tq=` +
  encodeURIComponent("select B, max(A) where C = 'OK' group by B");


// Parámetros provisionales: primer contacto en horas, seguimiento en días
const PAR_DEF = { nA: 24, nR: 36, sA: 3, sR: 5 };
const P = { ...PAR_DEF };
try { const s = JSON.parse(localStorage.getItem('uan-semaforo-par') || 'null'); if (s) Object.assign(P, s) } catch (e) {}
const ACT = new Set(['pg','i1','i2','i3','i4','i5','vc','in']);
const ETAPAS = [
  ['pg','Por gestionar','Nuevo, sin primer contacto'], ['i1','Seguimiento','1er intento de contacto'], ['i2','Seguimiento','2do intento de contacto'],
  ['i3','Seguimiento','3er intento de contacto'], ['i4','Seguimiento','4to intento de contacto'], ['i5','Seguimiento','5to intento de contacto'],
  ['vc','Contactado','Volver a contactar'], ['in','Contactado','Interesado'],
  ['ad','Admisión','Convertido en admisión'], ['po','Próxima oportunidad','Fuera del semáforo'], ['de','Descartado','Fuera del semáforo']];


const LEADS = [], CONV = [], ADM = [], TAR = {}, FAC_BY_PROG = {};
const S = { tarOk: false, admOk: false, now: Date.now(), ultima: '' };
function etapa(est, det){
  if(est === 'Por gestionar') return 'pg';
  if(est === 'Seguimiento'){ const n = (String(det).match(/^(\d)/) || [])[1]; return n && +n >= 1 && +n <= 5 ? 'i' + n : 'i1' }
  if(est === 'Contactado') return /volver/i.test(det) ? 'vc' : 'in';
  if(est === 'Próxima oportunidad') return 'po';
  if(est === 'Descartado') return 'de';
  return 'ot' }
const sedeNm = s => s || '(Sin sede)';

function cargar(){
  const leads = fatal(csv(URL_LEADS), 'No se pudo leer CRM_POSIBLES_ASPIRANTES').then(rows => {
    rows.shift(); LEADS.length = 0;
    rows.map(x => { const c = msBog(x[1]); return { id: String(x[0]||'').trim(), c, d: isNaN(c) ? '' : isoBog(c), own: String(x[2]||'').trim() || '(Sin responsable)',
      fu: fuenteDe(String(x[3]||'').trim()), sede: sedeNm(String(x[4]||'').trim()), prog: String(x[5]||'').trim() || '(Sin programa)', niv: nivelDe(x[6]),
      est: String(x[7]||'').trim(), det: String(x[8]||'').trim() } }).filter(r => r.d && r.niv).forEach(r => { r.et = etapa(r.est, r.det); r.pk = pkey(r.prog); LEADS.push(r) });
  });
  const conv = tolerante(csv(URL_CONV)).then(rows => {
    rows.shift(); CONV.length = 0;
    // toDate() llega como "2026-9-1"
    rows.map(x => { const p = String(x[0]||'').match(/(\d{4})-(\d{1,2})-(\d{1,2})/), c = p ? Date.UTC(+p[1], +p[2]-1, +p[3], 5) : NaN; return { d: isNaN(c) ? '' : isoBog(c), own: String(x[1]||'').trim() || '(Sin responsable)', fu: fuenteDe(String(x[2]||'').trim()),
      sede: sedeNm(String(x[3]||'').trim()), prog: String(x[4]||'').trim() || '(Sin programa)', niv: nivelDe(x[5]), n: +x[6] || 0 } }).filter(r => r.d && r.niv).forEach(r => { r.pk = pkey(r.prog); CONV.push(r) });
  });
  const tar = tolerante(csv(URL_TAR)).then(rows => {
    // gviz devuelve otra pestaña si CRM_GESTION_LEADS no existe: se valida el encabezado
    if(!rows.length || !/ID Posible/i.test(rows[0][0] || '')) return;
    rows.shift(); S.tarOk = true;
    rows.forEach(x => { const id = String(x[0]||'').trim(); if(!id) return;
      TAR[id] = { pri: msIso(x[1]), ult: msIso(x[2]), n: +x[3] || 0 } });
  });
  const adm = tolerante(csv(URL_ADM)).then(rows => {
    // la columna Q (hora de modificación) se agregó el 16-nov; sin ella el semáforo queda en gris
    S.admOk = rows.length > 0 && /modificaci/i.test(rows[0][9] || '');
    rows.shift(); ADM.length = 0;
    rows.map(x => { const c = msBog(x[1]); return { id: String(x[0]||'').trim(), c, d: isNaN(c) ? '' : isoBog(c), own: String(x[2]||'').trim() || '(Sin responsable)',
      fase: String(x[3]||'').trim(), res: String(x[4]||'').trim(), fu: fuenteDe(String(x[5]||'').trim()), sede: sedeNm(String(x[6]||'').trim()),
      prog: String(x[7]||'').trim() || '(Sin programa)', niv: nivelDe(x[8]), m: msBog(x[9]) } }).filter(r => r.d && r.niv).forEach(r => { r.pk = pkey(r.prog); ADM.push(r) });
  });
  const meta = tolerante(csv(URL_META)).then(rows => {
    rows.shift();
    rows.forEach(x => { const p = String(x[8]||'').trim(), f = String(x[5]||'').trim(); if(p && f) FAC_BY_PROG[pkey(p)] = FAC_BY_PROG[pkey(p)] || f });
  });
  const ctrl = tolerante(csv(URL_CTRL)).then(rows => {
    // "2026-11-16 0:14:19.0" -> ms; se muestra la más vieja entre leads y gestión (así de al día está el tablero)
    const ms = mod => { const x = rows.find(r => r[0] === mod); const m = x && String(x[1]).match(/(\d{4})-(\d{1,2})-(\d{1,2}) (\d{1,2}):(\d{1,2})/);
      return m ? Date.UTC(+m[1], +m[2]-1, +m[3], +m[4] + 5, +m[5]) : NaN };
    const v = [ms('Posibles Aspirantes'), ms('Gestión por lead (Analytics)')].filter(x => !isNaN(x));
    if(!v.length) return;
    const d = new Date(Math.min(...v) - 5*36e5), hh = d.getUTCHours();
    S.ultima = `${d.getUTCDate()} ${MESES[d.getUTCMonth()+1]} ${d.getUTCFullYear()}, ${hh % 12 || 12}:${String(d.getUTCMinutes()).padStart(2,'0')} ${hh < 12 ? 'a. m.' : 'p. m.'}`;
  });
  return Promise.all([leads, conv, tar, adm, meta, ctrl]).then(preparar);
}
function preparar(){
  S.now = Date.now();
  // Leads convertidos con el programa abreviado (Zoho no deja editar un convertido): se llevan al nombre oficial
  const ALIAS = {};
  [['ESP. ANALITICA DE DATOS', 'ESPECIALIZACIÓN EN ANALÍTICA DE DATOS'],
   ['LIC. EN TECN E INFORM', 'LICENCIATURA EN TECNOLOGÍA E INFORMÁTICA']].forEach(([a, b]) => ALIAS[pkey(a)] = pkey(b));
  [...LEADS, ...CONV, ...ADM].forEach(r => r.fac = FAC_BY_PROG[ALIAS[r.pk] || r.pk] || '(Sin facultad)');
  // Los convertidos traen la sede física ("NEIVA BUGANVILES", "BOGOTÁ - SUR"): se lleva a la ciudad que usan los demás leads
  const sedes = [...new Set(LEADS.map(r => r.sede))], porNorm = Object.fromEntries(sedes.map(s => [norm(s), s]));
  [...CONV, ...ADM].forEach(r => { const t = norm(r.sede); if(porNorm[t]) { r.sede = porNorm[t]; return }
    if(/VIRTUAL|DISTANCIA/.test(t) && porNorm['SEDE VIRTUAL']) { r.sede = porNorm['SEDE VIRTUAL']; return }
    const k = Object.keys(porNorm).find(c => t.startsWith(c + ' ') || t.startsWith(c + '-')); if(k) r.sede = porNorm[k] });
  calcSem(); calcAdm();
}
// color, horas sin gestión, 1er contacto y tareas vencidas de cada lead
function calcSem(){
  const hoy0 = msBog(todayISO().split('-').reverse().join('/'));
  LEADS.forEach(r => {
    const t = TAR[r.id];
    r.venc = false;
    r.hPri = (t && !isNaN(t.pri)) ? Math.max(0, (t.pri - r.c) / 36e5) : null;
    if(!ACT.has(r.et)){ r.col = null; r.h = null; r.sinT = false; return }
    let ref = r.c; r.sinT = false;
    // En gestión: desde el último cambio de un asesor. Si ningún asesor lo ha tocado (lo movió un proceso
    // automático o un administrador), desde que entró: así siempre suman el total. Sin la hoja de gestión, gris.
    if(r.et !== 'pg'){
      if(t && !isNaN(t.ult)) ref = t.ult;
      else if(S.tarOk) r.sinT = true;
      else { r.sinT = true; r.col = 'x'; r.h = null; return } }
    r.h = Math.max(0, (S.now - ref) / 36e5);
    const [a, b] = r.et === 'pg' ? [P.nA, P.nR] : [P.sA * 24, P.sR * 24];
    r.col = r.h < a ? 'v' : r.h < b ? 'a' : 'r' });
}


const pasa = (r, f) => r.d >= f.desde && r.d <= f.hasta && (!f.niv || r.niv === f.niv) && (!f.fu || r.fu === f.fu) &&
  (!f.sede || r.sede === f.sede) && (!f.fac || r.fac === f.fac) && (!f.prog || r.prog === f.prog) && (!f.own || r.own === f.own);

const Z = () => ({ n:0, act:0, v:0, a:0, r:0, hs:0, venc:0, sinT:0, pg:0, seg:0, ct:0, cer:0, ad:0, p24:0, pDen:0, hPri:[],
  gv:0, ga:0, gr:0, sv:0, sa:0, sr:0, hsS:0 });
function addLead(e, r){
  e.n++;
  if(r.sinT) e.sinT++;
  if(r.col && r.col !== 'x'){ e.act++; e[r.col]++; e.hs += r.h;
    // por separado: no gestionados (g*) y en gestión (s*)
    if(r.et === 'pg') e['g' + r.col]++; else { e['s' + r.col]++; e.hsS += r.h } }
  if(r.et === 'de' || r.et === 'po') e.cer++;
  if(r.venc) e.venc++;
  if(r.et === 'pg') e.pg++; else if(r.et === 'in') e.ct++; else if(/^(i\d|vc)$/.test(r.et)) e.seg++;
  // 1er contacto: leads con más de 24 h de creados, con primera tarea o aún sin gestionar
  if(S.now - r.c >= 24*36e5 && (r.hPri !== null || r.et === 'pg')){ e.pDen++; if(r.hPri !== null && r.hPri <= 24) e.p24++ }
  if(r.hPri !== null) e.hPri.push(r.hPri);
  return e }
function median(xs){ if(!xs.length) return null; const s = xs.slice().sort((a,b) => a-b), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m-1] + s[m]) / 2 }
function M(e){ return { ...e, pr: div(e.r, e.act), pv: div(e.v, e.act), pa: div(e.a, e.act), dsg: div(e.hs, e.act * 24), pc24: div(e.p24, e.pDen), mPri: median(e.hPri),
  // días promedio entre el ingreso del lead y su primera tarea completada (solo leads que ya tuvieron gestión)
  dPri: e.hPri.length ? e.hPri.reduce((a, b) => a + b, 0) / e.hPri.length / 24 : null,
  eg: e.seg + e.ct, tot: e.n + e.ad, ppg: div(e.pg, e.n + e.ad), peg: div(e.seg + e.ct, e.n + e.ad), rTot: e.gr + e.sr, dsgS: div(e.hsS, (e.sv + e.sa + e.sr) * 24) } }

const AFASES = [['Inscrito','Inscrito'],['Pendiente Información Académica','Pendiente información académica'],['Admitido','Admitido']];
const ACERR = new Set(['Matriculado','Descartado']);
// abierta = cualquier fase que no sea Matriculado ni Descartado; días desde la última modificación, con los límites del seguimiento de leads
function calcAdm(){ ADM.forEach(r => {
  r.ab = !ACERR.has(r.fase);
  if(!r.ab){ r.col = null; r.h = null; return }
  if(!S.admOk || isNaN(r.m)){ r.col = 'x'; r.h = null; return }
  r.h = Math.max(0, (S.now - r.m) / 36e5);
  r.col = r.h < P.sA * 24 ? 'v' : r.h < P.sR * 24 ? 'a' : 'r' }) }
const AZ = () => ({ n:0, ab:0, act:0, v:0, a:0, r:0, hs:0, res:0, mat:0, des:0 });
function addAdm(e, r){ e.n++;
  if(r.ab){ e.ab++; if(r.res) e.res++ }
  if(r.fase === 'Matriculado') e.mat++; else if(r.fase === 'Descartado') e.des++;
  if(r.col && r.col !== 'x'){ e.act++; e[r.col]++; e.hs += r.h }
  return e }
const AM = e => ({ ...e, pab: div(e.ab, e.n), dsm: div(e.hs, e.act * 24), pres: div(e.res, e.ab) });
return { DESDE_DATOS, PAR_DEF, P, S, ACT, ETAPAS, AFASES, ACERR, LEADS, CONV, ADM, TAR, cargar, calcSem, calcAdm, pasa, Z, addLead, median, M, AZ, addAdm, AM };
})();

// Carga las partes pedidas: UAN.cargar('pauta'), UAN.cargar('sem') o UAN.cargar('pauta', 'sem')
function cargar(...partes){ return Promise.all(partes.map(p => (p === 'pauta' ? pauta : sem).cargar())) }
return { util, pauta, sem, cargar };
})();
