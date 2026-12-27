/* Presupuestos Herrería · v0.6.1
   Los datos quedan guardados en este dispositivo (IndexedDB) hasta que se conecte una base de datos. */
'use strict';
const VERSION = '0.6.1';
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
    v: 1, seq: 0, usuarios: [], materiales: [], clientes: [], presupuestos: [], retazos: [],
    empresa: { nombre: '', tel: '', direccion: '', condiciones: 'Seña 50 % al aceptar. Saldo contra entrega.', moModo: 'horas', moFactor: 100, validez: 10, iva: 22, valorHora: 650, margen: 15, kerf: 3, entrega: 12 }
  };
}
function materialesEjemplo() {
  const f = hoy(), P = 'Proveedor ejemplo';
  const pf = (id, nombre, barra, metro) => ({ id, nombre, tipo: 'perfil', largo: 6, barra, metro, unidad: 0, kgm: KGM[id] || 0, proveedor: P, act: f });
  const un = (id, nombre, tipo, unidad) => ({ id, nombre, tipo, largo: 0, barra: 0, metro: 0, unidad, kg: KGH[id] || 0, proveedor: P, act: f });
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
  const un = (id, nombre, tipo, unidad) => ({ id, nombre, tipo, largo: 0, barra: 0, metro: 0, unidad, kg: KGH[id] || 0, proveedor: P, act: f });
  return [un('ch32', 'Chapa 3,2 mm (1,22 × 2,44 m)', 'hoja', 9800), un('chim', 'Caño de chimenea 4" × 1 m', 'unidad', 1200),
    un('refr', 'Ladrillo refractario', 'unidad', 180), un('manija', 'Manija para puerta de estufa', 'unidad', 250),
    un('altatemp', 'Pintura alta temperatura', 'litro', 1400), un('regaton', 'Regatón', 'unidad', 25), un('placa', 'Placa base para poste', 'unidad', 180), un('vidrio', 'Vidrio vitrocerámico para puerta de estufa', 'unidad', 2900), un('cordon', 'Cordón cerámico para puerta (2 m)', 'unidad', 450), un('mariposa', 'Regulador de tiro 4" (mariposa)', 'unidad', 650), un('chtrap', 'Chapa trapezoidal galvanizada (metro lineal, 1,10 m de ancho)', 'unidad', 520), un('autop', 'Tornillos autoperforantes (caja de 100)', 'unidad', 650)];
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
  corredizo: { nombre: 'Portón corredizo', ic: '▭', def: { union: 'inglete', ancho: 3.5, alto: 1.8, relleno: 'barrotes', sep: 0.12, marco: 'c4040', barrote: 'c2020', tablilla: 't4020', travesano: 1, riel: 'ang112' } },
  batiente: { nombre: 'Portón batiente (2 hojas)', ic: '◫', def: { union: 'inglete', ancho: 3.0, alto: 1.8, relleno: 'barrotes', sep: 0.12, marco: 'c4040', barrote: 'c2020', tablilla: 't4020', travesano: 1, hojas: 2 } },
  reja: { nombre: 'Reja de ventana', ic: '▦', def: { union: 'inglete', ancho: 1.2, alto: 1.0, relleno: 'barrotes', sep: 0.11, marco: 'pl114', barrote: 'r12', tablilla: 'pl1', travesano: 0, cantidad: 1 } },
  baranda: { nombre: 'Baranda', ic: '┅', def: { largo: 6, alto: 0.9, postes: 1.5, sep: 0.11, pasamanos: 'cr112', poste: 'c4040', barrote: 'c2020', inferior: 'c3030' } },
  mesa: { nombre: 'Mesa (estructura)', ic: '╥', def: { union: 'inglete', largo: 1.8, ancho: 0.9, alto: 0.75, pata: 'c4040', marco: 'c4040', inferior: 'c3030', travesano: 1 } },
  estanteria: { nombre: 'Estantería', ic: '☰', def: { ancho: 0.9, alto: 1.8, prof: 0.35, estantes: 5, montante: 'ang1', estante: 'ang1' } },
  estufa: { nombre: 'Estufa a leña de chapa', ic: '♨', def: { ancho: 0.5, prof: 0.45, alto: 0.7, pata: 'c3030' } },
  brasero: { nombre: 'Fogonero / brasero', ic: '◒', def: { lado: 0.8, alto: 0.35, pata: 'c3030' } },
  pergola: { nombre: 'Pérgola', ic: '⊓', def: { largo: 4, ancho: 3, alto: 2.4, postes: 2, sep: 0.4, poste: 'c6040', viga: 'c6040', correa: 't4020' } },
  salamandra: { nombre: 'Salamandra a leña (doble cámara)', ic: '♨', def: { ancho: 0.5, prof: 0.45, alto: 0.75, pata: 'c3030' } },
  parrilla: { nombre: 'Parrilla con brasero', ic: '♒', def: { largo: 1.0, ancho: 0.6, alto: 0.85, sep: 0.025, varilla: 'ang1', pata: 'c3030', brasero: 1 } },
  escalera: { nombre: 'Escalera recta', ic: '⟋', def: { alto: 2.6, ancho: 0.9, zanca: 'c6040', baranda: 1, pasamanos: 'cr112', poste: 'c3030' } },
  cochera: { nombre: 'Techo para auto (cochera)', ic: '⌂', def: { largo: 5, ancho: 3, alto: 2.4, caida: 0.2, postes: 2.5, sep: 1, poste: 'c6040', viga: 'c6040', correa: 't4020' } },
  libre: { nombre: 'Trabajo libre (medir a mano)', ic: '✎', def: {} }
};
function escalon(q) { const n = Math.max(2, Math.round(q.alto / 0.18)), ch = q.alto / n, hu = Math.min(0.30, Math.max(0.25, 0.63 - 2 * ch)), L = (n - 1) * hu; return { n, ch, hu, L, Z: Math.hypot(L, q.alto), ang: Math.round(Math.atan2(q.alto, L) * 180 / Math.PI) }; }
function generar(pl, p) {
  const pz = [], un = [], E = 0.04;
  const P = (m, largo, cant, desc, ang = '90/90') => { if (cant > 0 && largo > 0) pz.push({ id: uid(), mat: m, largo: +largo.toFixed(3), cant, desc, ang }); };
  const U = (m, cant, desc) => { if (cant > 0) un.push({ id: uid(), mat: m, cant, desc }); };
  let chapaArea = 0;
  const panel = (W, H, lbl, veces) => {
    if (p.union === 'inglete') { P(p.marco, W, 2 * veces, lbl + 'marco horizontal', '45/45'); P(p.marco, H, 2 * veces, lbl + 'marco vertical', '45/45'); }
    else { P(p.marco, W, 2 * veces, lbl + 'marco horizontal'); P(p.marco, H - 2 * E, 2 * veces, lbl + 'marco vertical'); }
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
    P(p.pata, p.alto - 0.03, 4, 'patas'); if (p.union === 'inglete') { P(p.marco, p.largo, 2, 'marco largo', '45/45'); P(p.marco, p.ancho, 2, 'marco corto', '45/45'); } else { P(p.marco, p.largo, 2, 'marco largo'); P(p.marco, p.ancho - 2 * E, 2, 'marco corto'); }
    if (p.travesano) P(p.inferior, p.largo - 2 * E, 2, 'travesaño bajo');
    P('pl1', 0.1, 6, 'planchuelas para fijar la tapa'); U('regaton', 4, '');
  } else if (pl === 'estanteria') {
    const n = Math.max(1, Math.round(p.estantes || 1));
    P(p.montante, p.alto, 4, 'montantes'); P(p.estante, p.ancho, 2 * n, 'largueros de estante'); P(p.estante, p.prof, 2 * n, 'laterales de estante');
    U('regaton', 4, '');
  } else if (pl === 'estufa') {
    const area = 2 * (p.ancho * p.alto) + 2 * (p.prof * p.alto) + 2 * (p.ancho * p.prof);
    U('ch32', Math.ceil(area / (1.22 * 2.44) * 1.15), 'cuerpo de la estufa');
    P(p.pata, 0.15, 4, 'patas'); P('ang1', p.ancho * 0.6, 2, 'marco de la puerta (horizontal)', '45/45'); P('ang1', p.alto * 0.5, 2, 'marco de la puerta (vertical)', '45/45');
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
  else if (pl === 'salamandra') {
    const A = p.ancho, B = p.prof, hc = p.alto - 0.15;
    const area = 2 * A * hc + 2 * B * hc + 2 * A * B + A * B * 0.9 + (A * B * 0.5 + 2 * B * 0.12 + 2 * A * 0.12) * 0.6;
    U('ch32', Math.ceil(area / (1.22 * 2.44) * 1.15), 'cuerpo, deflector y cajón cenicero');
    P(p.pata, 0.15, 4, 'patas');
    P('ang1', A * 0.62, 2, 'marco de la puerta (horizontal)', '45/45'); P('ang1', hc * 0.42, 2, 'marco de la puerta (vertical)', '45/45');
    P('r12', B - 0.06, Math.floor((A - 0.08) / 0.03), 'barras de la grilla (cada 3 cm)'); P('ang1', A - 0.06, 2, 'apoyo de la grilla'); P('ang1', B - 0.04, 2, 'guías del cajón cenicero');
    U('vidrio', 1, 'puerta'); U('cordon', 1, 'cierre de la puerta'); U('chim', 2, 'salida de humo 4"'); U('mariposa', 1, 'regulador de tiro');
    U('bisa', 2, 'puerta'); U('manija', 2, 'puerta y cenicero'); U('refr', Math.ceil(A * B / (0.23 * 0.115)), 'piso del hogar'); U('altatemp', 1, '');
  } else if (pl === 'parrilla') {
    const L = p.largo, A = p.ancho, H = p.alto;
    P(p.pata, H, 4, 'patas'); P(p.pata, L - 0.06, 2, 'travesaños bajos (largo)'); P(p.pata, A - 0.06, 2, 'travesaños bajos (ancho)');
    P('ang1', L, 2, 'marco de la grilla (largo)', '45/45'); P('ang1', A, 2, 'marco de la grilla (ancho)', '45/45');
    P(p.varilla, A - 0.04, Math.floor((L - 0.04) / p.sep), 'varillas en V de la grilla'); P('ang1', L, 1, 'canal para la grasa');
    U('ch32', Math.ceil((L * A + 2 * (L + A) * 0.12) / (1.22 * 2.44) * 1.1), 'batea para las brasas');
    U('chl', Math.ceil((L + 2 * A) * 0.35 / (1.22 * 2.44) * 1.1), 'paravientos atrás y a los costados');
    if (p.brasero) { P('r12', 0.45, 4 * Math.floor(0.35 / 0.04), 'brasero: barras verticales'); P('r12', 0.35, 8, 'brasero: parrilla del piso'); P('ang1', 0.35, 8, 'brasero: marcos arriba y abajo', '45/45'); P(p.pata, 0.25, 4, 'brasero: patas'); }
    U('manija', 1, ''); U('regaton', 4, ''); U('altatemp', 1, '');
  } else if (pl === 'escalera') {
    const e = escalon(p), npst = Math.max(2, Math.ceil(e.L / 1.0) + 1);
    P(p.zanca, e.Z, 2, `zancas (pendiente ${e.ang}°)`, `${e.ang}/${90 - e.ang}`);
    P('ang1', p.ancho - 0.12, 2 * (e.n - 1), 'escalones: travesaños'); P('ang1', e.hu, 2 * (e.n - 1), 'escalones: laterales', '45/45');
    U('chl', Math.ceil((e.n - 1) * p.ancho * e.hu / (1.22 * 2.44) * 1.15), 'pisadas de los escalones');
    if (p.baranda) { P(p.poste, 0.9, npst, 'postes de la baranda'); P(p.pasamanos, e.Z, 1, 'pasamanos', `${e.ang}/${90 - e.ang}`); P('c2020', e.Z, 1, 'baranda intermedia', `${e.ang}/${90 - e.ang}`); }
    U('placa', 2, 'anclaje al piso'); U('grampa', 4, 'anclaje arriba');
  } else if (pl === 'cochera') {
    const np = Math.max(1, Math.ceil(p.largo / p.postes)) + 1, nc = Math.floor(p.ancho / p.sep) + 1, nh = Math.ceil((p.largo + 0.2) / 1.0);
    P(p.poste, p.alto, np, 'postes del frente'); P(p.poste, p.alto - p.caida, np, 'postes de atrás');
    P(p.viga, p.largo, 2, 'vigas a lo largo'); P(p.viga, Math.hypot(p.ancho, p.caida), np, 'vigas con caída (de frente a atrás)');
    P(p.correa, p.largo + 0.2, nc, 'correas');
    U('chtrap', +(nh * (p.ancho + 0.3)).toFixed(1), `${nh} chapas de ${fm2(p.ancho + 0.3)} m`); U('autop', Math.max(1, Math.ceil(p.largo * p.ancho * 6 / 100)), ''); U('placa', np * 2, '');
  }
  if (chapaArea > 0) U(p.relleno === 'perforada' ? 'chp' : 'chl', Math.ceil(chapaArea / (1.22 * 2.44) * 1.1), 'relleno');
  // terminación y consumibles estimados
  const metros = pz.reduce((a, x) => a + x.largo * x.cant, 0), piezas = pz.reduce((a, x) => a + x.cant, 0);
  const sup = metros * 0.1 + chapaArea * 2;
  const litros = Math.max(1, Math.ceil(sup * 2 / 10));
  const fuego = ['estufa', 'brasero', 'salamandra', 'parrilla'].includes(pl);
  if (metros > 0 && !fuego) { U('antiox', litros, 'estimado'); U('esmalte', litros, 'estimado'); }
  if (metros > 0) { U('electr', Math.max(1, Math.ceil(metros / 80)), ''); U('disco', Math.max(1, Math.ceil(piezas / 15)), ''); }
  const horas = Math.max(2, Math.ceil(piezas * 0.25 + metros * 0.05 + chapaArea * 0.5 + ({ estufa: 8, brasero: 3, salamandra: 10, parrilla: 6, escalera: 6, cochera: 4 }[pl] || 0)));
  // si un material de la plantilla no existe en la lista, se deja igual y se marca como faltante
  return { pz, un, horas };
}

/* ---------- cálculo de cortes y costos ---------- */
function precioDe(p, m) {
  const o = (p.precios || {})[m.id] || {};
  const kg = m.porKg > 0 ? m.porKg : 0;
  const barra = kg && m.tipo === 'perfil' && m.kgm ? Math.round(m.kgm * (m.largo || 6) * kg) : m.barra, metro = kg && m.tipo === 'perfil' && m.kgm ? Math.round(m.kgm * kg) : m.metro, unidad = kg && m.tipo === 'hoja' && m.kg ? Math.round(m.kg * kg) : m.unidad;
  return { barra: o.barra ?? barra, metro: o.metro ?? metro, unidad: o.unidad ?? unidad, cambiado: !!(p.precios || {})[m.id], porKg: !!kg };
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
      while (l > L + 1e-9) { piezas.push({ l: L, desc: x.desc + ' (empalme)', entera: true, ang: '90/90' }); l -= L; }
      if (l > 1e-6) piezas.push({ l, desc: x.desc + (emp ? ' (empalme)' : ''), ang: emp ? '90/90' : (x.ang || '90/90') });
    }
    piezas.sort((a, b) => b.l - a.l);
    const disp = p.usaRetazos === false ? [] : (st.retazos || []).filter(r => r.mat === id && (!r.usadoEn || r.usadoEn === p.id)).sort((u, w) => w.largo - u.largo);
    const empaquetar = conRet => {
      const bins = conRet ? disp.map(r => ({ piezas: [], usado: 0, cap: r.largo, ret: r })) : [];
      for (const z of piezas) {
        let b = z.entera ? null : bins.find(b => !b.llena && b.usado + (b.piezas.length ? kerf : 0) + z.l <= (b.cap || L) + 1e-9);
        if (!b) { b = { piezas: [], usado: 0, llena: !!z.entera }; bins.push(b); } else if (b.piezas.length) b.usado += kerf;
        b.piezas.push(z); b.usado += z.l;
      }
      const usados = bins.filter(b => b.piezas.length);
      let costo = 0, costoBarras = 0, nBarras = 0, metros = 0, sobra = 0, nRet = 0;
      for (const b of usados) {
        if (b.ret) { b.compra = 'retazo'; nRet++; continue; }
        const porMetro = pr.metro > 0 ? b.usado * pr.metro : Infinity;
        costoBarras += pr.barra;
        const usaMetro = p.compra !== 'barras' && porMetro < pr.barra;
        b.compra = usaMetro ? 'metro' : 'barra';
        if (usaMetro) { costo += porMetro; metros += b.usado; } else { costo += pr.barra; nBarras++; sobra += L - b.usado; }
      }
      return { bins: usados, costo: Math.round(costo), costoBarras: Math.round(costoBarras), nBarras, metros, sobra, nRet };
    };
    const con = empaquetar(disp.length > 0), sin = disp.length ? empaquetar(false) : con;
    const total = piezas.reduce((a, z) => a + z.l, 0);
    perfiles.push({ m, pr, ...con, ahorroRet: Math.max(0, sin.costo - con.costo), costoBarras: sin.costoBarras, total, nPiezas: piezas.length });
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
  const sub0 = mat$ + margen + mo + coloc, desc = Math.round(sub0 * (p.descuento || 0) / 100), sub = sub0 - desc;
  const iva = Math.round(sub * (p.iva ?? st.empresa.iva) / 100);
  return { perfiles, unidades, faltan, mat$, soloBarras, margen, mo, moModo, moFactor, hierro$, coloc, sub0, desc, sub, iva, total: sub + iva, ahorroRet: perfiles.reduce((s, r) => s + (r.ahorroRet || 0), 0) };
}
function compraTexto(r) {
  const a = [];
  if (r.nRet) a.push(r.nRet + (r.nRet === 1 ? ' retazo' : ' retazos'));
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
  ['salamandra', 'salamandra', 'Salamandra doble cámara', 'Chapa 3,2 mm, deflector, grilla, cenicero y vidrio', 'Estufas y fuego'],
  ['parrilla', 'parrilla', 'Parrilla con brasero', 'Grilla en V, batea, paravientos y brasero', 'Estufas y fuego'],
  ['escalera', 'escalera', 'Escalera recta con baranda', 'Zancas, escalones de chapa y pasamanos', 'Exterior'],
  ['cochera', 'cochera', 'Techo para auto', 'Postes, vigas, correas y chapa trapezoidal', 'Exterior'],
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
    ? [['inicio', '⌂', 'Inicio'], ['corte', '✂', 'Lista de corte'], ['herramientas', '📐', 'Ángulos y chapa']]
    : [['inicio', '⌂', 'Inicio'], ['presupuestos', '▤', 'Presupuestos'], ['nuevo', '＋', 'Nuevo presupuesto'], ['precios', '▦', 'Materiales y precios'], ['modelos', '✦', 'Modelos e ideas'], ['corte', '✂', 'Lista de corte'], ['compra', '🛒', 'Lista de compra'], ['herramientas', '📐', 'Ángulos y chapa'], ['resultados', '📈', '¿Cuánto ganaste?'], ['clientes', '☺', 'Clientes']]
      .concat(can('usuarios') ? [['usuarios', '⚙', 'Usuarios y ajustes']] : []);
  const r = ruta[0] === 'p' ? 'presupuestos' : ruta[0];
  const sb = it.map(([h, i, t]) => `<a data-go="${h}" class="${r === h ? 'on' : ''}"><span>${i}</span>${t}</a>`).join('');
  const bnIt = yo.rol === 'taller' ? it.slice(0, 2).concat([['mas', '≡', 'Más']]) : [it[0], it[1], it[2], it[3], ['mas', '≡', 'Más']];
  const bn = bnIt.map(([h, i, t]) => `<a data-go="${h}" class="${h === 'nuevo' ? 'fab ' : ''}${r === h || (h === 'mas' && ['modelos', 'corte', 'clientes', 'usuarios', 'mas', 'compra', 'herramientas', 'resultados'].includes(r)) ? 'on' : ''}"><b>${i}</b>${t.replace(' presupuesto', '').replace('Materiales y precios', 'Precios').replace('Presupuestos', 'Lista')}</a>`).join('');
  const tit = { inicio: 'Inicio', presupuestos: 'Presupuestos', p: 'Presupuesto', precios: 'Materiales y precios', modelos: 'Modelos e ideas', corte: 'Lista de corte', clientes: 'Clientes', usuarios: 'Usuarios y ajustes', mas: 'Más', compra: 'Lista de compra', herramientas: 'Ángulos y chapa', resultados: 'Resultados' }[ruta[0]] || 'Presupuestos Herrería';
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
  if (ruta[0] === 'recibo') { root.innerHTML = vRecibo(ruta[1], ruta[2]); return; }
  if (ruta[0] === 'plantilla') { root.innerHTML = vPlantilla(); return; }
  if (ruta[0] === 'hojaplano') { root.innerHTML = vHojaPlano(ruta[1]); return; }
  if (yo.rol === 'taller' && !['inicio', 'corte', 'mas', 'herramientas'].includes(ruta[0])) ruta = ['corte'];
  const v = VISTAS[ruta[0]] || VISTAS.inicio;
  const m = menu();
  const html = v();
  root.innerHTML = `${m.tb}<div class="app">${m.sb}<div class="mn">
${html}</div></div>${m.bn}`;
  if (ruta[0] === 'p' && ruta[2] === 'plano') initPlano();
  initVista3d();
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
  const enCurso = ps.filter(p => p.estado === 'aceptado' && !(p.etapas || {}).colocado), porCobrar = ps.filter(p => p.estado === 'aceptado').reduce((s, p) => s + Math.max(0, calcular(p).total - cobrado(p)), 0);
  const kp = [['Presupuestos este mes', delMes.length, '$ ' + fmt(delMes.reduce((a, p) => a + calcular(p).total, 0)) + ' en total', 'mut'],
    ['Aceptados', acept.length, env.length ? Math.round(acept.length / env.length * 100) + ' % de los enviados' : 'Todavía ninguno enviado', 'ok'],
    ['Esperando respuesta', esperando.length, viejos.length ? viejos.length + ' con más de 7 días' : 'Ninguno atrasado', viejos.length ? 'wa' : 'mut'],
    ['Por cobrar', '$ ' + fmt(porCobrar), enCurso.length ? enCurso.length + (enCurso.length === 1 ? ' obra en curso' : ' obras en curso') : 'Nada pendiente', porCobrar ? 'wa' : 'ok']];
  const col = { mut: '#6A747E', ok: '#1D7A3A', wa: '#8A5A00', er: '#B02A1B' };
  const hora = new Date().getHours(), saludo = hora < 12 ? 'Buen día' : hora < 20 ? 'Buenas tardes' : 'Buenas noches';
  return `<div class="hd solod"><div><h1>Inicio</h1><p>${esc(st.empresa.nombre)}</p></div>${can('presupuestar') ? '<a class="bt pr" data-go="nuevo">＋ Nuevo presupuesto</a>' : ''}</div>
<div class="hero solom"><div class="hi">${saludo}, ${esc(yo.nombre)}</div><div class="nm">${esc(st.empresa.nombre || 'Presupuestos Herrería')}</div>${can('presupuestar') ? '<a class="bt pr" data-go="nuevo">＋ Nuevo presupuesto</a>' : ''}</div>
<div class="g g4 kp" style="margin-bottom:14px">${kp.map(([a, b, c, k]) => `<div class="kpi"><div class="l">${a}</div><div class="v">${b}</div><div class="s" style="color:${col[k]}">${c}</div></div>`).join('')}</div>
${!st.materiales.length ? `<div class="note">Todavía no hay materiales en la lista de precios. <a data-go="precios" href="#">Cargalos acá</a>, a mano o desde un Excel.</div>` : ''}
${enCurso.length ? `<div class="sec">Obras en curso</div><div class="lst" style="margin-bottom:6px">${enCurso.map(p => { const c = calcular(p), sal = Math.max(0, c.total - cobrado(p)), et = ETAPAS.filter(([k]) => (p.etapas || {})[k]).length, dE = p.entrega ? Math.ceil((new Date(p.entrega + 'T12:00:00') - new Date(hoy() + 'T12:00:00')) / 864e5) : null;
  return `<a class="it" data-go="p/${p.id}/obra"><div class="ic">${ICONO[p.plantilla] || '▭'}</div><div class="tx"><b>${esc(cli(p.cliente)?.nombre || titulo(p))}</b><span>${et} de 5 pasos${dE !== null ? ' · entrega ' + (dE > 0 ? 'en ' + dE + ' días' : dE === 0 ? 'hoy' : 'atrasada') : ''}</span></div><div class="mo"><b>$ ${fmt(sal)}</b><span class="mut sm">por cobrar</span></div></a>`; }).join('')}</div>` : ''}
${pv.length ? `<div class="note">${pv.length} precios tienen más de 30 días. <a href="#" data-go="precios">Revisalos en Precios</a>.</div>` : ''}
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
const dibDe = p => ({ salamandra: 'estufa', parrilla: 'brasero', escalera: 'baranda', cochera: 'pergola' })[p.plantilla] || (['baranda', 'mesa', 'estanteria', 'estufa', 'brasero', 'pergola'].includes(p.plantilla) ? p.plantilla : (p.params?.relleno || 'barrotes'));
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
  if (p.plantilla === 'salamandra') return `Salamandra a leña ${fm2(q.ancho)} × ${fm2(q.alto)} m`;
  if (p.plantilla === 'parrilla') return `Parrilla ${fm2(q.largo)} × ${fm2(q.ancho)} m`;
  if (p.plantilla === 'escalera') return `Escalera de ${escalon(q).n - 1} escalones (${fm2(q.alto)} m)`;
  if (p.plantilla === 'cochera') return `Techo para auto ${fm2(q.largo)} × ${fm2(q.ancho)} m`;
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
  const tabs = [['datos', '1. Trabajo'], ['plano', '2. Plano y medidas'], ['materiales', '3. Materiales'], ['presupuesto', '4. Presupuesto'], ['cortes', 'Lista de corte'], ['obra', 'Obra y cobros']];
  const e = ESTADOS[p.estado] || ESTADOS.borrador;
  const sig = { datos: ['plano', 'Medidas →'], plano: ['materiales', 'Materiales →'], materiales: ['presupuesto', 'Presupuesto →'], presupuesto: ['print', 'PDF'], cortes: ['obra', 'Obra →'], obra: ['cortes', 'Cortes'] }[tab] || ['materiales', 'Materiales →'];
  const totbar = `<div class="totbar noprint"><div><div class="l">Total con IVA</div><div class="v">$ ${fmt(calcular(p).total)}</div></div><a class="bt pr" data-go="${sig[0] === 'print' ? 'print/' + p.id : 'p/' + p.id + '/' + sig[0]}">${sig[1]}</a></div>`;
  const head = `<div class="hd edh"><div><h1>N.º ${String(p.num).padStart(4, '0')} · ${esc(titulo(p))}</h1><p>${esc(cli(p.cliente)?.nombre || 'Sin cliente')} · ${fecha(p.fecha)} · <span class="pl ${e[1]}">${e[0]}</span></p></div>
<div class="row"><span class="tot">$ ${fmt(calcular(p).total)}</span></div></div>
<div class="tabs">${tabs.map(([k, t]) => `<a data-go="p/${p.id}/${k}" class="${tab === k ? 'on' : ''}">${t}</a>`).join('')}</div>`;
  const body = { datos: edDatos, plano: edPlano, materiales: edMateriales, presupuesto: edPresupuesto, cortes: edCortes, obra: edObra }[tab] || edDatos;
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
    if (tipo === 'union') return `<div><label class="f">${t}</label><select data-in="param" data-k="${k}" data-t="s"><option value="inglete" ${q[k] === 'inglete' ? 'selected' : ''}>A 45° (inglete)</option><option value="tope" ${q[k] !== 'inglete' ? 'selected' : ''}>A tope (90°)</option></select></div>`;
    if (tipo === 'sn') return `<div><label class="f">${t}</label><select data-in="param" data-k="${k}" data-t="s"><option value="1" ${q[k] ? 'selected' : ''}>Sí</option><option value="0" ${!q[k] ? 'selected' : ''}>No</option></select></div>`;
  };
  const rel = q.relleno;
  const campos = [campo('ancho', 'Ancho total (m)'), campo('largo', 'Largo (m)'), campo('alto', 'Alto (m)'), campo('hojas', 'Cantidad de hojas'), campo('cantidad', 'Cantidad de rejas iguales'), campo('relleno', 'Relleno', 'rel'),
    campo('sep', pl === 'parrilla' ? 'Separación entre varillas (m)' : pl === 'cochera' ? 'Separación entre correas (m)' : pl === 'pergola' ? 'Separación entre correas (m)' : pl === 'baranda' ? 'Separación entre barrotes (m)' : (rel === 'tablillas' ? 'Separación entre tablillas (m)' : 'Separación entre barrotes (m)')),
    campo('postes', 'Distancia entre postes (m)'), campo('marco', 'Perfil del marco', 'perfil'), campo('union', 'Esquinas del marco', 'union'),
    ['barrotes', 'lanza', 'mixto', undefined].includes(rel) ? campo('barrote', 'Perfil de barrotes', 'perfil') : '', rel === 'tablillas' ? campo('tablilla', 'Perfil de tablillas', 'perfil') : '',
    campo('travesano', pl === 'mesa' ? 'Travesaño bajo' : 'Travesaño en el medio', 'sn'), campo('riel', 'Perfil del riel', 'perfil'), campo('pasamanos', 'Pasamanos', 'perfil'), campo('poste', 'Postes', 'perfil'), campo('inferior', pl === 'mesa' ? 'Travesaño bajo' : 'Caño inferior', 'perfil'),
    campo('prof', 'Profundidad (m)'), campo('lado', 'Lado (m)'), campo('estantes', 'Cantidad de estantes'), campo('pata', 'Perfil de patas', 'perfil'),
    campo('montante', 'Montantes', 'perfil'), campo('estante', 'Perfil de estantes', 'perfil'), campo('viga', 'Vigas', 'perfil'), campo('correa', 'Correas', 'perfil'), campo('caida', 'Caída del techo hacia atrás (m)'), campo('varilla', 'Varillas de la grilla', 'perfil'), campo('brasero', 'Brasero al costado', 'sn'), campo('zanca', 'Zancas', 'perfil'), campo('baranda', 'Baranda de un lado', 'sn')].join('') + (pl === 'escalera' ? (e => `<div class="note" style="grid-column:1/-1">Sale con ${e.n} alturas de ${fm2(e.ch * 100)} cm y pisadas de ${Math.round(e.hu * 100)} cm, ${fm2(e.L)} m de largo en planta y ${e.ang}° de pendiente.</div>`)(escalon(q)) : '');
  return `<div class="g side"><div>
<div class="cd"><h3>Cliente y obra</h3><div class="g g2"><div><label class="f">Cliente</label><select data-in="pcli"><option value="">— Elegir —</option>${st.clientes.map(c => `<option value="${c.id}" ${c.id === p.cliente ? 'selected' : ''}>${esc(c.nombre)}</option>`).join('')}<option value="__nuevo">＋ Cliente nuevo…</option></select></div>
<div><label class="f">Obra o dirección</label><input type="text" value="${esc(p.obra)}" data-in="pcampo" data-k="obra"></div></div>
<label class="f">Título del trabajo (si lo dejás vacío se arma solo)</label><input type="text" value="${esc(p.titulo || '')}" placeholder="${esc(titulo({ ...p, titulo: '' }))}" data-in="pcampo" data-k="titulo"></div>
<div class="cd"><h3>¿Qué trabajo es?</h3><div class="pick">${Object.entries(PLANT).map(([k, t]) => `<button data-act="plantilla" data-v="${k}" class="${pl === k ? 'on' : ''}"><span style="margin-right:6px">${t.ic}</span>${t.nombre}</button>`).join('')}</div></div>
${pl !== 'libre' ? `<div class="cd"><h3>Medidas y perfiles</h3><div class="g g3">${campos}</div>
<div class="row" style="margin-top:14px"><span class="mut sm sp">Al cambiar una medida se recalculan las piezas. Lo que midas a mano en el plano se mantiene.</span><a class="bt dk" data-go="p/${p.id}/materiales">Ver materiales →</a></div></div>`
      : `<div class="cd"><h3>Trabajo libre</h3><div class="mut">Agregá las piezas midiendo sobre el plano o a mano en la pestaña Materiales.</div><div class="row" style="margin-top:12px"><a class="bt dk" data-go="p/${p.id}/plano">Medir en el plano →</a><a class="bt" data-go="p/${p.id}/materiales">Cargar piezas a mano</a></div></div>`}
</div><div>${cardVista(p)}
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
<td data-l="Ángulo de corte">${ed ? `<select data-in="pz" data-id="${x.id}" data-k="ang">${(a => a.includes(x.ang || '90/90') ? a : a.concat(x.ang))(ANGS.map(g => g.replace(',', '.'))).map(g => `<option value="${g}" ${(x.ang || '90/90') === g ? 'selected' : ''}>${g.replace(/\./g, ',')}°</option>`).join('')}</select>` : angTxt(x.ang)}</td>
<td class="x">${ed ? `<a class="bt sm rd" data-act="quitarPz" data-id="${x.id}">✕</a>` : ''}</td></tr>`;
  const precioIn = (m, k, v) => ed ? `<input class="nm" type="text" inputmode="numeric" value="${fmt(v)}" data-in="precio" data-id="${m.id}" data-k="${k}">` : fmt(v);
  return `<div class="g side"><div>
<div class="cd"><h3>Piezas a cortar</h3><div class="tw"><table class="rt"><tr><th>Perfil</th><th>Para qué</th><th class="n">Largo m</th><th class="n">Cant.</th><th>Ángulo</th><th></th></tr>${(p.piezas || []).map(filaPz).join('') || '<tr><td colspan="6" class="mut">Sin piezas.</td></tr>'}</table></div>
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
${(st.retazos || []).length ? `<div class="cd" style="${c.ahorroRet ? 'background:#F0F8F2' : ''}"><h3>Retazos guardados</h3><label class="row2" style="border:0;cursor:pointer" data-act="usaRet">${p.usaRetazos !== false ? '☑' : '☐'} Usar primero los retazos que tengo</label>${c.ahorroRet ? `<div class="sm"><b>Ahorrás $ ${fmt(c.ahorroRet)}</b> usando ${c.perfiles.reduce((s, r) => s + (r.nRet || 0), 0)} retazos.</div>` : '<div class="mut sm">Ningún retazo sirve para estas piezas.</div>'}</div>` : ''}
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
ACT.usaRet = () => { const p = cur(); p.usaRetazos = p.usaRetazos === false; save(); render(); };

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
${p.plantilla !== 'libre' ? `<div class="modelo" style="width:220px">${p.pdf3d !== false && cajas(p).length ? vistaPlano(p, vistaDe(p), 300, 220, { pdf: true }) : dibujo(rel, 220, 130)}</div>` : ''}</div>
<table><tr><th>Concepto</th><th class="n">Importe $</th></tr>
${p.mostrarDetalle ? detalle.map(([a, b]) => `<tr><td class="sm">${esc(a)}</td><td class="n sm">${fmt(b)}</td></tr>`).join('') : ''}
<tr><td>Materiales</td><td class="n">${fmt(c.mat$ + c.margen)}</td></tr>
${c.mo ? `<tr><td>${c.moModo === 'hierro' ? 'Mano de obra' : `Fabricación (${fm2(p.horas)} h)`}</td><td class="n">${fmt(c.mo)}</td></tr>` : ''}
${c.coloc ? `<tr><td>Colocación en obra</td><td class="n">${fmt(c.coloc)}</td></tr>` : ''}
${c.desc ? `<tr><td>Descuento ${fm2(p.descuento).replace(',00', '')} %</td><td class="n">− ${fmt(c.desc)}</td></tr>` : ''}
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
  if (p.plantilla === 'salamandra') return `Doble cámara en chapa 3,2 mm con deflector de humo, grilla de hierro redondo, cajón cenicero, puerta con vidrio vitrocerámico y cordón cerámico, regulador de tiro y salida de 4". Piso de ladrillo refractario. Pintura de alta temperatura.`;
  if (p.plantilla === 'parrilla') return `Grilla en V con ${n(q.varilla)} cada ${Math.round(q.sep * 1000) / 10} cm y canal para la grasa, batea de chapa 3,2 mm, paravientos atrás y a los costados${q.brasero ? ', brasero lateral de hierro redondo' : ''}. Pintura de alta temperatura.`;
  if (p.plantilla === 'escalera') { const e = escalon(q); return `${e.n} alturas de ${fm2(e.ch * 100).replace(/,00$/, '')} cm y pisadas de ${Math.round(e.hu * 100)} cm (regla: 2 alturas + 1 pisada = 63 cm), zancas ${n(q.zanca)} a ${e.ang}°, escalones de chapa${q.baranda ? ', baranda con pasamanos ' + n(q.pasamanos) : ''}. Antióxido y esmalte.`; }
  if (p.plantilla === 'cochera') return `Postes ${n(q.poste)} cada ${fm2(q.postes)} m, vigas ${n(q.viga)}, correas ${n(q.correa)} cada ${fm2(q.sep)} m y chapa trapezoidal galvanizada con ${Math.round(q.caida * 100)} cm de caída hacia atrás. Antióxido y esmalte.`;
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
<tr><td>Descuento</td><td class="n">${inp('descuento', p.descuento || 0, ' %')}</td></tr>
<tr><td>IVA</td><td class="n">${inp('iva', p.iva ?? E.iva, ' %')}</td></tr></table>${c.desc && mg ? `<div class="note" style="margin:8px 0 0">Con este descuento tu ganancia en materiales queda en $ ${fmt(c.margen - c.desc)}.</div>` : ''}</div>
${mg ? `<div class="cd"><h3>Ganancia estimada</h3><div class="k">$ ${fmt(c.margen)} <span class="mut" style="font-size:13px;font-weight:500">+ mano de obra $ ${fmt(c.mo)}</span></div><div class="mut sm">Solo lo ve el dueño</div></div>` : ''}
${cardVersiones(p)}
${cajas(p).length ? `<div class="cd"><h3>Dibujo en el PDF</h3><label class="sm" style="display:block;cursor:pointer" data-act="pdf3d" data-v="1">${p.pdf3d !== false ? '◉' : '○'} Vista 3D (como la dejaste en Trabajo)</label><label class="sm" style="display:block;cursor:pointer;margin-top:6px" data-act="pdf3d" data-v="0">${p.pdf3d === false ? '◉' : '○'} Dibujo plano</label></div>` : ''}
<div class="cd"><h3>Detalle de materiales en el PDF</h3><label class="sm" style="display:block;cursor:pointer" data-act="detalle" data-v="1">${p.mostrarDetalle ? '◉' : '○'} Mostrar cada material</label><label class="sm" style="display:block;cursor:pointer;margin-top:6px" data-act="detalle" data-v="0">${!p.mostrarDetalle ? '◉' : '○'} Mostrar solo el total de materiales</label></div>
${ed ? `<div class="cd"><a class="bt sm" data-act="duplicar">Duplicar presupuesto</a> <a class="bt sm rd" data-act="borrarPres">Borrar</a></div>` : ''}</div></div>`;
}
IN.pnum = el => { const p = cur(); p[el.dataset.k] = numd(el.value); save(); render(); };
IN.estado = el => { const p = cur(); p.estado = el.value; if (el.value === 'enviado') p.enviado = hoy(); if (el.value === 'aceptado') p.aceptado = p.aceptado || hoy(); save(); render(); };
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
function edCortes(p) { return (cajas(p).length ? `<div class="row" style="margin-bottom:10px"><a class="bt" data-go="hojaplano/${p.id}">📐 Hoja de plano para el taller</a></div>` : '') + listaCorte(p); }
function listaCorte(p) {
  const c = calcular(p);
  if (!c.perfiles.length) return '<div class="cd mut">Este presupuesto no tiene perfiles para cortar.</div>';
  const grupos = {}; for (const r of c.perfiles) for (const b of r.bins) for (const z of b.piezas) { const k = z.ang || '90/90'; (grupos[k] = grupos[k] || []).push([r.m, z]); }
  const orden = Object.keys(grupos).sort((x, y) => (x === '90/90' ? -1 : y === '90/90' ? 1 : x.localeCompare(y)));
  const chip = z => `<span class="pl ${z.ang && z.ang !== '90/90' ? 'wa' : 'nu'}" style="margin:2px">${fm2(z.l)} · ${esc(z.desc)}${z.ang && z.ang !== '90/90' ? ' · ∠' + esc(z.ang.replace('/', ' y ')) + '°' : ''}</span>`;
  let n = 0;
  return `<div class="cd"><h3>Orden para cortar más rápido</h3><div class="mut sm" style="margin-bottom:6px">Así movés la sierra lo menos posible. Las piezas en ángulo se miden por el lado largo.</div>
${orden.map(k => `<div class="row2" style="align-items:flex-start"><span><b>${++n}. Sierra a ${esc(k === '45/90' ? '45° y 90°' : k.split('/')[0] + '°')}</b><div class="mut sm">${grupos[k].length} cortes${k === '45/90' ? ': una punta a 45° y la otra a 90°' : k !== '90/90' ? ' con las dos puntas en ángulo, en sentidos opuestos' : ' rectos'}</div></span><b>${grupos[k].length}</b></div>`).join('')}</div>`
  + c.perfiles.map(r => `<div class="cd"><h3>${esc(r.m.nombre)} <span class="mut sm" style="font-weight:500">· ${compraTexto(r)}</span></h3><div class="tw"><table><tr><th>Barra</th><th>Cortes</th><th class="n">Sobra</th></tr>
${r.bins.map((b, i) => `<tr><td>${b.compra === 'metro' ? '<span class="pl wa">por metro</span>' : b.compra === 'retazo' ? `<span class="pl ok">retazo ${fm2(b.cap)} m</span>` : 'Barra ' + (i + 1)}</td><td>${b.piezas.map(chip).join('')}</td><td class="n">${b.compra === 'metro' || (b.cap || r.m.largo || 6) - b.usado < 0.005 ? '—' : fm2((b.cap || r.m.largo || 6) - b.usado) + ' m'}</td></tr>`).join('')}</table></div></div>`).join('')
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
<td class="n" data-l="${m.tipo === 'hoja' ? 'Kg por hoja' : 'Kg por metro'}">${['perfil', 'hoja'].includes(m.tipo) ? (ed ? `<input class="nm" type="text" inputmode="decimal" value="${(m.tipo === 'hoja' ? m.kg : m.kgm) ? String(m.tipo === 'hoja' ? m.kg : m.kgm).replace('.', ',') : ''}" data-in="mat" data-id="${m.id}" data-k="${m.tipo === 'hoja' ? 'kg' : 'kgm'}">` : fm2(m.tipo === 'hoja' ? m.kg : m.kgm)) : '<span class="mut">—</span>'}</td>
<td class="n" data-l="$ por kg (si cobra por kilo)">${['perfil', 'hoja'].includes(m.tipo) ? (ed ? `<input class="nm" type="text" inputmode="numeric" value="${m.porKg ? fmt(m.porKg) : ''}" placeholder="—" data-in="mat" data-id="${m.id}" data-k="porKg">` : (m.porKg ? fmt(m.porKg) : '—')) : '<span class="mut">—</span>'}</td>
<td class="x"><span class="pl ${viejo ? 'wa' : 'ok'}">${fecha(m.act)}</span></td><td class="x">${ed ? `<a class="bt sm rd" data-act="borrarMat" data-id="${m.id}">✕</a>` : ''}</td></tr>`;
  };
  return `<div class="hd"><div><h1>Materiales y precios</h1><p>Cada perfil tiene precio por barra de 6 m y por metro cortado. Si el proveedor no vende por metro, dejalo vacío.</p></div>
${ed ? `<div class="row"><a class="bt" data-act="plantillaExcel">⬇ Plantilla Excel</a><label class="bt" style="cursor:pointer">⬆ Subir lista en Excel<input type="file" accept=".xlsx,.xls,.csv" data-in="excel" hidden></label><a class="bt pr" data-act="nuevoMat">＋ Material</a></div>` : ''}</div>
${!ed ? '<div class="note">Solo el dueño puede cambiar la lista. Podés cambiar un precio para un presupuesto puntual desde su pestaña Materiales.</div>' : ''}
<div class="cd" style="padding:0"><div class="tw"><table class="rt"><tr><th>Material</th><th>Tipo</th><th class="n">Barra 6 m $</th><th class="n">Por metro $</th><th class="n">Por unidad / hoja / litro $</th><th class="n">Kg</th><th class="n">$ por kg</th><th>Actualizado</th><th></th></tr>
${st.materiales.map(fila).join('') || '<tr><td colspan="9" class="mut">La lista está vacía.</td></tr>'}</table></div></div>
<div class="note">Si tu proveedor cobra por kilo, poné el precio del kilo: la app calcula sola el precio de la barra, del metro o de la hoja con el peso. Si lo dejás vacío, usa los precios de las otras columnas.</div>
${cardRetazos()}
<div class="note">El Excel tiene que tener estas columnas: Material, Tipo (perfil, hoja, unidad o litro), Precio barra, Precio metro, Precio unidad y Proveedor. Las columnas Peso kg y Precio por kg son opcionales. Si un material ya existe con el mismo nombre, se actualiza su precio.</div>`;
}
IN.mat = el => { const m = mat(el.dataset.id), k = el.dataset.k; if (!m) return; m[k] = ['barra', 'metro', 'unidad', 'porKg'].includes(k) ? num(el.value) : ['kgm', 'kg'].includes(k) ? numd(el.value) : el.value; if (k === 'tipo' && el.value === 'perfil') m.largo = m.largo || 6; m.act = hoy(); save(); render(); };
ACT.nuevoMat = () => { st.materiales.unshift({ id: uid(), nombre: 'Material nuevo', tipo: 'perfil', largo: 6, barra: 0, metro: 0, unidad: 0, proveedor: '', act: hoy() }); save(); render(); };
ACT.borrarMat = el => { const m = mat(el.dataset.id); const usado = st.presupuestos.some(p => (p.piezas || []).concat(p.unidades || []).some(x => x.mat === m.id)); if (!confirm(usado ? `«${m.nombre}» se usa en presupuestos guardados. Si lo borrás, esas piezas quedan sin precio. ¿Borrarlo igual?` : `¿Borrar «${m.nombre}»?`)) return; st.matBorrados = (st.matBorrados || []).concat(m.id); st.materiales = st.materiales.filter(x => x.id !== m.id); save(); render(); };
ACT.plantillaExcel = () => {
  const filas = [['Material', 'Tipo', 'Precio barra', 'Precio metro', 'Precio unidad', 'Proveedor', 'Peso kg', 'Precio por kg']].concat(st.materiales.map(m => [m.nombre, m.tipo, m.barra || '', m.metro || '', m.unidad || '', m.proveedor || '', (m.tipo === 'hoja' ? m.kg : m.kgm) || '', m.porKg || '']));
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
      const peso = numd(col(r, 'peso')), pkg = num(col(r, 'precio por kg', 'precio kg'));
      if (peso) v[tipo === 'hoja' ? 'kg' : 'kgm'] = peso; if (pkg) v.porKg = pkg;
      const prov = String(col(r, 'proveedor')).trim() || f.name.replace(/\.[^.]+$/, '');
      const m = st.materiales.find(x => norm(x.nombre) === norm(nombre));
      if (m) { Object.assign(m, { tipo, ...v, proveedor: prov, act: hoy() }); act++; }
      else { st.materiales.push({ id: uid(), nombre, tipo, largo: tipo === 'perfil' ? 6 : 0, ...v, proveedor: prov, act: hoy() }); nuevos++; }
    }
    save(); render(); toast(`Lista cargada: ${act} actualizados, ${nuevos} nuevos`);
  } catch (e) { toast('No pude leer ese archivo: ' + e.message); }
};

/* ----- modelos sugeridos ----- */
function miniatura(plt, rel) {
  const params = JSON.parse(JSON.stringify(PLANT[plt]?.def || {})); if (rel && params.relleno !== undefined) params.relleno = rel;
  const s = PLANT[plt] && plt !== 'libre' ? vistaPlano({ id: 'mini', plantilla: plt, params }, { ...VISTAS3D.inicio, z: 1, persona: false }, 300, 190, { pdf: true, fit: true }) : '';
  return s || dibujo(rel);
}
function vModelos() {
  const q = ui.mq ?? 'portón corredizo moderno', cat = ui.mcat || 'Ideas y novedades';
  const mis = st.presupuestos.filter(p => p.estado === 'aceptado' && p.plantilla !== 'libre');
  return `<div class="hd"><div><h1>Modelos e ideas</h1><p>Elegí un diseño como base y la app arma las piezas.</p></div></div>
<div class="tabs">${['Ideas y novedades', ...MODELOS_CAT].map(c => `<a data-act="mcat" data-v="${c}" class="${cat === c ? 'on' : ''}">${c}</a>`).join('')}</div>
${cat === 'Ideas y novedades' ? `<div class="note">Ideas que se están viendo en la web (diciembre 2026). Tocá «Ver en la web» para ver fotos, o «Armar presupuesto» para empezar con la plantilla que más se parece. Las novedades se agregan en cada versión nueva de la app.</div>
<div class="g g3">${IDEAS.map(([t, d, plt, rel], i) => `<div class="cd modelo" style="margin:0">${dibujo(rel || (['corredizo', 'batiente', 'reja'].includes(plt) ? 'barrotes' : plt))}<div style="font-weight:700;margin:10px 0 2px">${t}</div><div class="mut sm">${d}</div>
<div class="row" style="margin-top:10px">${can('presupuestar') ? `<a class="bt pr sp" data-act="usarIdea" data-i="${i}">Armar presupuesto</a>` : ''}<a class="bt" data-act="webIdea" data-i="${i}">Ver en la web ↗</a></div></div>`).join('')}</div>`
  : `<div class="g g3">${MODELOS.map((m, i) => [m, i]).filter(([m]) => m[4] === cat).map(([[plt, rel, t, d], i]) => `<div class="cd modelo" style="margin:0">${miniatura(plt, rel)}<div style="font-weight:700;margin:10px 0 2px">${t}</div><div class="mut sm">${d}</div>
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

/* ===================== 0.4.0 ===================== */
/* ----- medidas de perfiles para 3D y kilos ----- */
const KGM = { c4040: 1.85, c3030: 1.10, c2020: 0.72, c6040: 2.36, t4020: 1.10, cr112: 1.45, ang112: 2.63, ang1: 1.19, pl1: 0.63, pl114: 1.18, r12: 0.89 };
const KGH = { chl: 29.2, chp: 20.5, ch32: 74.8 };
function medida(id) {
  const n = (mat(id)?.nombre || '').replace(/,/g, '.');
  let m = n.match(/(\d+(?:\.\d+)?)\s*x\s*(\d+(?:\.\d+)?)/i);
  if (m && +m[1] >= 10) return [m[1] / 1000, m[2] / 1000];
  m = n.match(/(\d+)\s*mm/i); if (m && /redondo/i.test(n)) return [m[1] / 1000, m[1] / 1000];
  if (/1½|1 1\/2/.test(n)) return [0.038, /planchuela/i.test(n) ? 0.006 : 0.038];
  if (/1¼|1 1\/4/.test(n)) return [0.032, /planchuela/i.test(n) ? 0.005 : 0.032];
  if (/ 1"/.test(n)) return [0.025, /planchuela/i.test(n) ? 0.004 : 0.025];
  return [0.03, 0.03];
}
const ANGS = ['90/90', '45/45', '45/90', '30/30', '22,5/22,5', '60/60'];
const angTxt = a => (a || '90/90').split('/').map(x => x + '°').join(' y ');

/* ----- vista 3D (isométrica, dibujada a mano) ----- */
const COL = { hierro: '#3B424A', chapa: '#5E6670', madera: '#A47B4F', fuego: '#E8772E', gris: '#8A939C', chim: '#6A737C' };
function cajas(p) {
  const q = p.params || {}, B = [], bx = (x, y, z, sx, sy, sz, c = 'hierro') => { if (sx > 0 && sy > 0 && sz > 0) B.push([x, y, z, sx, sy, sz, c]); };
  const panel = (x0, W, H, z0) => {
    const t = medida(q.marco)[0], r = q.relleno;
    bx(x0, 0, z0, W, t, t); bx(x0, 0, z0 + H - t, W, t, t); bx(x0, 0, z0 + t, t, t, H - 2 * t); bx(x0 + W - t, 0, z0 + t, t, t, H - 2 * t);
    const iw = W - 2 * t, ih = H - 2 * t;
    if (q.travesano && !['chapa', 'perforada', 'mixto'].includes(r)) bx(x0 + t, 0, z0 + H / 2 - t / 2, iw, t, t);
    if (r === 'barrotes' || r === 'lanza' || r === 'mixto') {
      const b = medida(q.barrote)[0], n = Math.max(1, Math.floor(iw / (q.sep || 0.12))), zb = r === 'mixto' ? z0 + t + ih / 2 : z0 + t, hb = r === 'mixto' ? ih / 2 : ih;
      for (let i = 0; i < n; i++) { const x = x0 + t + (i + 0.5) * iw / n - b / 2; bx(x, (t - b) / 2, zb, b, b, hb + (r === 'lanza' ? t + 0.08 : 0)); if (r === 'lanza') bx(x - 0.008, (t - b) / 2 - 0.008, z0 + H + 0.08, b + 0.016, b + 0.016, 0.03); }
      if (r === 'mixto') { bx(x0 + t, 0, z0 + t + ih / 2 - t / 2, iw, t, t); bx(x0 + t, t / 2 - 0.002, z0 + t, iw, 0.004, ih / 2 - t / 2, 'chapa'); }
    } else if (r === 'tablillas') {
      const [th, td] = medida(q.tablilla), n = Math.max(1, Math.floor(ih / (q.sep || 0.06)));
      for (let i = 0; i < n; i++) bx(x0 + t, (t - td) / 2, z0 + t + (i + 0.5) * ih / n - th / 2, iw, td, th);
    } else if (r === 'chapa' || r === 'perforada') bx(x0 + t, t / 2 - 0.002, z0 + t, iw, 0.004, ih, 'chapa');
  };
  const pl = p.plantilla;
  if (pl === 'corredizo') { panel(0, q.ancho, q.alto, 0.07); bx(-0.2, -0.01, 0, q.ancho * 2 + 0.2, 0.05, 0.02, 'gris'); for (const x of [0.25, q.ancho - 0.35]) bx(x, -0.005, 0.02, 0.1, 0.05, 0.05); }
  else if (pl === 'batiente') { const h = Math.max(1, Math.round(q.hojas || 2)), w = q.ancho / h; for (let i = 0; i < h; i++) panel(i * w + i * 0.01, w, q.alto, 0.03); }
  else if (pl === 'reja') panel(0, q.ancho, q.alto, 0);
  else if (pl === 'baranda') {
    const ps = medida(q.poste)[0], pd = medida(q.pasamanos)[0], id = medida(q.inferior)[0], b = medida(q.barrote)[0], np = Math.max(1, Math.ceil(q.largo / q.postes)) + 1;
    for (let i = 0; i < np; i++) bx(i * (q.largo - ps) / (np - 1), 0, 0, ps, ps, q.alto);
    bx(0, (ps - pd) / 2, q.alto, q.largo, pd, pd); bx(0, (ps - id) / 2, 0.08, q.largo, id, id);
    const n = Math.floor(q.largo / q.sep); for (let i = 1; i < n; i++) bx(i * q.largo / n, (ps - b) / 2, 0.08 + id, b, b, q.alto - 0.08 - id);
  } else if (pl === 'mesa') {
    const pt = medida(q.pata)[0], mt = medida(q.marco)[0], it = medida(q.inferior)[0], z = q.alto - 0.03;
    for (const [x, y] of [[0, 0], [q.largo - pt, 0], [0, q.ancho - pt], [q.largo - pt, q.ancho - pt]]) bx(x, y, 0, pt, pt, z - mt);
    bx(0, 0, z - mt, q.largo, mt, mt); bx(0, q.ancho - mt, z - mt, q.largo, mt, mt); bx(0, mt, z - mt, mt, q.ancho - 2 * mt, mt); bx(q.largo - mt, mt, z - mt, mt, q.ancho - 2 * mt, mt);
    if (q.travesano) { bx(pt, 0, 0.15, q.largo - 2 * pt, it, it); bx(pt, q.ancho - it, 0.15, q.largo - 2 * pt, it, it); }
    bx(-0.03, -0.03, z, q.largo + 0.06, q.ancho + 0.06, 0.035, 'madera');
  } else if (pl === 'estanteria') {
    const m = medida(q.montante)[0], n = Math.max(1, Math.round(q.estantes || 1));
    for (const [x, y] of [[0, 0], [q.ancho - m, 0], [0, q.prof - m], [q.ancho - m, q.prof - m]]) bx(x, y, 0, m, m, q.alto);
    for (let i = 0; i < n; i++) { const z = 0.08 + i * (q.alto - 0.12) / Math.max(1, n - 1); bx(0, 0, z, q.ancho, q.prof, 0.022, 'madera'); }
  } else if (pl === 'estufa') {
    const pt = medida(q.pata)[0], z = 0.15;
    for (const [x, y] of [[0.02, 0.02], [q.ancho - pt - 0.02, 0.02], [0.02, q.prof - pt - 0.02], [q.ancho - pt - 0.02, q.prof - pt - 0.02]]) bx(x, y, 0, pt, pt, z);
    bx(0, 0, z, q.ancho, q.prof, q.alto - z, 'chapa');
    bx(q.ancho * 0.18, -0.006, z + (q.alto - z) * 0.28, q.ancho * 0.64, 0.006, (q.alto - z) * 0.46, 'fuego');
    bx(q.ancho / 2 - 0.05, q.prof / 2 - 0.05, q.alto, 0.1, 0.1, 0.7, 'chim');
  } else if (pl === 'brasero') {
    const pt = medida(q.pata)[0];
    for (const [x, y] of [[0.03, 0.03], [q.lado - pt - 0.03, 0.03], [0.03, q.lado - pt - 0.03], [q.lado - pt - 0.03, q.lado - pt - 0.03]]) bx(x, y, 0, pt, pt, 0.2);
    bx(0, 0, 0.2, q.lado, q.lado, q.alto, 'chapa'); bx(0.04, 0.04, 0.2 + q.alto, q.lado - 0.08, q.lado - 0.08, 0.015, 'fuego');
  } else if (pl === 'pergola') {
    const ps = medida(q.poste)[0], [vw, vh] = medida(q.viga), [cw, ch] = medida(q.correa), np = Math.max(1, Math.ceil(q.largo / q.postes)) + 1;
    for (let i = 0; i < np; i++) for (const y of [0, q.ancho - ps]) bx(i * (q.largo - ps) / (np - 1), y, 0, ps, ps, q.alto);
    bx(0, 0, q.alto, q.largo, vh, vw); bx(0, q.ancho - vh, q.alto, q.largo, vh, vw);
    const n = Math.floor(q.largo / q.sep) + 1; for (let i = 0; i < n; i++) bx(i * (q.largo - ch) / Math.max(1, n - 1), -0.1, q.alto + vw, ch, q.ancho + 0.2, cw);
  } else if (pl === 'salamandra') {
    const pt = medida(q.pata)[0], z = 0.15, A = q.ancho, D = q.prof, hc = q.alto - z;
    for (const [x, y] of [[0.02, 0.02], [A - pt - 0.02, 0.02], [0.02, D - pt - 0.02], [A - pt - 0.02, D - pt - 0.02]]) bx(x, y, 0, pt, pt, z);
    bx(0, 0, z, A, D, hc, 'chapa');
    const dx = A * 0.19, dw = A * 0.62, dz = z + hc * 0.36, dh = hc * 0.42;
    bx(dx, -0.012, dz, dw, 0.012, 0.025); bx(dx, -0.012, dz + dh - 0.025, dw, 0.012, 0.025); bx(dx, -0.012, dz, 0.025, 0.012, dh); bx(dx + dw - 0.025, -0.012, dz, 0.025, 0.012, dh);
    bx(dx + 0.03, -0.008, dz + 0.03, dw - 0.06, 0.006, dh - 0.06, 'fuego'); bx(dx + dw + 0.01, -0.03, dz + dh / 2 - 0.04, 0.02, 0.025, 0.08);
    bx(A * 0.25, -0.01, z + 0.04, A * 0.5, 0.01, hc * 0.16); bx(A / 2 - 0.04, -0.03, z + 0.07, 0.08, 0.02, 0.02);
    bx(A / 2 - 0.05, D - 0.16, q.alto, 0.1, 0.1, 0.9, 'chim'); bx(A / 2 - 0.06, D - 0.17, q.alto + 0.25, 0.12, 0.12, 0.02);
  } else if (pl === 'parrilla') {
    const pt = medida(q.pata)[0], v = medida(q.varilla)[0], L = q.largo, A = q.ancho, H = q.alto;
    for (const [x, y] of [[0, 0], [L - pt, 0], [0, A - pt], [L - pt, A - pt]]) bx(x, y, 0, pt, pt, H);
    bx(pt, 0, 0.18, L - 2 * pt, pt, pt); bx(pt, A - pt, 0.18, L - 2 * pt, pt, pt);
    bx(0, 0, H, L, 0.025, 0.025); bx(0, A - 0.025, H, L, 0.025, 0.025); bx(0, 0, H, 0.025, A, 0.025); bx(L - 0.025, 0, H, 0.025, A, 0.025);
    const n = Math.floor((L - 0.04) / q.sep); for (let i = 1; i < n; i++) bx(i * L / n - v / 2, 0.02, H + 0.005, v, A - 0.04, v * 0.7);
    bx(0.01, 0.01, H - 0.28, L - 0.02, A - 0.02, 0.02, 'chapa');
    bx(0, A, H, L, 0.003, 0.35, 'chapa'); bx(-0.003, 0, H, 0.003, A, 0.35, 'chapa'); bx(L, 0, H, 0.003, A, 0.35, 'chapa');
    if (q.brasero) { const x0 = L + 0.1, y0 = A / 2 - 0.175, s = 0.35, z0 = 0.25;
      for (const [x, y] of [[x0, y0], [x0 + s - pt, y0], [x0, y0 + s - pt], [x0 + s - pt, y0 + s - pt]]) bx(x, y, 0, pt, pt, z0);
      bx(x0, y0, z0, s, s, 0.02); bx(x0, y0, z0 + 0.45, s, 0.02, 0.02); bx(x0, y0 + s - 0.02, z0 + 0.45, s, 0.02, 0.02); bx(x0, y0, z0 + 0.45, 0.02, s, 0.02); bx(x0 + s - 0.02, y0, z0 + 0.45, 0.02, s, 0.02);
      for (let i = 0; i < 8; i++) { const t = (i + 0.5) / 8 * s; bx(x0 + t, y0, z0, 0.012, 0.012, 0.45); bx(x0 + t, y0 + s - 0.012, z0, 0.012, 0.012, 0.45); bx(x0, y0 + t, z0, 0.012, 0.012, 0.45); bx(x0 + s - 0.012, y0 + t, z0, 0.012, 0.012, 0.45); }
      bx(x0 + 0.05, y0 + 0.05, z0 + 0.03, s - 0.1, s - 0.1, 0.03, 'fuego'); }
  } else if (pl === 'escalera') {
    const e = escalon(q), [zw, zh] = medida(q.zanca), W = q.ancho;
    for (let i = 0; i < e.n; i++) for (const y of [0, W - zh]) bx(i * e.hu, y, Math.max(0, i * e.ch - 0.1), e.hu + 0.001, zh, Math.min(0.1 + e.ch, (i + 1) * e.ch) + 0.02);
    for (let i = 1; i < e.n; i++) bx((i - 1) * e.hu, zh, i * e.ch, e.hu, W - 2 * zh, 0.03, 'chapa');
    if (q.baranda) { const ps = medida(q.poste)[0], pd = medida(q.pasamanos)[0], np = Math.max(2, Math.ceil(e.L / 1.0) + 1);
      for (let k = 0; k < np; k++) { const x = k * (e.L - ps) / (np - 1), z = x / e.L * q.alto; bx(x, -ps, z, ps, ps, 0.9); }
      const m = 12; for (let k = 0; k < m; k++) { const x = k * e.L / m, z = x / e.L * q.alto; bx(x, -ps - (pd - ps) / 2, z + 0.9, e.L / m + 0.002, pd, pd); bx(x, -ps + 0.005, z + 0.45, e.L / m + 0.002, 0.02, 0.02); } }
  } else if (pl === 'cochera') {
    const ps = medida(q.poste)[0], [vw, vh] = medida(q.viga), [cw, ch] = medida(q.correa), np = Math.max(1, Math.ceil(q.largo / q.postes)) + 1, Hb = q.alto - q.caida;
    for (let i = 0; i < np; i++) { const x = i * (q.largo - ps) / (np - 1); bx(x, 0, 0, ps, ps, q.alto); bx(x, q.ancho - ps, 0, ps, ps, Hb);
      const m = 8; for (let k = 0; k < m; k++) bx(x, k * q.ancho / m, q.alto - (k + 0.5) / m * q.caida, ps, q.ancho / m + 0.002, vw); }
    bx(0, 0, q.alto, q.largo, vh, vw); bx(0, q.ancho - vh, Hb, q.largo, vh, vw);
    const nc = Math.floor(q.ancho / q.sep) + 1; for (let k = 0; k < nc; k++) { const y = k * (q.ancho - ch) / Math.max(1, nc - 1); bx(-0.1, y, q.alto - y / q.ancho * q.caida + vw, q.largo + 0.2, ch, cw); }
    const m = 10; for (let k = 0; k < m; k++) { const y = -0.15 + k * (q.ancho + 0.3) / m; bx(-0.1, y, q.alto - Math.max(0, y) / q.ancho * q.caida + vw + cw, q.largo + 0.2, (q.ancho + 0.3) / m + 0.002, 0.008, 'chapa'); }
  }
  return B;
}
function vista3d(p, rot = 35, W = 320, H = 220) {
  const B = cajas(p); if (!B.length) return '';
  const a = rot * Math.PI / 180, e = 24 * Math.PI / 180, ca = Math.cos(a), sa = Math.sin(a), ce = Math.cos(e), se = Math.sin(e);
  const pr = (x, y, z) => { const X = x * ca - y * sa, Y = x * sa + y * ca; return [X, -(Y * se + z * ce), Y * ce - z * se]; };
  const d = [0, ce, -se], luz = [-0.45, -0.55, 0.7];
  const sh = (hex, k) => { const n = parseInt(hex.slice(1), 16), f = v => Math.max(0, Math.min(255, Math.round(v * k))); return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`; };
  const caras = []; let mnx = 1e9, mxx = -1e9, mny = 1e9, mxy = -1e9;
  for (const [x, y, z, sx, sy, sz, c] of B) {
    const v = [[x, y, z], [x + sx, y, z], [x + sx, y + sy, z], [x, y + sy, z], [x, y, z + sz], [x + sx, y, z + sz], [x + sx, y + sy, z + sz], [x, y + sy, z + sz]].map(q => pr(...q));
    const F = [[[0, 1, 5, 4], [0, -1, 0]], [[2, 3, 7, 6], [0, 1, 0]], [[1, 2, 6, 5], [1, 0, 0]], [[3, 0, 4, 7], [-1, 0, 0]], [[4, 5, 6, 7], [0, 0, 1]], [[3, 2, 1, 0], [0, 0, -1]]];
    for (const [ix, n] of F) {
      const nr = [n[0] * ca - n[1] * sa, n[0] * sa + n[1] * ca, n[2]];
      if (nr[0] * d[0] + nr[1] * d[1] + nr[2] * d[2] >= 0) continue;
      const pts = ix.map(i => v[i]); const dep = pts.reduce((s, q) => s + q[2], 0) / 4;
      const l = 0.62 + 0.45 * Math.max(0, nr[0] * luz[0] + nr[1] * luz[1] + nr[2] * luz[2]);
      caras.push([dep, pts, sh(COL[c] || COL.hierro, l)]);
      for (const q of pts) { mnx = Math.min(mnx, q[0]); mxx = Math.max(mxx, q[0]); mny = Math.min(mny, q[1]); mxy = Math.max(mxy, q[1]); }
    }
  }
  caras.sort((u, w) => w[0] - u[0]);
  const pad = 14, k = Math.min((W - 2 * pad) / (mxx - mnx || 1), (H - 2 * pad) / (mxy - mny || 1));
  const ox = (W - (mxx - mnx) * k) / 2 - mnx * k, oy = (H - (mxy - mny) * k) / 2 - mny * k;
  const poly = caras.map(([, pts, col]) => `<polygon points="${pts.map(q => (q[0] * k + ox).toFixed(1) + ',' + (q[1] * k + oy).toFixed(1)).join(' ')}" fill="${col}" stroke="${col}" stroke-width=".4"/>`).join('');
  return `<svg viewBox="0 0 ${W} ${H}" style="background:linear-gradient(#F6F4EF,#E9E6DF)">${poly}</svg>`;
}
const rotDe = p => (ui.rot || {})[p.id] ?? 35;
ACT.rot = el => { const p = cur(); ui.rot = ui.rot || {}; ui.rot[p.id] = (rotDe(p) + (+el.dataset.v) + 360) % 360; render(); };
ACT.vista = el => { ui.v2d = el.dataset.v === '2d'; render(); };
ACT.pdf3d = el => { cur().pdf3d = el.dataset.v === '1'; save(); render(); };
/* ----- vista 3D estilo plano, se maneja como AutoCAD ----- */
const VISTAS3D = {
  inicio: { az: 45, el: 35.26, n: 'Isométrica SO' }, so: { az: 45, el: 35.26, n: 'Isométrica SO' }, se: { az: -45, el: 35.26, n: 'Isométrica SE' },
  ne: { az: -135, el: 35.26, n: 'Isométrica NE' }, no: { az: 135, el: 35.26, n: 'Isométrica NO' },
  arriba: { az: 0, el: 90, n: 'Superior' }, abajo: { az: 0, el: -89.9, n: 'Inferior' }, frente: { az: 0, el: 0, n: 'Frontal' },
  atras: { az: 180, el: 0, n: 'Posterior' }, derecha: { az: -90, el: 0, n: 'Derecha' }, izquierda: { az: 90, el: 0, n: 'Izquierda' }
};
const vistaDe = p => { const v = (ui.vw || {})[p.id] || p.vista; return v ? { ...v } : { ...VISTAS3D.inicio, z: 1, px: 0, py: 0 }; };
function guardarVista(p, v) { ui.vw = ui.vw || {}; ui.vw[p.id] = v; p.vista = v; save(); }
function vistaPlano(p, v, W = 340, H = 280, o = {}) {
  const B = cajas(p); if (!B.length) return '';
  const a = v.az * Math.PI / 180, e = Math.max(-89.9, Math.min(90, v.el)) * Math.PI / 180, ca = Math.cos(a), sa = Math.sin(a), ce = Math.cos(e), se = Math.sin(e);
  const pr = (x, y, z) => { const X = x * ca - y * sa, Y = x * sa + y * ca; return [X, -(Y * se + z * ce), Y * ce - z * se]; };
  const dv = [0, ce, -se];
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9, z1 = -1e9;
  for (const [x, y, z, sx, sy, sz, c] of B) { if (c === 'gris') continue; x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x + sx); y1 = Math.max(y1, y + sy); z1 = Math.max(z1, z + sz); }
  const DX = x1 - x0, DY = y1 - y0, DZ = z1, M = Math.max(DX, DY, DZ, 0.3);
  const paso = M > 3 ? 0.5 : M > 1.2 ? 0.25 : 0.1;
  // persona de referencia, 1,70 m, parada al costado del trabajo
  const per = v.persona !== false, PB = [];
  if (per) {
    const px = x1 + M * 0.1 + 0.5, py = y0 + DY / 2 - 0.11, f = (x, y, z, sx, sy, sz) => PB.push([px + x, py + y, z, sx, sy, sz, 'persona']);
    f(-0.08, 0.01, 0, 0.56, 0.2, 1.7); // solo para encuadrar: la figura se dibuja de frente a la cámara
  }
  const xr = per ? x1 + M * 0.1 + 1.1 : x1, HZ = Math.max(DZ, per ? 1.7 : 0);
  const gx0 = x0, gx1 = x0 + Math.ceil((xr - x0) * 1.06 / paso) * paso, gy0 = y0, gy1 = y0 + Math.ceil(Math.max(DY, M * 0.35) * 1.15 / paso) * paso;
  // tamaño fijo al girar: esfera que envuelve todo
  const cx = (gx0 + gx1) / 2, cy = (gy0 + gy1) / 2, cz = HZ / 2, rad = Math.hypot(gx1 - gx0 + M * 0.3, gy1 - gy0 + M * 0.3, HZ + M * 0.3) / 2;
  let k = Math.min(W, H) / (2 * rad) * (v.z || 1); const c2 = pr(cx, cy, cz); let ox = W / 2 + (v.px || 0) - c2[0] * k; let oy = H / 2 + (v.py || 0) + (o.pdf ? 0 : 8) - c2[1] * k;
  if (o.fit) { let a1 = 1e9, a2 = -1e9, b1 = 1e9, b2 = -1e9; for (const [x, y, z, sx, sy, sz] of B.concat(PB)) for (const q of [[x, y, z], [x + sx, y + sy, z + sz], [x + sx, y, z], [x, y + sy, z + sz], [x, y + sy, z], [x + sx, y, z + sz], [x, y, z + sz], [x + sx, y + sy, z]]) { const r = pr(...q); a1 = Math.min(a1, r[0]); a2 = Math.max(a2, r[0]); b1 = Math.min(b1, r[1]); b2 = Math.max(b2, r[1]); }
    k = Math.min((W - (per ? 150 : 90)) / (a2 - a1 || 1), (H - 70) / (b2 - b1 || 1)); ox = W / 2 - (a1 + a2) / 2 * k - (per ? 30 : 0); oy = H / 2 - (b1 + b2) / 2 * k; }
  const P = q => (q[0] * k + ox).toFixed(1) + ',' + (q[1] * k + oy).toFixed(1), Pq = (x, y, z) => P(pr(x, y, z));
  const len = (A, Bp) => { const u = pr(...A), w = pr(...Bp); return Math.hypot(u[0] - w[0], u[1] - w[1]) * k; };
  const AX = ['#FF8A7A', '#7CF0A8', '#8CC8FF'];
  let s = `<defs>${AX.map((c, i) => `<marker id="fa${i}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10Z" fill="${c}"/></marker>`).join('')}<marker id="fc" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0 1L10 5L0 9Z" fill="#fff"/></marker></defs>`;
  s += `<rect width="${W}" height="${H}" fill="#123A66"/>`;
  // cuadrícula del piso
  for (let x = gx0; x <= gx1 + 1e-9; x += paso) s += `<line ${ln(Pq(x, gy0, 0), Pq(x, gy1, 0))} stroke="rgba(255,255,255,.16)" stroke-width=".7"/>`;
  for (let y = gy0; y <= gy1 + 1e-9; y += paso) s += `<line ${ln(Pq(gx0, y, 0), Pq(gx1, y, 0))} stroke="rgba(255,255,255,.16)" stroke-width=".7"/>`;
  // ejes (icono SCP)
  const lx = gx1 - gx0 + M * 0.12, ly = gy1 - gy0 + M * 0.12, lz = DZ * 1.12 + M * 0.1;
  [[[gx0 + lx, gy0, 0], 'X'], [[gx0, gy0 + ly, 0], 'Y'], [[gx0, gy0, lz], 'Z']].forEach(([E, n], i) => {
    if (len([gx0, gy0, 0], E) < 8) return;
    s += `<line ${ln(Pq(gx0, gy0, 0), Pq(...E))} stroke="${AX[i]}" stroke-width="2.2" marker-end="url(#fa${i})"/>`;
    const q = pr(E[0] + (i === 0 ? M * .05 : 0), E[1] + (i === 1 ? M * .05 : 0), E[2] + (i === 2 ? M * .05 : 0));
    s += `<text x="${(q[0] * k + ox).toFixed(1)}" y="${(q[1] * k + oy).toFixed(1)}" fill="${AX[i]}" font-size="13" font-weight="700" text-anchor="middle" dominant-baseline="middle">${n}</text>`;
  });
  // modelo en líneas
  const caras = [];
  for (const [x, y, z, sx, sy, sz, cc] of B) {
    const vt = [[x, y, z], [x + sx, y, z], [x + sx, y + sy, z], [x, y + sy, z], [x, y, z + sz], [x + sx, y, z + sz], [x + sx, y + sy, z + sz], [x, y + sy, z + sz]].map(q => pr(...q));
    for (const [ix, n] of [[[0, 1, 5, 4], [0, -1, 0]], [[2, 3, 7, 6], [0, 1, 0]], [[1, 2, 6, 5], [1, 0, 0]], [[3, 0, 4, 7], [-1, 0, 0]], [[4, 5, 6, 7], [0, 0, 1]], [[3, 2, 1, 0], [0, 0, -1]]]) {
      const nr = [n[0] * ca - n[1] * sa, n[0] * sa + n[1] * ca, n[2]];
      if (nr[0] * dv[0] + nr[1] * dv[1] + nr[2] * dv[2] >= -1e-6) continue;
      const pts = ix.map(i => vt[i]); caras.push([pts.reduce((t, q) => t + q[2], 0) / 4, pts, cc === 'persona']);
    }
  }
  caras.sort((u, w) => w[0] - u[0]);
  if (per) s += persona2d(PB[0][0] + 0.28, PB[0][1] + 0.1, pr, k, ox, oy, ce);
  s += caras.map(([, pts, h]) => `<polygon points="${pts.map(P).join(' ')}" fill="${h ? 'rgba(255,200,87,.16)' : 'rgba(255,255,255,.07)'}" stroke="${h ? '#FFC857' : '#fff'}" stroke-width=".6" stroke-linejoin="round"/>`).join('');
  // cotas
  const m = v2 => fm2(v2).replace(/,00$/, '') + ' m', off = M * 0.12;
  const cota = (A, Bp, d, txt) => {
    const A2 = A.map((t, i) => t + d[i]), B2 = Bp.map((t, i) => t + d[i]); if (len(A2, B2) < 28) return;
    s += `<line ${ln(Pq(...A), Pq(...A2))} stroke="#fff" stroke-width=".6" stroke-dasharray="2 2"/><line ${ln(Pq(...Bp), Pq(...B2))} stroke="#fff" stroke-width=".6" stroke-dasharray="2 2"/><line ${ln(Pq(...A2), Pq(...B2))} stroke="#fff" stroke-width="1.1" marker-start="url(#fc)" marker-end="url(#fc)"/>`;
    const q = pr(...A2.map((t, i) => (t + B2[i]) / 2 + d[i] * 0.6));
    s += `<text x="${(q[0] * k + ox).toFixed(1)}" y="${(q[1] * k + oy).toFixed(1)}" fill="#fff" font-size="11" font-weight="700" text-anchor="middle" dominant-baseline="middle" paint-order="stroke" stroke="#123A66" stroke-width="3">${txt}</text>`;
  };
  cota([x0, y0, 0], [x1, y0, 0], [0, -off, 0], 'X ' + m(DX));
  cota([x1, y0, 0], [x1, y0, DZ], [off * .8, -off * .3, 0], 'Z ' + m(DZ));
  if (DY > 0.15) cota([x1, y0, 0], [x1, y1, 0], [off * .8, 0, 0], 'Y ' + m(DY));
  if (!o.pdf) {
    // etiqueta de la vista, como en AutoCAD
    s += `<text x="10" y="18" fill="rgba(255,255,255,.75)" font-size="11">[${esc(v.n || 'Libre')}] [Alámbrico]</text>`;
    // cubo de vistas
    const C = [W - 40, 44], h = 17, vc = (x, y, z) => { const q = pr(x, y, z); return [C[0] + q[0] * h, C[1] + q[1] * h, q[2]]; };
    const cv = [[-1, -1, -1], [1, -1, -1], [1, 1, -1], [-1, 1, -1], [-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]].map(q => vc(...q));
    const FC = [[[0, 1, 5, 4], [0, -1, 0], 'frente', 'FRENTE'], [[2, 3, 7, 6], [0, 1, 0], 'atras', 'ATRÁS'], [[1, 2, 6, 5], [1, 0, 0], 'derecha', 'DER.'], [[3, 0, 4, 7], [-1, 0, 0], 'izquierda', 'IZQ.'], [[4, 5, 6, 7], [0, 0, 1], 'arriba', 'ARRIBA'], [[3, 2, 1, 0], [0, 0, -1], 'abajo', 'ABAJO']];
    s += `<circle cx="${C[0]}" cy="${C[1]}" r="33" fill="rgba(255,255,255,.06)" stroke="rgba(255,255,255,.25)"/>`;
    for (const [ix, n, key, t] of FC) {
      const nr = [n[0] * ca - n[1] * sa, n[0] * sa + n[1] * ca, n[2]]; const dot = nr[0] * dv[0] + nr[1] * dv[1] + nr[2] * dv[2];
      if (dot >= -0.02) continue;
      const pts = ix.map(i => cv[i]), mx = pts.reduce((t, q) => t + q[0], 0) / 4, my = pts.reduce((t, q) => t + q[1], 0) / 4, sz = Math.max(4.5, Math.min(7, 7 * -dot + 2));
      s += `<g data-act="vc" data-v="${key}" style="cursor:pointer"><polygon points="${pts.map(q => q[0].toFixed(1) + ',' + q[1].toFixed(1)).join(' ')}" fill="${v.n === VISTAS3D[key].n ? '#E8772E' : 'rgba(230,236,243,.92)'}" stroke="#123A66" stroke-width=".8"/>${-dot > .35 ? `<text x="${mx.toFixed(1)}" y="${my.toFixed(1)}" font-size="${sz.toFixed(1)}" font-weight="700" fill="#123A66" text-anchor="middle" dominant-baseline="middle">${t}</text>` : ''}</g>`;
    }
    if (se > 0.05) for (const [i, key] of [[4, 'so'], [5, 'se'], [6, 'ne'], [7, 'no']]) s += `<circle data-act="vc" data-v="${key}" cx="${cv[i][0].toFixed(1)}" cy="${cv[i][1].toFixed(1)}" r="3.4" fill="${v.n === VISTAS3D[key].n ? '#E8772E' : '#fff'}" stroke="#123A66" stroke-width=".8" style="cursor:pointer"/>`;
    s += `<g data-act="vc" data-v="inicio" style="cursor:pointer"><circle cx="${W - 82}" cy="16" r="10" fill="rgba(255,255,255,.12)"/><path d="M${W - 88} ${17}L${W - 82} ${11}L${W - 76} ${17}M${W - 86} ${16}V${21}H${W - 78}V${16}" fill="none" stroke="#fff" stroke-width="1.4"/></g>`;
  }
  return `<svg viewBox="0 0 ${W} ${H}" style="display:block;border-radius:12px;font-family:Inter,system-ui,sans-serif">${s}</svg>`;
}
// persona tipo pictograma (cabeza redonda, brazos separados por una línea fina, piernas con punta redonda), siempre de frente a la cámara
function persona2d(px, py, pr, k, ox, oy, ce) {
  const C = '#FFC857', BG = '#123A66', T = q => [q[0] * k + ox, q[1] * k + oy], pie = T(pr(px, py, 0)), cab = T(pr(px, py, 1.7));
  const txt = (x, y) => `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" fill="${C}" font-size="10" font-weight="700" dominant-baseline="middle" paint-order="stroke" stroke="${BG}" stroke-width="3">Persona 1,70 m</text>`;
  if (ce < 0.25) { const r = 0.27 * k; return `<circle cx="${cab[0].toFixed(1)}" cy="${cab[1].toFixed(1)}" r="${r.toFixed(1)}" fill="${C}" opacity=".9"/><circle cx="${cab[0].toFixed(1)}" cy="${cab[1].toFixed(1)}" r="${(r * 0.42).toFixed(1)}" fill="none" stroke="${BG}" stroke-width="1.5"/>${txt(cab[0] + r + 4, cab[1])}`; }
  const h = Math.hypot(cab[0] - pie[0], cab[1] - pie[1]), w = 0.55 * k, sx = w / 188, sy = h / 460, x0 = pie[0] - w / 2, y0 = pie[1] - h, sw = Math.max(1, 5 * Math.min(sx, sy));
  const X = u => (x0 + u * sx).toFixed(1), Y = v => (y0 + v * sy).toFixed(1), rr = (x, y, ww, hh, rt, rb) => `M${X(x + rt)} ${Y(y)}H${X(x + ww - rt)}Q${X(x + ww)} ${Y(y)} ${X(x + ww)} ${Y(y + rt)}V${Y(y + hh - rb)}Q${X(x + ww)} ${Y(y + hh)} ${X(x + ww - rb)} ${Y(y + hh)}H${X(x + rb)}Q${X(x)} ${Y(y + hh)} ${X(x)} ${Y(y + hh - rb)}V${Y(y + rt)}Q${X(x)} ${Y(y)} ${X(x + rt)} ${Y(y)}Z`;
  return `<g opacity=".88"><ellipse cx="${X(94)}" cy="${Y(43)}" rx="${(43 * sx).toFixed(1)}" ry="${(43 * sy).toFixed(1)}" fill="${C}"/>
<path d="${rr(0, 97, 188, 200, 46, 17)} ${rr(43, 240, 103, 220, 0, 26)}" fill="${C}"/>
<path d="M${X(35)} ${Y(165)}V${Y(300)}M${X(153)} ${Y(165)}V${Y(300)}M${X(94)} ${Y(272)}V${Y(462)}" stroke="${BG}" stroke-width="${sw.toFixed(1)}" stroke-linecap="round"/>
${txt(x0 + w + 4, y0 + h * 0.3)}</g>`;
}
function ln(a, b) { const [x1, y1] = a.split(','), [x2, y2] = b.split(','); return `x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"`; }
function redibujar3d(box) { const p = st.presupuestos.find(x => x.id === box.dataset.pid); if (p) box.innerHTML = vistaPlano(p, vistaDe(p)); }
ACT.vc = el => {
  const box = el.closest('.modelo')?.querySelector('.v3d'); const p = st.presupuestos.find(x => x.id === box?.dataset.pid) || cur(); if (!p) return;
  const k = el.dataset.v, v = vistaDe(p), t = VISTAS3D[k];
  if (t) { v.az = t.az; v.el = t.el; v.n = t.n; if (k === 'inicio') { v.z = 1; v.px = 0; v.py = 0; } }
  guardarVista(p, v); if (box) redibujar3d(box); else render();
};
ACT.vz = el => {
  const box = el.closest('.modelo')?.querySelector('.v3d'); const p = st.presupuestos.find(x => x.id === box?.dataset.pid); if (!p) return;
  const v = vistaDe(p); if (el.dataset.v === 'ajustar') { v.z = 1; v.px = 0; v.py = 0; } else v.z = Math.max(0.4, Math.min(6, (v.z || 1) * (+el.dataset.v)));
  guardarVista(p, v); redibujar3d(box);
};
ACT.vper = el => {
  const box = el.closest('.modelo')?.querySelector('.v3d'); const p = st.presupuestos.find(x => x.id === box?.dataset.pid); if (!p) return;
  const v = vistaDe(p); v.persona = v.persona === false; guardarVista(p, v); redibujar3d(box); el.classList.toggle('on', v.persona !== false);
};
function initVista3d() {
  document.querySelectorAll('.v3d').forEach(box => {
    const p = st.presupuestos.find(x => x.id === box.dataset.pid); if (!p) return;
    const pts = new Map(); let ini = null, ultimoToque = 0, raf = 0, mov = false;
    const esc2 = () => 340 / (box.clientWidth || 340);
    const pinta = () => { if (raf) return; raf = requestAnimationFrame(() => { raf = 0; box.innerHTML = vistaPlano(p, ini.v); }); };
    const estado = () => { const l = [...pts.values()]; if (l.length === 1) return { x: l[0].x, y: l[0].y, d: 0 }; const [a, b] = l; return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, d: Math.hypot(a.x - b.x, a.y - b.y) }; };
    box.addEventListener('pointerdown', ev => {
      if (ev.target.closest('[data-act]')) return;
      box.setPointerCapture?.(ev.pointerId); pts.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
      ini = { v: vistaDe(p), e: estado(), n: pts.size }; mov = false;
      if (pts.size === 1) { const t = Date.now(); if (t - ultimoToque < 300) { const v = vistaDe(p); v.z = 1; v.px = 0; v.py = 0; guardarVista(p, v); redibujar3d(box); ini = null; } ultimoToque = t; }
    });
    box.addEventListener('pointermove', ev => {
      if (!ini || !pts.has(ev.pointerId)) return; pts.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
      if (pts.size !== ini.n) { ini = { v: { ...ini.v }, e: estado(), n: pts.size }; return; }
      const e2 = estado(), dx = (e2.x - ini.e.x) * esc2(), dy = (e2.y - ini.e.y) * esc2(), b = vistaDe(p), v = ini.v;
      if (Math.abs(dx) + Math.abs(dy) > 3 || Math.abs(e2.d - ini.e.d) > 3) mov = true;
      if (pts.size === 1) { v.az = (b.az - dx * 0.5) % 360; v.el = Math.max(-89.9, Math.min(90, b.el + dy * 0.4)); v.n = 'Órbita libre'; }
      else { v.px = (b.px || 0) + dx; v.py = (b.py || 0) + dy; if (ini.e.d > 10) v.z = Math.max(0.4, Math.min(6, (b.z || 1) * e2.d / ini.e.d)); }
      pinta();
    });
    const fin = ev => { if (!pts.has(ev.pointerId)) return; pts.delete(ev.pointerId); if (ini && mov) guardarVista(p, ini.v); ini = pts.size ? { v: vistaDe(p), e: estado(), n: pts.size } : null; };
    box.addEventListener('pointerup', fin); box.addEventListener('pointercancel', fin);
    box.addEventListener('wheel', ev => { ev.preventDefault(); const v = vistaDe(p); v.z = Math.max(0.4, Math.min(6, (v.z || 1) * (ev.deltaY < 0 ? 1.15 : 0.87))); guardarVista(p, v); redibujar3d(box); }, { passive: false });
  });
}

function vHojaPlano(pid) {
  const p = st.presupuestos.find(x => x.id === pid); if (!p) return '<div class="cd">No encontré ese presupuesto.</div>';
  const v = vistaDe(p), vw = k => vistaPlano(p, { ...v, ...VISTAS3D[k], z: 1, px: 0, py: 0 }, 330, 230, { pdf: true, fit: true });
  const pz = (p.piezas || []).filter(x => x.cant > 0), un = (p.unidades || []).filter(x => x.cant > 0);
  return `<div class="noprint row" style="padding:12px"><a class="bt" data-go="p/${p.id}/datos">← Volver</a><a class="bt pr" data-act="imprimir">Imprimir o guardar PDF</a></div>
<div class="doc hojap"><div class="row" style="align-items:flex-start;border-bottom:3px solid #E8772E;padding-bottom:8px;margin-bottom:10px"><div class="sp"><b style="font-size:18px">${esc(st.empresa.nombre || 'Herrería')}</b><div class="mut sm">Plano de taller · medidas en metros</div></div><div style="text-align:right"><b>N.º ${String(p.num).padStart(4, '0')}</b><div class="mut sm">${fecha(hoy())}</div></div></div>
<div style="font-weight:700;font-size:16px">${esc(titulo(p))}</div><div class="mut sm" style="margin-bottom:10px">${esc(cli(p.cliente)?.nombre || '')}${p.obra ? ' · ' + esc(p.obra) : ''}</div>
<div class="g g2" style="gap:10px">${[['frente', 'Vista frontal'], ['derecha', 'Vista lateral'], ['arriba', 'Vista superior'], ['so', 'Isométrica']].map(([k, t]) => `<div><div class="sm" style="font-weight:700;margin-bottom:4px">${t}</div><div class="modelo">${vw(k)}</div></div>`).join('')}</div>
${pz.length ? `<h3 style="margin:14px 0 6px">Piezas para cortar</h3><table><tr><th>Perfil</th><th>Para qué</th><th class="n">Largo</th><th class="n">Cant.</th><th>Ángulo</th></tr>${pz.map(x => `<tr><td>${esc(mat(x.mat)?.nombre || '—')}</td><td>${esc(x.desc || '')}</td><td class="n">${fm2(x.largo)} m</td><td class="n">${x.cant}</td><td>${angTxt(x.ang).replace(/\./g, ',')}</td></tr>`).join('')}</table>` : ''}
${un.length ? `<h3 style="margin:14px 0 6px">Otros materiales</h3><table>${un.map(x => `<tr><td>${esc(mat(x.mat)?.nombre || '—')}</td><td>${esc(x.desc || '')}</td><td class="n">${fm2(x.cant).replace(/,00$/, '')}</td></tr>`).join('')}</table>` : ''}
${p.notas ? `<div class="note" style="margin-top:10px">${esc(p.notas)}</div>` : ''}
<div class="mut sm" style="margin-top:12px">Verificá las medidas en obra antes de cortar.</div></div>`;
}
function cardVista(p) {
  const tiene3d = cajas(p).length > 0;
  if (!tiene3d) return `<div class="cd modelo"><h3>Así queda</h3>${dibujo(dibDe(p), 280, 160)}</div>`;
  const v2 = ui.v2d;
  return `<div class="cd modelo"><div class="row" style="margin-bottom:8px"><h3 style="margin:0" class="sp">Así queda</h3><div class="tabs" style="margin:0"><a data-act="vista" data-v="3d" class="${!v2 ? 'on' : ''}">3D</a><a data-act="vista" data-v="2d" class="${v2 ? 'on' : ''}">Dibujo</a></div></div>
${v2 ? dibujo(dibDe(p), 280, 160) : `<div class="v3d" data-pid="${p.id}" style="touch-action:none;user-select:none;-webkit-user-select:none">${vistaPlano(p, vistaDe(p))}</div>`}
${v2 ? '' : `<div class="tabs v3b" style="margin:8px 0 4px"><a data-act="vc" data-v="arriba">Superior</a><a data-act="vc" data-v="frente">Frontal</a><a data-act="vc" data-v="derecha">Lateral</a><a data-act="vc" data-v="se">Isométrica</a><a data-act="vz" data-v="0.8">−</a><a data-act="vz" data-v="1.25">＋</a><a data-act="vz" data-v="ajustar">⤢ Ajustar</a><a data-act="vper" class="${vistaDe(p).persona !== false ? 'on' : ''}">Persona 1,70 m</a><a data-go="hojaplano/${p.id}">📐 Hoja de plano</a></div><div class="mut sm">Un dedo gira la vista. Dos dedos la mueven y, pellizcando, acercan o alejan. Tocá el cubo para ver de arriba, de frente o de costado. Doble toque la ajusta.</div>`}</div>`;
}

/* ----- retazos ----- */
function consumirRetazos(p) {
  if (p.retazosAplicado) return;
  const c = calcular(p); st.retazos = st.retazos || []; let nuevos = 0, usados = 0;
  for (const r of c.perfiles) for (const b of r.bins) {
    if (b.ret) { st.retazos = st.retazos.filter(x => x.id !== b.ret.id); usados++; }
    if (b.compra === 'metro') continue;
    const sobra = (b.cap || r.m.largo || 6) - b.usado;
    if (sobra >= 0.3) { st.retazos.push({ id: uid(), mat: r.m.id, largo: +sobra.toFixed(3), origen: p.num, fecha: hoy() }); nuevos++; }
  }
  p.retazosAplicado = true;
  toast(`Retazos: ${usados} usados, ${nuevos} guardados`);
}
function cardRetazos() {
  const l = (st.retazos || []).slice().sort((a, b) => (mat(a.mat)?.nombre || '').localeCompare(mat(b.mat)?.nombre || '') || b.largo - a.largo), g = [];
  for (const r of l) { const k = r.mat + '|' + r.largo + '|' + (r.origen || 0) + '|' + (r.usadoEn ? 1 : 0), x = g.find(y => y.k === k); if (x) x.ids.push(r.id); else g.push({ k, r, ids: [r.id] }); }
  const ed = can('presupuestar'), perfiles = st.materiales.filter(m => m.tipo === 'perfil');
  return `<div class="cd"><div class="row"><h3 class="sp" style="margin:0">Retazos guardados</h3>${ed ? '<a class="bt sm" data-act="nuevoRet">＋ Retazo</a>' : ''}</div>
<div class="mut sm" style="margin:6px 0 8px">Se guardan solos al marcar «Cortado» en una obra: los sobrantes de 30 cm o más. Los presupuestos nuevos los usan primero.</div>
${g.length ? `<table>${g.map(({ r, ids }) => `<tr><td>${ed && !r.origen ? `<select data-in="retMat" data-id="${ids.join(',')}">${perfiles.map(m => `<option value="${m.id}" ${m.id === r.mat ? 'selected' : ''}>${esc(m.nombre)}</option>`).join('')}</select>` : esc(mat(r.mat)?.nombre || '(material borrado)')}<div class="mut sm">${r.origen ? 'del N.º ' + String(r.origen).padStart(4, '0') : 'cargado a mano'}${r.usadoEn ? ' · reservado' : ''}</div></td><td class="n"><b>${ids.length > 1 ? ids.length + ' × ' : ''}${fm2(r.largo)} m</b></td><td class="x" style="width:40px">${ed ? `<a class="bt sm rd" data-act="borrarRet" data-id="${ids[0]}">✕</a>` : ''}</td></tr>`).join('')}</table>` : '<div class="mut sm">Todavía no hay retazos.</div>'}</div>`;
}
ACT.borrarRet = el => { st.retazos = (st.retazos || []).filter(r => r.id !== el.dataset.id); save(); render(); };
IN.retMat = el => { const ids = el.dataset.id.split(','); for (const r of st.retazos || []) if (ids.includes(r.id)) r.mat = el.value; save(); render(); };
ACT.nuevoRet = () => {
  const m = st.materiales.find(x => x.tipo === 'perfil'); if (!m) return;
  const l = numd(prompt('Largo del retazo en metros (por ejemplo 1,20). Después elegís el perfil en la lista.') || ''); if (!(l > 0)) return;
  st.retazos = st.retazos || []; st.retazos.push({ id: uid(), mat: m.id, largo: l, origen: 0, fecha: hoy() }); save(); render();
};

/* ----- obra y cobros ----- */
const ETAPAS = [['comprado', 'Material comprado'], ['cortado', 'Cortado'], ['soldado', 'Soldado'], ['pintado', 'Pintado'], ['colocado', 'Colocado']];
const cobrado = p => (p.cobros || []).reduce((a, x) => a + (x.monto || 0), 0);
function edObra(p) {
  const c = calcular(p), co = cobrado(p), saldo = c.total - co, pct = c.total ? Math.min(100, Math.round(co / c.total * 100)) : 0, ed = can('presupuestar');
  const et = p.etapas || {}, sigEt = ETAPAS.find(([k]) => !et[k]);
  const dE = p.entrega ? Math.ceil((new Date(p.entrega + 'T12:00:00') - new Date(hoy() + 'T12:00:00')) / 864e5) : null;
  const real = p.real || {}, vh = p.valorHora ?? st.empresa.valorHora;
  const matReal = real.materiales ?? c.mat$, hReal = real.horas ?? p.horas, dif = (c.mat$ - matReal) + ((p.horas || 0) - (hReal || 0)) * vh;
  return `${p.estado !== 'aceptado' ? `<div class="note">Este presupuesto todavía no está aceptado. Cuando el cliente diga que sí, marcalo como aceptado y seguí la obra desde acá.${ed ? ' <a href="#" data-act="aceptar">Marcar como aceptado</a>' : ''}</div>` : ''}
<div class="g side"><div>
<div class="cd"><h3>Cobro</h3>
<div class="row2"><span>Total del presupuesto</span><b>$ ${fmt(c.total)}</b></div>
${(p.cobros || []).map(x => `<div class="row2"><span>${esc(x.nota || 'Cobro')} ${fecha(x.fecha)}</span><span><b style="color:#1D7A3A">$ ${fmt(x.monto)}</b> ${ed ? `<a class="bt sm" data-go="recibo/${p.id}/${x.id}">Recibo</a> <a class="bt sm rd" data-act="borrarCobro" data-id="${x.id}">✕</a>` : ''}</span></div>`).join('')}
<div class="row2" style="border:0"><span>${saldo > 0 ? 'Falta cobrar' : 'Cobrado todo'}</span><b style="color:${saldo > 0 ? '#B5560F' : '#1D7A3A'}">$ ${fmt(Math.max(0, saldo))}</b></div>
<div class="bar" style="margin:8px 0 4px"><i style="width:${pct}%"></i></div><div class="mut sm">Cobrado ${pct} %</div>
${ed && saldo > 0 ? `<div class="g g2" style="gap:8px;margin-top:10px"><div><label class="f">Monto $</label><input type="text" inputmode="numeric" id="cb-m" value="${fmt(co ? saldo : Math.round(c.total / 2))}"></div><div><label class="f">Concepto</label><input type="text" id="cb-n" value="${co ? 'Saldo' : 'Seña'}"></div></div>
<a class="bt pr" style="width:100%;margin-top:10px" data-act="cobrar">＋ Registrar cobro</a>` : ''}</div>
<div class="cd"><h3>Avance en el taller</h3>
${ETAPAS.map(([k, t], i) => { const h = et[k], act = sigEt && sigEt[0] === k; return `<div class="stp" ${ed ? `data-act="etapa" data-v="${k}" style="cursor:pointer"` : ''}><div class="d ${h ? 'ok' : act ? '' : 'nu'}" style="${act ? 'background:#FFF1E6;color:#E8772E' : ''}">${h ? '✓' : act ? '●' : i + 1}</div><span class="sp" style="${h || act ? '' : 'color:#6A747E'}">${act ? '<b>' + t + '</b>' : t}</span><span class="mut sm">${h ? fecha(h) : act ? 'siguiente' : ''}</span></div>`; }).join('')}
<div class="mut sm" style="margin-top:8px">Tocá un paso para marcarlo. Al marcar «Cortado» se descuentan los retazos usados y se guardan los sobrantes.</div></div></div><div>
<div class="cd"><h3>Entrega</h3>${ed ? `<input type="date" value="${p.entrega || ''}" data-in="entrega">` : fecha(p.entrega)}
<div class="mut sm" style="margin-top:6px">${dE === null ? 'Poné la fecha que le prometiste al cliente.' : dE > 0 ? `Faltan ${dE} días.` : dE === 0 ? 'Es hoy.' : `Se pasó por ${-dE} días.`}</div></div>
<div class="cd"><h3>Lo que pasó en realidad</h3><div class="mut sm" style="margin-bottom:8px">Al terminar, cargá las horas y lo que gastaste. Sirve para ajustar los próximos presupuestos.</div>
<table><tr><td>Horas reales <span class="mut sm">(presupuestadas ${fm2(p.horas || 0)})</span></td><td class="n">${ed ? `<input class="nm" type="text" inputmode="decimal" value="${real.horas ?? ''}" placeholder="${fm2(p.horas || 0)}" data-in="real" data-k="horas">` : fm2(hReal)}</td></tr>
<tr><td>Materiales reales $ <span class="mut sm">(presupuestado ${fmt(c.mat$)})</span></td><td class="n">${ed ? `<input class="nm" type="text" inputmode="numeric" value="${real.materiales != null ? fmt(real.materiales) : ''}" placeholder="${fmt(c.mat$)}" data-in="real" data-k="materiales">` : fmt(matReal)}</td></tr>
<tr><td><b>Diferencia</b></td><td class="n"><span class="pl ${dif > 0 ? 'ok' : dif < 0 ? 'er' : 'nu'}">${dif > 0 ? '+' : dif < 0 ? '−' : ''}$ ${fmt(Math.abs(dif))}</span></td></tr></table></div></div></div>`;
}
ACT.aceptar = () => { const p = cur(); p.estado = 'aceptado'; p.aceptado = hoy(); save(); render(); };
ACT.cobrar = () => { const p = cur(), m = num($('#cb-m').value); if (!(m > 0)) return toast('Falta el monto'); p.cobros = p.cobros || []; p.cobros.push({ id: uid(), fecha: hoy(), monto: m, nota: $('#cb-n').value.trim() || 'Cobro' }); if (p.estado !== 'aceptado') { p.estado = 'aceptado'; p.aceptado = hoy(); } save(); render(); };
ACT.borrarCobro = el => { const p = cur(); if (!confirm('¿Borrar este cobro?')) return; p.cobros = p.cobros.filter(x => x.id !== el.dataset.id); save(); render(); };
ACT.etapa = el => {
  const p = cur(), k = el.dataset.v; p.etapas = p.etapas || {};
  if (p.etapas[k]) { delete p.etapas[k]; } else { p.etapas[k] = hoy(); if (k === 'cortado') consumirRetazos(p); if (p.estado !== 'aceptado') { p.estado = 'aceptado'; p.aceptado = p.aceptado || hoy(); } }
  save(); render();
};
IN.entrega = el => { cur().entrega = el.value; save(); render(); };
IN.real = el => { const p = cur(); p.real = p.real || {}; const v = el.value.trim(); p.real[el.dataset.k] = v === '' ? undefined : (el.dataset.k === 'horas' ? numd(v) : num(v)); save(); render(); };
function vRecibo(pid, cid) {
  const p = st.presupuestos.find(x => x.id === pid), x = p && (p.cobros || []).find(z => z.id === cid); if (!x) return 'No encontrado';
  const E = st.empresa, c = calcular(p), antes = p.cobros.filter(z => z !== x && (z.fecha < x.fecha || (z.fecha === x.fecha && p.cobros.indexOf(z) < p.cobros.indexOf(x)))).reduce((a, z) => a + z.monto, 0);
  setTimeout(() => window.print(), 400);
  return `<div style="padding:16px"><div class="row noprint" style="max-width:780px;margin:0 auto 12px"><a class="bt" data-go="p/${p.id}/obra">← Volver</a><a class="bt pr" data-act="imprimir">Imprimir o guardar PDF</a></div>
<div class="doc"><div style="display:flex;justify-content:space-between;border-bottom:3px solid #E8772E;padding-bottom:12px;margin-bottom:16px"><div><div style="font-size:20px;font-weight:700">${esc(E.nombre)}</div><div class="mut sm">${esc([E.tel, E.direccion].filter(Boolean).join(' · '))}</div></div><div style="text-align:right"><b>Recibo</b><div class="mut sm">${fecha(x.fecha)}</div></div></div>
<p>Recibimos de <b>${esc(cli(p.cliente)?.nombre || '—')}</b> la suma de <b>$ ${fmt(x.monto)}</b> en concepto de ${esc(x.nota.toLowerCase())} del presupuesto N.º ${String(p.num).padStart(4, '0')} (${esc(titulo(p))}).</p>
<table><tr><td>Total del trabajo</td><td class="n">$ ${fmt(c.total)}</td></tr><tr><td>Cobrado antes</td><td class="n">$ ${fmt(antes)}</td></tr><tr><td>Este pago</td><td class="n">$ ${fmt(x.monto)}</td></tr><tr><td><b>Saldo</b></td><td class="n"><b>$ ${fmt(Math.max(0, c.total - antes - x.monto))}</b></td></tr></table></div></div>`;
}

/* ----- versiones ----- */
const SNAP = ['plantilla', 'params', 'piezas', 'unidades', 'precios', 'compra', 'horas', 'colocacion', 'margen', 'valorHora', 'iva', 'moModo', 'moFactor', 'descuento', 'titulo', 'notas', 'usaRetazos'];
const snap = p => JSON.parse(JSON.stringify(Object.fromEntries(SNAP.map(k => [k, p[k]]))));
function cardVersiones(p) {
  const v = p.versiones || [], ed = can('presupuestar'), tot = calcular(p).total;
  return `<div class="cd"><div class="row"><h3 class="sp" style="margin:0">Versiones</h3>${ed ? '<a class="bt sm" data-act="guardarVer">Guardar versión</a>' : ''}</div>
<div class="mut sm" style="margin:6px 0 8px">Si el cliente pide un cambio, guardá la versión de ahora antes de cambiar. Así podés volver a la anterior.</div>
<div class="it" style="box-shadow:none;border:1.5px solid #E8772E;background:#FFF9F4;padding:10px 12px;margin-bottom:6px"><div class="tx"><b>Versión ${v.length + 1} · actual</b><span>${esc(titulo(p))}</span></div><div class="mo"><b>$ ${fmt(tot)}</b></div></div>
${v.slice().reverse().map(x => `<div class="it" style="box-shadow:none;border:1.5px solid #DDE1E5;padding:10px 12px;margin-bottom:6px"><div class="tx"><b>Versión ${x.n} · ${fecha(x.fecha)}</b><span>${esc(x.nota || '')}</span></div><div class="mo"><b>$ ${fmt(x.total)}</b>${ed ? `<a class="bt sm" style="margin-top:4px" data-act="volverVer" data-n="${x.n}">Volver a esta</a>` : ''}</div></div>`).join('')}</div>`;
}
ACT.guardarVer = () => { const p = cur(), nota = prompt('¿Qué tiene esta versión? (por ejemplo «barrotes cada 11 cm»)', ''); if (nota === null) return; p.versiones = p.versiones || []; p.versiones.push({ n: p.versiones.length + 1, fecha: hoy(), nota: nota.trim(), total: calcular(p).total, snap: snap(p) }); save(); toast('Versión guardada'); render(); };
ACT.volverVer = el => {
  const p = cur(), x = (p.versiones || []).find(v => v.n === +el.dataset.n); if (!x) return;
  if (!confirm(`Lo de ahora se guarda como una versión más y el presupuesto vuelve a la versión ${x.n}. ¿Seguir?`)) return;
  p.versiones.push({ n: p.versiones.length + 1, fecha: hoy(), nota: 'antes de volver a la versión ' + x.n, total: calcular(p).total, snap: snap(p) });
  Object.assign(p, JSON.parse(JSON.stringify(x.snap))); save(); render();
};

/* ----- lista de compra ----- */
function vCompra() {
  const cand = st.presupuestos.filter(p => p.estado === 'aceptado' && !(p.etapas || {}).comprado || p.estado !== 'perdido' && (ui.compraSel || []).includes(p.id)).concat(st.presupuestos.filter(p => ['borrador', 'enviado'].includes(p.estado) && !(ui.compraSel || []).includes(p.id)));
  const lista = [...new Map(cand.map(p => [p.id, p])).values()];
  if (!ui.compraSel) ui.compraSel = lista.filter(p => p.estado === 'aceptado').map(p => p.id);
  const sel = lista.filter(p => ui.compraSel.includes(p.id));
  const items = {};
  for (const p of sel) { const c = calcular(p);
    for (const r of c.perfiles) { const o = items[r.m.id] = items[r.m.id] || { m: r.m, barras: 0, metros: 0, cant: 0, costo: 0 }; o.barras += r.nBarras; o.metros += r.metros; o.costo += r.costo; }
    for (const u of c.unidades) { const o = items[u.m.id] = items[u.m.id] || { m: u.m, barras: 0, metros: 0, cant: 0, costo: 0 }; o.cant += u.x.cant; o.costo += u.costo; } }
  const kg = o => o.m.tipo === 'perfil' ? (o.barras * (o.m.largo || 6) + o.metros) * (o.m.kgm || 0) : o.m.tipo === 'hoja' ? o.cant * (o.m.kg || 0) : 0;
  const prov = {}; for (const o of Object.values(items)) (prov[o.m.proveedor || 'Sin proveedor'] = prov[o.m.proveedor || 'Sin proveedor'] || []).push(o);
  const qtxt = o => o.m.tipo === 'perfil' ? [o.barras ? o.barras + (o.barras === 1 ? ' barra' : ' barras') + ' de ' + fm2(o.m.largo || 6) + ' m' : '', o.metros ? fm2(o.metros) + ' m cortados' : ''].filter(Boolean).join(' + ') : `${fm2(o.cant)} ${o.m.tipo === 'hoja' ? 'hojas' : o.m.tipo === 'litro' ? 'L' : 'u.'}`;
  ui.compraTxt = {};
  const bloques = Object.entries(prov).map(([pv, l]) => {
    const tk = l.reduce((a, o) => a + kg(o), 0), tc = l.reduce((a, o) => a + o.costo, 0);
    ui.compraTxt[pv] = `Hola, te hago un pedido:\n` + l.map(o => `- ${o.m.nombre}: ${qtxt(o)}`).join('\n') + `\nGracias.`;
    return `<div class="cd"><h3>${esc(pv)}</h3>${l.map(o => `<div class="row2"><span>${esc(o.m.nombre)}<div class="mut sm">${qtxt(o)}${kg(o) ? ' · ' + fmt(kg(o)) + ' kg' : ''}</div></span><b>$ ${fmt(o.costo)}</b></div>`).join('')}
<div class="row2" style="border-top:2px solid #1E2328;border-bottom:0;margin-top:4px"><b>Total${tk ? ' · ' + fmt(tk) + ' kg' : ''}</b><b>$ ${fmt(tc)}</b></div>
<a class="bt pr" style="width:100%;margin-top:10px" data-act="waCompra" data-v="${esc(pv)}">Mandar pedido por WhatsApp</a></div>`;
  }).join('');
  return `<div class="hd"><div><h1>Lista de compra</h1><p>Juntá varias obras y comprá todo junto.</p></div></div>
<div class="cd"><h3>¿Qué obras entran?</h3>${lista.length ? lista.map(p => `<label class="row2" style="cursor:pointer" data-act="compraSel" data-id="${p.id}"><span>${ui.compraSel.includes(p.id) ? '☑' : '☐'} N.º ${String(p.num).padStart(4, '0')} · ${esc(cli(p.cliente)?.nombre || titulo(p))}</span><span class="pl ${(ESTADOS[p.estado] || ESTADOS.borrador)[1]}">${(ESTADOS[p.estado] || ESTADOS.borrador)[0]}</span></label>`).join('') : '<div class="mut sm">No hay obras para comprar.</div>'}</div>
${sel.length ? bloques : ''}
<div class="mut sm" style="text-align:center">WhatsApp se abre con la lista escrita, sin precios, y vos elegís a quién mandarla. Los kilos salen del peso por metro de cada perfil, que podés cambiar en Precios.</div>`;
}
ACT.compraSel = el => { const id = el.dataset.id, s = ui.compraSel || []; ui.compraSel = s.includes(id) ? s.filter(x => x !== id) : s.concat(id); render(); };
ACT.waCompra = el => { const t = (ui.compraTxt || {})[el.dataset.v]; if (t) window.open('https://wa.me/?text=' + encodeURIComponent(t), '_blank', 'noopener'); };

/* ----- resultados ----- */
function vResultados() {
  const mes = ui.mes || hoy().slice(0, 7), [y, m] = mes.split('-').map(Number);
  const nombreMes = new Date(y, m - 1, 15).toLocaleDateString('es-UY', { month: 'long', year: 'numeric' });
  const term = st.presupuestos.filter(p => ((p.etapas || {}).colocado || '').startsWith(mes));
  const cob = st.presupuestos.reduce((a, p) => a + (p.cobros || []).filter(x => x.fecha.startsWith(mes)).reduce((s, x) => s + x.monto, 0), 0);
  let gan = 0, hMas = 0;
  const filas = term.map(p => { const c = calcular(p), r = p.real || {}, vh = p.valorHora ?? st.empresa.valorHora, mr = r.materiales ?? c.mat$, hr = r.horas ?? p.horas;
    const dif = (c.mat$ - mr) + ((p.horas || 0) - (hr || 0)) * vh; gan += c.sub - mr; hMas += (hr || 0) - (p.horas || 0);
    const det = r.horas == null && r.materiales == null ? 'sin datos reales cargados' : `${fm2(p.horas || 0)} h presupuestadas · ${fm2(hr || 0)} h reales${mr !== c.mat$ ? ` · material ${mr < c.mat$ ? 'menos' : 'más'} $ ${fmt(Math.abs(c.mat$ - mr))}` : ''}`;
    return `<div class="row2"><span>${esc(titulo(p))}<div class="mut sm">${det}</div></span><span class="pl ${dif > 0 ? 'ok' : dif < 0 ? 'er' : 'nu'}">${dif > 0 ? '+' : dif < 0 ? '−' : ''}$ ${fmt(Math.abs(dif))}</span></div>`; });
  const env = st.presupuestos.filter(p => (p.enviado || p.fecha || '').startsWith(mes) && ['enviado', 'aceptado', 'perdido'].includes(p.estado)), ac = env.filter(p => p.estado === 'aceptado');
  return `<div class="hd"><div><h1>¿Cuánto ganaste?</h1><p>${nombreMes.charAt(0).toUpperCase() + nombreMes.slice(1)} · ${term.length} ${term.length === 1 ? 'obra terminada' : 'obras terminadas'}</p></div><div class="row"><a class="bt sm" data-act="mes" data-v="-1">‹</a><a class="bt sm" data-act="mes" data-v="1">›</a></div></div>
<div class="g g4 kp" style="margin-bottom:12px"><div class="kpi"><div class="l">Cobrado en el mes</div><div class="v">$ ${fmt(cob)}</div></div>
<div class="kpi"><div class="l">Te quedó, sin materiales</div><div class="v" style="color:#1D7A3A">$ ${fmt(gan)}</div><div class="s mut">obras terminadas, sin IVA</div></div>
<div class="kpi"><div class="l">Presupuestos aceptados</div><div class="v">${ac.length} de ${env.length}</div><div class="s mut">${env.length ? Math.round(ac.length / env.length * 100) + ' %' : 'ninguno enviado'}</div></div>
<div class="kpi"><div class="l">Horas ${hMas >= 0 ? 'de más' : 'de menos'}</div><div class="v" style="color:${hMas > 0 ? '#B5560F' : '#1D7A3A'}">${hMas > 0 ? '+' : ''}${fm2(hMas)} h</div><div class="s mut">sobre lo presupuestado</div></div></div>
<div class="cd"><h3>Presupuestado contra real</h3>${filas.join('') || '<div class="mut sm">Cuando marques «Colocado» en una obra, aparece acá.</div>'}</div>
<div class="note">Cargá las horas y los materiales reales en la pestaña «Obra y cobros» de cada presupuesto.</div>`;
}
ACT.mes = el => { const [y, m] = (ui.mes || hoy().slice(0, 7)).split('-').map(Number), d = new Date(y, m - 1 + (+el.dataset.v), 15); ui.mes = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'); render(); };

/* ----- herramientas: ángulos y chapa ----- */
const HV = () => (ui.h = ui.h || { tab: 'angulos', n: 6, th: 90, alto: 2.8, largo: 3.5, D: 0.6, d: 0.2, h: 0.4, e: 2, Dc: 0.3, Hc: 1, A: 1, Bt: 0.8, a: 0.2, b: 0.2, ht: 0.6, d1: 0.0508, d2: 0.0762 });
function hin(k, t, suf = 'm') { return `<div><label class="f">${t}</label><div class="row" style="flex-wrap:nowrap;gap:6px"><input type="text" inputmode="decimal" value="${String(HV()[k]).replace('.', ',')}" data-in="hv" data-k="${k}"><span class="mut sm">${suf}</span></div></div>`; }
IN.hv = el => { HV()[el.dataset.k] = numd(el.value); render(); };
ACT.htab = el => { HV().tab = el.dataset.v; render(); };
const g1 = x => (Math.round(x * 10) / 10).toLocaleString('es-UY');
const cm = x => (Math.round(x * 1000) / 10).toLocaleString('es-UY') + ' cm';
function vHerramientas() {
  const h = HV(), tabs = [['angulos', 'Ángulos de corte'], ['cono', 'Cono y reducción'], ['cilindro', 'Cilindro'], ['tolva', 'Tolva'], ['pescado', 'Boca de pescado']];
  let body = '';
  if (h.tab === 'angulos') {
    const pol = 180 / Math.max(3, h.n), un = (180 - h.th) / 2, al = Math.atan2(h.alto, h.largo) * 180 / Math.PI, zl = Math.hypot(h.alto, h.largo);
    body = `<div class="g g3">
<div class="cd"><h3>Marco o figura de lados iguales</h3><div class="g g2" style="gap:8px">${hin('n', 'Cantidad de lados', '')}</div><div class="k" style="margin-top:10px">Sierra a ${g1(pol)}°</div><div class="mut sm">Cada punta de cada lado. 4 lados es un marco común a 45°, 6 lados un hexágono a 30° y 8 lados un octógono a 22,5°.</div></div>
<div class="cd"><h3>Unir dos piezas en ángulo</h3><div class="g g2" style="gap:8px">${hin('th', 'Ángulo entre las piezas', '°')}</div><div class="k" style="margin-top:10px">Sierra a ${g1(un)}°</div><div class="mut sm">En cada pieza. Una esquina recta (90°) va a 45°; una esquina de 120° va a 30°. Si el ángulo es 180° las piezas van rectas.</div></div>
<div class="cd"><h3>Escalera, techo o rampa</h3><div class="g g2" style="gap:8px">${hin('alto', 'Altura')}${hin('largo', 'Largo en el piso')}</div><div class="k" style="margin-top:10px">${g1(al)}° de inclinación</div><div class="mut sm">Largo inclinado: ${fm2(zl)} m. Los barrotes verticales se cortan a ${g1(al)}° en las dos puntas, y la pieza inclinada se corta a ${g1(90 - al)}° donde apoya en el piso.</div></div></div>
<div class="note">Las piezas a 45° se miden por el lado largo, de punta a punta. Para cortar más rápido, hacé primero todos los cortes con la sierra a 90° y después los de 45°: la lista de corte de cada presupuesto ya te los agrupa así.</div>`;
  } else if (h.tab === 'cono') {
    const e = h.e / 1000, Dm = h.D - e, dm = h.d > 0 ? Math.max(0, h.d - e) : 0, dr = (Dm - dm) / 2, s = Math.hypot(h.h, dr);
    if (!(dr > 0) || !(h.h > 0)) body = '<div class="note">El diámetro mayor tiene que ser más grande que el menor, y la altura mayor que cero. Si los dos diámetros son iguales, usá Cilindro.</div>';
    else {
      const R = (Dm / 2) * s / dr, r = R - s, th = 360 * (Dm / 2) / R, cu = 2 * R * Math.sin(Math.min(th, 359.9) * Math.PI / 360), area = th / 360 * Math.PI * (R * R - r * r);
      body = `<div class="g side"><div class="cd"><div class="g g3" style="gap:8px">${hin('D', 'Diámetro mayor')}${hin('d', 'Diámetro menor (0 = punta)')}${hin('h', 'Altura')}${hin('e', 'Espesor de la chapa', 'mm')}</div>
<div class="cv" style="margin-top:12px;background:#fff">${svgSector(R, r, th)}</div></div><div>
<div class="cd"><h3>Cómo marcarlo en la chapa</h3><div class="row2"><span>Radio mayor</span><b>${cm(R)}</b></div>${r > 0.0005 ? `<div class="row2"><span>Radio menor</span><b>${cm(r)}</b></div>` : ''}<div class="row2"><span>Ángulo de la abertura</span><b>${g1(th)}°</b></div>${th < 360 ? `<div class="row2"><span>Cuerda (de punta a punta)</span><b>${cm(cu)}</b></div>` : ''}<div class="row2" style="border:0"><span>Chapa necesaria</span><b>${fm2(area)} m²</b></div>
<div class="mut sm" style="margin-top:8px">Con un compás o una cinta desde el mismo centro, trazá los dos arcos. Abrí el ángulo con un transportador o midiendo la cuerda sobre el arco mayor. Las medidas ya usan la mitad del espesor para que cierre justo. Sumá el solape si lo unís con remaches.</div></div>
${h.D > 0.45 ? '<div class="mut sm" style="margin-top:8px">Es más grande que una hoja A4: marcalo en la chapa con un hilo o una regla usando el radio mayor y el menor.</div>' : '<a class="bt" style="width:100%" data-act="imprPlant" data-v="cono">Imprimir plantilla a tamaño real</a>'}</div></div>`;
    }
  } else if (h.tab === 'cilindro') {
    const e = h.e / 1000, L = Math.PI * (h.Dc - e);
    body = `<div class="g side"><div class="cd"><div class="g g3" style="gap:8px">${hin('Dc', 'Diámetro exterior')}${hin('Hc', 'Altura')}${hin('e', 'Espesor de la chapa', 'mm')}</div>
<div class="cv" style="margin-top:12px;background:#fff">${svgRect(L, h.Hc)}</div></div><div class="cd"><h3>Medidas para cortar</h3><div class="row2"><span>Largo del desarrollo</span><b>${cm(L)}</b></div><div class="row2"><span>Alto</span><b>${cm(h.Hc)}</b></div><div class="row2" style="border:0"><span>Chapa necesaria</span><b>${fm2(L * h.Hc)} m²</b></div>
<div class="mut sm" style="margin-top:8px">El largo usa el diámetro del medio de la chapa (exterior menos el espesor), así al rolarlo cierra justo.</div></div></div>`;
  } else if (h.tab === 'tolva') {
    const sF = Math.hypot(h.ht, (h.Bt - h.b) / 2), sL = Math.hypot(h.ht, (h.A - h.a) / 2), ar = Math.hypot(h.ht, (h.A - h.a) / 2, (h.Bt - h.b) / 2);
    body = `<div class="g side"><div class="cd"><div class="g g3" style="gap:8px">${hin('A', 'Boca de arriba: ancho')}${hin('Bt', 'Boca de arriba: fondo')}${hin('a', 'Boca de abajo: ancho')}${hin('b', 'Boca de abajo: fondo')}${hin('ht', 'Altura')}</div>
<div class="g g2" style="margin-top:12px;gap:10px"><div class="cv" style="background:#fff">${svgTrap(h.A, h.a, sF)}</div><div class="cv" style="background:#fff">${svgTrap(h.Bt, h.b, sL)}</div></div></div>
<div class="cd"><h3>4 piezas: 2 de cada una</h3><div class="row2"><span>Frente y fondo</span><b>${cm(h.A)} arriba · ${cm(h.a)} abajo</b></div><div class="row2"><span>Alto de frente y fondo</span><b>${cm(sF)}</b></div>
<div class="row2"><span>Costados</span><b>${cm(h.Bt)} arriba · ${cm(h.b)} abajo</b></div><div class="row2"><span>Alto de los costados</span><b>${cm(sL)}</b></div><div class="row2" style="border:0"><span>Largo de cada arista</span><b>${cm(ar)}</b></div>
<div class="mut sm" style="margin-top:8px">Los altos son los reales de cada pieza, medidos por el centro, no la altura de la tolva. Marcá el trapecio y comprobá que la arista dé esa medida.</div></div></div>`;
  } else if (h.tab === 'pescado') {
    const r1 = h.d1 / 2, r2 = h.d2 / 2;
    if (!(r2 >= r1) || !(r1 > 0)) body = '<div class="note">El caño donde apoya tiene que ser igual o más grande que el caño que cortás.</div>';
    else {
      const pts = [...Array(13)].map((_, i) => { const t = i / 12 * 2 * Math.PI; return r2 - Math.sqrt(r2 * r2 - Math.pow(r1 * Math.sin(t), 2)); });
      body = `<div class="g side"><div class="cd"><div class="g g2" style="gap:8px">${hin('d1', 'Diámetro del caño que cortás')}${hin('d2', 'Diámetro del caño donde apoya')}</div>
<div class="cv" style="margin-top:12px;background:#fff">${svgPescado(r1, r2)}</div><div class="mut sm" style="margin-top:6px">Para caños que se cruzan en ángulo recto.</div></div><div>
<div class="cd"><h3>Cómo marcarlo</h3><div class="sm" style="margin-bottom:8px">Dividí el contorno del caño en 12 partes iguales de ${cm(Math.PI * h.d1 / 12)} y marcá desde la punta estas medidas hacia atrás:</div>
${pts.slice(0, 7).map((y, i) => `<div class="row2"><span>Marca ${i}${i === 0 || i === 6 ? '' : ' y ' + (12 - i)}</span><b>${cm(y)}</b></div>`).join('')}
<div class="mut sm" style="margin-top:8px">Uní las marcas con una línea suave y cortá. También podés imprimir la plantilla y enrollarla en el caño.</div></div>
<a class="bt" style="width:100%" data-act="imprPlant" data-v="pescado">Imprimir plantilla a tamaño real</a></div></div>`;
    }
  }
  return `<div class="hd"><div><h1>Ángulos y chapa</h1><p>Herramientas para el taller: ángulos de corte y desarrollos de chapa a escala.</p></div></div>
<div class="tabs">${tabs.map(([k, t]) => `<a data-act="htab" data-v="${k}" class="${h.tab === k ? 'on' : ''}">${t}</a>`).join('')}</div>${body}`;
}
function svgSector(R, r, th, mm) {
  const a = Math.min(th, 359.99) * Math.PI / 180, a0 = -Math.PI / 2 - a / 2, a1 = a0 + a, big = a > Math.PI ? 1 : 0;
  const P = (rad, t) => [rad * Math.cos(t), rad * Math.sin(t)];
  const [x1, y1] = P(R, a0), [x2, y2] = P(R, a1), [x3, y3] = P(r, a1), [x4, y4] = P(r, a0);
  const xs = [x1, x2, x3, x4, 0], ys = [y1, y2, y3, y4, 0]; for (let t = a0; t <= a1; t += 0.05) { xs.push(R * Math.cos(t)); ys.push(R * Math.sin(t)); }
  const mnx = Math.min(...xs), mxx = Math.max(...xs), mny = Math.min(...ys), mxy = Math.max(...ys), w = mxx - mnx, hh = mxy - mny;
  const path = `M${x1} ${y1} A${R} ${R} 0 ${big} 1 ${x2} ${y2} L${x3} ${y3} ${r > 0 ? `A${r} ${r} 0 ${big} 0 ${x4} ${y4}` : ''} Z`;
  const sw = Math.max(w, hh) / 250;
  const size = mm ? `width="${(w * 1000).toFixed(1)}mm" height="${(hh * 1000).toFixed(1)}mm"` : '';
  return `<svg ${size} viewBox="${mnx - sw * 4} ${mny - sw * 4} ${w + sw * 8} ${hh + sw * 8}"><path d="${path}" fill="#FFF1E6" stroke="#E8772E" stroke-width="${sw * (mm ? 0.6 : 2)}"/><circle cx="0" cy="0" r="${sw * 2}" fill="#2B3137"/><line x1="0" y1="0" x2="${x1}" y2="${y1}" stroke="#8A939C" stroke-dasharray="${sw * 4} ${sw * 3}" stroke-width="${sw}"/><line x1="0" y1="0" x2="${x2}" y2="${y2}" stroke="#8A939C" stroke-dasharray="${sw * 4} ${sw * 3}" stroke-width="${sw}"/></svg>`;
}
function svgRect(L, H) { const s = 300 / Math.max(L, H); return `<svg viewBox="-6 -6 ${L * s + 12} ${H * s + 12}"><rect x="0" y="0" width="${L * s}" height="${H * s}" fill="#FFF1E6" stroke="#E8772E" stroke-width="2"/><text x="${L * s / 2}" y="${H * s / 2}" text-anchor="middle" font-size="14" fill="#4A535C">${cm(L)} × ${cm(H)}</text></svg>`; }
function svgTrap(top, bot, alto) { const s = 140 / Math.max(top, alto), off = (top - bot) / 2 * s; return `<svg viewBox="-6 -6 ${top * s + 12} ${alto * s + 30}"><path d="M0 0 L${top * s} 0 L${top * s - off} ${alto * s} L${off} ${alto * s} Z" fill="#FFF1E6" stroke="#E8772E" stroke-width="2"/><text x="${top * s / 2}" y="${alto * s + 20}" text-anchor="middle" font-size="12" fill="#4A535C">alto ${cm(alto)}</text></svg>`; }
function curvaPescado(r1, r2, k = 1) { const L = 2 * Math.PI * r1, n = 96; let d = ''; for (let i = 0; i <= n; i++) { const t = i / n * 2 * Math.PI, y = r2 - Math.sqrt(r2 * r2 - Math.pow(r1 * Math.sin(t), 2)); d += (i ? 'L' : 'M') + (i / n * L * k).toFixed(5) + ' ' + (y * k).toFixed(5) + ' '; } return { d, L }; }
function svgPescado(r1, r2, mm) {
  const { d, L } = curvaPescado(r1, r2), hmax = r2 - Math.sqrt(r2 * r2 - r1 * r1), tira = hmax + Math.max(0.03, r1);
  const sw = L / 300, size = mm ? `width="${(L * 1000).toFixed(1)}mm" height="${(tira * 1000).toFixed(1)}mm"` : '';
  return `<svg ${size} viewBox="${-sw * 2} ${-sw * 2} ${L + sw * 4} ${tira + sw * 4}"><path d="${d} L${L} ${tira} L0 ${tira} Z" fill="#FFF1E6" stroke="#E8772E" stroke-width="${sw * (mm ? 0.4 : 2)}"/>${[...Array(13)].map((_, i) => `<line x1="${i / 12 * L}" y1="0" x2="${i / 12 * L}" y2="${tira}" stroke="#C9CED4" stroke-width="${sw * 0.6}"/>`).join('')}</svg>`;
}
ACT.imprPlant = el => { ui.plant = el.dataset.v; ir('plantilla'); };
function vPlantilla() {
  const h = HV(); let svg = '', txt = '';
  if (ui.plant === 'cono') { const e = h.e / 1000, Dm = h.D - e, dm = h.d > 0 ? Math.max(0, h.d - e) : 0, dr = (Dm - dm) / 2, s = Math.hypot(h.h, dr), R = (Dm / 2) * s / dr; svg = svgSector(R, R - s, 360 * (Dm / 2) / R, true); txt = `Cono: diámetro mayor ${cm(h.D)}, menor ${cm(h.d)}, altura ${cm(h.h)}`; }
  else { svg = svgPescado(h.d1 / 2, h.d2 / 2, true); txt = `Boca de pescado: caño de ${cm(h.d1)} contra caño de ${cm(h.d2)}. Enrollá la tira en el caño con la línea recta hacia atrás.`; }
  setTimeout(() => window.print(), 500);
  return `<div style="padding:12px"><div class="row noprint" style="margin-bottom:10px"><a class="bt" data-go="herramientas">← Volver</a><a class="bt pr" data-act="imprimir">Imprimir</a><span class="mut sm">Imprimí al 100 % (sin ajustar a la página) y medí la regla de 10 cm para comprobar.</span></div>
<div class="sm" style="margin-bottom:6px">${esc(txt)}</div><svg width="100mm" height="6mm" viewBox="0 0 100 6"><rect x="0" y="0" width="100" height="6" fill="none" stroke="#000" stroke-width=".3"/><text x="50" y="4.5" font-size="3.5" text-anchor="middle">10 cm</text></svg><div style="margin-top:6px">${svg}</div></div>`;
}

/* ----- más (celular) ----- */
function vMas() {
  const it = yo.rol === 'taller' ? [['corte', '✂', 'Lista de corte'], ['herramientas', '📐', 'Ángulos y chapa']] : [['compra', '🛒', 'Lista de compra'], ['resultados', '📈', '¿Cuánto ganaste?'], ['herramientas', '📐', 'Ángulos y chapa'], ['modelos', '✦', 'Modelos e ideas'], ['corte', '✂', 'Lista de corte'], ['clientes', '☺', 'Clientes']].concat(can('usuarios') ? [['usuarios', '⚙', 'Usuarios y ajustes']] : []);
  return `<div class="hero"><div class="hi">${ROLES[yo.rol]}</div><div class="nm" style="margin:2px 0 0">${esc(yo.nombre)}</div></div><div class="lst">${it.map(([h, i, t]) => `<a class="it" data-go="${h}"><div class="ic">${i}</div><div class="tx"><b>${t}</b></div><span class="mut">›</span></a>`).join('')}
<a class="it" data-act="salir"><div class="ic" style="background:#EEF0F2;color:#4A535C">⇄</div><div class="tx"><b>Cambiar de usuario</b></div><span class="mut">›</span></a></div><div class="mut sm" style="text-align:center;margin-top:16px">Versión ${VERSION}</div>`;
}

const VISTAS = { inicio: vInicio, presupuestos: vPresupuestos, nuevo: vNuevo, p: vEditor, precios: vPrecios, modelos: vModelos, corte: vCorte, clientes: vClientes, usuarios: vUsuarios, mas: vMas, compra: vCompra, resultados: vResultados, herramientas: vHerramientas };

/* ----- arranque ----- */
(async () => {
  try { await DB.open(); st = await DB.get('estado'); } catch (e) { document.body.innerHTML = '<div style="padding:30px">Este navegador no deja guardar datos (¿modo privado?). Abrí la app en una ventana normal.</div>'; return; }
  st = st ? Object.assign(estadoVacio(), st, { empresa: Object.assign(estadoVacio().empresa, st.empresa) }) : estadoVacio();
  if (st.materiales.some(m => m.proveedor === 'Proveedor ejemplo')) { st.matBorrados = st.matBorrados || []; let n = 0; for (const m of materialesNuevos()) if (!mat(m.id) && !st.matBorrados.includes(m.id)) { st.materiales.push(m); n++; } if (n) save(); }
  for (const m of st.materiales) { if (m.kgm === undefined && KGM[m.id]) m.kgm = KGM[m.id]; if (m.kg === undefined && KGH[m.id]) m.kg = KGH[m.id]; }
  st.retazos = st.retazos || [];
  const id = sessionStorage.getItem('herreria-yo'); yo = st.usuarios.find(u => u.id === id) || null;
  render();
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => { });
})();
