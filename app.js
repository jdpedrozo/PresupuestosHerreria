/* Presupuestos Herrería · v0.3.0
   Los datos quedan guardados en este dispositivo (IndexedDB) hasta que se conecte una base de datos. */
'use strict';
const VERSION = '0.3.0';
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = n => Math.round(+n || 0).toLocaleString('es-UY');
const fm2 = n => (Math.round((+n || 0) * 100) / 100).toLocaleString('es-UY', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const num = v => { const x = parseFloat(String(v ?? '').replace(/\./g, '').replace(',', '.')); return isFinite(x) ? x : 0; };
const numd = v => { const x = parseFloat(String(v ?? '').replace(',', '.')); return isFinite(x) ? x : 0; }; // decimales con coma o punto
const uid = () => Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-4);
const hoy = () => { const d = new Date(); return new Date(d.getTime() - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); };
const fecha = iso => iso ? iso.slice(8, 10) + '/' + iso.slice(5, 7) + '/' + iso.slice(0, 4) : '—';
const dias = iso => iso ? Math.floor((Date.now() - new Date(iso + 'T12:00:00').getTime()) / 864e5) : 999;

/* ---------- guardado ---------- */
const DB = {
  db: null,
  open() { return new Promise((res, rej) => { const r = indexedDB.open('presupuestos-herreria', 1); r.onupgradeneeded = () => r.result.createObjectStore('kv'); r.onsuccess = () => { this.db = r.result; res(); }; r.onerror = () => rej(r.error); }); },
  get(k) { return new Promise(res => { const q = this.db.transaction('kv').objectStore('kv').get(k); q.onsuccess = () => res(q.result); q.onerror = () => res(undefined); }); },
  set(k, v) { return new Promise((res, rej) => { const tx = this.db.transaction('kv', 'readwrite'); tx.objectStore('kv').put(v, k); tx.oncomplete = () => res(); tx.onerror = () => rej(tx.error); }); },
  del(k) { return new Promise(res => { const tx = this.db.transaction('kv', 'readwrite'); tx.objectStore('kv').delete(k); tx.oncomplete = () => res(); }); }
};
let st = null, yo = null, saveT = null;
function save() { clearTimeout(saveT); saveT = setTimeout(() => DB.set('estado', st).catch(e => toast('No se pudo guardar: ' + e)), 250); }
function toast(t) { const d = document.createElement('div'); d.className = 'toast'; d.textContent = t; document.body.appendChild(d); setTimeout(() => d.remove(), 2600); }

function estadoVacio() {
  return {
    v: 1, seq: 0, usuarios: [], materiales: [], clientes: [], presupuestos: [],
    empresa: { nombre: '', tel: '', direccion: '', condiciones: 'Seña 50 % al aceptar. Saldo contra entrega.', moModo: 'horas', moFactor: 100, validez: 10, iva: 22, valorHora: 650, margen: 15, kerf: 3, entrega: 12 }
  };
}
function materialesEjemplo() {
  const f = hoy(), P = 'Proveedor ejemplo';
  const pf = (id, nombre, barra, metro) => ({ id, nombre, tipo: 'perfil', largo: 6, barra, metro, unidad: 0, proveedor: P, act: f });
  const un = (id, nombre, tipo, unidad) => ({ id, nombre, tipo, largo: 0, barra: 0, metro: 0, unidad, proveedor: P, act: f });
  return [
    pf('c4040', 'Caño estructural 40x40x1,6', 1180, 240), pf('c3030', 'Caño estructural 30x30x1,25', 720, 150),
    pf('c2020', 'Caño estructural 20x20x1,25', 520, 105), pf('c6040', 'Caño estructural 60x40x1,6', 1650, 330),
    pf('t4020', 'Tubo rectangular 40x20x1,25', 690, 140), pf('cr112', 'Caño redondo 1½" (pasamanos)', 980, 200),
    pf('ang112', 'Ángulo 1½" x 3/16', 980, 210), pf('ang1', 'Ángulo 1" x 1/8', 520, 110),
    pf('pl1', 'Planchuela 1" x 1/8', 310, 70), pf('pl114', 'Planchuela 1¼" x 3/16', 520, 110),
    pf('r12', 'Hierro redondo 12 mm', 390, 85),
    un('chl', 'Chapa lisa 1,25 mm (1,22 × 2,44 m)', 'hoja', 3200), un('chp', 'Chapa perforada 1,25 mm (1,22 × 2,44 m)', 'hoja', 4900),
    un('rueda', 'Rueda para portón corredizo', 'unidad', 690), un('guia', 'Guía superior con rodillos', 'unidad', 850),
    un('cerr', 'Cerradura de portón', 'unidad', 1450), un('bisa', 'Bisagra de pomela 3/4" x 10 cm', 'unidad', 120),
    un('pasa', 'Pasador', 'unidad', 350), un('lanza', 'Punta de lanza', 'unidad', 45), un('grampa', 'Grampa para amurar', 'unidad', 35),
    un('antiox', 'Antióxido', 'litro', 540), un('esmalte', 'Esmalte sintético', 'litro', 690),
    un('electr', 'Electrodos y alambre (juego)', 'unidad', 600), un('disco', 'Disco de corte', 'unidad', 150),
    ...materialesNuevos()
  ];
}
function materialesNuevos() {
  const f = hoy(), P = 'Proveedor ejemplo';
  const un = (id, nombre, tipo, unidad) => ({ id, nombre, tipo, largo: 0, barra: 0, metro: 0, unidad, proveedor: P, act: f });
  return [un('ch32', 'Chapa 3,2 mm (1,22 × 2,44 m)', 'hoja', 9800), un('chim', 'Caño de chimenea 4" × 1 m', 'unidad', 1200),
    un('refr', 'Ladrillo refractario', 'unidad', 180), un('manija', 'Manija para puerta de estufa', 'unidad', 250),
    un('altatemp', 'Pintura alta temperatura', 'litro', 1400), un('regaton', 'Regatón', 'unidad', 25), un('placa', 'Placa base para poste', 'unidad', 180)];
}
const TIPOS = { perfil: 'Perfil (barra)', hoja: 'Chapa (hoja)', unidad: 'Unidad', litro: 'Litro' };
const ROLES = { dueno: 'Dueño', presupuesta: 'Presupuesta', taller: 'Taller' };
const ESTADOS = { borrador: ['Borrador', 'nu'], enviado: ['Enviado', 'wa'], aceptado: ['Aceptado', 'ok'], perdido: ['No aceptado', 'er'] };
const can = p => yo && ({
  presupuestar: ['dueno', 'presupuesta'], lista: ['dueno'], margen: ['dueno'], usuarios: ['dueno'], ajustes: ['dueno'], precios: ['dueno', 'presupuesta']
}[p] || []).includes(yo.rol);
const mat = id => st.materiales.find(m => m.id === id);
const cli = id => st.clientes.find(c => c.id === id);

async function hashPin(pin, sal) {
  const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(sal + ':' + pin));
  return Array.from(new Uint8Array(b)).map(x => x.toString(16).padStart(2, '0')).join('');
}

/* ---------- plantillas de trabajos ---------- */
const RELLENOS = { barrotes: 'Barrotes verticales', lanza: 'Barrotes con punta de lanza', tablillas: 'Tablillas horizontales', chapa: 'Chapa lisa', perforada: 'Chapa perforada', mixto: 'Chapa abajo, barrotes arriba' };
const PLANT = {
  corredizo: { nombre: 'Portón corredizo', ic: '▭', def: { ancho: 3.5, alto: 1.8, relleno: 'barrotes', sep: 0.12, marco: 'c4040', barrote: 'c2020', tablilla: 't4020', travesano: 1, riel: 'ang112' } },
  batiente: { nombre: 'Portón batiente (2 hojas)', ic: '◫', def: { ancho: 3.0, alto: 1.8, relleno: 'barrotes', sep: 0.12, marco: 'c4040', barrote: 'c2020', tablilla: 't4020', travesano: 1, hojas: 2 } },
  reja: { nombre: 'Reja de ventana', ic: '▦', def: { ancho: 1.2, alto: 1.0, relleno: 'barrotes', sep: 0.11, marco: 'pl114', barrote: 'r12', tablilla: 'pl1', travesano: 0, cantidad: 1 } },
  baranda: { nombre: 'Baranda', ic: '┅', def: { largo: 6, alto: 0.9, postes: 1.5, sep: 0.11, pasamanos: 'cr112', poste: 'c4040', barrote: 'c2020', inferior: 'c3030' } },
  mesa: { nombre: 'Mesa (estructura)', ic: '╥', def: { largo: 1.8, ancho: 0.9, alto: 0.75, pata: 'c4040', marco: 'c4040', inferior: 'c3030', travesano: 1 } },
  estanteria: { nombre: 'Estantería', ic: '☰', def: { ancho: 0.9, alto: 1.8, prof: 0.35, estantes: 5, montante: 'ang1', estante: 'ang1' } },
  estufa: { nombre: 'Estufa a leña de chapa', ic: '♨', def: { ancho: 0.5, prof: 0.45, alto: 0.7, pata: 'c3030' } },
  brasero: { nombre: 'Fogonero / brasero', ic: '◒', def: { lado: 0.8, alto: 0.35, pata: 'c3030' } },
  pergola: { nombre: 'Pérgola', ic: '⊓', def: { largo: 4, ancho: 3, alto: 2.4, postes: 2, sep: 0.4, poste: 'c6040', viga: 'c6040', correa: 't4020' } },
  libre: { nombre: 'Trabajo libre (medir a mano)', ic: '✎', def: {} }
};
function generar(pl, p) {
  const pz = [], un = [], E = 0.04;
  const P = (m, largo, cant, desc) => { if (cant > 0 && largo > 0) pz.push({ id: uid(), mat: m, largo: +largo.toFixed(3), cant, desc }); };
  const U = (m, cant, desc) => { if (cant > 0) un.push({ id: uid(), mat: m, cant, desc }); };
  let chapaArea = 0;
  const panel = (W, H, lbl, veces) => {
    P(p.marco, W, 2 * veces, lbl + 'marco horizontal'); P(p.marco, H - 2 * E, 2 * veces, lbl + 'marco vertical');
    const r = p.relleno, iw = W - 2 * E, ih = H - 2 * E;
    if (p.travesano && !['chapa', 'perforada', 'mixto'].includes(r)) P(p.marco, iw, veces, lbl + 'travesaño');
    if (r === 'barrotes' || r === 'lanza') {
      const n = Math.floor(iw / p.sep);
      P(p.barrote, r === 'lanza' ? ih + 0.1 : ih, n * veces, lbl + 'barrotes');
      if (r === 'lanza') U('lanza', n * veces, lbl + 'puntas');
    } else if (r === 'tablillas') {
      P(p.tablilla, iw, Math.floor(ih / p.sep) * veces, lbl + 'tablillas');
    } else if (r === 'chapa' || r === 'perforada') {
      chapaArea += iw * ih * veces;
    } else if (r === 'mixto') {
      chapaArea += iw * ih / 2 * veces;
      P(p.marco, iw, veces, lbl + 'travesaño medio');
      P(p.barrote, ih / 2, Math.floor(iw / p.sep) * veces, lbl + 'barrotes de arriba');
    }
  };
  if (pl === 'corredizo') {
    panel(p.ancho, p.alto, '', 1);
    P(p.riel, p.ancho * 2, 1, 'riel inferior');
    U('rueda', 2, ''); U('guia', 1, ''); U('cerr', 1, '');
  } else if (pl === 'batiente') {
    const h = Math.max(1, Math.round(p.hojas || 2));
    panel(p.ancho / h, p.alto, 'hoja · ', h);
    U('bisa', 3 * h, ''); U('cerr', 1, ''); U('pasa', h > 1 ? 2 : 1, '');
  } else if (pl === 'reja') {
    const c = Math.max(1, Math.round(p.cantidad || 1));
    panel(p.ancho, p.alto, c > 1 ? 'reja · ' : '', c);
    U('grampa', 6 * c, '');
  } else if (pl === 'baranda') {
    const nt = Math.max(1, Math.ceil(p.largo / p.postes)), np = nt + 1;
    P(p.pasamanos, p.largo, 1, 'pasamanos'); P(p.inferior, p.largo, 1, 'caño inferior');
    P(p.poste, p.alto + 0.1, np, 'postes');
    P(p.barrote, p.alto - 0.12, Math.floor(p.largo / p.sep) - np, 'barrotes');
    U('grampa', np * 2, '');
  } else if (pl === 'mesa') {
    P(p.pata, p.alto - 0.03, 4, 'patas'); P(p.marco, p.largo, 2, 'marco largo'); P(p.marco, p.ancho - 2 * E, 2, 'marco corto');
    if (p.travesano) P(p.inferior, p.largo - 2 * E, 2, 'travesaño bajo');
    P('pl1', 0.1, 6, 'planchuelas para fijar la tapa'); U('regaton', 4, '');
  } else if (pl === 'estanteria') {
    const n = Math.max(1, Math.round(p.estantes || 1));
    P(p.montante, p.alto, 4, 'montantes'); P(p.estante, p.ancho, 2 * n, 'largueros de estante'); P(p.estante, p.prof, 2 * n, 'laterales de estante');
    U('regaton', 4, '');
  } else if (pl === 'estufa') {
    const area = 2 * (p.ancho * p.alto) + 2 * (p.prof * p.alto) + 2 * (p.ancho * p.prof);
    U('ch32', Math.ceil(area / (1.22 * 2.44) * 1.15), 'cuerpo de la estufa');
    P(p.pata, 0.15, 4, 'patas'); P('ang1', 2 * (p.ancho * 0.6 + p.alto * 0.5), 1, 'marco de la puerta');
    U('chim', 2, 'salida de humo'); U('refr', Math.ceil((p.ancho * p.prof + 2 * p.prof * p.alto * 0.5) / (0.23 * 0.115)), 'piso y laterales');
    U('bisa', 2, 'puerta'); U('manija', 1, ''); U('altatemp', 1, '');
  } else if (pl === 'brasero') {
    U('ch32', Math.ceil((p.lado * p.lado + 4 * p.lado * p.alto) / (1.22 * 2.44) * 1.15), 'cuerpo');
    P('ang1', 4 * p.lado, 1, 'borde superior'); P(p.pata, 0.2, 4, 'patas'); U('altatemp', 1, '');
  } else if (pl === 'pergola') {
    const pl2 = Math.max(1, Math.ceil(p.largo / p.postes)) + 1;
    P(p.poste, p.alto, pl2 * 2, 'postes'); P(p.viga, p.largo, 2, 'vigas'); P(p.correa, p.ancho + 0.2, Math.floor(p.largo / p.sep) + 1, 'correas');
    U('placa', pl2 * 2, '');
  }
  if (chapaArea > 0) U(p.relleno === 'perforada' ? 'chp' : 'chl', Math.ceil(chapaArea / (1.22 * 2.44) * 1.1), 'relleno');
  // terminación y consumibles estimados
  const metros = pz.reduce((a, x) => a + x.largo * x.cant, 0), piezas = pz.reduce((a, x) => a + x.cant, 0);
  const sup = metros * 0.1 + chapaArea * 2;
  const litros = Math.max(1, Math.ceil(sup * 2 / 10));
  const fuego = pl === 'estufa' || pl === 'brasero';
  if (metros > 0 && !fuego) { U('antiox', litros, 'estimado'); U('esmalte', litros, 'estimado'); }
  if (metros > 0) { U('electr', Math.max(1, Math.ceil(metros / 80)), ''); U('disco', Math.max(1, Math.ceil(piezas / 15)), ''); }
  const horas = Math.max(2, Math.ceil(piezas * 0.25 + metros * 0.05 + chapaArea * 0.5 + (pl === 'estufa' ? 8 : pl === 'brasero' ? 3 : 0)));
  // si un material de la plantilla no existe en la lista, se deja igual y se marca como faltante
  return { pz, un, horas };
}

/* ---------- cálculo de cortes y costos ---------- */
function precioDe(p, m) {
  const o = (p.precios || {})[m.id] || {};
  return { barra: o.barra ?? m.barra, metro: o.metro ?? m.metro, unidad: o.unidad ?? m.unidad, cambiado: !!(p.precios || {})[m.id] };
}
function calcular(p) {
  const kerf = (st.empresa.kerf || 0) / 1000, perf = {}, faltan = [];
  for (const x of p.piezas || []) {
    const m = mat(x.mat); if (!m) { faltan.push(x); continue; }
    if (m.tipo !== 'perfil') { faltan.push(x); continue; }
    (perf[m.id] = perf[m.id] || []).push(x);
  }
  const perfiles = [];
  for (const id in perf) {
    const m = mat(id), L = m.largo || 6, pr = precioDe(p, m);
    const piezas = [];
    for (const x of perf[id]) for (let i = 0; i < x.cant; i++) {
      let l = x.largo; const emp = l > L;
      while (l > L + 1e-9) { piezas.push({ l: L, desc: x.desc + ' (empalme)', entera: true }); l -= L; }
      if (l > 1e-6) piezas.push({ l, desc: x.desc + (emp ? ' (empalme)' : '') });
    }
    piezas.sort((a, b) => b.l - a.l);
    const bins = [];
    for (const z of piezas) {
      let b = z.entera ? null : bins.find(b => !b.llena && b.usado + kerf + z.l <= L + 1e-9);
      if (!b) { b = { piezas: [], usado: 0, llena: !!z.entera }; bins.push(b); } else b.usado += kerf;
      b.piezas.push(z); b.usado += z.l;
    }
    let costo = 0, costoBarras = 0, nBarras = 0, metros = 0, sobra = 0;
    for (const b of bins) {
      const porMetro = pr.metro > 0 ? b.usado * pr.metro : Infinity;
      costoBarras += pr.barra;
      const usaMetro = p.compra !== 'barras' && porMetro < pr.barra;
      b.compra = usaMetro ? 'metro' : 'barra';
      if (usaMetro) { costo += porMetro; metros += b.usado; } else { costo += pr.barra; nBarras++; sobra += L - b.usado; }
    }
    const total = piezas.reduce((a, z) => a + z.l, 0);
    perfiles.push({ m, pr, bins, costo: Math.round(costo), costoBarras: Math.round(costoBarras), nBarras, metros, sobra, total, nPiezas: piezas.length });
  }
  const unidades = [];
  for (const x of p.unidades || []) {
    const m = mat(x.mat); if (!m) { faltan.push(x); continue; }
    const pr = precioDe(p, m);
    unidades.push({ x, m, pr, costo: Math.round((m.tipo === 'perfil' ? pr.barra : pr.unidad) * x.cant) });
  }
  const mat$ = perfiles.reduce((a, r) => a + r.costo, 0) + unidades.reduce((a, r) => a + r.costo, 0);
  const soloBarras = perfiles.reduce((a, r) => a + r.costoBarras, 0) + unidades.reduce((a, r) => a + r.costo, 0);
  const margen = Math.round(mat$ * (p.margen ?? st.empresa.margen) / 100);
  const hierro$ = perfiles.reduce((a, r) => a + r.costo, 0) + unidades.filter(r => r.m.tipo === 'hoja' || r.m.tipo === 'perfil').reduce((a, r) => a + r.costo, 0);
  const moModo = p.moModo || st.empresa.moModo || 'horas', moFactor = p.moFactor ?? st.empresa.moFactor ?? 100;
  const mo = moModo === 'hierro' ? Math.round(hierro$ * moFactor / 100) : Math.round((p.horas || 0) * (p.valorHora ?? st.empresa.valorHora));
  const coloc = Math.round(p.colocacion || 0);
  const sub = mat$ + margen + mo + coloc;
  const iva = Math.round(sub * (p.iva ?? st.empresa.iva) / 100);
  return { perfiles, unidades, faltan, mat$, soloBarras, margen, mo, moModo, moFactor, hierro$, coloc, sub, iva, total: sub + iva };
}
function compraTexto(r) {
  const a = [];
  if (r.nBarras) a.push(r.nBarras + (r.nBarras === 1 ? ' barra' : ' barras'));
  if (r.metros > 0) a.push(fm2(r.metros) + ' m sueltos');
  return a.join(' + ') || '—';
}

/* ---------- dibujos de modelos ---------- */
function dibujo(rel, w = 220, h = 130) {
  const x0 = 14, y0 = 14, W = w - 28, H = h - 34; let o = `<rect x="${x0}" y="${y0}" width="${W}" height="${H}" fill="none" stroke="#2B3137" stroke-width="4"/>`;
  const L = (a, b, c, d, s = 2.5) => `<line x1="${a}" y1="${b}" x2="${c}" y2="${d}" stroke="#2B3137" stroke-width="${s}"/>`;
  if (rel === 'barrotes') for (let x = x0 + 10; x < x0 + W; x += 10) o += L(x, y0, x, y0 + H);
  if (rel === 'tablillas') for (let y = y0 + 4; y < y0 + H - 4; y += 11) o += `<rect x="${x0 + 3}" y="${y}" width="${W - 6}" height="7" fill="#4A535C"/>`;
  if (rel === 'chapa') o += `<rect x="${x0 + 4}" y="${y0 + 4}" width="${W - 8}" height="${H - 8}" fill="#6A747E"/>`;
  if (rel === 'perforada') { o += `<rect x="${x0 + 4}" y="${y0 + 4}" width="${W - 8}" height="${H - 8}" fill="#6A747E"/>`; for (let x = x0 + 10; x < x0 + W - 4; x += 8) for (let y = y0 + 10; y < y0 + H - 4; y += 8) o += `<circle cx="${x}" cy="${y}" r="1.6" fill="#D5DADF"/>`; }
  if (rel === 'lanza') { for (let x = x0 + 12; x < x0 + W; x += 14) o += L(x, y0 - 6, x, y0 + H) + `<path d="M${x - 4} ${y0 - 4}L${x} ${y0 - 12}L${x + 4} ${y0 - 4}Z" fill="#2B3137"/>`; o += L(x0, y0 + 18, x0 + W, y0 + 18, 3) + L(x0, y0 + H - 14, x0 + W, y0 + H - 14, 3); }
  if (rel === 'mixto') { o += `<rect x="${x0 + 4}" y="${y0 + H * .55}" width="${W - 8}" height="${H * .45 - 4}" fill="#6A747E"/>`; for (let x = x0 + 12; x < x0 + W; x += 12) o += L(x, y0, x, y0 + H * .55); }
  if (rel === 'baranda') { o = L(10, 30, w - 10, 30, 5) + L(10, h - 24, w - 10, h - 24, 3); for (let x = 16; x < w - 10; x += 9) o += L(x, 30, x, h - 24, 2); for (const x of [10, w / 2, w - 10]) o += L(x, 26, x, h - 10, 5); }
  const B = h - 8;
  if (rel === 'mesa') { o = `<rect x="22" y="${h * .28}" width="${w - 44}" height="9" fill="#9C7A54"/>` + L(30, h * .28 + 9, 30, B, 5) + L(w - 30, h * .28 + 9, w - 30, B, 5) + L(46, h * .28 + 9, 46, B - 6, 4) + L(w - 46, h * .28 + 9, w - 46, B - 6, 4) + L(30, B - 22, w - 30, B - 22, 3); }
  if (rel === 'estanteria') { o = L(w * .28, 8, w * .28, B, 4) + L(w * .72, 8, w * .72, B, 4); for (let i = 0; i < 5; i++) { const y = 14 + i * (B - 20) / 4; o += `<rect x="${w * .28}" y="${y - 3}" width="${w * .44}" height="6" fill="#9C7A54"/>`; } }
  if (rel === 'estufa') { const x = w / 2 - 34; o = `<rect x="${x}" y="${h * .3}" width="68" height="${B - h * .3 - 10}" rx="4" fill="#2B3137"/><rect x="${x + 12}" y="${h * .42}" width="44" height="34" rx="3" fill="#E8772E" opacity=".85"/><rect x="${w / 2 - 6}" y="6" width="12" height="${h * .3 - 6}" fill="#4A535C"/>` + L(x + 6, B - 10, x + 6, B, 4) + L(x + 62, B - 10, x + 62, B, 4); }
  if (rel === 'brasero') { o = `<path d="M${w / 2 - 52} ${h * .45}L${w / 2 + 52} ${h * .45}L${w / 2 + 40} ${B - 16}L${w / 2 - 40} ${B - 16}Z" fill="#2B3137"/><path d="M${w / 2 - 20} ${h * .45}Q${w / 2} ${h * .1} ${w / 2 + 20} ${h * .45}Z" fill="#E8772E"/>` + L(w / 2 - 34, B - 16, w / 2 - 40, B, 4) + L(w / 2 + 34, B - 16, w / 2 + 40, B, 4); }
  if (rel === 'pergola') { o = ''; for (const x of [24, w / 2, w - 24]) o += L(x, 26, x, B, 5); o += L(14, 26, w - 14, 26, 6); for (let x = 20; x < w - 14; x += 12) o += L(x, 16, x + 6, 30, 3); }
  o += `<line x1="4" y1="${h - 8}" x2="${w - 4}" y2="${h - 8}" stroke="#8A939C" stroke-width="2"/>`;
  return `<svg viewBox="0 0 ${w} ${h}">${o}</svg>`;
}
const MODELOS_CAT = ['Portones y rejas', 'Muebles', 'Estufas y fuego', 'Exterior'];
const MODELOS = [
  ['corredizo', 'barrotes', 'Portón corredizo de barrotes', 'Clásico, barato y fácil de pintar'],
  ['corredizo', 'tablillas', 'Portón corredizo de tablillas', 'Moderno, tapa la vista'],
  ['corredizo', 'chapa', 'Portón corredizo ciego', 'Chapa lisa con marco'],
  ['batiente', 'mixto', 'Portón batiente mixto', 'Chapa abajo, barrotes arriba'],
  ['batiente', 'lanza', 'Portón batiente con lanzas', 'Barrotes con punta de lanza'],
  ['batiente', 'perforada', 'Portón batiente perforado', 'Chapa perforada con marco'],
  ['reja', 'barrotes', 'Reja de ventana', 'Planchuela y redondo 12 mm'],
  ['reja', 'tablillas', 'Reja de tablillas', 'Planchuela horizontal'],
  ['baranda', 'baranda', 'Baranda con barrotes', 'Pasamanos redondo y postes'],
  ['mesa', 'mesa', 'Mesa industrial', 'Hierro y tapa de madera', 'Muebles'],
  ['estanteria', 'estanteria', 'Estantería industrial', 'Ángulo y tablas de madera', 'Muebles'],
  ['estufa', 'estufa', 'Estufa a leña de chapa', 'Chapa 3,2 mm y ladrillo refractario', 'Estufas y fuego'],
  ['brasero', 'brasero', 'Fogonero para el patio', 'Chapa gruesa y pintura alta temperatura', 'Estufas y fuego'],
  ['pergola', 'pergola', 'Pérgola de hierro', 'Postes, vigas y correas', 'Exterior'],
  ['baranda', 'baranda', 'Baranda de balcón', 'Pasamanos y barrotes', 'Exterior']
].map(m => m.length === 5 ? m : [...m, 'Portones y rejas']);
const IDEAS = [
  ['Portones de marco negro con madera', 'Marco de hierro negro mate con tablillas de madera o símil madera. Es de lo que más se ve este año.', 'corredizo', 'tablillas', 'portón marco hierro negro tablas madera'],
  ['Muebles industriales a medida', 'Mesas, estanterías y bancos de hierro con madera, en estilo minimalista o rústico.', 'mesa', null, 'muebles industriales hierro y madera'],
  ['Chapa perforada y corte láser', 'Portones, frentes y divisores con dibujos calados en la chapa.', 'batiente', 'perforada', 'portón chapa calada corte láser diseño'],
  ['Estufas y fogoneros de chapa', 'Salamandras, fogoneros y parrillas para el patio, con pintura de alta temperatura.', 'estufa', null, 'salamandra estufa a leña chapa herrería'],
  ['Pérgolas y cerramientos', 'Pérgolas de hierro para terrazas y estacionamientos, con techo de policarbonato o tablas.', 'pergola', null, 'pérgola de hierro moderna'],
  ['Barandas minimalistas', 'Barandas de planchuela fina o con cables, para escaleras y balcones.', 'baranda', null, 'baranda minimalista hierro planchuela']
];

/* ---------- interfaz ---------- */
const ACT = {}, IN = {};
let ruta = [], ui = { filtro: 'todos', q: '', editCli: null, nuevoUsu: false };
function ir(h) { if (location.hash === '#' + h) render(); else location.hash = h; }
window.addEventListener('hashchange', () => render());
document.addEventListener('click', e => {
  const g = e.target.closest('[data-go]'); if (g) { e.preventDefault(); ir(g.dataset.go); return; }
  const a = e.target.closest('[data-act]'); if (a && ACT[a.dataset.act]) { e.preventDefault(); ACT[a.dataset.act](a, e); }
});
document.addEventListener('change', e => { const i = e.target.closest('[data-in]'); if (i && IN[i.dataset.in]) IN[i.dataset.in](i, e); });
document.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches('input[data-enter]')) { e.preventDefault(); const a = ACT[e.target.dataset.enter]; if (a) a(e.target, e); } });

function menu() {
  const it = yo.rol === 'taller'
    ? [['inicio', '⌂', 'Inicio'], ['corte', '✂', 'Lista de corte']]
    : [['inicio', '⌂', 'Inicio'], ['presupuestos', '▤', 'Presupuestos'], ['nuevo', '＋', 'Nuevo presupuesto'], ['precios', '▦', 'Materiales y precios'], ['modelos', '✦', 'Modelos e ideas'], ['corte', '✂', 'Lista de corte'], ['clientes', '☺', 'Clientes']]
      .concat(can('usuarios') ? [['usuarios', '⚙', 'Usuarios y ajustes']] : []);
  const r = ruta[0] === 'p' ? 'presupuestos' : ruta[0];
  const sb = it.map(([h, i, t]) => `<a data-go="${h}" class="${r === h ? 'on' : ''}"><span>${i}</span>${t}</a>`).join('');
  const bnIt = yo.rol === 'taller' ? it.concat([['mas', '≡', 'Más']]) : [it[0], it[1], it[2], it[3], ['mas', '≡', 'Más']];
  const bn = bnIt.map(([h, i, t]) => `<a data-go="${h}" class="${h === 'nuevo' ? 'fab ' : ''}${r === h || (h === 'mas' && ['modelos', 'corte', 'clientes', 'usuarios', 'mas'].includes(r)) ? 'on' : ''}"><b>${i}</b>${t.replace(' presupuesto', '').replace('Materiales y precios', 'Precios').replace('Presupuestos', 'Lista')}</a>`).join('');
  const tit = { inicio: 'Inicio', presupuestos: 'Presupuestos', p: 'Presupuesto', precios: 'Materiales y precios', modelos: 'Modelos e ideas', corte: 'Lista de corte', clientes: 'Clientes', usuarios: 'Usuarios y ajustes', mas: 'Más' }[ruta[0]] || 'Presupuestos Herrería';
  const tb = `<div class="tb noprint"><div class="lgi">H</div><b>${tit}</b><div class="av" data-go="mas">${esc((yo.nombre || '?').slice(0, 1).toUpperCase())}</div></div>`;
  return { tb, sb: `<div class="sb"><div class="lg"><div class="lgi">H</div><div><b>Presupuestos Herrería</b><span>versión ${VERSION}</span></div></div>${sb}
<div class="us"><b>${esc(yo.nombre)}</b>${ROLES[yo.rol]}<div style="margin-top:8px"><a data-act="salir" style="padding:4px 0;color:#9AA2AA">Cambiar de usuario</a></div></div></div>`, bn: `<div class="bn">${bn}</div>` };
}
function render() {
  ruta = (location.hash.slice(1) || 'inicio').split('/');
  const root = $('#root');
  if (!st.usuarios.length) { root.innerHTML = vPrimerUso(); return; }
  if (!yo) { root.innerHTML = vLogin(); return; }
  if (ruta[0] === 'print') { root.innerHTML = vImprimir(ruta[1]); return; }
  if (yo.rol === 'taller' && !['inicio', 'corte', 'mas'].includes(ruta[0])) ruta = ['corte'];
  const v = VISTAS[ruta[0]] || VISTAS.inicio;
  const m = menu();
  const html = v();
  root.innerHTML = `${m.tb}<div class="app">${m.sb}<div class="mn">
${html}</div></div>${m.bn}`;
  if (ruta[0] === 'p' && ruta[2] === 'plano') initPlano();
  window.scrollTo(0, 0);
}

/* ----- primer uso y entrada ----- */
function vPrimerUso() {
  return `<div class="login"><div class="box"><div class="lgi" style="width:48px;height:48px;font-size:22px;margin-bottom:14px">H</div>
<div style="font-size:20px;font-weight:700">Bienvenido</div><div class="mut sm" style="color:#9AA2AA;margin:4px 0 12px">Creá la clave del administrador. Queda guardada solo en este teléfono.</div>
<label class="f">Usuario administrador</label><input type="text" id="pu-nombre" value="admin" autocomplete="username">
<label class="f">Correo</label><input type="email" id="pu-email" autocomplete="email">
<label class="f">Clave nueva (4 a 8 números)</label><input type="password" inputmode="numeric" id="pu-pin" autocomplete="new-password">
<label class="f">Repetí la clave</label><input type="password" inputmode="numeric" id="pu-pin2" autocomplete="new-password">
<label class="f">Nombre de la herrería (sale en el presupuesto)</label><input type="text" id="pu-emp">
<label style="display:flex;gap:8px;align-items:center;margin:12px 0;font-size:13px"><input type="checkbox" id="pu-ej" checked style="width:auto"> Cargar precios de ejemplo para probar</label>
<button class="bt pr" style="width:100%" data-act="primerUso">Empezar</button>
</div></div>`;
}
ACT.primerUso = async () => {
  const n = $('#pu-nombre').value.trim(), e = $('#pu-email').value.trim(), pin = $('#pu-pin').value.trim();
  if (!n) return toast('Falta el nombre'); if (!/^\d{4,8}$/.test(pin)) return toast('La clave tiene que ser de 4 a 8 números');
  if (pin !== $('#pu-pin2').value.trim()) return toast('Las dos claves no coinciden');
  const sal = uid(); st.usuarios.push({ id: uid(), nombre: n, email: e, rol: 'dueno', sal, pin: await hashPin(pin, sal), alta: hoy() });
  st.empresa.nombre = $('#pu-emp').value.trim() || n;
  if ($('#pu-ej').checked) st.materiales = materialesEjemplo();
  save(); yo = st.usuarios[0]; sessionStorage.setItem('herreria-yo', yo.id); ir('inicio');
};
function vLogin() {
  return `<div class="login"><div class="box"><div class="lgi" style="width:48px;height:48px;font-size:22px;margin-bottom:14px">H</div>
<div style="font-size:20px;font-weight:700;margin-bottom:10px">Entrar</div>
<label class="f">Usuario</label><select id="lg-u">${st.usuarios.map(u => `<option value="${u.id}">${esc(u.nombre)} · ${ROLES[u.rol]}</option>`).join('')}</select>
<label class="f">Clave</label><input type="password" inputmode="numeric" id="lg-pin" data-enter="entrar" autocomplete="current-password">
<button class="bt pr" style="width:100%;margin-top:16px" data-act="entrar">Entrar</button>
<div class="sm" style="color:#9AA2AA;margin-top:12px">Si te olvidaste la clave, el dueño la puede cambiar desde Usuarios.</div></div></div>`;
}
ACT.entrar = async () => {
  const u = st.usuarios.find(x => x.id === $('#lg-u').value);
  if (!u || await hashPin($('#lg-pin').value.trim(), u.sal) !== u.pin) return toast('La clave no coincide');
  yo = u; sessionStorage.setItem('herreria-yo', u.id); render();
};
ACT.salir = () => { yo = null; sessionStorage.removeItem('herreria-yo'); render(); };

/* ----- inicio ----- */
function vInicio() {
  if (yo.rol === 'taller') return vCorte();
  const mes = hoy().slice(0, 7), ps = st.presupuestos;
  const delMes = ps.filter(p => (p.fecha || '').startsWith(mes));
  const env = ps.filter(p => ['enviado', 'aceptado', 'perdido'].includes(p.estado));
  const acept = ps.filter(p => p.estado === 'aceptado');
  const esperando = ps.filter(p => p.estado === 'enviado'), viejos = esperando.filter(p => dias(p.enviado || p.fecha) > 7);
  const pv = st.materiales.filter(m => dias(m.act) > 30);
  const kp = [['Presupuestos este mes', delMes.length, '$ ' + fmt(delMes.reduce((a, p) => a + calcular(p).total, 0)) + ' en total', 'mut'],
    ['Aceptados', acept.length, env.length ? Math.round(acept.length / env.length * 100) + ' % de los enviados' : 'Todavía ninguno enviado', 'ok'],
    ['Esperando respuesta', esperando.length, viejos.length ? viejos.length + ' con más de 7 días' : 'Ninguno atrasado', viejos.length ? 'wa' : 'mut'],
    ['Precios con más de 30 días', pv.length, pv.length ? 'Conviene actualizarlos' : 'Lista al día', pv.length ? 'er' : 'ok']];
  const col = { mut: '#6A747E', ok: '#1D7A3A', wa: '#8A5A00', er: '#B02A1B' };
  const hora = new Date().getHours(), saludo = hora < 12 ? 'Buen día' : hora < 20 ? 'Buenas tardes' : 'Buenas noches';
  return `<div class="hd solod"><div><h1>Inicio</h1><p>${esc(st.empresa.nombre)}</p></div>${can('presupuestar') ? '<a class="bt pr" data-go="nuevo">＋ Nuevo presupuesto</a>' : ''}</div>
<div class="hero solom"><div class="hi">${saludo}, ${esc(yo.nombre)}</div><div class="nm">${esc(st.empresa.nombre || 'Presupuestos Herrería')}</div>${can('presupuestar') ? '<a class="bt pr" data-go="nuevo">＋ Nuevo presupuesto</a>' : ''}</div>
<div class="g g4 kp" style="margin-bottom:14px">${kp.map(([a, b, c, k]) => `<div class="kpi"><div class="l">${a}</div><div class="v">${b}</div><div class="s" style="color:${col[k]}">${c}</div></div>`).join('')}</div>
${!st.materiales.length ? `<div class="note">Todavía no hay materiales en la lista de precios. <a data-go="precios" href="#">Cargalos acá</a>, a mano o desde un Excel.</div>` : ''}
<div class="sec solom">Recientes</div><div class="cd solod"><h3>Presupuestos recientes</h3>${tablaPres(ps.slice().sort((a, b) => b.num - a.num).slice(0, 8))}</div>
<div class="solom">${listaPres(ps.slice().sort((a, b) => b.num - a.num).slice(0, 8))}</div>`;
}
function tablaPres(lista) {
  if (!lista.length) return '<div class="mut">Todavía no hay presupuestos.</div>';
  return `<div class="tw"><table><tr><th>N.º</th><th>Cliente</th><th class="hidem">Trabajo</th><th class="n">Total $</th><th>Estado</th></tr>${lista.map(p => {
    const c = cli(p.cliente), e = ESTADOS[p.estado] || ESTADOS.borrador;
    return `<tr data-go="p/${p.id}/datos" style="cursor:pointer"><td>${String(p.num).padStart(4, '0')}</td><td>${esc(c ? c.nombre : '—')}<div class="mut sm">${fecha(p.fecha)}</div></td><td class="hidem">${esc(titulo(p))}</td><td class="n"><b>${fmt(calcular(p).total)}</b></td><td><span class="pl ${e[1]}">${e[0]}${p.estado === 'enviado' ? ' hace ' + dias(p.enviado || p.fecha) + ' d' : ''}</span></td></tr>`;
  }).join('')}</table></div>`;
}
const ICONO = Object.fromEntries(Object.entries(PLANT).map(([k, v]) => [k, v.ic]));
const dibDe = p => ['baranda', 'mesa', 'estanteria', 'estufa', 'brasero', 'pergola'].includes(p.plantilla) ? p.plantilla : (p.params?.relleno || 'barrotes');
function listaPres(lista) {
  if (!lista.length) return '<div class="cd mut">Todavía no hay presupuestos. Tocá ＋ para armar el primero.</div>';
  return `<div class="lst">${lista.map(p => {
    const c = cli(p.cliente), e = ESTADOS[p.estado] || ESTADOS.borrador;
    return `<a class="it" data-go="p/${p.id}/datos"><div class="ic">${ICONO[p.plantilla] || '▭'}</div><div class="tx"><b>${esc(c ? c.nombre : 'Sin cliente')}</b><span>N.º ${String(p.num).padStart(4, '0')} · ${esc(titulo(p))}</span></div>
<div class="mo"><b>$ ${fmt(calcular(p).total)}</b><span class="pl ${e[1]}" style="margin-top:4px">${e[0]}</span></div></a>`;
  }).join('')}</div>`;
}
function titulo(p) {
  const t = PLANT[p.plantilla], q = p.params || {};
  if (!t) return p.titulo || 'Trabajo';
  if (p.titulo) return p.titulo;
  if (p.plantilla === 'baranda') return `Baranda ${fm2(q.largo)} m`;
  if (p.plantilla === 'libre') return 'Trabajo a medida';
  if (p.plantilla === 'mesa') return `Mesa ${fm2(q.largo)} × ${fm2(q.ancho)} m`;
  if (p.plantilla === 'estanteria') return `Estantería ${fm2(q.ancho)} × ${fm2(q.alto)} m`;
  if (p.plantilla === 'estufa') return `Estufa a leña ${fm2(q.ancho)} × ${fm2(q.alto)} m`;
  if (p.plantilla === 'brasero') return `Fogonero ${fm2(q.lado)} m`;
  if (p.plantilla === 'pergola') return `Pérgola ${fm2(q.largo)} × ${fm2(q.ancho)} m`;
  return `${t.nombre.replace(' (2 hojas)', '')} ${fm2(q.ancho)} × ${fm2(q.alto)} m`;
}

/* ----- lista de presupuestos ----- */
function vPresupuestos() {
  const f = ui.filtro, q = ui.q.toLowerCase();
  const l = st.presupuestos.filter(p => (f === 'todos' || p.estado === f) && (!q || (cli(p.cliente)?.nombre || '').toLowerCase().includes(q) || titulo(p).toLowerCase().includes(q) || String(p.num).includes(q))).sort((a, b) => b.num - a.num);
  return `<div class="hd"><div><h1>Presupuestos</h1><p>${st.presupuestos.length} en total</p></div>${can('presupuestar') ? '<a class="bt pr" data-go="nuevo">＋ Nuevo</a>' : ''}</div>
<input type="text" placeholder="Buscar por cliente, trabajo o número" value="${esc(ui.q)}" data-in="buscar" style="max-width:420px;margin-bottom:10px">
<div class="tabs">${[['todos', 'Todos'], ...Object.entries(ESTADOS).map(([k, v]) => [k, v[0]])].map(([k, t]) => `<a data-act="filtro" data-v="${k}" class="${f === k ? 'on' : ''}">${t}</a>`).join('')}</div>
<div class="cd solod">${tablaPres(l)}</div><div class="solom">${listaPres(l)}</div>`;
}
IN.buscar = el => { ui.q = el.value; render(); };
ACT.filtro = el => { ui.filtro = el.dataset.v; render(); };

/* ----- nuevo presupuesto ----- */
function nuevoPres(pl = 'corredizo', rel) {
  st.seq = Math.max(st.seq, ...st.presupuestos.map(p => p.num), 0) + 1;
  const params = JSON.parse(JSON.stringify(PLANT[pl].def));
  if (rel && params.relleno !== undefined) params.relleno = rel;
  const p = { id: uid(), num: st.seq, fecha: hoy(), autor: yo.id, moModo: st.empresa.moModo || 'horas', cliente: '', obra: '', plantilla: pl, params, piezas: [], unidades: [], precios: {}, compra: 'barato', horas: 0, colocacion: 0, estado: 'borrador', mostrarDetalle: false, notas: '' };
  aplicarPlantilla(p);
  st.presupuestos.push(p); save(); return p;
}
function aplicarPlantilla(p) {
  if (p.plantilla === 'libre') return;
  const g = generar(p.plantilla, p.params);
  const manual = (p.piezas || []).filter(x => x.origen === 'plano' || x.origen === 'mano');
  const umanual = (p.unidades || []).filter(x => x.origen === 'mano');
  p.piezas = g.pz.concat(manual); p.unidades = g.un.concat(umanual); p.horas = g.horas;
}
function vNuevo() { if (!can('presupuestar')) return '<div class="cd">Tu usuario no arma presupuestos.</div>'; const p = nuevoPres(); setTimeout(() => location.replace('#p/' + p.id + '/datos'), 0); return ''; }

/* ----- editor ----- */
function vEditor() {
  const p = st.presupuestos.find(x => x.id === ruta[1]);
  if (!p) return '<div class="cd">No encontré ese presupuesto.</div>';
  const tab = ruta[2] || 'datos', ed = can('presupuestar');
  const tabs = [['datos', '1. Trabajo'], ['plano', '2. Plano y medidas'], ['materiales', '3. Materiales'], ['presupuesto', '4. Presupuesto'], ['cortes', 'Lista de corte']];
  const e = ESTADOS[p.estado] || ESTADOS.borrador;
  const sig = { datos: ['plano', 'Medidas →'], plano: ['materiales', 'Materiales →'], materiales: ['presupuesto', 'Presupuesto →'], presupuesto: ['print', 'PDF'], cortes: ['presupuesto', 'Presupuesto'] }[tab] || ['materiales', 'Materiales →'];
  const totbar = `<div class="totbar noprint"><div><div class="l">Total con IVA</div><div class="v">$ ${fmt(calcular(p).total)}</div></div><a class="bt pr" data-go="${sig[0] === 'print' ? 'print/' + p.id : 'p/' + p.id + '/' + sig[0]}">${sig[1]}</a></div>`;
  const head = `<div class="hd edh"><div><h1>N.º ${String(p.num).padStart(4, '0')} · ${esc(titulo(p))}</h1><p>${esc(cli(p.cliente)?.nombre || 'Sin cliente')} · ${fecha(p.fecha)} · <span class="pl ${e[1]}">${e[0]}</span></p></div>
<div class="row"><span class="tot">$ ${fmt(calcular(p).total)}</span></div></div>
<div class="tabs">${tabs.map(([k, t]) => `<a data-go="p/${p.id}/${k}" class="${tab === k ? 'on' : ''}">${t}</a>`).join('')}</div>`;
  const body = { datos: edDatos, plano: edPlano, materiales: edMateriales, presupuesto: edPresupuesto, cortes: edCortes }[tab] || edDatos;
  return head + (ed || tab === 'cortes' ? '' : '<div class="note">Tu usuario puede ver este presupuesto pero no cambiarlo.</div>') + body(p) + (can('presupuestar') ? totbar : '');
}
const cur = () => st.presupuestos.find(x => x.id === ruta[1]);
function selMat(val, tipos, attrs) {
  const l = st.materiales.filter(m => !tipos || tipos.includes(m.tipo));
  const falta = val && !mat(val) ? `<option value="${esc(val)}" selected>(falta en la lista)</option>` : '';
  return `<select ${attrs}>${falta}${l.map(m => `<option value="${m.id}" ${m.id === val ? 'selected' : ''}>${esc(m.nombre)}</option>`).join('')}</select>`;
}
function edDatos(p) {
  const q = p.params || {}, pl = p.plantilla;
  const campo = (k, t, tipo = 'n') => {
    if (q[k] === undefined) return '';
    if (tipo === 'n') return `<div><label class="f">${t}</label><input type="text" inputmode="decimal" value="${String(q[k]).replace('.', ',')}" data-in="param" data-k="${k}"></div>`;
    if (tipo === 'perfil') return `<div><label class="f">${t}</label>${selMat(q[k], ['perfil'], `data-in="param" data-k="${k}" data-t="s"`)}</div>`;
    if (tipo === 'rel') return `<div><label class="f">${t}</label><select data-in="param" data-k="${k}" data-t="s">${Object.entries(RELLENOS).map(([a, b]) => `<option value="${a}" ${q[k] === a ? 'selected' : ''}>${b}</option>`).join('')}</select></div>`;
    if (tipo === 'sn') return `<div><label class="f">${t}</label><select data-in="param" data-k="${k}" data-t="s"><option value="1" ${q[k] ? 'selected' : ''}>Sí</option><option value="0" ${!q[k] ? 'selected' : ''}>No</option></select></div>`;
  };
  const rel = q.relleno;
  const campos = [campo('ancho', 'Ancho total (m)'), campo('largo', 'Largo (m)'), campo('alto', 'Alto (m)'), campo('hojas', 'Cantidad de hojas'), campo('cantidad', 'Cantidad de rejas iguales'), campo('relleno', 'Relleno', 'rel'),
    campo('sep', pl === 'pergola' ? 'Separación entre correas (m)' : pl === 'baranda' ? 'Separación entre barrotes (m)' : (rel === 'tablillas' ? 'Separación entre tablillas (m)' : 'Separación entre barrotes (m)')),
    campo('postes', 'Distancia entre postes (m)'), campo('marco', 'Perfil del marco', 'perfil'),
    ['barrotes', 'lanza', 'mixto', undefined].includes(rel) ? campo('barrote', 'Perfil de barrotes', 'perfil') : '', rel === 'tablillas' ? campo('tablilla', 'Perfil de tablillas', 'perfil') : '',
    campo('travesano', pl === 'mesa' ? 'Travesaño bajo' : 'Travesaño en el medio', 'sn'), campo('riel', 'Perfil del riel', 'perfil'), campo('pasamanos', 'Pasamanos', 'perfil'), campo('poste', 'Postes', 'perfil'), campo('inferior', pl === 'mesa' ? 'Travesaño bajo' : 'Caño inferior', 'perfil'),
    campo('prof', 'Profundidad (m)'), campo('lado', 'Lado (m)'), campo('estantes', 'Cantidad de estantes'), campo('pata', 'Perfil de patas', 'perfil'),
    campo('montante', 'Montantes', 'perfil'), campo('estante', 'Perfil de estantes', 'perfil'), campo('viga', 'Vigas', 'perfil'), campo('correa', 'Correas', 'perfil')].join('');
  return `<div class="g side"><div>
<div class="cd"><h3>Cliente y obra</h3><div class="g g2"><div><label class="f">Cliente</label><select data-in="pcli"><option value="">— Elegir —</option>${st.clientes.map(c => `<option value="${c.id}" ${c.id === p.cliente ? 'selected' : ''}>${esc(c.nombre)}</option>`).join('')}<option value="__nuevo">＋ Cliente nuevo…</option></select></div>
<div><label class="f">Obra o dirección</label><input type="text" value="${esc(p.obra)}" data-in="pcampo" data-k="obra"></div></div>
<label class="f">Título del trabajo (si lo dejás vacío se arma solo)</label><input type="text" value="${esc(p.titulo || '')}" placeholder="${esc(titulo({ ...p, titulo: '' }))}" data-in="pcampo" data-k="titulo"></div>
<div class="cd"><h3>¿Qué trabajo es?</h3><div class="pick">${Object.entries(PLANT).map(([k, t]) => `<button data-act="plantilla" data-v="${k}" class="${pl === k ? 'on' : ''}"><span style="margin-right:6px">${t.ic}</span>${t.nombre}</button>`).join('')}</div></div>
${pl !== 'libre' ? `<div class="cd"><h3>Medidas y perfiles</h3><div class="g g3">${campos}</div>
<div class="row" style="margin-top:14px"><span class="mut sm sp">Al cambiar una medida se recalculan las piezas. Lo que midas a mano en el plano se mantiene.</span><a class="bt dk" data-go="p/${p.id}/materiales">Ver materiales →</a></div></div>`
      : `<div class="cd"><h3>Trabajo libre</h3><div class="mut">Agregá las piezas midiendo sobre el plano o a mano en la pestaña Materiales.</div><div class="row" style="margin-top:12px"><a class="bt dk" data-go="p/${p.id}/plano">Medir en el plano →</a><a class="bt" data-go="p/${p.id}/materiales">Cargar piezas a mano</a></div></div>`}
</div><div><div class="cd modelo"><h3>Así queda</h3>${dibujo(dibDe(p), 280, 160)}<div class="mut sm" style="margin-top:8px">Dibujo de referencia, sale en el PDF del cliente.</div></div>
<div class="cd"><h3>Notas</h3><textarea rows="4" data-in="pcampo" data-k="notas" placeholder="Color, detalles, plazos…">${esc(p.notas)}</textarea></div></div></div>`;
}
IN.param = el => {
  const p = cur(); const k = el.dataset.k;
  p.params[k] = el.dataset.t === 's' ? (k === 'travesano' ? +el.value : el.value) : numd(el.value);
  if (k === 'relleno' && el.value === 'tablillas' && p.params.sep >= 0.1) p.params.sep = 0.06;
  if (k === 'relleno' && ['barrotes', 'lanza', 'mixto'].includes(el.value) && p.params.sep < 0.1) p.params.sep = 0.12;
  aplicarPlantilla(p); save(); render();
};
IN.pcampo = el => { const p = cur(); p[el.dataset.k] = el.value; save(); if (el.dataset.k === 'titulo') render(); };
IN.pcli = el => {
  const p = cur();
  if (el.value === '__nuevo') { const n = prompt('Nombre del cliente'); if (n && n.trim()) { const c = { id: uid(), nombre: n.trim(), tel: '', dir: '' }; st.clientes.push(c); p.cliente = c.id; } }
  else p.cliente = el.value;
  save(); render();
};
ACT.plantilla = el => {
  const p = cur(); const k = el.dataset.v; if (p.plantilla === k) return;
  p.plantilla = k; p.params = JSON.parse(JSON.stringify(PLANT[k].def));
  if (k === 'libre') { p.piezas = (p.piezas || []).filter(x => x.origen); p.unidades = (p.unidades || []).filter(x => x.origen); }
  else aplicarPlantilla(p);
  save(); render();
};

/* ----- plano: medir a mano ----- */
let pl = { img: null, esc: null, pts: [], modo: 'escala', zoom: 1, pend: null };
function edPlano(p) {
  const tr = (p.piezas || []).filter(x => x.origen === 'plano');
  return `<div class="g side"><div><div class="cd">
<div class="row" style="margin-bottom:10px"><label class="bt pr" style="cursor:pointer">📷 Sacar foto<input type="file" accept="image/*" capture="environment" data-in="subirPlano" hidden></label>
<label class="bt" style="cursor:pointer">🖼 Elegir imagen<input type="file" accept="image/*" data-in="subirPlano" hidden></label>
<span class="sp"></span>${p.plano ? '<a class="bt rd sm" data-act="borrarPlano">Quitar plano</a>' : ''}</div>
<div id="cvwrap" class="cv">${p.plano ? '<canvas id="cv"></canvas>' : '<div style="padding:60px 20px;text-align:center" class="mut">Sacá una foto del plano o elegí una imagen.<br><span class="sm">Si el plano es un PDF, sacale una captura de pantalla y elegila acá.</span></div>'}</div>
${p.plano ? `<div class="row" style="margin-top:10px"><a class="bt ${pl.modo === 'escala' ? 'dk' : ''}" data-act="modo" data-v="escala">1. Marcar escala</a><a class="bt ${pl.modo === 'tramo' ? 'dk' : ''}" data-act="modo" data-v="tramo">2. Medir tramo</a><span class="sp"></span><a class="bt sm" data-act="zoom" data-v="-1">−</a><a class="bt sm" data-act="zoom" data-v="1">＋</a></div>
<div id="plaviso" class="note" style="margin-top:10px">${avisoPlano(p)}</div>` : ''}
</div></div><div>
<div class="cd" id="pendiente">${panelPend(p)}</div>
<div class="cd"><h3>Tramos medidos en el plano</h3>${tr.length ? `<table>${tr.map(x => `<tr><td>${esc(x.desc || 'Tramo')}<div class="mut sm">${esc(mat(x.mat)?.nombre || '(falta)')}</div></td><td class="n">${fm2(x.largo)} m × ${x.cant}</td><td><a class="bt sm rd" data-act="quitarTramo" data-v="${x.id}">✕</a></td></tr>`).join('')}</table>` : '<div class="mut sm">Todavía no mediste tramos.</div>'}
<div class="mut sm" style="margin-top:8px">Los tramos se suman a las piezas de la plantilla en Materiales.</div></div>
<div class="note"><b>Qué tan confiable es:</b> tanto como lo que marques. Usá la medida conocida más larga para la escala. Si la foto está muy torcida, conviene sacarla de frente.</div></div></div>`;
}
function avisoPlano(p) {
  if (!p.plano.escala) return 'Tocá los dos extremos de una medida que conozcas (por ejemplo el ancho total) y después escribí cuánto mide.';
  if (pl.modo === 'escala') return `Escala marcada: ${fm2(p.plano.escala.m)} m. Podés marcarla otra vez o pasar a medir tramos.`;
  return 'Tocá el principio y el final de cada pieza. Después elegí el perfil y cuántas veces se repite.';
}
function panelPend(p) {
  if (!p.plano) return '<h3>Cómo se usa</h3><div class="sm" style="line-height:1.6">1. Cargá la foto del plano.<br>2. Marcá una medida conocida para dar la escala.<br>3. Tocá cada tramo y elegí el perfil.</div>';
  if (pl.pts.length === 2 && pl.modo === 'escala') return `<h3>¿Cuánto mide esa línea?</h3><label class="f">Metros</label><input type="text" inputmode="decimal" id="escm" data-enter="usarEscala" placeholder="3,50"><div class="row" style="margin-top:10px"><a class="bt pr" data-act="usarEscala">Usar escala</a><a class="bt" data-act="cancelarPts">Cancelar</a></div>`;
  if (pl.pts.length === 2 && pl.modo === 'tramo' && p.plano.escala) {
    const L = largoPts(p);
    return `<h3>Tramo de ${fm2(L)} m</h3><label class="f">Perfil</label>${selMat(pl.ultMat || p.params?.marco || 'c4040', ['perfil'], 'id="trmat"')}
<div class="g g2" style="gap:8px"><div><label class="f">Largo (m)</label><input type="text" inputmode="decimal" id="trl" value="${fm2(L)}"></div><div><label class="f">Se repite</label><input type="number" id="trc" value="1" min="1"></div></div>
<label class="f">Descripción</label><input type="text" id="trd" placeholder="marco, barrote, travesaño…" data-enter="agregarTramo">
<div class="row" style="margin-top:10px"><a class="bt pr" data-act="agregarTramo">Agregar tramo</a><a class="bt" data-act="cancelarPts">Cancelar</a></div>`;
  }
  return `<h3>${pl.modo === 'escala' ? 'Marcá la escala' : 'Medí un tramo'}</h3><div class="mut sm">${avisoPlano(p)}</div>`;
}
const largoPts = p => { const [a, b] = pl.pts, e = p.plano.escala; return Math.hypot(a.x - b.x, a.y - b.y) * e.m / e.px; };
IN.subirPlano = async el => {
  const f = el.files[0]; if (!f) return; const p = cur();
  const img = await cargarImg(URL.createObjectURL(f));
  const s = Math.min(1, 1800 / Math.max(img.width, img.height)), c = document.createElement('canvas');
  c.width = Math.round(img.width * s); c.height = Math.round(img.height * s); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
  const data = c.toDataURL('image/jpeg', 0.78);
  await DB.set('plano:' + p.id, data);
  p.plano = { w: c.width, h: c.height, escala: null, lineas: [] };
  pl = { img: null, pts: [], modo: 'escala', zoom: 1 };
  p.piezas = (p.piezas || []).filter(x => x.origen !== 'plano');
  save(); render();
};
const cargarImg = src => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; });
ACT.borrarPlano = async () => { if (!confirm('¿Quitar el plano y los tramos medidos?')) return; const p = cur(); await DB.del('plano:' + p.id); p.plano = null; p.piezas = p.piezas.filter(x => x.origen !== 'plano'); save(); render(); };
ACT.modo = el => { pl.modo = el.dataset.v; pl.pts = []; refreshPlano(); };
ACT.zoom = el => { pl.zoom = Math.min(4, Math.max(1, pl.zoom + (+el.dataset.v) * 0.5)); initPlano(); };
ACT.cancelarPts = () => { pl.pts = []; refreshPlano(); };
ACT.usarEscala = () => {
  const m = numd($('#escm').value); if (!(m > 0)) return toast('Escribí la medida en metros');
  const p = cur(), [a, b] = pl.pts; p.plano.escala = { px: Math.hypot(a.x - b.x, a.y - b.y), m, a, b };
  pl.pts = []; pl.modo = 'tramo'; save(); render();
};
ACT.agregarTramo = () => {
  const p = cur(), L = numd($('#trl').value), c = Math.max(1, Math.round(num($('#trc').value) || 1)), m = $('#trmat').value;
  if (!(L > 0)) return toast('Falta el largo');
  const id = uid(); pl.ultMat = m;
  p.piezas.push({ id, mat: m, largo: +L.toFixed(3), cant: c, desc: $('#trd').value.trim() || 'Tramo del plano', origen: 'plano' });
  p.plano.lineas.push({ id, a: pl.pts[0], b: pl.pts[1] });
  pl.pts = []; save(); render();
};
ACT.quitarTramo = el => { const p = cur(); p.piezas = p.piezas.filter(x => x.id !== el.dataset.v); if (p.plano) p.plano.lineas = p.plano.lineas.filter(x => x.id !== el.dataset.v); save(); render(); };
async function initPlano() {
  const p = cur(); if (!p || !p.plano) return;
  if (!pl.img || pl.imgId !== p.id) { const d = await DB.get('plano:' + p.id); if (!d) return; pl.img = await cargarImg(d); pl.imgId = p.id; }
  const cv = $('#cv'); if (!cv) return;
  const wrap = $('#cvwrap'); wrap.style.overflow = pl.zoom > 1 ? 'auto' : 'hidden';
  cv.width = p.plano.w; cv.height = p.plano.h; cv.style.width = (pl.zoom * 100) + '%';
  dibujarPlano();
  cv.onpointerdown = ev => {
    const r = cv.getBoundingClientRect(), x = (ev.clientX - r.left) * cv.width / r.width, y = (ev.clientY - r.top) * cv.height / r.height;
    if (pl.modo === 'tramo' && !p.plano.escala) { toast('Primero marcá la escala'); return; }
    if (pl.pts.length >= 2) pl.pts = [];
    pl.pts.push({ x, y }); refreshPlano();
  };
}
function refreshPlano() {
  const p = cur(); dibujarPlano();
  const pe = $('#pendiente'); if (pe) pe.innerHTML = panelPend(p);
  const av = $('#plaviso'); if (av) av.innerHTML = avisoPlano(p);
  document.querySelectorAll('[data-act=modo]').forEach(b => b.classList.toggle('dk', b.dataset.v === pl.modo));
  const i = $('#trd') || $('#escm'); if (i && pl.pts.length === 2) i.focus({ preventScroll: true });
}
function dibujarPlano() {
  const p = cur(), cv = $('#cv'); if (!cv || !pl.img) return;
  const g = cv.getContext('2d'), k = Math.max(cv.width, cv.height) / 900;
  g.drawImage(pl.img, 0, 0, cv.width, cv.height);
  const linea = (a, b, col, w, txt) => {
    g.strokeStyle = col; g.lineWidth = w * k; g.lineCap = 'round'; g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke();
    for (const q of [a, b]) { g.beginPath(); g.arc(q.x, q.y, 6 * k, 0, 7); g.fillStyle = '#fff'; g.fill(); g.lineWidth = 3 * k; g.stroke(); }
    if (txt) { g.font = `bold ${15 * k}px sans-serif`; const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2, tw = g.measureText(txt).width; g.fillStyle = col; g.fillRect(mx - tw / 2 - 6 * k, my - 13 * k, tw + 12 * k, 24 * k); g.fillStyle = '#fff'; g.fillText(txt, mx - tw / 2, my + 5 * k); }
  };
  const e = p.plano.escala; if (e) linea(e.a, e.b, '#B02A1B', 5, 'Escala ' + fm2(e.m) + ' m');
  for (const l of p.plano.lineas || []) { const x = p.piezas.find(z => z.id === l.id); if (x) linea(l.a, l.b, '#E8772E', 5, fm2(x.largo) + (x.cant > 1 ? ' ×' + x.cant : '')); }
  if (pl.pts.length) { const col = pl.modo === 'escala' ? '#B02A1B' : '#2F6FB3'; if (pl.pts.length === 2) linea(pl.pts[0], pl.pts[1], col, 4, e && pl.modo === 'tramo' ? fm2(largoPts(p)) + ' m' : ''); else { g.beginPath(); g.arc(pl.pts[0].x, pl.pts[0].y, 7 * k, 0, 7); g.fillStyle = col; g.fill(); } }
}

/* ----- materiales del presupuesto ----- */
function edMateriales(p) {
  const c = calcular(p), ed = can('presupuestar'), dueno = can('lista');
  const filaPz = x => `<tr><td class="w">${ed ? selMat(x.mat, ['perfil'], `data-in="pz" data-id="${x.id}" data-k="mat"`) : esc(mat(x.mat)?.nombre)}</td>
<td class="w">${ed ? `<input type="text" value="${esc(x.desc)}" data-in="pz" data-id="${x.id}" data-k="desc">` : esc(x.desc)}${x.origen === 'plano' ? '<span class="pl bl" style="margin-top:3px">del plano</span>' : ''}</td>
<td class="n" data-l="Largo (m)">${ed ? `<input class="nm" type="text" inputmode="decimal" value="${fm2(x.largo)}" data-in="pz" data-id="${x.id}" data-k="largo">` : fm2(x.largo)}</td>
<td class="n" data-l="Cantidad">${ed ? `<input class="nm" style="max-width:70px" type="number" min="0" value="${x.cant}" data-in="pz" data-id="${x.id}" data-k="cant">` : x.cant}</td>
<td class="x">${ed ? `<a class="bt sm rd" data-act="quitarPz" data-id="${x.id}">✕</a>` : ''}</td></tr>`;
  const precioIn = (m, k, v) => ed ? `<input class="nm" type="text" inputmode="numeric" value="${fmt(v)}" data-in="precio" data-id="${m.id}" data-k="${k}">` : fmt(v);
  return `<div class="g side"><div>
<div class="cd"><h3>Piezas a cortar</h3><div class="tw"><table class="rt"><tr><th>Perfil</th><th>Para qué</th><th class="n">Largo m</th><th class="n">Cant.</th><th></th></tr>${(p.piezas || []).map(filaPz).join('') || '<tr><td colspan="5" class="mut">Sin piezas.</td></tr>'}</table></div>
${ed ? `<div class="row" style="margin-top:10px"><a class="bt sm" data-act="agregarPz">＋ Pieza a mano</a>${p.plantilla !== 'libre' ? '<a class="bt sm" data-act="rehacer">Volver a calcular desde la plantilla</a>' : ''}</div>` : ''}</div>
<div class="cd" style="padding:0"><div style="padding:14px 16px 0"><h3>Perfiles: barra entera o por metro</h3></div><div class="tw"><table class="rt"><tr><th>Material</th><th class="n">Barra ${'6 m'} $</th><th class="n">Por metro $</th><th>Conviene comprar</th><th class="n">Subtotal $</th></tr>
${c.perfiles.map(r => `<tr><td class="w"><b>${esc(r.m.nombre)}</b><div class="mut sm">${r.nPiezas} piezas · ${fm2(r.total)} m${r.pr.cambiado ? ' · <span style="color:#B5600F">precio cambiado</span>' : ''}</div></td>
<td class="n" data-l="Barra 6 m $">${precioIn(r.m, 'barra', r.pr.barra)}</td><td class="n" data-l="Por metro $">${precioIn(r.m, 'metro', r.pr.metro)}</td>
<td class="w"><span class="pl ok">${compraTexto(r)}</span><div class="mut sm" style="margin-top:3px">solo barras: ${fmt(r.costoBarras)}${r.sobra > 0.005 ? ' · sobra ' + fm2(r.sobra) + ' m' : ''}</div></td><td class="n" data-l="Subtotal $"><b>${fmt(r.costo)}</b></td></tr>`).join('') || '<tr><td colspan="5" class="mut">Sin perfiles.</td></tr>'}</table></div></div>
<div class="cd" style="padding:0"><div style="padding:14px 16px 0"><h3>Accesorios, chapa y terminación</h3></div><div class="tw"><table class="rt"><tr><th>Material</th><th class="n">Cantidad</th><th class="n">Precio $</th><th class="n">Subtotal $</th><th></th></tr>
${c.unidades.map(r => `<tr><td class="w">${ed ? selMat(r.m.id, ['hoja', 'unidad', 'litro', 'perfil'], `data-in="un" data-id="${r.x.id}" data-k="mat"`) : esc(r.m.nombre)}${r.x.desc ? `<div class="mut sm">${esc(r.x.desc)}</div>` : ''}</td>
<td class="n" data-l="Cantidad">${ed ? `<input class="nm" style="max-width:70px" type="number" min="0" value="${r.x.cant}" data-in="un" data-id="${r.x.id}" data-k="cant">` : r.x.cant} <span class="mut sm">${r.m.tipo === 'hoja' ? 'hojas' : r.m.tipo === 'litro' ? 'L' : r.m.tipo === 'perfil' ? 'barras' : 'u.'}</span></td>
<td class="n" data-l="Precio $">${precioIn(r.m, r.m.tipo === 'perfil' ? 'barra' : 'unidad', r.m.tipo === 'perfil' ? r.pr.barra : r.pr.unidad)}</td><td class="n" data-l="Subtotal $"><b>${fmt(r.costo)}</b></td><td class="x">${ed ? `<a class="bt sm rd" data-act="quitarUn" data-id="${r.x.id}">✕</a>` : ''}</td></tr>`).join('')}
<tr><td colspan="3" style="text-align:right;font-weight:700;border:0">Total materiales</td><td class="n" style="font-size:16px;font-weight:700;border:0">$ ${fmt(c.mat$)}</td><td style="border:0"></td></tr></table></div>
${ed ? '<div style="padding:0 16px 14px"><a class="bt sm" data-act="agregarUn">＋ Accesorio o material</a></div>' : ''}</div>
${c.faltan.length ? `<div class="note">Hay ${c.faltan.length} pieza(s) con un material que no está en la lista o no es un perfil. Elegí otro material en la tabla o agregalo en Materiales y precios.</div>` : ''}
</div><div>
<div class="cd"><h3>Cómo comprar los perfiles</h3>
<label style="display:block;border:1.5px solid ${p.compra !== 'barras' ? '#E8772E' : '#DDE1E5'};background:${p.compra !== 'barras' ? '#FFF6EF' : '#fff'};border-radius:9px;padding:9px 10px;margin-bottom:8px;cursor:pointer" data-act="compra" data-v="barato">${p.compra !== 'barras' ? '◉' : '○'} <b>Lo más barato</b> (barras + metros sueltos)<div style="font-size:18px;font-weight:700;margin-top:3px">$ ${fmt(c.perfiles.reduce((a, r) => a + r.costo, 0))}</div></label>
<label style="display:block;border:1.5px solid ${p.compra === 'barras' ? '#E8772E' : '#DDE1E5'};background:${p.compra === 'barras' ? '#FFF6EF' : '#fff'};border-radius:9px;padding:9px 10px;cursor:pointer" data-act="compra" data-v="barras">${p.compra === 'barras' ? '◉' : '○'} Solo barras enteras<div style="font-size:15px;font-weight:600;margin-top:3px">$ ${fmt(c.perfiles.reduce((a, r) => a + r.costoBarras, 0))}</div></label>
${c.soloBarras > c.mat$ ? `<div class="pl ok" style="margin-top:10px">Ahorrás $ ${fmt(c.soloBarras - c.mat$)} comprando metros sueltos</div>` : ''}</div>
<div class="cd"><h3>Si cambiás un precio acá</h3><div class="sm">Cambia solo en este presupuesto.${dueno ? ' Para cambiarlo para los próximos, hacelo en Materiales y precios.' : ''}</div>${Object.keys(p.precios || {}).length && ed ? '<a class="bt sm" style="margin-top:10px" data-act="resetPrecios">Volver a los precios de la lista</a>' : ''}</div>
<div class="cd"><h3>Corte</h3><div class="sm">Las barras son de ${fm2(6)} m y se descuentan ${st.empresa.kerf} mm por corte. La lista de corte para el taller está en su pestaña.</div></div>
<a class="bt pr" style="width:100%" data-go="p/${p.id}/presupuesto">Siguiente: presupuesto →</a></div></div>`;
}
IN.pz = el => { const p = cur(), x = p.piezas.find(z => z.id === el.dataset.id), k = el.dataset.k; if (!x) return; x[k] = k === 'largo' ? numd(el.value) : k === 'cant' ? Math.max(0, Math.round(num(el.value))) : el.value; if (!x.origen) x.origen = 'mano'; save(); render(); };
IN.un = el => { const p = cur(), x = p.unidades.find(z => z.id === el.dataset.id), k = el.dataset.k; if (!x) return; x[k] = k === 'cant' ? Math.max(0, num(el.value)) : el.value; x.origen = 'mano'; save(); render(); };
IN.precio = el => { const p = cur(); p.precios = p.precios || {}; const o = p.precios[el.dataset.id] = p.precios[el.dataset.id] || {}; o[el.dataset.k] = num(el.value); save(); render(); };
ACT.resetPrecios = () => { cur().precios = {}; save(); render(); };
ACT.quitarPz = el => { const p = cur(); p.piezas = p.piezas.filter(x => x.id !== el.dataset.id); if (p.plano) p.plano.lineas = p.plano.lineas.filter(l => l.id !== el.dataset.id); save(); render(); };
ACT.quitarUn = el => { const p = cur(); p.unidades = p.unidades.filter(x => x.id !== el.dataset.id); save(); render(); };
ACT.agregarPz = () => { const p = cur(); const m = st.materiales.find(x => x.tipo === 'perfil'); if (!m) return toast('Primero cargá perfiles en Materiales y precios'); p.piezas.push({ id: uid(), mat: m.id, largo: 1, cant: 1, desc: 'Pieza', origen: 'mano' }); save(); render(); };
ACT.agregarUn = () => { const p = cur(); const m = st.materiales.find(x => x.tipo !== 'perfil') || st.materiales[0]; if (!m) return toast('Primero cargá materiales'); p.unidades.push({ id: uid(), mat: m.id, cant: 1, desc: '', origen: 'mano' }); save(); render(); };
ACT.rehacer = () => { if (!confirm('Se vuelven a calcular las piezas y accesorios de la plantilla. Lo que mediste en el plano o agregaste a mano se mantiene.')) return; aplicarPlantilla(cur()); save(); render(); };
ACT.compra = el => { cur().compra = el.dataset.v; save(); render(); };

/* ----- presupuesto final ----- */
function docPres(p, c) {
  const E = st.empresa, cl = cli(p.cliente), mg = p.margen ?? E.margen;
  const rel = dibDe(p);
  const detalle = p.mostrarDetalle ? c.perfiles.map(r => [r.m.nombre + ' (' + compraTexto(r) + ')', Math.round(r.costo * (1 + mg / 100))]).concat(c.unidades.map(r => [r.m.nombre + ' × ' + r.x.cant, Math.round(r.costo * (1 + mg / 100))])) : [];
  return `<div class="doc"><div style="display:flex;justify-content:space-between;gap:16px;border-bottom:3px solid #E8772E;padding-bottom:14px;margin-bottom:16px;flex-wrap:wrap">
<div><div style="font-size:20px;font-weight:700">${esc(E.nombre)}</div><div class="mut sm">${esc([E.tel, E.direccion].filter(Boolean).join(' · '))}</div></div>
<div style="text-align:right"><div style="font-weight:700">Presupuesto N.º ${String(p.num).padStart(4, '0')}</div><div class="mut sm">${fecha(p.fecha)} · válido ${E.validez} días</div></div></div>
<div class="sm" style="margin-bottom:14px"><b>Cliente:</b> ${esc(cl?.nombre || '—')}${p.obra ? ' · <b>Obra:</b> ' + esc(p.obra) : ''}</div>
<div style="display:flex;gap:18px;align-items:flex-start;flex-wrap:wrap;margin-bottom:12px"><div style="flex:1;min-width:220px"><div style="font-weight:700;font-size:15px;margin-bottom:4px">${esc(titulo(p))}</div>
<div class="mut sm">${esc(descTrabajo(p))}</div>${p.notas ? `<div class="sm" style="margin-top:6px">${esc(p.notas)}</div>` : ''}</div>
${p.plantilla !== 'libre' ? `<div class="modelo" style="width:200px">${dibujo(rel, 220, 130)}</div>` : ''}</div>
<table><tr><th>Concepto</th><th class="n">Importe $</th></tr>
${p.mostrarDetalle ? detalle.map(([a, b]) => `<tr><td class="sm">${esc(a)}</td><td class="n sm">${fmt(b)}</td></tr>`).join('') : ''}
<tr><td>Materiales</td><td class="n">${fmt(c.mat$ + c.margen)}</td></tr>
${c.mo ? `<tr><td>${c.moModo === 'hierro' ? 'Mano de obra' : `Fabricación (${fm2(p.horas)} h)`}</td><td class="n">${fmt(c.mo)}</td></tr>` : ''}
${c.coloc ? `<tr><td>Colocación en obra</td><td class="n">${fmt(c.coloc)}</td></tr>` : ''}
<tr><td style="text-align:right"><b>Subtotal</b></td><td class="n"><b>${fmt(c.sub)}</b></td></tr>
<tr><td style="text-align:right">IVA ${p.iva ?? E.iva} %</td><td class="n">${fmt(c.iva)}</td></tr>
<tr><td style="text-align:right;font-size:16px;border:0"><b>Total</b></td><td class="n tot" style="border:0">$ ${fmt(c.total)}</td></tr></table>
<div class="mut sm" style="margin-top:14px">${esc(E.condiciones)}${E.entrega ? ' Entrega estimada: ' + E.entrega + ' días hábiles.' : ''}</div></div>`;
}
function descTrabajo(p) {
  const q = p.params || {}, n = id => (mat(id)?.nombre || '').replace('Caño estructural ', 'caño ').replace(/x1,[0-9]+/, '');
  if (p.plantilla === 'libre') return 'Trabajo a medida según plano.';
  if (p.plantilla === 'mesa') return `Estructura de patas ${n(q.pata)} y marco ${n(q.marco)}${q.travesano ? ', con travesaño bajo' : ''}. La tapa de madera o vidrio va aparte. Antióxido y esmalte.`;
  if (p.plantilla === 'estanteria') return `${q.estantes} estantes, montantes ${n(q.montante)}, ${fm2(q.prof)} m de profundidad. Las tablas van aparte. Antióxido y esmalte.`;
  if (p.plantilla === 'estufa') return `Cuerpo de chapa 3,2 mm, puerta con marco, piso y laterales con ladrillo refractario, salida de humo y pintura de alta temperatura.`;
  if (p.plantilla === 'brasero') return `Fogonero de chapa 3,2 mm con borde de ángulo y patas. Pintura de alta temperatura.`;
  if (p.plantilla === 'pergola') return `Postes ${n(q.poste)} cada ${fm2(q.postes)} m, vigas ${n(q.viga)} y correas ${n(q.correa)} cada ${Math.round(q.sep * 100)} cm. Antióxido y esmalte.`;
  if (p.plantilla === 'baranda') return `Pasamanos ${n(q.pasamanos)}, postes ${n(q.poste)} cada ${fm2(q.postes)} m y barrotes ${n(q.barrote)} cada ${Math.round(q.sep * 100)} cm. Antióxido y esmalte.`;
  const r = q.relleno, rt = { barrotes: `barrotes ${n(q.barrote)} cada ${Math.round(q.sep * 100)} cm`, lanza: `barrotes ${n(q.barrote)} con punta de lanza cada ${Math.round(q.sep * 100)} cm`, tablillas: `tablillas ${n(q.tablilla)} cada ${Math.round(q.sep * 100)} cm`, chapa: 'chapa lisa', perforada: 'chapa perforada', mixto: `chapa abajo y barrotes ${n(q.barrote)} arriba` }[r] || '';
  const extra = p.plantilla === 'corredizo' ? ', riel inferior, 2 ruedas, guía superior y cerradura' : p.plantilla === 'batiente' ? `, ${q.hojas} hojas con bisagras, cerradura y pasadores` : ', grampas para amurar';
  return `Marco en ${n(q.marco)}, ${rt}${extra}. Antióxido y esmalte.`;
}
function edPresupuesto(p) {
  const c = calcular(p), E = st.empresa, ed = can('presupuestar'), mg = can('margen');
  const inp = (k, v, suf = '') => ed ? `<input class="nm" type="text" inputmode="decimal" value="${String(v).replace('.', ',')}" data-in="pnum" data-k="${k}">${suf}` : v + suf;
  const wa = encodeURIComponent(`Hola${cli(p.cliente) ? ' ' + cli(p.cliente).nombre : ''}, te paso el presupuesto N.º ${String(p.num).padStart(4, '0')} de ${E.nombre}: ${titulo(p)}. Total $ ${fmt(c.total)} IVA incluido, válido ${E.validez} días.`);
  return `<div class="g side"><div>
<div class="row noprint" style="margin-bottom:12px"><a class="bt dk" data-go="print/${p.id}">⬇ PDF / Imprimir</a><a class="bt" href="https://wa.me/?text=${wa}" target="_blank" rel="noopener">WhatsApp</a>
${ed ? `<span class="sp"></span><select data-in="estado" style="max-width:190px">${Object.entries(ESTADOS).map(([k, v]) => `<option value="${k}" ${p.estado === k ? 'selected' : ''}>${v[0]}</option>`).join('')}</select>` : ''}</div>
${docPres(p, c)}</div><div>
<div class="cd"><h3>Ajustes (no los ve el cliente)</h3><table>
<tr><td>Costo de materiales</td><td class="n">${fmt(c.mat$)}</td></tr>
${mg ? `<tr><td>Margen sobre materiales</td><td class="n">${inp('margen', p.margen ?? E.margen, ' %')}</td></tr>` : ''}
<tr><td colspan="2" style="padding-top:12px"><div class="mut sm" style="margin-bottom:6px">Cómo cobrás la mano de obra</div><div class="tabs" style="margin:0">
<a data-act="moModo" data-v="horas" class="${c.moModo !== 'hierro' ? 'on' : ''}">Por horas</a><a data-act="moModo" data-v="hierro" class="${c.moModo === 'hierro' ? 'on' : ''}">Igual al hierro</a></div></td></tr>
${c.moModo === 'hierro' ? `<tr><td>Hierro usado (perfiles y chapa)</td><td class="n">${fmt(c.hierro$)}</td></tr>
<tr><td>Mano de obra = hierro ×</td><td class="n">${inp('moFactor', c.moFactor, ' %')}</td></tr>
<tr><td><b>Mano de obra</b></td><td class="n"><b>${fmt(c.mo)}</b></td></tr>` : `<tr><td>Horas de fabricación</td><td class="n">${inp('horas', p.horas)}</td></tr>
${mg ? `<tr><td>Valor hora</td><td class="n">${inp('valorHora', p.valorHora ?? E.valorHora)}</td></tr>` : ''}`}
<tr><td>Colocación</td><td class="n">${inp('colocacion', p.colocacion || 0)}</td></tr>
<tr><td>IVA</td><td class="n">${inp('iva', p.iva ?? E.iva, ' %')}</td></tr></table></div>
${mg ? `<div class="cd"><h3>Ganancia estimada</h3><div class="k">$ ${fmt(c.margen)} <span class="mut" style="font-size:13px;font-weight:500">+ mano de obra $ ${fmt(c.mo)}</span></div><div class="mut sm">Solo lo ve el dueño</div></div>` : ''}
<div class="cd"><h3>Detalle de materiales en el PDF</h3><label class="sm" style="display:block;cursor:pointer" data-act="detalle" data-v="1">${p.mostrarDetalle ? '◉' : '○'} Mostrar cada material</label><label class="sm" style="display:block;cursor:pointer;margin-top:6px" data-act="detalle" data-v="0">${!p.mostrarDetalle ? '◉' : '○'} Mostrar solo el total de materiales</label></div>
${ed ? `<div class="cd"><a class="bt sm" data-act="duplicar">Duplicar presupuesto</a> <a class="bt sm rd" data-act="borrarPres">Borrar</a></div>` : ''}</div></div>`;
}
IN.pnum = el => { const p = cur(); p[el.dataset.k] = numd(el.value); save(); render(); };
IN.estado = el => { const p = cur(); p.estado = el.value; if (el.value === 'enviado') p.enviado = hoy(); save(); render(); };
ACT.moModo = el => { cur().moModo = el.dataset.v; save(); render(); };
ACT.detalle = el => { cur().mostrarDetalle = el.dataset.v === '1'; save(); render(); };
ACT.duplicar = () => { const p = cur(), n = JSON.parse(JSON.stringify(p)); st.seq = Math.max(st.seq, ...st.presupuestos.map(x => x.num)) + 1; Object.assign(n, { id: uid(), num: st.seq, fecha: hoy(), estado: 'borrador', plano: null, autor: yo.id }); n.piezas = n.piezas.filter(x => x.origen !== 'plano'); st.presupuestos.push(n); save(); ir('p/' + n.id + '/datos'); };
ACT.borrarPres = async () => { const p = cur(); if (!confirm(`¿Borrar el presupuesto N.º ${p.num}? No se puede deshacer.`)) return; st.presupuestos = st.presupuestos.filter(x => x.id !== p.id); await DB.del('plano:' + p.id); save(); ir('presupuestos'); };
function vImprimir(id) {
  const p = st.presupuestos.find(x => x.id === id); if (!p) return 'No encontrado';
  setTimeout(() => window.print(), 400);
  return `<div style="padding:16px"><div class="row noprint" style="max-width:780px;margin:0 auto 12px"><a class="bt" data-go="p/${p.id}/presupuesto">← Volver</a><a class="bt pr" data-act="imprimir">Imprimir o guardar PDF</a><span class="mut sm">En el iPhone: Compartir → Imprimir → abrir con dos dedos para guardar el PDF.</span></div>${docPres(p, calcular(p))}</div>`;
}
ACT.imprimir = () => window.print();

/* ----- lista de corte ----- */
function edCortes(p) { return listaCorte(p); }
function listaCorte(p) {
  const c = calcular(p);
  if (!c.perfiles.length) return '<div class="cd mut">Este presupuesto no tiene perfiles para cortar.</div>';
  return c.perfiles.map(r => `<div class="cd"><h3>${esc(r.m.nombre)} <span class="mut sm" style="font-weight:500">· ${compraTexto(r)}</span></h3><div class="tw"><table><tr><th>Barra</th><th>Cortes</th><th class="n">Sobra</th></tr>
${r.bins.map((b, i) => `<tr><td>${b.compra === 'metro' ? '<span class="pl wa">por metro</span>' : 'Barra ' + (i + 1)}</td><td>${b.piezas.map(z => `<span class="pl nu" style="margin:2px">${fm2(z.l)} · ${esc(z.desc)}</span>`).join('')}</td><td class="n">${b.compra === 'metro' || (r.m.largo || 6) - b.usado < 0.005 ? '—' : fm2((r.m.largo || 6) - b.usado) + ' m'}</td></tr>`).join('')}</table></div></div>`).join('')
    + `<div class="cd"><h3>Accesorios</h3><table>${c.unidades.map(u => `<tr><td>${esc(u.m.nombre)}</td><td class="n"><b>${u.x.cant}</b></td></tr>`).join('')}</table></div>`;
}
function vCorte() {
  const ps = st.presupuestos.filter(p => p.estado === 'aceptado').sort((a, b) => b.num - a.num);
  const sel = ps.find(p => p.id === ruta[1]) || ps[0];
  return `<div class="hd"><div><h1>Lista de corte</h1><p>Presupuestos aceptados. El taller ve cortes y cantidades, no precios.</p></div></div>
${ps.length ? `<div class="tabs">${ps.map(p => `<a data-go="corte/${p.id}" class="${sel && sel.id === p.id ? 'on' : ''}">N.º ${String(p.num).padStart(4, '0')} · ${esc(cli(p.cliente)?.nombre || titulo(p))}</a>`).join('')}</div>
<div class="cd"><b>${esc(titulo(sel))}</b><div class="mut sm">${esc(descTrabajo(sel))}${sel.notas ? ' · ' + esc(sel.notas) : ''}</div></div>${listaCorte(sel)}` : '<div class="cd mut">Cuando un presupuesto se marque como aceptado, su lista de corte aparece acá.</div>'}`;
}

/* ----- materiales y precios ----- */
function vPrecios() {
  const ed = can('lista');
  const fila = m => {
    const viejo = dias(m.act) > 30;
    const cel = (k, v) => ed ? `<input class="nm" type="text" inputmode="numeric" value="${v ? fmt(v) : ''}" data-in="mat" data-id="${m.id}" data-k="${k}">` : (v ? fmt(v) : '—');
    return `<tr><td class="w">${ed ? `<input type="text" value="${esc(m.nombre)}" data-in="mat" data-id="${m.id}" data-k="nombre">` : esc(m.nombre)}<div class="mut sm">${esc(m.proveedor || '')}</div></td>
<td data-l="Tipo">${ed ? `<select data-in="mat" data-id="${m.id}" data-k="tipo">${Object.entries(TIPOS).map(([k, t]) => `<option value="${k}" ${m.tipo === k ? 'selected' : ''}>${t}</option>`).join('')}</select>` : TIPOS[m.tipo]}</td>
${m.tipo === 'perfil' ? `<td class="n" data-l="Barra 6 m $">${cel('barra', m.barra)}</td><td class="n" data-l="Por metro $">${cel('metro', m.metro)}</td><td class="n mut hidem">—</td>` : `<td class="n mut hidem">—</td><td class="n mut hidem">—</td><td class="n" data-l="Precio por ${m.tipo === 'hoja' ? 'hoja' : m.tipo === 'litro' ? 'litro' : 'unidad'} $">${cel('unidad', m.unidad)}</td>`}
<td class="x"><span class="pl ${viejo ? 'wa' : 'ok'}">${fecha(m.act)}</span></td><td class="x">${ed ? `<a class="bt sm rd" data-act="borrarMat" data-id="${m.id}">✕</a>` : ''}</td></tr>`;
  };
  return `<div class="hd"><div><h1>Materiales y precios</h1><p>Cada perfil tiene precio por barra de 6 m y por metro cortado. Si el proveedor no vende por metro, dejalo vacío.</p></div>
${ed ? `<div class="row"><a class="bt" data-act="plantillaExcel">⬇ Plantilla Excel</a><label class="bt" style="cursor:pointer">⬆ Subir lista en Excel<input type="file" accept=".xlsx,.xls,.csv" data-in="excel" hidden></label><a class="bt pr" data-act="nuevoMat">＋ Material</a></div>` : ''}</div>
${!ed ? '<div class="note">Solo el dueño puede cambiar la lista. Podés cambiar un precio para un presupuesto puntual desde su pestaña Materiales.</div>' : ''}
<div class="cd" style="padding:0"><div class="tw"><table class="rt"><tr><th>Material</th><th>Tipo</th><th class="n">Barra 6 m $</th><th class="n">Por metro $</th><th class="n">Por unidad / hoja / litro $</th><th>Actualizado</th><th></th></tr>
${st.materiales.map(fila).join('') || '<tr><td colspan="7" class="mut">La lista está vacía.</td></tr>'}</table></div></div>
<div class="note">El Excel tiene que tener estas columnas: Material, Tipo (perfil, hoja, unidad o litro), Precio barra, Precio metro, Precio unidad y Proveedor. Si un material ya existe con el mismo nombre, se actualiza su precio.</div>`;
}
IN.mat = el => { const m = mat(el.dataset.id), k = el.dataset.k; if (!m) return; m[k] = ['barra', 'metro', 'unidad'].includes(k) ? num(el.value) : el.value; if (k === 'tipo' && el.value === 'perfil') m.largo = m.largo || 6; m.act = hoy(); save(); render(); };
ACT.nuevoMat = () => { st.materiales.unshift({ id: uid(), nombre: 'Material nuevo', tipo: 'perfil', largo: 6, barra: 0, metro: 0, unidad: 0, proveedor: '', act: hoy() }); save(); render(); };
ACT.borrarMat = el => { const m = mat(el.dataset.id); const usado = st.presupuestos.some(p => (p.piezas || []).concat(p.unidades || []).some(x => x.mat === m.id)); if (!confirm(usado ? `«${m.nombre}» se usa en presupuestos guardados. Si lo borrás, esas piezas quedan sin precio. ¿Borrarlo igual?` : `¿Borrar «${m.nombre}»?`)) return; st.matBorrados = (st.matBorrados || []).concat(m.id); st.materiales = st.materiales.filter(x => x.id !== m.id); save(); render(); };
ACT.plantillaExcel = () => {
  const filas = [['Material', 'Tipo', 'Precio barra', 'Precio metro', 'Precio unidad', 'Proveedor']].concat(st.materiales.map(m => [m.nombre, m.tipo, m.barra || '', m.metro || '', m.unidad || '', m.proveedor || '']));
  const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(filas), 'Precios'); XLSX.writeFile(wb, 'lista-de-precios.xlsx');
};
IN.excel = async el => {
  const f = el.files[0]; if (!f) return;
  try {
    const wb = XLSX.read(await f.arrayBuffer()), rows = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { defval: '' });
    const norm = s => String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
    const col = (r, ...ks) => { for (const k of Object.keys(r)) if (ks.some(x => norm(k).includes(x))) return r[k]; return ''; };
    let nuevos = 0, act = 0;
    for (const r of rows) {
      const nombre = String(col(r, 'material', 'descripcion', 'nombre')).trim(); if (!nombre) continue;
      let tipo = norm(col(r, 'tipo')); tipo = TIPOS[tipo] ? tipo : (col(r, 'barra') || col(r, 'metro') ? 'perfil' : 'unidad');
      const v = { barra: num(col(r, 'barra')), metro: num(col(r, 'metro')), unidad: num(col(r, 'unidad', 'hoja', 'litro')) };
      const prov = String(col(r, 'proveedor')).trim() || f.name.replace(/\.[^.]+$/, '');
      const m = st.materiales.find(x => norm(x.nombre) === norm(nombre));
      if (m) { Object.assign(m, { tipo, ...v, proveedor: prov, act: hoy() }); act++; }
      else { st.materiales.push({ id: uid(), nombre, tipo, largo: tipo === 'perfil' ? 6 : 0, ...v, proveedor: prov, act: hoy() }); nuevos++; }
    }
    save(); render(); toast(`Lista cargada: ${act} actualizados, ${nuevos} nuevos`);
  } catch (e) { toast('No pude leer ese archivo: ' + e.message); }
};

/* ----- modelos sugeridos ----- */
function vModelos() {
  const q = ui.mq ?? 'portón corredizo moderno', cat = ui.mcat || 'Ideas y novedades';
  const mis = st.presupuestos.filter(p => p.estado === 'aceptado' && p.plantilla !== 'libre');
  return `<div class="hd"><div><h1>Modelos e ideas</h1><p>Elegí un diseño como base y la app arma las piezas.</p></div></div>
<div class="tabs">${['Ideas y novedades', ...MODELOS_CAT].map(c => `<a data-act="mcat" data-v="${c}" class="${cat === c ? 'on' : ''}">${c}</a>`).join('')}</div>
${cat === 'Ideas y novedades' ? `<div class="note">Ideas que se están viendo en la web (diciembre 2026). Tocá «Ver en la web» para ver fotos, o «Armar presupuesto» para empezar con la plantilla que más se parece. Las novedades se agregan en cada versión nueva de la app.</div>
<div class="g g3">${IDEAS.map(([t, d, plt, rel], i) => `<div class="cd modelo" style="margin:0">${dibujo(rel || (['corredizo', 'batiente', 'reja'].includes(plt) ? 'barrotes' : plt))}<div style="font-weight:700;margin:10px 0 2px">${t}</div><div class="mut sm">${d}</div>
<div class="row" style="margin-top:10px">${can('presupuestar') ? `<a class="bt pr sp" data-act="usarIdea" data-i="${i}">Armar presupuesto</a>` : ''}<a class="bt" data-act="webIdea" data-i="${i}">Ver en la web ↗</a></div></div>`).join('')}</div>`
  : `<div class="g g3">${MODELOS.map((m, i) => [m, i]).filter(([m]) => m[4] === cat).map(([[plt, rel, t, d], i]) => `<div class="cd modelo" style="margin:0">${dibujo(rel)}<div style="font-weight:700;margin:10px 0 2px">${t}</div><div class="mut sm">${d}</div>
${can('presupuestar') ? `<a class="bt pr" style="width:100%;margin-top:10px" data-act="usarModelo" data-i="${i}">Usar como base</a>` : ''}</div>`).join('')}</div>`}
<h3 style="margin:18px 0 10px">¿Buscás otra cosa?</h3>
<div class="cd"><div class="row"><input type="text" id="mq" value="${esc(q)}" data-enter="buscarWeb" style="flex:1;min-width:200px"><a class="bt dk" data-act="buscarWeb">Buscar en la web ↗</a></div>
<div class="mut sm" style="margin-top:8px">Abre Google Imágenes en otra pestaña. Las fotos de otras páginas son de sus dueños: sirven de idea y no van en el PDF del cliente.</div></div>
<h3 style="margin:18px 0 10px">Mis trabajos aceptados</h3>
${mis.length ? `<div class="g g3">${mis.map(p => `<div class="cd modelo" style="margin:0">${dibujo(dibDe(p))}<div style="font-weight:700;margin:10px 0 2px">${esc(titulo(p))}</div><div class="mut sm">${esc(cli(p.cliente)?.nombre || '')} · $ ${fmt(calcular(p).total)}</div>${can('presupuestar') ? `<a class="bt" style="width:100%;margin-top:10px" data-act="usarTrabajo" data-id="${p.id}">Usar como base</a>` : ''}</div>`).join('')}</div>` : '<div class="cd mut">Los presupuestos aceptados aparecen acá para reusarlos.</div>'}`;
}
ACT.buscarWeb = () => { const q = $('#mq').value.trim(); ui.mq = q; window.open('https://www.google.com/search?tbm=isch&q=' + encodeURIComponent(q + ' herrería'), '_blank', 'noopener'); };
ACT.usarModelo = el => { const [plt, rel] = MODELOS[+el.dataset.i]; const p = nuevoPres(plt, RELLENOS[rel] ? rel : undefined); ir('p/' + p.id + '/datos'); };
ACT.mcat = el => { ui.mcat = el.dataset.v; render(); };
ACT.usarIdea = el => { const [, , plt, rel] = IDEAS[+el.dataset.i]; const p = nuevoPres(plt, rel || undefined); ir('p/' + p.id + '/datos'); };
ACT.webIdea = el => { window.open('https://www.google.com/search?tbm=isch&q=' + encodeURIComponent(IDEAS[+el.dataset.i][4]), '_blank', 'noopener'); };
ACT.usarTrabajo = el => { const o = st.presupuestos.find(x => x.id === el.dataset.id); const p = nuevoPres(o.plantilla); p.params = JSON.parse(JSON.stringify(o.params)); aplicarPlantilla(p); save(); ir('p/' + p.id + '/datos'); };

/* ----- clientes ----- */
function vClientes() {
  return `<div class="hd"><div><h1>Clientes</h1><p>${st.clientes.length} guardados</p></div><a class="bt pr" data-act="nuevoCli">＋ Cliente</a></div>
<div class="cd" style="padding:0"><div class="tw"><table><tr><th>Nombre</th><th>Teléfono</th><th class="hidem">Dirección</th><th class="n">Presupuestos</th><th></th></tr>
${st.clientes.map(c => `<tr><td><input type="text" value="${esc(c.nombre)}" data-in="cli" data-id="${c.id}" data-k="nombre"></td><td><input type="tel" value="${esc(c.tel)}" data-in="cli" data-id="${c.id}" data-k="tel"></td><td class="hidem"><input type="text" value="${esc(c.dir)}" data-in="cli" data-id="${c.id}" data-k="dir"></td><td class="n">${st.presupuestos.filter(p => p.cliente === c.id).length}</td><td><a class="bt sm rd" data-act="borrarCli" data-id="${c.id}">✕</a></td></tr>`).join('') || '<tr><td colspan="5" class="mut">Todavía no hay clientes.</td></tr>'}</table></div></div>`;
}
IN.cli = el => { const c = cli(el.dataset.id); if (c) { c[el.dataset.k] = el.value; save(); } };
ACT.nuevoCli = () => { st.clientes.unshift({ id: uid(), nombre: 'Cliente nuevo', tel: '', dir: '' }); save(); render(); };
ACT.borrarCli = el => { const c = cli(el.dataset.id); if (st.presupuestos.some(p => p.cliente === c.id)) return toast('Ese cliente tiene presupuestos guardados'); if (confirm(`¿Borrar a ${c.nombre}?`)) { st.clientes = st.clientes.filter(x => x.id !== c.id); save(); render(); } };

/* ----- usuarios y ajustes ----- */
function vUsuarios() {
  if (!can('usuarios')) return '<div class="cd">Solo el dueño entra acá.</div>';
  const E = st.empresa;
  const perm = [['Armar presupuestos', 'ssn'], ['Cambiar la lista de precios', 'snn'], ['Cambiar precios en un presupuesto', 'ssn'], ['Ver margen y valor hora', 'snn'], ['Ver lista de corte', 'sss'], ['Invitar y quitar usuarios', 'snn']];
  return `<div class="hd"><div><h1>Usuarios y ajustes</h1><p>El dueño decide quién entra y qué ve.</p></div><a class="bt pr" data-act="nuevoUsu">＋ Usuario</a></div>
<div class="g g2"><div>
<div class="cd"><h3>Personas con acceso</h3><table><tr><th>Nombre</th><th>Rol</th><th></th></tr>${st.usuarios.map(u => `<tr><td><b>${esc(u.nombre)}</b><div class="mut sm">${esc(u.email || '')}</div></td>
<td><select data-in="rol" data-id="${u.id}" ${u.id === yo.id ? 'disabled' : ''}>${Object.entries(ROLES).map(([k, t]) => `<option value="${k}" ${u.rol === k ? 'selected' : ''}>${t}</option>`).join('')}</select></td>
<td style="white-space:nowrap"><a class="bt sm" data-act="cambiarPin" data-id="${u.id}">Clave</a> ${u.id !== yo.id ? `<a class="bt sm rd" data-act="borrarUsu" data-id="${u.id}">✕</a>` : ''}</td></tr>`).join('')}</table>
${ui.nuevoUsu ? `<div style="margin-top:12px;border-top:1px solid #EEF0F2;padding-top:10px"><div class="g g2" style="gap:8px"><div><label class="f">Nombre</label><input type="text" id="nu-n"></div><div><label class="f">Correo</label><input type="email" id="nu-e"></div>
<div><label class="f">Rol</label><select id="nu-r">${Object.entries(ROLES).map(([k, t]) => `<option value="${k}" ${k === 'presupuesta' ? 'selected' : ''}>${t}</option>`).join('')}</select></div><div><label class="f">Clave inicial (4 a 8 números)</label><input type="password" inputmode="numeric" id="nu-p"></div></div>
<div class="row" style="margin-top:10px"><a class="bt pr" data-act="crearUsu">Crear</a><a class="bt" data-act="nuevoUsu">Cancelar</a></div></div>` : ''}</div>
<div class="cd"><h3>Qué puede hacer cada rol</h3><table><tr><th></th><th>Dueño</th><th>Presupuesta</th><th>Taller</th></tr>${perm.map(([a, b]) => `<tr><td>${a}</td>${[...b].map(v => `<td><span class="pl ${v === 's' ? 'ok' : 'nu'}">${v === 's' ? 'Sí' : 'No'}</span></td>`).join('')}</tr>`).join('')}</table></div></div>
<div><div class="cd"><h3>Datos de la herrería (salen en el PDF)</h3>
<label class="f">Nombre</label><input type="text" value="${esc(E.nombre)}" data-in="emp" data-k="nombre">
<div class="g g2" style="gap:8px"><div><label class="f">Teléfono</label><input type="tel" value="${esc(E.tel)}" data-in="emp" data-k="tel"></div><div><label class="f">Dirección</label><input type="text" value="${esc(E.direccion)}" data-in="emp" data-k="direccion"></div></div>
<label class="f">Condiciones</label><textarea rows="3" data-in="emp" data-k="condiciones">${esc(E.condiciones)}</textarea></div>
<div class="cd"><h3>Valores por defecto</h3><div class="g g3" style="gap:8px">
<div style="grid-column:1/-1"><label class="f">Mano de obra en presupuestos nuevos</label><select data-in="empsel" data-k="moModo"><option value="horas" ${E.moModo !== 'hierro' ? 'selected' : ''}>Por horas</option><option value="hierro" ${E.moModo === 'hierro' ? 'selected' : ''}>Igual al hierro usado</option></select></div>
${[['moFactor', 'Mano de obra = hierro × %'], ['margen', 'Margen %'], ['valorHora', 'Valor hora $'], ['iva', 'IVA %'], ['validez', 'Validez (días)'], ['entrega', 'Entrega (días hábiles)'], ['kerf', 'Corte de sierra (mm)']].map(([k, t]) => `<div><label class="f">${t}</label><input type="text" inputmode="decimal" value="${String(E[k]).replace('.', ',')}" data-in="empn" data-k="${k}"></div>`).join('')}</div></div>
<div class="cd"><h3>Respaldo</h3><div class="sm mut" style="margin-bottom:10px">Guardá una copia de todo (sin las fotos de planos) por si cambiás de teléfono o borrás el navegador.</div>
<div class="row"><a class="bt" data-act="exportar">⬇ Descargar respaldo</a><label class="bt" style="cursor:pointer">⬆ Cargar respaldo<input type="file" accept=".json" data-in="importar" hidden></label></div></div></div></div>`;
}
IN.rol = el => { const u = st.usuarios.find(x => x.id === el.dataset.id); u.rol = el.value; save(); render(); };
IN.empsel = el => { st.empresa[el.dataset.k] = el.value; save(); render(); };
IN.emp = el => { st.empresa[el.dataset.k] = el.value; save(); };
IN.empn = el => { st.empresa[el.dataset.k] = numd(el.value); save(); render(); };
ACT.nuevoUsu = () => { ui.nuevoUsu = !ui.nuevoUsu; render(); };
ACT.crearUsu = async () => {
  const n = $('#nu-n').value.trim(), pin = $('#nu-p').value.trim(); if (!n) return toast('Falta el nombre'); if (!/^\d{4,8}$/.test(pin)) return toast('La clave tiene que ser de 4 a 8 números');
  const sal = uid(); st.usuarios.push({ id: uid(), nombre: n, email: $('#nu-e').value.trim(), rol: $('#nu-r').value, sal, pin: await hashPin(pin, sal), alta: hoy() });
  ui.nuevoUsu = false; save(); render();
};
ACT.cambiarPin = async el => { const u = st.usuarios.find(x => x.id === el.dataset.id); const pin = prompt(`Clave nueva para ${u.nombre} (4 a 8 números)`); if (pin === null) return; if (!/^\d{4,8}$/.test(pin.trim())) return toast('La clave tiene que ser de 4 a 8 números'); u.sal = uid(); u.pin = await hashPin(pin.trim(), u.sal); save(); toast('Clave cambiada'); };
ACT.borrarUsu = el => { const u = st.usuarios.find(x => x.id === el.dataset.id); if (confirm(`¿Quitar el acceso de ${u.nombre}?`)) { st.usuarios = st.usuarios.filter(x => x.id !== u.id); save(); render(); } };
ACT.exportar = () => { const b = new Blob([JSON.stringify(st, null, 1)], { type: 'application/json' }); const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = 'presupuestos-herreria-respaldo-' + hoy() + '.json'; document.body.appendChild(a); a.click(); a.remove(); };
IN.importar = async el => {
  const f = el.files[0]; if (!f) return;
  try { const d = JSON.parse(await f.text()); if (!d || !Array.isArray(d.usuarios) || !Array.isArray(d.presupuestos)) throw new Error('no es un respaldo de esta app');
    if (!confirm('Esto reemplaza todos los datos de este dispositivo por los del respaldo. ¿Seguir?')) return;
    st = Object.assign(estadoVacio(), d); save(); yo = st.usuarios.find(u => u.id === yo.id) || null; render(); toast('Respaldo cargado');
  } catch (e) { toast('No pude leer el respaldo: ' + e.message); }
};

/* ----- más (celular) ----- */
function vMas() {
  const it = yo.rol === 'taller' ? [['corte', '✂', 'Lista de corte']] : [['modelos', '✦', 'Modelos e ideas'], ['corte', '✂', 'Lista de corte'], ['clientes', '☺', 'Clientes']].concat(can('usuarios') ? [['usuarios', '⚙', 'Usuarios y ajustes']] : []);
  return `<div class="hero"><div class="hi">${ROLES[yo.rol]}</div><div class="nm" style="margin:2px 0 0">${esc(yo.nombre)}</div></div><div class="lst">${it.map(([h, i, t]) => `<a class="it" data-go="${h}"><div class="ic">${i}</div><div class="tx"><b>${t}</b></div><span class="mut">›</span></a>`).join('')}
<a class="it" data-act="salir"><div class="ic" style="background:#EEF0F2;color:#4A535C">⇄</div><div class="tx"><b>Cambiar de usuario</b></div><span class="mut">›</span></a></div><div class="mut sm" style="text-align:center;margin-top:16px">Versión ${VERSION}</div>`;
}

const VISTAS = { inicio: vInicio, presupuestos: vPresupuestos, nuevo: vNuevo, p: vEditor, precios: vPrecios, modelos: vModelos, corte: vCorte, clientes: vClientes, usuarios: vUsuarios, mas: vMas };

/* ----- arranque ----- */
(async () => {
  try { await DB.open(); st = await DB.get('estado'); } catch (e) { document.body.innerHTML = '<div style="padding:30px">Este navegador no deja guardar datos (¿modo privado?). Abrí la app en una ventana normal.</div>'; return; }
  st = st ? Object.assign(estadoVacio(), st, { empresa: Object.assign(estadoVacio().empresa, st.empresa) }) : estadoVacio();
  if (st.materiales.some(m => m.proveedor === 'Proveedor ejemplo')) { st.matBorrados = st.matBorrados || []; let n = 0; for (const m of materialesNuevos()) if (!mat(m.id) && !st.matBorrados.includes(m.id)) { st.materiales.push(m); n++; } if (n) save(); }
  const id = sessionStorage.getItem('herreria-yo'); yo = st.usuarios.find(u => u.id === id) || null;
  render();
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => { });
})();
