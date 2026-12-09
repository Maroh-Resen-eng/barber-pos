/* =========================================================================
   MANO NEGRA · PUNTO DE VENTA 4 SILLAS v2.0.0 — MÓDULO 1: CAJA & 4 SILLAS
   Archivo: app_caja.js | Sin PINs · Sin semilla obligatoria · 100% Offline
   ========================================================================= */
(function () {
'use strict';

const APP_VERSION = '2.1.1';
const STORAGE_KEY = 'MN_BARBER_4SILLAS_V2';
const PREFS_KEY = 'MN_BARBER_DESKTOP_PREFS_V1';

const DAYS = ['LUNES', 'MARTES', 'MIERCOLES', 'JUEVES', 'VIERNES', 'SABADO', 'DOMINGO'];
const DAY_LABELS = {
  LUNES: 'Lunes',
  MARTES: 'Martes',
  MIERCOLES: 'Miércoles',
  JUEVES: 'Jueves',
  VIERNES: 'Viernes',
  SABADO: 'Sábado',
  DOMINGO: 'Domingo'
};

const COINS = [
  { key: 'c_0.5', val: 0.5, lbl: '$0.50' },
  { key: 'c_1',   val: 1,   lbl: '$1' },
  { key: 'c_2',   val: 2,   lbl: '$2' },
  { key: 'c_5',   val: 5,   lbl: '$5' },
  { key: 'c_10',  val: 10,  lbl: '$10' },
  { key: 'c_20',  val: 20,  lbl: '$20' }
];

const BILLS = [
  { key: 'b_20',   val: 20,   lbl: '$20' },
  { key: 'b_50',   val: 50,   lbl: '$50' },
  { key: 'b_100',  val: 100,  lbl: '$100' },
  { key: 'b_200',  val: 200,  lbl: '$200' },
  { key: 'b_500',  val: 500,  lbl: '$500' },
  { key: 'b_1000', val: 1000, lbl: '$1,000' }
];

const RATE_KEYS = [
  { key: 'corte_barba', label: 'Corte/Barba' },
  { key: 'wolf',        label: 'Wolf' },
  { key: 'stile',       label: 'Stile' },
  { key: 'master',      label: 'Master' },
  { key: 'adicional',   label: 'Adicionales' }
];

const CHAIR_IDS = ['S1', 'S2', 'S3', 'S4'];

/* ---------------- UTILITIES ---------------- */
function esc(val) {
  return String(val === undefined || val === null ? '' : val)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function money(n) {
  const v = Number(n) || 0;
  return '$' + v.toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function moneyShort(n) {
  const v = Number(n) || 0;
  if (Math.abs(v - Math.round(v)) < 0.001) return '$' + Math.round(v);
  return '$' + v.toFixed(2);
}

function uid(prefix) {
  return prefix + '-' + Date.now().toString(36).toUpperCase() + '-' + Math.random().toString(36).slice(2, 6).toUpperCase();
}

function formatDateIso(d) {
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}

function todayStr() {
  return formatDateIso(new Date());
}

function nowTimeStr() {
  const d = new Date();
  return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
}

function getMondayDateObj(refIso) {
  const p = String(refIso || todayStr()).split('-').map(Number);
  const d = new Date(p[0], (p[1] || 1) - 1, p[2] || 1);
  const wd = d.getDay();
  const diff = wd === 0 ? -6 : 1 - wd;
  d.setDate(d.getDate() + diff);
  return d;
}

function addDaysIso(baseIso, offset) {
  const p = String(baseIso).split('-').map(Number);
  const d = new Date(p[0], (p[1] || 1) - 1, (p[2] || 1) + offset);
  return formatDateIso(d);
}

function formatWeekLabel(mondayIso) {
  const sunIso = addDaysIso(mondayIso, 6);
  const a = mondayIso.split('-');
  const b = sunIso.split('-');
  return 'Del ' + a[2] + '/' + a[1] + ' al ' + b[2] + '/' + b[1] + '/' + b[0];
}

function getTodayDayKey() {
  const wd = new Date().getDay();
  return wd === 0 ? 'DOMINGO' : DAYS[wd - 1];
}

function blankDenomMap() {
  const m = {};
  COINS.concat(BILLS).forEach(function (d) { m[d.key] = 0; });
  return m;
}

function createBlankManualBarberWeek() {
  const obj = {};
  DAYS.forEach(function (dk) {
    obj[dk] = { corte_barba: 0, wolf: 0, stile: 0, master: 0, adicional: 0, adelanto: 0 };
  });
  return obj;
}

function createBlankManualPayroll() {
  const mp = {};
  CHAIR_IDS.forEach(function (cid) { mp[cid] = createBlankManualBarberWeek(); });
  return mp;
}

function createBlankDayNumbers() {
  return { LUNES: 0, MARTES: 0, MIERCOLES: 0, JUEVES: 0, VIERNES: 0, SABADO: 0, DOMINGO: 0 };
}

function createDayData(dateIso) {
  return {
    date: dateIso || todayStr(),
    fondoInicial: blankDenomMap(),
    monitoreo: blankDenomMap(),
    fondoSiguiente: blankDenomMap(),
    locks: { fondoInicial: false, monitoreo: false, fondoSiguiente: false },
    gastos: [],
    adelantos: [],
    chairs: { S1: [], S2: [], S3: [], S4: [] }
  };
}

function createWeekData(mondayIso) {
  const days = {};
  DAYS.forEach(function (dk, idx) {
    days[dk] = createDayData(addDaysIso(mondayIso, idx));
  });
  return {
    id: mondayIso,
    label: formatWeekLabel(mondayIso),
    days: days,
    manualPayroll: createBlankManualPayroll(),
    receptionAttendance: createBlankDayNumbers(),
    receptionAdelantos: createBlankDayNumbers()
  };
}

function createDefaultState() {
  const monIso = formatDateIso(getMondayDateObj(todayStr()));
  const weeks = {};
  weeks[monIso] = createWeekData(monIso);
  return {
    meta: {
      schemaVersion: APP_VERSION,
      storageKey: STORAGE_KEY,
      updatedAt: new Date().toISOString()
    },
    branch: {
      name: 'Mano Negra Barbería',
      subtitle: 'Punto de Venta · 4 Sillas',
      address: '',
      phone: ''
    },
    chairs: [
      { id: 'S1', chairNumber: 1, barberName: 'Barbero 1', rates: { corte_barba: 0, wolf: 0, stile: 0, master: 0, adicional: 0 } },
      { id: 'S2', chairNumber: 2, barberName: 'Barbero 2', rates: { corte_barba: 0, wolf: 0, stile: 0, master: 0, adicional: 0 } },
      { id: 'S3', chairNumber: 3, barberName: 'Barbero 3', rates: { corte_barba: 0, wolf: 0, stile: 0, master: 0, adicional: 0 } },
      { id: 'S4', chairNumber: 4, barberName: 'Barbero 4', rates: { corte_barba: 0, wolf: 0, stile: 0, master: 0, adicional: 0 } }
    ],
    reception: {
      name: 'Recepción',
      dailyRate: 0
    },
    catalog: {
      services: [
        { id: 'SRV-1', name: 'Corte Mano Negra', price: 200, rateKey: 'corte_barba' },
        { id: 'SRV-2', name: 'Servicio de Barba', price: 200, rateKey: 'corte_barba' },
        { id: 'SRV-3', name: 'Wolf Pack', price: 300, rateKey: 'wolf' },
        { id: 'SRV-4', name: 'Stile Pack', price: 350, rateKey: 'stile' },
        { id: 'SRV-5', name: 'Master Pack', price: 450, rateKey: 'master' },
        { id: 'SRV-6', name: 'Cejas', price: 50, rateKey: 'adicional' },
        { id: 'SRV-7', name: 'Black / Gold Mask', price: 50, rateKey: 'adicional' },
        { id: 'SRV-8', name: 'Pigmentación Barba / Corte', price: 50, rateKey: 'adicional' },
        { id: 'SRV-9', name: 'Mascarilla de Colágeno', price: 50, rateKey: 'adicional' }
      ],
      drinks: ['Sin bebida', 'Agua', 'Refresco', 'Cerveza', 'Café']
    },
    activeWeekId: monIso,
    weeks: weeks,
    passiveAuditLog: []
  };
}

function normalizeState(raw) {
  const base = createDefaultState();
  if (!raw || typeof raw !== 'object') return base;
  const out = {
    meta: Object.assign({}, base.meta, raw.meta || {}),
    branch: Object.assign({}, base.branch, raw.branch || {}),
    chairs: [],
    reception: Object.assign({}, base.reception, raw.reception || {}),
    catalog: Object.assign({}, base.catalog, raw.catalog || {}),
    activeWeekId: raw.activeWeekId || base.activeWeekId,
    weeks: (raw.weeks && typeof raw.weeks === 'object') ? raw.weeks : {},
    passiveAuditLog: Array.isArray(raw.passiveAuditLog) ? raw.passiveAuditLog : []
  };

  // Guarantee exactly 4 chairs S1..S4
  for (let i = 0; i < 4; i++) {
    const cid = CHAIR_IDS[i];
    const found = Array.isArray(raw.chairs) ? raw.chairs.find(function (c) { return c.id === cid; }) : null;
    const def = base.chairs[i];
    out.chairs.push({
      id: cid,
      chairNumber: i + 1,
      barberName: (found && found.barberName) ? String(found.barberName) : def.barberName,
      rates: Object.assign({}, def.rates, (found && found.rates) || {})
    });
  }

  if (!Array.isArray(out.catalog.services)) out.catalog.services = base.catalog.services;
  if (!Array.isArray(out.catalog.drinks) || !out.catalog.drinks.length) out.catalog.drinks = base.catalog.drinks;

  const weekIds = Object.keys(out.weeks);
  if (!weekIds.length) {
    out.weeks = base.weeks;
    out.activeWeekId = base.activeWeekId;
  } else {
    if (!out.weeks[out.activeWeekId]) out.activeWeekId = weekIds.sort().reverse()[0];
    weekIds.forEach(function (wid) {
      const w = out.weeks[wid];
      if (!w.days || typeof w.days !== 'object') w.days = {};
      DAYS.forEach(function (dk, idx) {
        if (!w.days[dk]) w.days[dk] = createDayData(addDaysIso(wid, idx));
        const dd = w.days[dk];
        dd.fondoInicial = Object.assign(blankDenomMap(), dd.fondoInicial || {});
        dd.monitoreo = Object.assign(blankDenomMap(), dd.monitoreo || {});
        dd.fondoSiguiente = Object.assign(blankDenomMap(), dd.fondoSiguiente || {});
        dd.locks = Object.assign({ fondoInicial: false, monitoreo: false, fondoSiguiente: false }, dd.locks || {});
        if (!Array.isArray(dd.gastos)) dd.gastos = [];
        if (!Array.isArray(dd.adelantos)) dd.adelantos = [];
        if (!dd.chairs || typeof dd.chairs !== 'object') dd.chairs = {};
        CHAIR_IDS.forEach(function (cid) {
          if (!Array.isArray(dd.chairs[cid])) dd.chairs[cid] = [];
        });
      });
      if (!w.manualPayroll || typeof w.manualPayroll !== 'object') w.manualPayroll = {};
      CHAIR_IDS.forEach(function (cid) {
        if (!w.manualPayroll[cid] || typeof w.manualPayroll[cid] !== 'object') {
          w.manualPayroll[cid] = createBlankManualBarberWeek();
        } else {
          DAYS.forEach(function (dk) {
            w.manualPayroll[cid][dk] = Object.assign(
              { corte_barba: 0, wolf: 0, stile: 0, master: 0, adicional: 0, adelanto: 0 },
              w.manualPayroll[cid][dk] || {}
            );
          });
        }
      });
      w.receptionAttendance = Object.assign(createBlankDayNumbers(), w.receptionAttendance || {});
      w.receptionAdelantos = Object.assign(createBlankDayNumbers(), w.receptionAdelantos || {});
    });
  }
  return out;
}

/* ---------------- RUNTIME STATE ---------------- */
const MN = window.MN = window.MN || {};
MN.APP_VERSION = APP_VERSION;
MN.STORAGE_KEY = STORAGE_KEY;
MN.PREFS_KEY = PREFS_KEY;
MN.DAYS = DAYS;
MN.DAY_LABELS = DAY_LABELS;
MN.COINS = COINS;
MN.BILLS = BILLS;
MN.RATE_KEYS = RATE_KEYS;
MN.CHAIR_IDS = CHAIR_IDS;

MN.state = createDefaultState();
MN.ui = {
  tab: getTodayDayKey(),
  cashBlocksCollapsed: false
};

function saveState() {
  try {
    MN.state.meta.updatedAt = new Date().toISOString();
    localStorage.setItem(STORAGE_KEY, JSON.stringify(MN.state));
    const sb = document.getElementById('hdrSaveBadge');
    if (sb) sb.innerHTML = '<svg class="ic" viewBox="0 0 24 24"><path d="M20 6L9 17l-5-5"/></svg> Guardado ' + nowTimeStr();
  } catch (e) {
    toast('Error al guardar en memoria local (espacio insuficiente).', 'err');
  }
}

function logPassive(action, detail) {
  MN.state.passiveAuditLog.unshift({
    id: uid('LOG'),
    date: todayStr(),
    time: nowTimeStr(),
    action: action,
    detail: detail
  });
  if (MN.state.passiveAuditLog.length > 300) {
    MN.state.passiveAuditLog.length = 300;
  }
}

function getActiveWeek() {
  const wid = MN.state.activeWeekId;
  if (!MN.state.weeks[wid]) {
    const mon = formatDateIso(getMondayDateObj(todayStr()));
    MN.state.weeks[mon] = createWeekData(mon);
    MN.state.activeWeekId = mon;
  }
  return MN.state.weeks[MN.state.activeWeekId];
}

function getActiveDay(dayKey) {
  const w = getActiveWeek();
  const dk = dayKey || (DAYS.indexOf(MN.ui.tab) >= 0 ? MN.ui.tab : 'LUNES');
  if (!w.days[dk]) w.days[dk] = createDayData(todayStr());
  return w.days[dk];
}

function getChairMeta(chairId) {
  return MN.state.chairs.find(function (c) { return c.id === chairId; }) || MN.state.chairs[0];
}

/* ---------------- TOASTS & CUSTOM MODALS (ZERO ALERT/CONFIRM/PROMPT) ---------------- */
function toast(msg, type) {
  const box = document.getElementById('toastBox');
  if (!box) return;
  const el = document.createElement('div');
  el.className = 'toast ' + (type || '');
  el.textContent = msg;
  box.appendChild(el);
  setTimeout(function () {
    el.style.opacity = '0';
    setTimeout(function () { el.remove(); }, 200);
  }, 3000);
}

function openModal(opts) {
  const ov = document.getElementById('modalOverlay');
  document.getElementById('modalTitle').textContent = opts.title || '';
  document.getElementById('modalBody').innerHTML = opts.bodyHtml || '';
  document.getElementById('modalFoot').innerHTML = opts.footerHtml || '';
  ov.classList.add('show');
  if (typeof opts.onMount === 'function') opts.onMount();
}

function closeModal() {
  const ov = document.getElementById('modalOverlay');
  if (ov) ov.classList.remove('show');
  const b = document.getElementById('modalBody');
  const f = document.getElementById('modalFoot');
  if (b) b.innerHTML = '';
  if (f) f.innerHTML = '';
}

function confirmDialog(title, message, onConfirm, isDanger) {
  openModal({
    title: title,
    bodyHtml: '<p style="margin:0;">' + esc(message) + '</p>',
    footerHtml:
      '<button type="button" class="btn btn-ghost" onclick="closeModal()">Cancelar</button>' +
      '<button type="button" class="btn ' + (isDanger ? 'btn-err' : 'btn-gold') + '" id="mnConfirmBtn">Confirmar</button>',
    onMount: function () {
      const btn = document.getElementById('mnConfirmBtn');
      if (btn) {
        btn.onclick = function () {
          closeModal();
          onConfirm();
        };
      }
    }
  });
}

function triggerPrint80mm(html) {
  const area = document.getElementById('printArea');
  if (!area) return;
  area.innerHTML = html;
  window.print();
}

/* ---------------- CASH & CHAIR CALCULATIONS ---------------- */
function sumDenoms(map) {
  let coins = 0;
  let bills = 0;
  COINS.forEach(function (d) {
    coins += (Math.max(0, Number(map[d.key]) || 0)) * d.val;
  });
  BILLS.forEach(function (d) {
    bills += (Math.max(0, Number(map[d.key]) || 0)) * d.val;
  });
  return { coins: coins, bills: bills, total: coins + bills };
}

function calcChairTotals(rows) {
  let cash = 0;
  let transfer = 0;
  let count = 0;
  (rows || []).forEach(function (r) {
    const c = Math.max(0, Number(r.cash) || 0);
    const t = Math.max(0, Number(r.transfer) || 0);
    cash += c;
    transfer += t;
    if (r.serviceName || (Array.isArray(r.extras) && r.extras.length) || r.client || c > 0 || t > 0) count++;
  });
  return { cash: cash, transfer: transfer, total: cash + transfer, count: count };
}

function calcDaySummary(dayObj) {
  const fondoIni = sumDenoms(dayObj.fondoInicial);
  const monitoreo = sumDenoms(dayObj.monitoreo);
  const fondoSig = sumDenoms(dayObj.fondoSiguiente);

  let salesCash = 0;
  let salesTransfer = 0;
  let totalServices = 0;
  const perChair = {};

  CHAIR_IDS.forEach(function (cid) {
    const ct = calcChairTotals(dayObj.chairs[cid]);
    perChair[cid] = ct;
    salesCash += ct.cash;
    salesTransfer += ct.transfer;
    totalServices += ct.count;
  });

  const gastosSum = (dayObj.gastos || []).reduce(function (s, g) { return s + Math.max(0, Number(g.amount) || 0); }, 0);
  const adelantosSum = (dayObj.adelantos || []).reduce(function (s, a) { return s + Math.max(0, Number(a.amount) || 0); }, 0);
  const totalOut = gastosSum + adelantosSum;

  // Exact Excel formula: X11 = FondoInicial + VentasEfectivo - TotalGastosYAdelantos; X13 = Monitoreo - X11
  const expectedCash = fondoIni.total + salesCash - totalOut;
  const diffCash = monitoreo.total - expectedCash;
  const ownerWithdraw = Math.max(0, monitoreo.total - fondoSig.total);

  return {
    fondoIni: fondoIni,
    monitoreo: monitoreo,
    fondoSig: fondoSig,
    salesCash: salesCash,
    salesTransfer: salesTransfer,
    totalSales: salesCash + salesTransfer,
    totalServices: totalServices,
    perChair: perChair,
    gastosSum: gastosSum,
    adelantosSum: adelantosSum,
    totalOut: totalOut,
    expectedCash: expectedCash,
    diffCash: diffCash,
    ownerWithdraw: ownerWithdraw
  };
}

/* ---------------- HEADER & WEEK SELECTOR ---------------- */
function refreshHeaderAndWeeks() {
  const bName = document.getElementById('hdrBranchName');
  const bSub = document.getElementById('hdrBranchSub');
  if (bName) bName.textContent = MN.state.branch.name || 'Mano Negra Barbería';
  if (bSub) bSub.textContent = (MN.state.branch.subtitle || 'Punto de Venta · 4 Sillas') + ' · v' + APP_VERSION;

  const sel = document.getElementById('weekSelect');
  if (sel) {
    const ids = Object.keys(MN.state.weeks).sort().reverse();
    sel.innerHTML = ids.map(function (id) {
      const w = MN.state.weeks[id];
      return '<option value="' + esc(id) + '"' + (id === MN.state.activeWeekId ? ' selected' : '') + '>' + esc(w.label || id) + '</option>';
    }).join('');
  }
}

function onWeekChange(weekId) {
  if (!MN.state.weeks[weekId]) return;
  MN.state.activeWeekId = weekId;
  saveState();
  renderCurrentSheet();
  toast('Semana cargada: ' + MN.state.weeks[weekId].label, 'ok');
}

function openNewWeekModal() {
  const nextMon = addDaysIso(MN.state.activeWeekId || formatDateIso(getMondayDateObj(todayStr())), 7);
  openModal({
    title: 'Crear Semana Nueva',
    bodyHtml:
      '<div class="grid">' +
        '<div><label style="display:block;font-size:11px;font-weight:800;color:var(--muted);margin-bottom:4px;">FECHA DEL LUNES DE LA SEMANA</label>' +
        '<input type="date" id="newWeekDateIn" value="' + esc(nextMon) + '"></div>' +
        '<div style="font-size:12px;color:var(--muted);">Se generará automáticamente del lunes al domingo conservando tus 4 sillas, tarifas y catálogo.</div>' +
      '</div>',
    footerHtml:
      '<button type="button" class="btn btn-ghost" onclick="closeModal()">Cancelar</button>' +
      '<button type="button" class="btn btn-gold" onclick="createNewWeekConfirm()">Crear Semana</button>'
  });
}

function createNewWeekConfirm() {
  const raw = document.getElementById('newWeekDateIn').value;
  if (!raw) { toast('Selecciona una fecha.', 'warn'); return; }
  const monIso = formatDateIso(getMondayDateObj(raw));
  if (MN.state.weeks[monIso]) {
    MN.state.activeWeekId = monIso;
    saveState();
    closeModal();
    refreshHeaderAndWeeks();
    renderCurrentSheet();
    toast('Esa semana ya existía; abierta ahora.', 'warn');
    return;
  }
  MN.state.weeks[monIso] = createWeekData(monIso);
  MN.state.activeWeekId = monIso;
  logPassive('NEW_WEEK', 'Semana creada: ' + MN.state.weeks[monIso].label);
  saveState();
  closeModal();
  refreshHeaderAndWeeks();
  renderCurrentSheet();
  toast('Semana creada: ' + MN.state.weeks[monIso].label, 'ok');
}

/* ---------------- SHEET NAVIGATION ---------------- */
function switchSheet(tabKey) {
  MN.ui.tab = tabKey;
  document.querySelectorAll('.sheet-tab').forEach(function (btn) {
    btn.classList.toggle('active', btn.getAttribute('data-tab') === tabKey);
  });
  renderCurrentSheet();
}

function renderCurrentSheet() {
  refreshHeaderAndWeeks();
  const pDay = document.getElementById('panel-day');
  const pNom = document.getElementById('panel-nominas');
  const pCfg = document.getElementById('panel-config');

  pDay.classList.remove('active');
  pNom.classList.remove('active');
  pCfg.classList.remove('active');

  if (MN.ui.tab === 'NOMINAS') {
    pNom.classList.add('active');
    if (typeof MN.renderNominasSheet === 'function') MN.renderNominasSheet();
  } else if (MN.ui.tab === 'CONFIG') {
    pCfg.classList.add('active');
    if (typeof MN.renderConfigSheet === 'function') MN.renderConfigSheet();
  } else {
    pDay.classList.add('active');
    renderDaySheet(MN.ui.tab);
  }
}

/* ---------------- RENDER DAY SHEET (4 CASH BLOCKS + 4 CHAIRS) ---------------- */
function renderDenomBlockHtml(blockKey, title, denomMap, extraBtnHtml, colorClass, isLocked) {
  const sum = sumDenoms(denomMap);
  const disAttr = isLocked ? ' disabled' : '';
  const lockIcon = isLocked
    ? '<svg class="ic" viewBox="0 0 24 24"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>'
    : '<svg class="ic" viewBox="0 0 24 24"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 9.9-1"/></svg>';

  const renderCol = function (list) {
    return list.map(function (d) {
      const qty = Math.max(0, Number(denomMap[d.key]) || 0);
      const sub = qty * d.val;
      return '<div class="denom-mini-row">' +
        '<span class="denom-mini-lbl">' + d.lbl + '</span>' +
        '<input type="number" min="0" step="1" class="denom-mini-in" id="din_' + blockKey + '_' + d.key + '" value="' + qty + '"' + disAttr + ' ' +
          'oninput="onDenomInput(\'' + blockKey + '\',\'' + d.key + '\',this.value)" ' +
          'onkeydown="onDenomKeydown(event,\'' + blockKey + '\',\'' + d.key + '\')">' +
        '<span class="denom-mini-sub' + (sub > 0 ? ' nz' : '') + '" id="dsub_' + blockKey + '_' + d.key + '">' + moneyShort(sub) + '</span>' +
      '</div>';
    }).join('');
  };

  return '<div class="cash-block ' + (colorClass || '') + (isLocked ? ' is-locked' : '') + '">' +
    '<div class="cash-block-title">' +
      '<span>' + title + '</span>' +
      '<div style="display:flex;gap:4px;align-items:center;">' +
        '<button type="button" class="lock-badge' + (isLocked ? ' locked' : '') + '" title="' + (isLocked ? 'Bloqueado (clic para desbloquear sin código)' : 'Clic para bloquear contra errores de dedo') + '" onclick="toggleCashBlockLock(\'' + blockKey + '\')">' +
          lockIcon + (isLocked ? ' Desbloquear' : ' Fijar') +
        '</button>' +
        (extraBtnHtml || '') +
        '<button type="button" class="btn btn-xs btn-ghost" title="Poner en cero"' + disAttr + ' onclick="clearDenomBlock(\'' + blockKey + '\')">0</button>' +
      '</div>' +
    '</div>' +
    '<div class="denom-cols">' +
      '<div>' +
        '<div class="denom-col-head">MONEDAS (<span id="dc_sub_' + blockKey + '">' + moneyShort(sum.coins) + '</span>)</div>' +
        renderCol(COINS) +
      '</div>' +
      '<div>' +
        '<div class="denom-col-head">BILLETES (<span id="db_sub_' + blockKey + '">' + moneyShort(sum.bills) + '</span>)</div>' +
        renderCol(BILLS) +
      '</div>' +
    '</div>' +
    '<div class="cash-block-foot">' +
      '<span>TOTAL FÍSICO</span>' +
      '<span class="val" id="dtot_' + blockKey + '">' + money(sum.total) + '</span>' +
    '</div>' +
  '</div>';
}

function renderGastosAdelantosBlockHtml(dayObj, sm) {
  const targetOptions = MN.state.chairs.map(function (c) {
    return { id: c.id, label: c.barberName + ' (Silla ' + c.chairNumber + ')' };
  }).concat([{ id: 'RECEPCION', label: MN.state.reception.name || 'Recepción' }]);

  const gastosHtml = dayObj.gastos.length
    ? dayObj.gastos.map(function (g, idx) {
        return '<div class="mini-item">' +
          '<input placeholder="Descripción gasto" value="' + esc(g.desc) + '" oninput="onGastoEdit(' + idx + ',\'desc\',this.value)">' +
          '<input type="number" min="0" step="1" value="' + (Number(g.amount) || 0) + '" oninput="onGastoEdit(' + idx + ',\'amount\',this.value)">' +
          '<button type="button" class="btn btn-xs btn-err" title="Quitar gasto" onclick="deleteGastoRow(' + idx + ')">✕</button>' +
        '</div>';
      }).join('')
    : '<div style="font-size:11.5px;color:var(--muted);padding:4px 0;">Sin gastos registrados.</div>';

  const adelantosHtml = dayObj.adelantos.length
    ? dayObj.adelantos.map(function (a, idx) {
        return '<div class="vale-item">' +
          '<select onchange="onAdelantoEdit(' + idx + ',\'targetId\',this.value)">' +
            targetOptions.map(function (t) {
              return '<option value="' + esc(t.id) + '"' + (a.targetId === t.id ? ' selected' : '') + '>' + esc(t.label) + '</option>';
            }).join('') +
          '</select>' +
          '<input placeholder="Nota vale" value="' + esc(a.note || '') + '" oninput="onAdelantoEdit(' + idx + ',\'note\',this.value)">' +
          '<input type="number" min="0" step="1" value="' + (Number(a.amount) || 0) + '" oninput="onAdelantoEdit(' + idx + ',\'amount\',this.value)">' +
          '<button type="button" class="btn btn-xs btn-err" title="Quitar vale" onclick="deleteAdelantoRow(' + idx + ')">✕</button>' +
        '</div>';
      }).join('')
    : '<div style="font-size:11.5px;color:var(--muted);padding:4px 0;">Sin vales de anticipo hoy.</div>';

  const diffColor = Math.abs(sm.diffCash) < 0.01 ? 'var(--ok)' : (sm.diffCash < 0 ? 'var(--err)' : 'var(--gold)');
  const diffTag = Math.abs(sm.diffCash) < 0.01 ? 'CUADRADO' : (sm.diffCash < 0 ? 'FALTANTE' : 'SOBRANTE');

  return '<div class="cash-block cb-gastos">' +
    '<div class="cash-block-title"><span>4. GASTOS, VALES Y CIERRE</span></div>' +
    '<div class="cb-body" style="display:flex;flex-direction:column;gap:8px;flex:1;">' +
    '<div>' +
      '<div class="cb-subbar cb-subbar-gastos">' +
        '<span>REGISTRO DE GASTOS</span>' +
        '<button type="button" class="btn btn-xs btn-ghost" onclick="addGastoRow()">+ Gasto</button>' +
      '</div>' +
      '<div class="mini-list">' + gastosHtml + '</div>' +
    '</div>' +
    '<div>' +
      '<div class="cb-subbar cb-subbar-vales">' +
        '<span>VALES DE ANTICIPO</span>' +
        '<button type="button" class="btn btn-xs btn-gold" onclick="addAdelantoRow()">+ Vale</button>' +
      '</div>' +
      '<div class="mini-list">' + adelantosHtml + '</div>' +
    '</div>' +
    '<div style="margin-top:auto;">' +
      '<div class="cb-cierre-head">CIERRE DE CAJA</div>' +
      '<div class="cierre-summary">' +
        '<div class="cierre-row"><span>Sub Total Efectivo Esperado:</span><b id="csExpected">' + money(sm.expectedCash) + '</b></div>' +
        '<div class="cierre-row"><span>Total Gastos + Vales:</span><b id="csTotalOut" style="color:var(--warn);">' + money(sm.totalOut) + '</b></div>' +
        '<div class="cierre-row"><span>Retiro (Monitoreo − Fondo Sig.):</span><b id="csWithdraw" style="color:var(--ok);">' + money(sm.ownerWithdraw) + '</b></div>' +
        '<div class="cierre-row big">' +
          '<span>DIFERENCIA CAJA:</span>' +
          '<span id="csDiff" style="color:' + diffColor + ';">' + (sm.diffCash >= 0 ? '+' : '') + money(sm.diffCash) + ' (' + diffTag + ')</span>' +
        '</div>' +
      '</div>' +
    '</div>' +
    '</div>' +
  '</div>';
}

function renderChairTableHtml(chairMeta, rows, chairTot) {
  const cid = chairMeta.id;
  const services = MN.state.catalog.services;
  const drinks = MN.state.catalog.drinks;

  const rowsHtml = rows.length
    ? rows.map(function (r, idx) {
        const svcOpts = '<option value="">— Servicio —</option>' +
          services.map(function (s) {
            return '<option value="' + esc(s.id) + '"' + (r.serviceId === s.id ? ' selected' : '') + '>' + esc(s.name) + ' ($' + s.price + ')</option>';
          }).join('') +
          '<option value="__CUSTOM__"' + (r.serviceId === '__CUSTOM__' ? ' selected' : '') + '>Personalizado</option>';

        const drinkOpts = drinks.map(function (d) {
          return '<option value="' + esc(d) + '"' + ((r.drink || drinks[0]) === d ? ' selected' : '') + '>' + esc(d) + '</option>';
        }).join('');

        const extras = Array.isArray(r.extras) ? r.extras : [];
        const extrasHtml = extras.length
          ? '<div class="svc-extras-list">' + extras.map(function (ex, eIdx) {
              return '<span class="svc-extra-chip">+ ' + esc(ex.name) + ' (' + moneyShort(ex.price) + ')' +
                '<button type="button" title="Quitar adicional" onclick="removeRowExtra(\'' + cid + '\',' + idx + ',' + eIdx + ')">×</button></span>';
            }).join('') + '</div>'
          : '';

        return '<tr>' +
          '<td class="col-time"><input type="time" id="rstart_' + cid + '_' + idx + '" value="' + esc(r.start || '') + '" oninput="onChairRowEdit(\'' + cid + '\',' + idx + ',\'start\',this.value)" onkeydown="onChairCellKeydown(event,\'' + cid + '\',' + idx + ',\'start\')"></td>' +
          '<td class="col-client"><input placeholder="Cliente" id="rclient_' + cid + '_' + idx + '" value="' + esc(r.client || '') + '" oninput="onChairRowEdit(\'' + cid + '\',' + idx + ',\'client\',this.value)" onkeydown="onChairCellKeydown(event,\'' + cid + '\',' + idx + ',\'client\')"></td>' +
          '<td class="col-svc">' +
            '<div class="svc-cell-row">' +
              '<select id="rsvc_' + cid + '_' + idx + '" onchange="onChairServiceSelect(\'' + cid + '\',' + idx + ',this.value)" onkeydown="onChairCellKeydown(event,\'' + cid + '\',' + idx + ',\'svc\')">' + svcOpts + '</select>' +
              '<button type="button" class="btn btn-xs btn-gold svc-plus-btn" title="Agregar adicional (ej. Corte + Cejas)" onclick="openRowExtrasModal(\'' + cid + '\',' + idx + ')">+</button>' +
            '</div>' +
            extrasHtml +
          '</td>' +
          '<td class="col-num col-efec"><input type="number" min="0" step="1" id="rcash_' + cid + '_' + idx + '" value="' + (Number(r.cash) || 0) + '" oninput="onChairRowEdit(\'' + cid + '\',' + idx + ',\'cash\',this.value)" onkeydown="onChairCellKeydown(event,\'' + cid + '\',' + idx + ',\'cash\')"></td>' +
          '<td class="col-num col-trf"><input type="number" min="0" step="1" id="rtrf_' + cid + '_' + idx + '" value="' + (Number(r.transfer) || 0) + '" oninput="onChairRowEdit(\'' + cid + '\',' + idx + ',\'transfer\',this.value)" onkeydown="onChairCellKeydown(event,\'' + cid + '\',' + idx + ',\'trf\')"></td>' +
          '<td class="col-drink"><select id="rdrink_' + cid + '_' + idx + '" onchange="onChairRowEdit(\'' + cid + '\',' + idx + ',\'drink\',this.value)" onkeydown="onChairCellKeydown(event,\'' + cid + '\',' + idx + ',\'drink\')">' + drinkOpts + '</select></td>' +
          '<td class="col-time"><div style="display:flex;gap:2px;"><input type="time" id="rend_' + cid + '_' + idx + '" value="' + esc(r.end || '') + '" oninput="onChairRowEdit(\'' + cid + '\',' + idx + ',\'end\',this.value)" onkeydown="onChairCellKeydown(event,\'' + cid + '\',' + idx + ',\'end\')">' +
            '<button type="button" class="btn btn-xs btn-ghost" title="Marcar hora actual" onclick="stampRowEnd(\'' + cid + '\',' + idx + ')">✓</button></div></td>' +
          '<td class="col-act"><button type="button" class="btn btn-xs btn-err" title="Eliminar fila" onclick="deleteChairRow(\'' + cid + '\',' + idx + ')">✕</button></td>' +
        '</tr>';
      }).join('')
    : '<tr><td colspan="8" style="text-align:center;color:var(--muted);padding:14px;">Sin servicios aún. Pulsa <b>+ Servicio</b> para agregar fila.</td></tr>';

  return '<div class="chair-sheet chair-' + cid + '">' +
    '<div class="chair-sheet-head">' +
      '<div class="chair-name-wrap">' +
        '<span class="chair-num-tag">SILLA ' + chairMeta.chairNumber + '</span>' +
        '<input class="chair-name-in" value="' + esc(chairMeta.barberName) + '" title="Clic para cambiar nombre del barbero (se sincroniza con Nóminas)" oninput="onChairBarberRename(\'' + cid + '\',this.value)">' +
      '</div>' +
      '<div style="display:flex;gap:5px;">' +
        '<button type="button" class="btn btn-xs btn-ok" onclick="addChairRow(\'' + cid + '\', true)">+ Servicio (Ahora)</button>' +
        '<button type="button" class="btn btn-xs btn-ghost" onclick="addChairRow(\'' + cid + '\', false)">+ Fila</button>' +
      '</div>' +
    '</div>' +
    '<div class="table-wrap">' +
      '<table class="excel-tbl">' +
        '<thead><tr>' +
          '<th>Inicio</th><th>Cliente</th><th>Servicio</th><th class="th-efec">Efectivo</th><th class="th-trf">Transfe</th><th>Bebida</th><th>Finalizó</th><th></th>' +
        '</tr></thead>' +
        '<tbody>' + rowsHtml + '</tbody>' +
      '</table>' +
    '</div>' +
    '<div class="chair-sheet-foot">' +
      '<span>Servicios: <b id="ct_cnt_' + cid + '">' + chairTot.count + '</b></span>' +
      '<span>Efectivo: <b id="ct_cash_' + cid + '" style="color:var(--ok);">' + money(chairTot.cash) + '</b></span>' +
      '<span>Transfe: <b id="ct_trf_' + cid + '" style="color:var(--info);">' + money(chairTot.transfer) + '</b></span>' +
      '<span>Total: <b id="ct_tot_' + cid + '" style="color:var(--gold);">' + money(chairTot.total) + '</b></span>' +
    '</div>' +
  '</div>';
}

function renderDaySheet(dayKey) {
  const el = document.getElementById('panel-day');
  const dayObj = getActiveDay(dayKey);
  const sm = calcDaySummary(dayObj);
  const dayIdx = DAYS.indexOf(dayKey);
  const nextDayKey = (dayIdx >= 0 && dayIdx < DAYS.length - 1) ? DAYS[dayIdx + 1] : null;
  const copyNextBtn = nextDayKey
    ? '<button type="button" class="btn btn-xs btn-gold" title="Copiar este fondo como Fondo Inicial de ' + DAY_LABELS[nextDayKey] + '" onclick="copyFundToNextDay(\'' + dayKey + '\',\'' + nextDayKey + '\')">→ ' + DAY_LABELS[nextDayKey].slice(0, 3) + '</button>'
    : '';

  const locks = dayObj.locks || { fondoInicial: false, monitoreo: false, fondoSiguiente: false };
  const cashBlocksHtml = MN.ui.cashBlocksCollapsed
    ? ''
    : '<div class="cash-blocks-grid">' +
        renderDenomBlockHtml('fondoInicial', '1. FONDO DE CAJA FÍSICO', dayObj.fondoInicial, '', 'cb-fondo', !!locks.fondoInicial) +
        renderDenomBlockHtml('monitoreo', '2. MONITOREO EFECTIVO EN CAJA', dayObj.monitoreo, '', 'cb-monitoreo', !!locks.monitoreo) +
        renderDenomBlockHtml('fondoSiguiente', '3. FONDO PARA DÍA SIGUIENTE', dayObj.fondoSiguiente, copyNextBtn, 'cb-siguiente', !!locks.fondoSiguiente) +
        renderGastosAdelantosBlockHtml(dayObj, sm) +
      '</div>';

  const chairsHtml = '<div class="chairs-excel-grid">' +
    MN.state.chairs.map(function (c) {
      return renderChairTableHtml(c, dayObj.chairs[c.id], sm.perChair[c.id]);
    }).join('') +
  '</div>';

  el.innerHTML =
    '<div class="day-banner">' +
      '<div class="day-banner-left">' +
        '<span class="day-badge">' + esc(dayKey) + '</span>' +
        '<input type="date" class="day-date-in" value="' + esc(dayObj.date) + '" onchange="onDayDateChange(this.value)">' +
        '<button type="button" class="btn btn-sm btn-ghost" onclick="toggleCashBlocks()">' +
          (MN.ui.cashBlocksCollapsed ? '▼ Mostrar Caja y Corte' : '▲ Ocultar Caja (Solo 4 Sillas)') +
        '</button>' +
      '</div>' +
      '<div class="day-kpis">' +
        '<span class="mini-kpi ok">Efectivo: <b id="dkCash">' + money(sm.salesCash) + '</b></span>' +
        '<span class="mini-kpi">Transfe: <b id="dkTrf">' + money(sm.salesTransfer) + '</b></span>' +
        '<span class="mini-kpi gold">Total Día: <b id="dkTot">' + money(sm.totalSales) + '</b></span>' +
        '<span class="mini-kpi ' + (Math.abs(sm.diffCash) < 0.01 ? 'ok' : (sm.diffCash < 0 ? 'err' : 'warn')) + '">Dif. Caja: <b id="dkDiff">' + (sm.diffCash >= 0 ? '+' : '') + money(sm.diffCash) + '</b></span>' +
        '<button type="button" class="btn btn-sm btn-gold" onclick="printDayClose80mm()">🖨 Imprimir 80mm</button>' +
      '</div>' +
    '</div>' +
    cashBlocksHtml +
    chairsHtml;
}

/* ---------------- LIVE TARGETED DOM UPDATES (ZERO FOCUS LOSS) ---------------- */
function updateDayTotalsDOM() {
  const dayObj = getActiveDay();
  const sm = calcDaySummary(dayObj);

  const setTxt = function (id, txt) {
    const e = document.getElementById(id);
    if (e) e.textContent = txt;
  };

  // Update 3 denomination blocks totals
  ['fondoInicial', 'monitoreo', 'fondoSiguiente'].forEach(function (bk) {
    const map = dayObj[bk];
    const s = sumDenoms(map);
    setTxt('dc_sub_' + bk, moneyShort(s.coins));
    setTxt('db_sub_' + bk, moneyShort(s.bills));
    setTxt('dtot_' + bk, money(s.total));
    COINS.concat(BILLS).forEach(function (d) {
      const sub = (Math.max(0, Number(map[d.key]) || 0)) * d.val;
      const el = document.getElementById('dsub_' + bk + '_' + d.key);
      if (el) {
        el.textContent = moneyShort(sub);
        el.className = 'denom-mini-sub' + (sub > 0 ? ' nz' : '');
      }
    });
  });

  // Update Block 4 cierre
  setTxt('csExpected', money(sm.expectedCash));
  setTxt('csTotalOut', money(sm.totalOut));
  setTxt('csWithdraw', money(sm.ownerWithdraw));
  const csDiff = document.getElementById('csDiff');
  if (csDiff) {
    const diffTag = Math.abs(sm.diffCash) < 0.01 ? 'CUADRADO' : (sm.diffCash < 0 ? 'FALTANTE' : 'SOBRANTE');
    csDiff.style.color = Math.abs(sm.diffCash) < 0.01 ? 'var(--ok)' : (sm.diffCash < 0 ? 'var(--err)' : 'var(--gold)');
    csDiff.textContent = (sm.diffCash >= 0 ? '+' : '') + money(sm.diffCash) + ' (' + diffTag + ')';
  }

  // Update top banner KPIs
  setTxt('dkCash', money(sm.salesCash));
  setTxt('dkTrf', money(sm.salesTransfer));
  setTxt('dkTot', money(sm.totalSales));
  const dkDiff = document.getElementById('dkDiff');
  if (dkDiff) {
    dkDiff.textContent = (sm.diffCash >= 0 ? '+' : '') + money(sm.diffCash);
    const parent = dkDiff.parentElement;
    if (parent) {
      parent.className = 'mini-kpi ' + (Math.abs(sm.diffCash) < 0.01 ? 'ok' : (sm.diffCash < 0 ? 'err' : 'warn'));
    }
  }

  // Update 4 chair footers
  CHAIR_IDS.forEach(function (cid) {
    const ct = sm.perChair[cid];
    setTxt('ct_cnt_' + cid, String(ct.count));
    setTxt('ct_cash_' + cid, money(ct.cash));
    setTxt('ct_trf_' + cid, money(ct.transfer));
    setTxt('ct_tot_' + cid, money(ct.total));
  });
}

/* ---------------- DAY INTERACTION HANDLERS ---------------- */
function toggleCashBlocks() {
  MN.ui.cashBlocksCollapsed = !MN.ui.cashBlocksCollapsed;
  renderDaySheet(MN.ui.tab);
}

function onDayDateChange(val) {
  const dayObj = getActiveDay();
  dayObj.date = val || dayObj.date;
  saveState();
}

function toggleCashBlockLock(blockKey) {
  const dayObj = getActiveDay();
  if (!dayObj.locks) dayObj.locks = { fondoInicial: false, monitoreo: false, fondoSiguiente: false };
  dayObj.locks[blockKey] = !dayObj.locks[blockKey];
  saveState();
  renderDaySheet(MN.ui.tab);
  toast(dayObj.locks[blockKey] ? 'Bloque fijado contra cambios accidentales.' : 'Bloque desbloqueado para editar.', 'ok');
}

function onDenomInput(blockKey, denomKey, val) {
  const dayObj = getActiveDay();
  if (dayObj.locks && dayObj.locks[blockKey]) return;
  dayObj[blockKey][denomKey] = Math.max(0, Math.floor(Number(val) || 0));
  saveState();
  updateDayTotalsDOM();
}

function clearDenomBlock(blockKey) {
  const dayObj = getActiveDay();
  if (dayObj.locks && dayObj.locks[blockKey]) {
    toast('Desbloquea el candado primero para limpiar este bloque.', 'warn');
    return;
  }
  confirmDialog('Limpiar Conteo', '¿Poner en cero las monedas y billetes de este bloque?', function () {
    dayObj[blockKey] = blankDenomMap();
    logPassive('CLEAR_CASH_BLOCK', MN.ui.tab + ' · ' + blockKey);
    saveState();
    renderDaySheet(MN.ui.tab);
  }, true);
}

function copyFundToNextDay(fromDayKey, toDayKey) {
  const w = getActiveWeek();
  const src = w.days[fromDayKey].fondoSiguiente;
  const tot = sumDenoms(src).total;
  w.days[toDayKey].fondoInicial = Object.assign(blankDenomMap(), src);
  logPassive('COPY_FUND_NEXT', fromDayKey + ' -> ' + toDayKey + ' (' + money(tot) + ')');
  saveState();
  toast('Fondo (' + money(tot) + ') copiado a Fondo Inicial de ' + DAY_LABELS[toDayKey] + '.', 'ok');
}

function addGastoRow() {
  const dayObj = getActiveDay();
  dayObj.gastos.push({ id: uid('GAS'), desc: '', amount: 0 });
  saveState();
  renderDaySheet(MN.ui.tab);
}

function onGastoEdit(idx, field, val) {
  const dayObj = getActiveDay();
  const g = dayObj.gastos[idx];
  if (!g) return;
  g[field] = field === 'amount' ? Math.max(0, Number(val) || 0) : String(val);
  saveState();
  updateDayTotalsDOM();
}

function deleteGastoRow(idx) {
  const dayObj = getActiveDay();
  const g = dayObj.gastos[idx];
  if (!g) return;
  confirmDialog('Eliminar Gasto', '¿Quitar gasto "' + (g.desc || 'Sin concepto') + '" (' + money(g.amount) + ')?', function () {
    dayObj.gastos.splice(idx, 1);
    logPassive('DEL_GASTO', MN.ui.tab + ' · ' + (g.desc || 'Gasto') + ' ' + money(g.amount));
    saveState();
    renderDaySheet(MN.ui.tab);
    toast('Gasto eliminado.', 'warn');
  }, true);
}

function addAdelantoRow() {
  const dayObj = getActiveDay();
  const firstChair = MN.state.chairs[0];
  dayObj.adelantos.push({
    id: uid('ADL'),
    targetId: firstChair.id,
    targetName: firstChair.barberName,
    note: '',
    amount: 0
  });
  saveState();
  renderDaySheet(MN.ui.tab);
}

function onAdelantoEdit(idx, field, val) {
  const dayObj = getActiveDay();
  const a = dayObj.adelantos[idx];
  if (!a) return;
  if (field === 'amount') {
    a.amount = Math.max(0, Number(val) || 0);
  } else if (field === 'note') {
    a.note = String(val);
  } else if (field === 'targetId') {
    a.targetId = val;
    if (val === 'RECEPCION') {
      a.targetName = MN.state.reception.name || 'Recepción';
    } else {
      const ch = getChairMeta(val);
      a.targetName = ch ? ch.barberName : val;
    }
  }
  saveState();
  updateDayTotalsDOM();
}

function deleteAdelantoRow(idx) {
  const dayObj = getActiveDay();
  const a = dayObj.adelantos[idx];
  if (!a) return;
  confirmDialog('Eliminar Adelanto', '¿Quitar adelanto de ' + (a.targetName || a.targetId) + ' (' + money(a.amount) + ')? También dejará de descontarse en Nóminas.', function () {
    dayObj.adelantos.splice(idx, 1);
    logPassive('DEL_ADELANTO', MN.ui.tab + ' · ' + (a.targetName || a.targetId) + ' ' + money(a.amount));
    saveState();
    renderDaySheet(MN.ui.tab);
    toast('Adelanto eliminado y nómina ajustada.', 'warn');
  }, true);
}

function onChairBarberRename(chairId, newName) {
  const c = getChairMeta(chairId);
  if (!c) return;
  c.barberName = newName;
  saveState();
}

function getRowCatalogTotal(r) {
  let total = 0;
  if (r.serviceId && r.serviceId !== '__CUSTOM__') {
    const mainSvc = MN.state.catalog.services.find(function (s) { return s.id === r.serviceId; });
    if (mainSvc) total += Math.max(0, Number(mainSvc.price) || 0);
  }
  if (Array.isArray(r.extras)) {
    r.extras.forEach(function (ex) { total += Math.max(0, Number(ex.price) || 0); });
  }
  return total;
}

function applyRowPriceDelta(r, prevCatalogTotal, newCatalogTotal, chairId, idx) {
  const delta = newCatalogTotal - prevCatalogTotal;
  const curCash = Math.max(0, Number(r.cash) || 0);
  const curTrf = Math.max(0, Number(r.transfer) || 0);
  if (curCash === 0 && curTrf === 0) {
    r.cash = Math.max(0, newCatalogTotal);
  } else if (curTrf === 0) {
    r.cash = Math.max(0, curCash + delta);
  } else if (curCash === 0) {
    r.transfer = Math.max(0, curTrf + delta);
  } else {
    r.cash = Math.max(0, curCash + delta);
  }
  const cashInp = document.getElementById('rcash_' + chairId + '_' + idx);
  const trfInp = document.getElementById('rtrf_' + chairId + '_' + idx);
  if (cashInp) cashInp.value = r.cash;
  if (trfInp) trfInp.value = r.transfer;
}

function focusChairCell(chairId, idx, field) {
  const idMap = { start: 'rstart_', client: 'rclient_', svc: 'rsvc_', cash: 'rcash_', trf: 'rtrf_', drink: 'rdrink_', end: 'rend_' };
  const el = document.getElementById((idMap[field] || 'rclient_') + chairId + '_' + idx);
  if (el) {
    el.focus();
    if (typeof el.select === 'function' && (el.type === 'text' || el.type === 'number' || !el.type)) {
      try { el.select(); } catch (e) {}
    }
  }
}

function addChairRow(chairId, withNowTime, focusField) {
  const dayObj = getActiveDay();
  dayObj.chairs[chairId].push({
    id: uid('SVC'),
    start: withNowTime ? nowTimeStr() : '',
    client: '',
    serviceId: '',
    serviceName: '',
    rateKey: '',
    extras: [],
    cash: 0,
    transfer: 0,
    drink: MN.state.catalog.drinks[0] || 'Sin bebida',
    end: ''
  });
  const newIdx = dayObj.chairs[chairId].length - 1;
  saveState();
  renderDaySheet(MN.ui.tab);
  focusChairCell(chairId, newIdx, focusField || 'client');
  if (typeof MN.playUiSound === 'function') MN.playUiSound('tap');
}

function onChairCellKeydown(e, chairId, idx, field) {
  const dayObj = getActiveDay();
  const rows = dayObj.chairs[chairId] || [];
  const isEnter = (e.key === 'Enter');
  const isArrowUp = (e.key === 'ArrowUp' && field === 'client');
  const isArrowDown = (e.key === 'ArrowDown' && field === 'client');
  if (!isEnter && !isArrowUp && !isArrowDown) return;
  e.preventDefault();
  if ((isEnter && e.shiftKey) || isArrowUp) {
    if (idx > 0) focusChairCell(chairId, idx - 1, field);
    return;
  }
  if (idx + 1 < rows.length) {
    focusChairCell(chairId, idx + 1, field);
  } else {
    addChairRow(chairId, false, field);
  }
}

function onDenomKeydown(e, blockKey, denomKey) {
  if (e.key !== 'Enter') return;
  e.preventDefault();
  const ordered = COINS.concat(BILLS).map(function (d) { return d.key; });
  const pos = ordered.indexOf(denomKey);
  if (pos < 0) return;
  const nextPos = e.shiftKey ? pos - 1 : pos + 1;
  if (nextPos >= 0 && nextPos < ordered.length) {
    const el = document.getElementById('din_' + blockKey + '_' + ordered[nextPos]);
    if (el && !el.disabled) { el.focus(); try { el.select(); } catch (err) {} }
  }
}

function onChairServiceSelect(chairId, idx, serviceId) {
  const dayObj = getActiveDay();
  const r = dayObj.chairs[chairId][idx];
  if (!r) return;
  const prevTotal = getRowCatalogTotal(r);
  if (serviceId === '__CUSTOM__') {
    r.serviceId = '__CUSTOM__';
    r.serviceName = 'Personalizado';
    r.rateKey = '';
  } else {
    const svc = MN.state.catalog.services.find(function (s) { return s.id === serviceId; });
    if (svc) {
      r.serviceId = svc.id;
      r.serviceName = svc.name;
      r.rateKey = svc.rateKey || '';
    } else {
      r.serviceId = '';
      r.serviceName = '';
      r.rateKey = '';
    }
  }
  const newTotal = getRowCatalogTotal(r);
  if (serviceId !== '__CUSTOM__') {
    applyRowPriceDelta(r, prevTotal, newTotal, chairId, idx);
  }
  saveState();
  updateDayTotalsDOM();
  if (typeof MN.playUiSound === 'function') MN.playUiSound('cash');
}

function renderRowExtrasModalBody(chairId, idx) {
  const dayObj = getActiveDay();
  const r = dayObj.chairs[chairId][idx];
  if (!r) return '';
  if (!Array.isArray(r.extras)) r.extras = [];
  const mainSvc = MN.state.catalog.services.find(function (s) { return s.id === r.serviceId; });
  const combinedTotal = getRowCatalogTotal(r);
  const adicionales = MN.state.catalog.services.filter(function (s) { return s.rateKey === 'adicional'; });
  const principales = MN.state.catalog.services.filter(function (s) { return s.rateKey !== 'adicional'; });

  const activeChipsHtml =
    (mainSvc
      ? '<span class="svc-extra-chip" style="border-color:var(--ok);">Base: ' + esc(mainSvc.name) + ' (' + moneyShort(mainSvc.price) + ')</span>'
      : '<span style="font-size:11.5px;color:var(--muted);">Sin servicio base seleccionado aún.</span>') +
    r.extras.map(function (ex, eIdx) {
      return '<span class="svc-extra-chip">+ ' + esc(ex.name) + ' (' + moneyShort(ex.price) + ')' +
        '<button type="button" onclick="removeRowExtraModal(\'' + chairId + '\',' + idx + ',' + eIdx + ')">×</button></span>';
    }).join('');

  const renderBtns = function (list) {
    return list.map(function (s) {
      return '<button type="button" class="combo-opt-btn" onclick="addCatalogExtraToRow(\'' + chairId + '\',' + idx + ',\'' + esc(s.id) + '\')">' +
        '<span>+ ' + esc(s.name) + '</span><span class="price-tag">' + moneyShort(s.price) + '</span>' +
      '</button>';
    }).join('');
  };

  return '<div class="combo-active-box">' +
      '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">' +
        '<span style="font-size:11px;font-weight:800;color:var(--muted);">SERVICIOS EN ESTA FILA (' + esc(r.client || 'Cliente') + ')</span>' +
        '<span style="font-size:14px;font-weight:900;color:var(--gold);">Total: ' + money(combinedTotal) + '</span>' +
      '</div>' +
      '<div class="svc-extras-list">' + activeChipsHtml + '</div>' +
    '</div>' +
    (adicionales.length
      ? '<div style="font-size:11px;font-weight:800;color:var(--gold);text-transform:uppercase;">Adicionales Rápidos (1 clic · suma precio y nómina)</div>' +
        '<div class="combo-picker-grid">' + renderBtns(adicionales) + '</div>'
      : '') +
    (principales.length
      ? '<div style="font-size:11px;font-weight:800;color:var(--muted);text-transform:uppercase;">Otros Servicios / Paquetes</div>' +
        '<div class="combo-picker-grid">' + renderBtns(principales) + '</div>'
      : '') +
    '<div style="border-top:1px dashed var(--border);padding-top:10px;margin-top:6px;">' +
      '<div style="font-size:11px;font-weight:800;color:var(--muted);margin-bottom:6px;">EXTRA LIBRE PERSONALIZADO</div>' +
      '<div style="display:grid;grid-template-columns:1fr 74px 108px auto;gap:5px;align-items:center;">' +
        '<input id="cxName" placeholder="Ej. Diseño / Pomada">' +
        '<input type="number" min="0" step="1" id="cxPrice" placeholder="$">' +
        '<select id="cxRate"><option value="">Sin nómina</option>' +
          RATE_KEYS.map(function (rk) { return '<option value="' + rk.key + '">' + rk.label + '</option>'; }).join('') +
        '</select>' +
        '<button type="button" class="btn btn-sm btn-gold" onclick="addCustomExtraToRow(\'' + chairId + '\',' + idx + ')">+ Añadir</button>' +
      '</div>' +
    '</div>';
}

function openRowExtrasModal(chairId, idx) {
  const chairMeta = getChairMeta(chairId);
  openModal({
    title: 'Agregar Adicional / Combinar · ' + chairMeta.barberName,
    bodyHtml: '<div id="rowExtrasModalWrap">' + renderRowExtrasModalBody(chairId, idx) + '</div>',
    footerHtml: '<button type="button" class="btn btn-ok" onclick="closeModal()">Listo</button>'
  });
}

function addCatalogExtraToRow(chairId, idx, serviceId) {
  const dayObj = getActiveDay();
  const r = dayObj.chairs[chairId][idx];
  const svc = MN.state.catalog.services.find(function (s) { return s.id === serviceId; });
  if (!r || !svc) return;
  if (!Array.isArray(r.extras)) r.extras = [];
  const prevTotal = getRowCatalogTotal(r);
  if (!r.serviceId) {
    r.serviceId = svc.id;
    r.serviceName = svc.name;
    r.rateKey = svc.rateKey || '';
  } else {
    r.extras.push({ id: uid('EXT'), serviceId: svc.id, name: svc.name, price: Math.max(0, Number(svc.price) || 0), rateKey: svc.rateKey || '' });
  }
  applyRowPriceDelta(r, prevTotal, getRowCatalogTotal(r), chairId, idx);
  saveState();
  renderDaySheet(MN.ui.tab);
  const wrap = document.getElementById('rowExtrasModalWrap');
  if (wrap) wrap.innerHTML = renderRowExtrasModalBody(chairId, idx);
  if (typeof MN.playUiSound === 'function') MN.playUiSound('cash');
}

function addCustomExtraToRow(chairId, idx) {
  const dayObj = getActiveDay();
  const r = dayObj.chairs[chairId][idx];
  if (!r) return;
  const name = (document.getElementById('cxName') || {}).value ? document.getElementById('cxName').value.trim() : '';
  const price = Math.max(0, Number((document.getElementById('cxPrice') || {}).value || 0) || 0);
  const rateKey = (document.getElementById('cxRate') || {}).value || '';
  if (!name) { toast('Escribe el nombre del adicional.', 'warn'); return; }
  if (!Array.isArray(r.extras)) r.extras = [];
  const prevTotal = getRowCatalogTotal(r);
  r.extras.push({ id: uid('EXT'), serviceId: '', name: name, price: price, rateKey: rateKey });
  applyRowPriceDelta(r, prevTotal, getRowCatalogTotal(r), chairId, idx);
  saveState();
  renderDaySheet(MN.ui.tab);
  const wrap = document.getElementById('rowExtrasModalWrap');
  if (wrap) wrap.innerHTML = renderRowExtrasModalBody(chairId, idx);
  if (typeof MN.playUiSound === 'function') MN.playUiSound('cash');
}

function removeRowExtra(chairId, idx, extraIdx) {
  const dayObj = getActiveDay();
  const r = dayObj.chairs[chairId][idx];
  if (!r || !Array.isArray(r.extras) || !r.extras[extraIdx]) return;
  const prevTotal = getRowCatalogTotal(r);
  const removed = r.extras.splice(extraIdx, 1)[0];
  applyRowPriceDelta(r, prevTotal, getRowCatalogTotal(r), chairId, idx);
  logPassive('DEL_EXTRA', MN.ui.tab + ' · ' + chairId + ' · ' + removed.name);
  saveState();
  renderDaySheet(MN.ui.tab);
}

function removeRowExtraModal(chairId, idx, extraIdx) {
  removeRowExtra(chairId, idx, extraIdx);
  const wrap = document.getElementById('rowExtrasModalWrap');
  if (wrap) wrap.innerHTML = renderRowExtrasModalBody(chairId, idx);
}

function onChairRowEdit(chairId, idx, field, val) {
  const dayObj = getActiveDay();
  const r = dayObj.chairs[chairId][idx];
  if (!r) return;
  if (field === 'cash' || field === 'transfer') {
    r[field] = Math.max(0, Number(val) || 0);
    saveState();
    updateDayTotalsDOM();
  } else {
    r[field] = String(val);
    saveState();
    updateDayTotalsDOM();
  }
}

function stampRowEnd(chairId, idx) {
  const dayObj = getActiveDay();
  const r = dayObj.chairs[chairId][idx];
  if (!r) return;
  r.end = nowTimeStr();
  const inp = document.getElementById('rend_' + chairId + '_' + idx);
  if (inp) inp.value = r.end;
  saveState();
  if (typeof MN.playUiSound === 'function') MN.playUiSound('tap');
}

function deleteChairRow(chairId, idx) {
  const dayObj = getActiveDay();
  const r = dayObj.chairs[chairId][idx];
  if (!r) return;
  const label = (r.serviceName || 'Fila') + (r.client ? (' · ' + r.client) : '');
  confirmDialog('Eliminar Servicio', '¿Eliminar "' + label + '" de ' + getChairMeta(chairId).barberName + '?', function () {
    dayObj.chairs[chairId].splice(idx, 1);
    logPassive('DEL_SERVICE_ROW', MN.ui.tab + ' · ' + chairId + ' · ' + label + ' (' + money((Number(r.cash) || 0) + (Number(r.transfer) || 0)) + ')');
    saveState();
    renderDaySheet(MN.ui.tab);
    toast('Fila eliminada.', 'warn');
  }, true);
}

function printDayClose80mm() {
  const dayKey = MN.ui.tab;
  const dayObj = getActiveDay(dayKey);
  const sm = calcDaySummary(dayObj);
  const chairLines = MN.state.chairs.map(function (c) {
    const ct = sm.perChair[c.id];
    return '<div class="p-row"><span>' + esc(c.barberName) + ' (' + ct.count + '):</span><span>Ef ' + moneyShort(ct.cash) + ' / Tr ' + moneyShort(ct.transfer) + '</span></div>';
  }).join('');

  const html =
    '<h2>' + esc(MN.state.branch.name) + '</h2>' +
    '<div class="p-center">CIERRE DIARIO · ' + esc(dayKey) + ' (' + esc(dayObj.date) + ')</div>' +
    '<div class="p-line"></div>' +
    chairLines +
    '<div class="p-line"></div>' +
    '<div class="p-row"><span>Ventas Efectivo:</span><span>' + money(sm.salesCash) + '</span></div>' +
    '<div class="p-row"><span>Ventas Transfe:</span><span>' + money(sm.salesTransfer) + '</span></div>' +
    '<div class="p-row p-bold"><span>VENTA TOTAL DIA:</span><span>' + money(sm.totalSales) + '</span></div>' +
    '<div class="p-line"></div>' +
    '<div class="p-row"><span>Fondo Inicial:</span><span>' + money(sm.fondoIni.total) + '</span></div>' +
    '<div class="p-row"><span>- Gastos:</span><span>-' + money(sm.gastosSum) + '</span></div>' +
    '<div class="p-row"><span>- Adelantos:</span><span>-' + money(sm.adelantosSum) + '</span></div>' +
    '<div class="p-row p-bold"><span>EFECTIVO ESPERADO:</span><span>' + money(sm.expectedCash) + '</span></div>' +
    '<div class="p-row p-bold"><span>MONITOREO FISICO:</span><span>' + money(sm.monitoreo.total) + '</span></div>' +
    '<div class="p-row p-bold"><span>DIFERENCIA:</span><span>' + (sm.diffCash >= 0 ? '+' : '') + money(sm.diffCash) + '</span></div>' +
    '<div class="p-line"></div>' +
    '<div class="p-row"><span>Fondo Dia Siguiente:</span><span>' + money(sm.fondoSig.total) + '</span></div>' +
    '<div class="p-row p-bold"><span>RETIRO DEL DIA:</span><span>' + money(sm.ownerWithdraw) + '</span></div>' +
    '<div class="p-line"></div><div class="p-center">Mano Negra POS v' + APP_VERSION + '</div>';
  triggerPrint80mm(html);
}

/* ---------------- EXPORT SHARED API TO window.MN & window ---------------- */
Object.assign(MN, {
  esc: esc,
  money: money,
  moneyShort: moneyShort,
  uid: uid,
  todayStr: todayStr,
  nowTimeStr: nowTimeStr,
  createDefaultState: createDefaultState,
  createWeekData: createWeekData,
  createBlankManualBarberWeek: createBlankManualBarberWeek,
  createBlankDayNumbers: createBlankDayNumbers,
  normalizeState: normalizeState,
  saveState: saveState,
  logPassive: logPassive,
  getActiveWeek: getActiveWeek,
  getActiveDay: getActiveDay,
  getChairMeta: getChairMeta,
  calcDaySummary: calcDaySummary,
  toast: toast,
  openModal: openModal,
  closeModal: closeModal,
  confirmDialog: confirmDialog,
  triggerPrint80mm: triggerPrint80mm,
  refreshHeaderAndWeeks: refreshHeaderAndWeeks,
  switchSheet: switchSheet,
  renderCurrentSheet: renderCurrentSheet
});

Object.assign(window, {
  closeModal: closeModal,
  onWeekChange: onWeekChange,
  openNewWeekModal: openNewWeekModal,
  createNewWeekConfirm: createNewWeekConfirm,
  switchSheet: switchSheet,
  toggleCashBlocks: toggleCashBlocks,
  onDayDateChange: onDayDateChange,
  onDenomInput: onDenomInput,
  clearDenomBlock: clearDenomBlock,
  copyFundToNextDay: copyFundToNextDay,
  addGastoRow: addGastoRow,
  onGastoEdit: onGastoEdit,
  deleteGastoRow: deleteGastoRow,
  addAdelantoRow: addAdelantoRow,
  onAdelantoEdit: onAdelantoEdit,
  deleteAdelantoRow: deleteAdelantoRow,
  onChairBarberRename: onChairBarberRename,
  addChairRow: addChairRow,
  onChairServiceSelect: onChairServiceSelect,
  onChairRowEdit: onChairRowEdit,
  stampRowEnd: stampRowEnd,
  deleteChairRow: deleteChairRow,
  printDayClose80mm: printDayClose80mm,
  toggleCashBlockLock: toggleCashBlockLock,
  onChairCellKeydown: onChairCellKeydown,
  onDenomKeydown: onDenomKeydown,
  openRowExtrasModal: openRowExtrasModal,
  addCatalogExtraToRow: addCatalogExtraToRow,
  addCustomExtraToRow: addCustomExtraToRow,
  removeRowExtra: removeRowExtra,
  removeRowExtraModal: removeRowExtraModal
});

})();
