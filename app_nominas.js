/* =========================================================================
   MANO NEGRA · PUNTO DE VENTA 4 SILLAS v2.0.0 — MÓDULO 2: NÓMINAS, CONFIG & TEMAS
   Archivo: app_nominas.js | 4 Barberos + Recepción + Temas + Solsticio + OTA
   ========================================================================= */
(function () {
'use strict';

const MN = window.MN;
const DEFAULT_PREFS = { baseMode: 'dark', pack: 'gold', density: 'normal', sounds: true, snow: true, excelColors: true };
let desktopPrefs = Object.assign({}, DEFAULT_PREFS);
let snowRafId = null;
let snowFlakes = [];

/* =========================================================================
   1. WEEKLY PAYROLL ENGINE (4 BARBERS + RECEPTION · ZERO DOUBLE-COUNTING)
   ========================================================================= */
function computeBarberPayroll(weekObj, chairMeta) {
  const cid = chairMeta.id;
  const rates = chairMeta.rates || { corte_barba: 0, wolf: 0, stile: 0, master: 0, adicional: 0 };
  const dailyRows = [];
  const totals = { corte_barba: 0, wolf: 0, stile: 0, master: 0, adicional: 0, adelanto: 0, unclassified: 0 };

  MN.DAYS.forEach(function (dk) {
    const dayObj = weekObj.days[dk];
    const row = { day: dk, corte_barba: 0, wolf: 0, stile: 0, master: 0, adicional: 0, adelanto: 0, unclassified: 0 };
    const services = (dayObj && dayObj.chairs && dayObj.chairs[cid]) ? dayObj.chairs[cid] : [];

    services.forEach(function (s) {
      let countedAny = false;
      let rk = s.rateKey || '';
      if (!rk && s.serviceId) {
        const ref = MN.state.catalog.services.find(function (x) { return x.id === s.serviceId; });
        if (ref && ref.rateKey) rk = ref.rateKey;
      }
      if (rk && Object.prototype.hasOwnProperty.call(row, rk)) {
        row[rk] += 1;
        totals[rk] += 1;
        countedAny = true;
      }
      if (Array.isArray(s.extras)) {
        s.extras.forEach(function (ex) {
          let exRk = ex.rateKey || '';
          if (!exRk && ex.serviceId) {
            const exRef = MN.state.catalog.services.find(function (x) { return x.id === ex.serviceId; });
            if (exRef && exRef.rateKey) exRk = exRef.rateKey;
          }
          if (exRk && Object.prototype.hasOwnProperty.call(row, exRk)) {
            row[exRk] += 1;
            totals[exRk] += 1;
            countedAny = true;
          }
        });
      }
      if (!countedAny && ((Number(s.cash) || 0) > 0 || (Number(s.transfer) || 0) > 0)) {
        row.unclassified += 1;
        totals.unclassified += 1;
      }
    });

    const advs = (dayObj && dayObj.adelantos) ? dayObj.adelantos : [];
    advs.forEach(function (a) {
      if (a.targetId === cid) {
        const amt = Math.max(0, Number(a.amount) || 0);
        row.adelanto += amt;
        totals.adelanto += amt;
      }
    });

    dailyRows.push(row);
  });

  const payByKey = {
    corte_barba: totals.corte_barba * (Number(rates.corte_barba) || 0),
    wolf:        totals.wolf * (Number(rates.wolf) || 0),
    stile:       totals.stile * (Number(rates.stile) || 0),
    master:      totals.master * (Number(rates.master) || 0),
    adicional:   totals.adicional * (Number(rates.adicional) || 0)
  };

  // Exact single-pass sum (fixes old Excel Stile double-count & missing Adicionales SUM!)
  const grossPay = payByKey.corte_barba + payByKey.wolf + payByKey.stile + payByKey.master + payByKey.adicional;
  const netPay = grossPay - totals.adelanto;

  return {
    chair: chairMeta,
    rates: rates,
    dailyRows: dailyRows,
    totals: totals,
    payByKey: payByKey,
    grossPay: grossPay,
    netPay: netPay
  };
}

function computeReceptionPayroll(weekObj) {
  const dailyRate = Math.max(0, Number(MN.state.reception.dailyRate) || 0);
  const att = weekObj.receptionAttendance || {};
  let totalDays = 0;
  let totalAdelantos = 0;

  const dailyRows = MN.DAYS.map(function (dk) {
    const qty = Math.max(0, Number(att[dk]) || 0);
    totalDays += qty;
    let adv = 0;
    const dayObj = weekObj.days[dk];
    if (dayObj && Array.isArray(dayObj.adelantos)) {
      dayObj.adelantos.forEach(function (a) {
        if (a.targetId === 'RECEPCION') adv += Math.max(0, Number(a.amount) || 0);
      });
    }
    totalAdelantos += adv;
    return { day: dk, attendance: qty, adelanto: adv };
  });

  const grossPay = totalDays * dailyRate;
  const netPay = grossPay - totalAdelantos;

  return {
    name: MN.state.reception.name || 'Recepción',
    dailyRate: dailyRate,
    dailyRows: dailyRows,
    totalDays: totalDays,
    totalAdelantos: totalAdelantos,
    grossPay: grossPay,
    netPay: netPay
  };
}

function computeWeekTotals(weekObj) {
  let cash = 0, transfer = 0, gastos = 0, adelantos = 0;
  MN.DAYS.forEach(function (dk) {
    const sm = MN.calcDaySummary(weekObj.days[dk]);
    cash += sm.salesCash;
    transfer += sm.salesTransfer;
    gastos += sm.gastosSum;
    adelantos += sm.adelantosSum;
  });
  return { cash: cash, transfer: transfer, totalSales: cash + transfer, gastos: gastos, adelantos: adelantos };
}

/* =========================================================================
   2. RENDER NÓMINAS SHEET (4 BARBERS + RECEPTION)
   ========================================================================= */
function renderNominasSheet() {
  const el = document.getElementById('panel-nominas');
  const weekObj = MN.getActiveWeek();
  const weekTot = computeWeekTotals(weekObj);
  const barberCalcs = MN.state.chairs.map(function (c) { return computeBarberPayroll(weekObj, c); });
  const recCalc = computeReceptionPayroll(weekObj);

  const totalPayrollNet = barberCalcs.reduce(function (s, b) { return s + b.netPay; }, 0) + recCalc.netPay;

  const barberCardsHtml = barberCalcs.map(function (b) {
    const cid = b.chair.id;
    const rowsHtml = b.dailyRows.map(function (dr) {
      return '<tr>' +
        '<td><b>' + MN.DAY_LABELS[dr.day] + '</b></td>' +
        '<td style="text-align:center;">' + dr.corte_barba + '</td>' +
        '<td style="text-align:center;">' + dr.wolf + '</td>' +
        '<td style="text-align:center;">' + dr.stile + '</td>' +
        '<td style="text-align:center;">' + dr.master + '</td>' +
        '<td style="text-align:center;">' + dr.adicional + '</td>' +
        '<td style="text-align:right;color:' + (dr.adelanto > 0 ? 'var(--err)' : 'var(--muted)') + ';">' + MN.moneyShort(dr.adelanto) + '</td>' +
      '</tr>';
    }).join('');

    return '<div class="card pay-' + cid + '">' +
      '<div class="card-head">' +
        '<h3 class="card-title"><span class="chair-num-tag">SILLA ' + b.chair.chairNumber + '</span> ' + MN.esc(b.chair.barberName) + '</h3>' +
        '<div style="display:flex;gap:6px;align-items:center;">' +
          (b.totals.unclassified > 0 ? '<span class="pill warn" title="Servicios personalizados sin tarifa ligada">' + b.totals.unclassified + ' pers.</span>' : '') +
          '<button type="button" class="btn btn-xs btn-gold" onclick="printBarberPayroll80mm(\'' + cid + '\')">🖨 Recibo 80mm</button>' +
        '</div>' +
      '</div>' +
      '<div class="table-wrap">' +
        '<table>' +
          '<thead><tr><th>Día</th><th style="text-align:center;">Corte/Barba</th><th style="text-align:center;">Wolf</th><th style="text-align:center;">Stile</th><th style="text-align:center;">Master</th><th style="text-align:center;">Adic.</th><th style="text-align:right;">Adelanto</th></tr></thead>' +
          '<tbody>' +
            rowsHtml +
            '<tr style="background:var(--surface-2);font-weight:900;">' +
              '<td>SUB TOTAL</td>' +
              '<td style="text-align:center;">' + b.totals.corte_barba + '</td>' +
              '<td style="text-align:center;">' + b.totals.wolf + '</td>' +
              '<td style="text-align:center;">' + b.totals.stile + '</td>' +
              '<td style="text-align:center;">' + b.totals.master + '</td>' +
              '<td style="text-align:center;">' + b.totals.adicional + '</td>' +
              '<td style="text-align:right;color:var(--err);">-' + MN.moneyShort(b.totals.adelanto) + '</td>' +
            '</tr>' +
            '<tr>' +
              '<td><b>TARIFA ($)</b></td>' +
              MN.RATE_KEYS.map(function (rk) {
                return '<td style="text-align:center;"><input type="number" min="0" step="1" class="rate-in" value="' + (Number(b.rates[rk.key]) || 0) + '" oninput="onBarberRateEdit(\'' + cid + '\',\'' + rk.key + '\',this.value)"></td>';
              }).join('') +
              '<td style="text-align:right;font-size:11px;color:var(--muted);">Editable</td>' +
            '</tr>' +
            '<tr style="font-weight:800;">' +
              '<td>IMPORTE</td>' +
              MN.RATE_KEYS.map(function (rk) {
                return '<td style="text-align:center;" id="bpay_' + cid + '_' + rk.key + '">' + MN.moneyShort(b.payByKey[rk.key]) + '</td>';
              }).join('') +
              '<td style="text-align:right;color:var(--err);">-' + MN.moneyShort(b.totals.adelanto) + '</td>' +
            '</tr>' +
          '</tbody>' +
        '</table>' +
      '</div>' +
      '<div class="pay-total-bar">' +
        '<span>TOTAL A PAGAR AL TRABAJADOR</span>' +
        '<span class="amount" id="bnet_' + cid + '">' + MN.money(b.netPay) + '</span>' +
      '</div>' +
    '</div>';
  }).join('');

  const recRowsHtml = recCalc.dailyRows.map(function (dr) {
    return '<tr>' +
      '<td><b>' + MN.DAY_LABELS[dr.day] + '</b></td>' +
      '<td style="text-align:center;">' +
        '<div style="display:inline-flex;align-items:center;gap:6px;">' +
          '<button type="button" class="btn btn-xs ' + (dr.attendance >= 1 ? 'btn-ok' : 'btn-ghost') + '" onclick="toggleReceptionDay(\'' + dr.day + '\')">' + (dr.attendance >= 1 ? '✓ Asistió' : 'Falta / Desc.') + '</button>' +
          '<input type="number" min="0" max="2" step="0.5" class="rate-in" style="width:52px;" value="' + dr.attendance + '" oninput="onReceptionDayInput(\'' + dr.day + '\',this.value)">' +
        '</div>' +
      '</td>' +
      '<td style="text-align:right;color:' + (dr.adelanto > 0 ? 'var(--err)' : 'var(--muted)') + ';">' + MN.money(dr.adelanto) + '</td>' +
    '</tr>';
  }).join('');

  el.innerHTML =
    '<div class="day-banner">' +
      '<div class="day-banner-left">' +
        '<span class="day-badge">NÓMINA SEMANAL · ' + MN.esc(weekObj.label) + '</span>' +
      '</div>' +
      '<div class="day-kpis">' +
        '<span class="mini-kpi ok">Ventas Semana: <b>' + MN.money(weekTot.totalSales) + '</b></span>' +
        '<span class="mini-kpi">Efec/Trf: <b>' + MN.moneyShort(weekTot.cash) + ' / ' + MN.moneyShort(weekTot.transfer) + '</b></span>' +
        '<span class="mini-kpi warn">Gastos+Adel: <b>' + MN.money(weekTot.gastos + weekTot.adelantos) + '</b></span>' +
        '<span class="mini-kpi gold">Total Nómina: <b id="nomGrandTotal">' + MN.money(totalPayrollNet) + '</b></span>' +
        '<button type="button" class="btn btn-sm btn-gold" onclick="printAllPayrollSummary80mm()">🖨 Resumen 80mm</button>' +
      '</div>' +
    '</div>' +

    '<div class="payroll-grid">' + barberCardsHtml + '</div>' +

    '<div class="card pay-rec" style="max-width:740px;">' +
      '<div class="card-head">' +
        '<h3 class="card-title">' + MN.esc(recCalc.name) + ' · NÓMINA POR ASISTENCIA</h3>' +
        '<div style="display:flex;gap:8px;align-items:center;">' +
          '<span style="font-size:12px;color:var(--muted);">Tarifa Diaria ($):</span>' +
          '<input type="number" min="0" step="0.01" class="rate-in" style="width:86px;" value="' + recCalc.dailyRate + '" oninput="onReceptionRateEdit(this.value)">' +
          '<button type="button" class="btn btn-xs btn-gold" onclick="printReceptionPayroll80mm()">🖨 Recibo 80mm</button>' +
        '</div>' +
      '</div>' +
      '<div class="table-wrap">' +
        '<table>' +
          '<thead><tr><th>Día</th><th style="text-align:center;">Asistencia (1 = día / 0.5 = medio)</th><th style="text-align:right;">Adelantos</th></tr></thead>' +
          '<tbody>' +
            recRowsHtml +
            '<tr style="background:var(--surface-2);font-weight:900;">' +
              '<td>SUB TOTAL</td>' +
              '<td style="text-align:center;" id="recTotDays">' + recCalc.totalDays + ' días (' + MN.money(recCalc.grossPay) + ')</td>' +
              '<td style="text-align:right;color:var(--err);">-' + MN.money(recCalc.totalAdelantos) + '</td>' +
            '</tr>' +
          '</tbody>' +
        '</table>' +
      '</div>' +
      '<div class="pay-total-bar">' +
        '<span>TOTAL A PAGAR A ' + MN.esc(recCalc.name.toUpperCase()) + '</span>' +
        '<span class="amount" id="recNetPay">' + MN.money(recCalc.netPay) + '</span>' +
      '</div>' +
    '</div>';
}

function updatePayrollTotalsDOM() {
  const weekObj = MN.getActiveWeek();
  let grand = 0;
  MN.state.chairs.forEach(function (c) {
    const b = computeBarberPayroll(weekObj, c);
    grand += b.netPay;
    MN.RATE_KEYS.forEach(function (rk) {
      const e = document.getElementById('bpay_' + c.id + '_' + rk.key);
      if (e) e.textContent = MN.moneyShort(b.payByKey[rk.key]);
    });
    const ne = document.getElementById('bnet_' + c.id);
    if (ne) ne.textContent = MN.money(b.netPay);
  });
  const rec = computeReceptionPayroll(weekObj);
  grand += rec.netPay;
  const rd = document.getElementById('recTotDays');
  if (rd) rd.textContent = rec.totalDays + ' días (' + MN.money(rec.grossPay) + ')';
  const rn = document.getElementById('recNetPay');
  if (rn) rn.textContent = MN.money(rec.netPay);
  const gt = document.getElementById('nomGrandTotal');
  if (gt) gt.textContent = MN.money(grand);
}

function onBarberRateEdit(chairId, rateKey, val) {
  const c = MN.getChairMeta(chairId);
  if (!c) return;
  c.rates[rateKey] = Math.max(0, Number(val) || 0);
  MN.saveState();
  updatePayrollTotalsDOM();
}

function toggleReceptionDay(dayKey) {
  const w = MN.getActiveWeek();
  w.receptionAttendance[dayKey] = (Number(w.receptionAttendance[dayKey]) || 0) >= 1 ? 0 : 1;
  MN.saveState();
  renderNominasSheet();
}

function onReceptionDayInput(dayKey, val) {
  const w = MN.getActiveWeek();
  w.receptionAttendance[dayKey] = Math.max(0, Number(val) || 0);
  MN.saveState();
  updatePayrollTotalsDOM();
}

function onReceptionRateEdit(val) {
  MN.state.reception.dailyRate = Math.max(0, Number(val) || 0);
  MN.saveState();
  updatePayrollTotalsDOM();
}

function printBarberPayroll80mm(chairId) {
  const weekObj = MN.getActiveWeek();
  const c = MN.getChairMeta(chairId);
  const b = computeBarberPayroll(weekObj, c);
  const html =
    '<h2>RECIBO INTERNO NOMINA</h2>' +
    '<div class="p-center">' + MN.esc(MN.state.branch.name) + '</div>' +
    '<div class="p-center">' + MN.esc(weekObj.label) + '</div>' +
    '<div class="p-line"></div>' +
    '<div class="p-row p-bold"><span>Barbero:</span><span>' + MN.esc(c.barberName) + ' (Silla ' + c.chairNumber + ')</span></div>' +
    '<div class="p-line"></div>' +
    MN.RATE_KEYS.map(function (rk) {
      return '<div class="p-row"><span>' + rk.label + ' (' + b.totals[rk.key] + ' x ' + MN.moneyShort(b.rates[rk.key]) + '):</span><span>' + MN.money(b.payByKey[rk.key]) + '</span></div>';
    }).join('') +
    '<div class="p-line"></div>' +
    '<div class="p-row"><span>Subtotal Ganado:</span><span>' + MN.money(b.grossPay) + '</span></div>' +
    '<div class="p-row"><span>- Adelantos Semana:</span><span>-' + MN.money(b.totals.adelanto) + '</span></div>' +
    '<div class="p-row p-bold"><span>NETO A RECIBIR:</span><span>' + MN.money(b.netPay) + '</span></div>' +
    '<div class="p-line"></div>' +
    '<div class="p-center" style="margin-top:16px;">________________________<br>Firma de Conformidad</div>';
  MN.triggerPrint80mm(html);
}

function printReceptionPayroll80mm() {
  const weekObj = MN.getActiveWeek();
  const r = computeReceptionPayroll(weekObj);
  const html =
    '<h2>RECIBO INTERNO NOMINA</h2>' +
    '<div class="p-center">' + MN.esc(MN.state.branch.name) + '</div>' +
    '<div class="p-center">' + MN.esc(weekObj.label) + '</div>' +
    '<div class="p-line"></div>' +
    '<div class="p-row p-bold"><span>Puesto:</span><span>' + MN.esc(r.name) + '</span></div>' +
    '<div class="p-row"><span>Asistencias:</span><span>' + r.totalDays + ' dias x ' + MN.money(r.dailyRate) + '</span></div>' +
    '<div class="p-row"><span>Subtotal:</span><span>' + MN.money(r.grossPay) + '</span></div>' +
    '<div class="p-row"><span>- Adelantos:</span><span>-' + MN.money(r.totalAdelantos) + '</span></div>' +
    '<div class="p-line"></div>' +
    '<div class="p-row p-bold"><span>NETO A RECIBIR:</span><span>' + MN.money(r.netPay) + '</span></div>' +
    '<div class="p-line"></div>' +
    '<div class="p-center" style="margin-top:16px;">________________________<br>Firma de Conformidad</div>';
  MN.triggerPrint80mm(html);
}

function printAllPayrollSummary80mm() {
  const weekObj = MN.getActiveWeek();
  const weekTot = computeWeekTotals(weekObj);
  const barbers = MN.state.chairs.map(function (c) { return computeBarberPayroll(weekObj, c); });
  const rec = computeReceptionPayroll(weekObj);
  const totalPay = barbers.reduce(function (s, b) { return s + b.netPay; }, 0) + rec.netPay;

  const html =
    '<h2>RESUMEN SEMANAL</h2>' +
    '<div class="p-center">' + MN.esc(MN.state.branch.name) + '</div>' +
    '<div class="p-center">' + MN.esc(weekObj.label) + '</div>' +
    '<div class="p-line"></div>' +
    '<div class="p-row"><span>Ventas Efectivo:</span><span>' + MN.money(weekTot.cash) + '</span></div>' +
    '<div class="p-row"><span>Ventas Transfe:</span><span>' + MN.money(weekTot.transfer) + '</span></div>' +
    '<div class="p-row p-bold"><span>VENTA TOTAL:</span><span>' + MN.money(weekTot.totalSales) + '</span></div>' +
    '<div class="p-line"></div>' +
    '<div class="p-bold">NOMINA A PAGAR:</div>' +
    barbers.map(function (b) {
      return '<div class="p-row"><span>' + MN.esc(b.chair.barberName) + ':</span><span>' + MN.money(b.netPay) + '</span></div>';
    }).join('') +
    '<div class="p-row"><span>' + MN.esc(rec.name) + ':</span><span>' + MN.money(rec.netPay) + '</span></div>' +
    '<div class="p-line"></div>' +
    '<div class="p-row p-bold"><span>TOTAL NOMINA:</span><span>' + MN.money(totalPay) + '</span></div>' +
    '<div class="p-line"></div><div class="p-center">Mano Negra POS v' + MN.APP_VERSION + '</div>';
  MN.triggerPrint80mm(html);
}

/* =========================================================================
   3. CONFIGURACIÓN ESENCIAL & TEMAS (SIN CÓDIGOS NI PINS)
   ========================================================================= */
function renderConfigSheet() {
  const el = document.getElementById('panel-config');
  const b = MN.state.branch;
  const p = desktopPrefs;

  const baseModes = [
    { id: 'dark', name: 'Oscuro Galaxia', desc: 'Equilibrado para turno largo', dots: ['#0b0d11', '#141821', '#f3f5f8'] },
    { id: 'amoled', name: 'AMOLED Negro Puro', desc: 'Máximo contraste en #000', dots: ['#000000', '#090a0d', '#ffffff'] },
    { id: 'light', name: 'Claro Limpio', desc: 'Ideal con mucha luz natural', dots: ['#eef2f6', '#ffffff', '#0f172a'] }
  ];
  const packs = [
    { id: 'gold', name: 'Clásico Oro', desc: 'Identidad Mano Negra', dots: ['#d9a94e', '#8a5d1c', '#141821'] },
    { id: 'solsticio', name: 'Navideño · Solsticio', desc: 'Carmesí, dorado y nieve', dots: ['#dc2626', '#e8b959', '#15803d'] },
    { id: 'cristal', name: 'Lösen Cristal', desc: 'Acentos cian luminosos', dots: ['#38bdf8', '#0284c7', '#141821'] },
    { id: 'organico', name: 'Núcleo Orgánico', desc: 'Esmeralda natural', dots: ['#34d399', '#059669', '#141821'] },
    { id: 'tactico', name: 'HUD Táctico', desc: 'Bordes técnicos ámbar', dots: ['#f59e0b', '#b45309', '#141821'] }
  ];

  const servicesRows = MN.state.catalog.services.map(function (s, idx) {
    return '<tr>' +
      '<td><input value="' + MN.esc(s.name) + '" oninput="onCfgServiceEdit(' + idx + ',\'name\',this.value)"></td>' +
      '<td style="width:92px;"><input type="number" min="0" step="1" value="' + (Number(s.price) || 0) + '" oninput="onCfgServiceEdit(' + idx + ',\'price\',this.value)"></td>' +
      '<td style="width:138px;"><select onchange="onCfgServiceEdit(' + idx + ',\'rateKey\',this.value)">' +
        '<option value="">Sin categoría</option>' +
        MN.RATE_KEYS.map(function (rk) {
          return '<option value="' + rk.key + '"' + (s.rateKey === rk.key ? ' selected' : '') + '>' + rk.label + '</option>';
        }).join('') +
      '</select></td>' +
      '<td style="width:36px;text-align:center;"><button type="button" class="btn btn-xs btn-err" onclick="deleteCfgService(' + idx + ')">✕</button></td>' +
    '</tr>';
  }).join('');

  const logsHtml = MN.state.passiveAuditLog.length
    ? '<div class="table-wrap" style="max-height:190px;overflow-y:auto;"><table><thead><tr><th>Fecha/Hora</th><th>Acción</th><th>Detalle</th></tr></thead><tbody>' +
      MN.state.passiveAuditLog.slice(0, 50).map(function (l) {
        return '<tr><td style="white-space:nowrap;">' + MN.esc(l.date) + ' ' + MN.esc(l.time) + '</td><td><span class="pill gold">' + MN.esc(l.action) + '</span></td><td>' + MN.esc(l.detail) + '</td></tr>';
      }).join('') + '</tbody></table></div>'
    : '<div style="font-size:12px;color:var(--muted);">Sin movimientos registrados aún.</div>';

  el.innerHTML =
    '<div class="grid grid-2">' +
      '<div class="card">' +
        '<div class="card-head"><h3 class="card-title">1. Sucursal y 4 Sillas</h3></div>' +
        '<div class="grid grid-2" style="margin-bottom:10px;">' +
          '<div><label style="font-size:11px;color:var(--muted);font-weight:800;">Nombre Barbería</label><input value="' + MN.esc(b.name) + '" oninput="onCfgBranchEdit(\'name\',this.value)"></div>' +
          '<div><label style="font-size:11px;color:var(--muted);font-weight:800;">Subtítulo / Sucursal</label><input value="' + MN.esc(b.subtitle) + '" oninput="onCfgBranchEdit(\'subtitle\',this.value)"></div>' +
          '<div><label style="font-size:11px;color:var(--muted);font-weight:800;">Dirección</label><input value="' + MN.esc(b.address) + '" oninput="onCfgBranchEdit(\'address\',this.value)"></div>' +
          '<div><label style="font-size:11px;color:var(--muted);font-weight:800;">Nombre Recepción</label><input value="' + MN.esc(MN.state.reception.name) + '" oninput="onCfgReceptionName(this.value)"></div>' +
        '</div>' +
        '<div class="grid grid-2">' +
          MN.state.chairs.map(function (c) {
            return '<div><label style="font-size:11px;color:var(--gold);font-weight:800;">SILLA ' + c.chairNumber + '</label><input value="' + MN.esc(c.barberName) + '" oninput="onChairBarberRename(\'' + c.id + '\',this.value)"></div>';
          }).join('') +
        '</div>' +
      '</div>' +

      '<div class="card">' +
        '<div class="card-head">' +
          '<h3 class="card-title">2. Servicios, Precios y Bebidas</h3>' +
          '<button type="button" class="btn btn-xs btn-gold" onclick="addCfgService()">+ Servicio</button>' +
        '</div>' +
        '<div class="table-wrap" style="max-height:230px;overflow-y:auto;">' +
          '<table><thead><tr><th>Servicio</th><th>Precio ($)</th><th>Columna Nómina</th><th></th></tr></thead><tbody>' + servicesRows + '</tbody></table>' +
        '</div>' +
        '<div style="margin-top:10px;">' +
          '<label style="font-size:11px;color:var(--muted);font-weight:800;">Opciones de Bebidas (separadas por coma)</label>' +
          '<input value="' + MN.esc(MN.state.catalog.drinks.join(', ')) + '" onchange="onCfgDrinksEdit(this.value)">' +
        '</div>' +
      '</div>' +
    '</div>' +

    '<div class="card">' +
      '<div class="card-head"><h3 class="card-title">3. Temas Visuales, Solsticio, Densidad y Sonidos</h3></div>' +
      '<div class="grid grid-2" style="margin-bottom:10px;">' +
        '<div>' +
          '<div style="font-size:11px;font-weight:800;color:var(--muted);margin-bottom:6px;">MODO BASE DE PANTALLA</div>' +
          '<div class="theme-grid">' +
            baseModes.map(function (m) {
              return '<button type="button" class="theme-card' + (p.baseMode === m.id ? ' active' : '') + '" onclick="setDesktopPref(\'baseMode\',\'' + m.id + '\')">' +
                '<div class="swatch-row">' + m.dots.map(function (c) { return '<span class="swatch-dot" style="background:' + c + ';"></span>'; }).join('') + '</div>' +
                '<div style="font-weight:800;font-size:12.5px;">' + m.name + '</div>' +
                '<div style="font-size:11px;color:var(--muted);">' + m.desc + '</div>' +
              '</button>';
            }).join('') +
          '</div>' +
        '</div>' +
        '<div>' +
          '<div style="font-size:11px;font-weight:800;color:var(--muted);margin-bottom:6px;">DENSIDAD, NIEVE Y SONIDOS</div>' +
          '<div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:8px;">' +
            [['compact', 'Compacto'], ['normal', 'Normal'], ['large', 'Grande']].map(function (d) {
              return '<button type="button" class="btn btn-sm ' + (p.density === d[0] ? 'btn-gold' : 'btn-ghost') + '" onclick="setDesktopPref(\'density\',\'' + d[0] + '\')">' + d[1] + '</button>';
            }).join('') +
          '</div>' +
          '<div style="display:flex;gap:6px;flex-wrap:wrap;">' +
            '<button type="button" class="btn btn-sm ' + (p.sounds ? 'btn-ok' : 'btn-ghost') + '" onclick="setDesktopPref(\'sounds\',' + (!p.sounds) + ')">Sonidos: ' + (p.sounds ? 'ON' : 'OFF') + '</button>' +
            '<button type="button" class="btn btn-sm ' + (p.excelColors !== false ? 'btn-ok' : 'btn-ghost') + '" onclick="setDesktopPref(\'excelColors\',' + (p.excelColors === false) + ')">Colores Sillas/Caja: ' + (p.excelColors !== false ? 'ON' : 'OFF') + '</button>' +
            '<button type="button" class="btn btn-sm ' + (p.snow ? 'btn-gold' : 'btn-ghost') + '" onclick="setDesktopPref(\'snow\',' + (!p.snow) + ')">Nieve Solsticio: ' + (p.snow ? 'ON' : 'OFF') + '</button>' +
            '<button type="button" class="btn btn-sm btn-ghost" onclick="resetDesktopPrefs()">Restablecer Temas</button>' +
          '</div>' +
        '</div>' +
      '</div>' +
      '<div style="font-size:11px;font-weight:800;color:var(--muted);margin-bottom:6px;">PAQUETES VISUALES</div>' +
      '<div class="theme-grid">' +
        packs.map(function (pk) {
          return '<button type="button" class="theme-card' + (p.pack === pk.id ? ' active' : '') + '" onclick="setDesktopPref(\'pack\',\'' + pk.id + '\')">' +
            '<div class="swatch-row">' + pk.dots.map(function (c) { return '<span class="swatch-dot" style="background:' + c + ';"></span>'; }).join('') + '</div>' +
            '<div style="font-weight:800;font-size:12.5px;">' + pk.name + '</div>' +
            '<div style="font-size:11px;color:var(--muted);">' + pk.desc + '</div>' +
          '</button>';
        }).join('') +
      '</div>' +
    '</div>' +

    '<div class="grid grid-2">' +
      '<div class="card">' +
        '<div class="card-head"><h3 class="card-title">4. Respaldos y Actualización</h3><span class="pill ok" id="otaStatusVal">v' + MN.APP_VERSION + '</span></div>' +
        '<div style="display:flex;gap:8px;flex-wrap:wrap;">' +
          '<button type="button" class="btn btn-ok" onclick="checkAppUpdate()">↻ Buscar Actualización</button>' +
          '<button type="button" class="btn btn-gold" onclick="exportBackupJson()">⬇ Exportar Respaldo .json</button>' +
          '<button type="button" class="btn btn-ghost" onclick="document.getElementById(\'cfgImportInput\').click()">⬆ Restaurar Respaldo .json</button>' +
          '<input type="file" id="cfgImportInput" accept=".json,application/json" style="display:none;" onchange="importBackupJson(this.files[0])">' +
          '<button type="button" class="btn btn-err" onclick="clearCurrentWeekConfirm()">Limpiar Semana Actual</button>' +
        '</div>' +
        '<div style="font-size:11.5px;color:var(--muted);margin-top:8px;">Todo se guarda automáticamente en esta computadora (' + MN.STORAGE_KEY + '). No necesitas semilla para arrancar.</div>' +
      '</div>' +
      '<div class="card">' +
        '<div class="card-head"><h3 class="card-title">Bitácora Pasiva de Cambios (' + MN.state.passiveAuditLog.length + ')</h3></div>' +
        logsHtml +
      '</div>' +
    '</div>';
}

function onCfgBranchEdit(field, val) {
  MN.state.branch[field] = String(val);
  MN.saveState();
  MN.refreshHeaderAndWeeks();
}

function onCfgReceptionName(val) {
  MN.state.reception.name = String(val) || 'Recepción';
  MN.saveState();
}

function addCfgService() {
  MN.state.catalog.services.push({ id: MN.uid('SRV'), name: 'Nuevo Servicio', price: 0, rateKey: 'corte_barba' });
  MN.saveState();
  renderConfigSheet();
}

function onCfgServiceEdit(idx, field, val) {
  const s = MN.state.catalog.services[idx];
  if (!s) return;
  s[field] = field === 'price' ? Math.max(0, Number(val) || 0) : String(val);
  MN.saveState();
}

function deleteCfgService(idx) {
  const s = MN.state.catalog.services[idx];
  if (!s) return;
  MN.confirmDialog('Eliminar Servicio', '¿Eliminar "' + s.name + '" del catálogo?', function () {
    MN.state.catalog.services.splice(idx, 1);
    MN.logPassive('DEL_CATALOG_SVC', s.name);
    MN.saveState();
    renderConfigSheet();
    MN.toast('Servicio eliminado.', 'warn');
  }, true);
}

function onCfgDrinksEdit(raw) {
  const arr = String(raw).split(',').map(function (x) { return x.trim(); }).filter(Boolean);
  if (!arr.length) arr.push('Sin bebida');
  MN.state.catalog.drinks = arr;
  MN.saveState();
  MN.toast('Lista de bebidas actualizada.', 'ok');
}

function clearCurrentWeekConfirm() {
  const w = MN.getActiveWeek();
  MN.confirmDialog('Limpiar Semana Actual', '¿Vaciar todos los días de "' + w.label + '"? (Conservará tus sillas, tarifas y servicios).', function () {
    MN.state.weeks[w.id] = MN.createWeekData(w.id);
    MN.logPassive('CLEAR_WEEK', w.label);
    MN.saveState();
    renderConfigSheet();
    MN.toast('Semana reiniciada en limpio.', 'warn');
  }, true);
}

/* =========================================================================
   4. BACKUP / RESTORE & OTA UPDATE CHECKER
   ========================================================================= */
function exportBackupJson() {
  const fname = 'Respaldo_ManoNegra_4Sillas_' + MN.todayStr() + '.json';
  const blob = new Blob([JSON.stringify(MN.state, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fname;
  document.body.appendChild(a);
  a.click();
  setTimeout(function () { a.remove(); URL.revokeObjectURL(url); }, 100);
  MN.logPassive('BACKUP_EXPORT', fname);
  MN.saveState();
  MN.toast('Respaldo descargado: ' + fname, 'ok');
}

function importBackupJson(file) {
  if (!file) return;
  const reader = new FileReader();
  reader.onload = function () {
    try {
      const parsed = JSON.parse(String(reader.result));
      if (!parsed || typeof parsed !== 'object' || (!parsed.weeks && !parsed.chairs)) {
        MN.toast('El archivo .json no corresponde a un respaldo de 4 Sillas v2.0.', 'err');
        return;
      }
      MN.confirmDialog('Restaurar Respaldo', '¿Reemplazar los datos actuales con este archivo .json?', function () {
        MN.state = MN.normalizeState(parsed);
        MN.saveState();
        MN.renderCurrentSheet();
        MN.toast('Respaldo restaurado correctamente.', 'ok');
      }, true);
    } catch (e) {
      MN.toast('Error al leer el archivo JSON.', 'err');
    }
  };
  reader.readAsText(file);
}

function checkAppUpdate() {
  const el = document.getElementById('otaStatusVal');
  if (location.protocol === 'file:') {
    MN.toast('Modo local (file://): abre tu enlace web para buscar actualizaciones.', 'warn');
    return;
  }
  if (el) el.textContent = 'Buscando...';
  const swP = ('serviceWorker' in navigator)
    ? navigator.serviceWorker.getRegistration().then(function (r) { return r ? r.update().catch(function () {}) : null; }).catch(function () {})
    : Promise.resolve();

  Promise.all([
    swP,
    fetch('./version.json?t=' + Date.now(), { cache: 'no-store' }).then(function (res) {
      if (!res.ok) throw new Error('HTTP ' + res.status);
      return res.json();
    })
  ]).then(function (arr) {
    const remote = arr[1];
    const rVer = remote && remote.version ? String(remote.version) : MN.APP_VERSION;
    if (rVer !== MN.APP_VERSION) {
      if (el) el.textContent = 'Nueva: v' + rVer;
      MN.openModal({
        title: 'Actualización Disponible · v' + rVer,
        bodyHtml: '<p style="margin:0;">Nueva versión <b>v' + MN.esc(rVer) + '</b> lista. Tus semanas, sillas y nóminas se conservan intactas al recargar.</p>',
        footerHtml:
          '<button type="button" class="btn btn-ghost" onclick="closeModal()">Después</button>' +
          '<button type="button" class="btn btn-ok" onclick="applyAppUpdateReload()">Actualizar Ahora</button>'
      });
    } else {
      if (el) el.textContent = 'Al día · v' + MN.APP_VERSION;
      MN.toast('Ya tienes la versión más reciente (v' + MN.APP_VERSION + ').', 'ok');
    }
  }).catch(function () {
    if (el) el.textContent = 'Offline · v' + MN.APP_VERSION;
    MN.toast('Sin conexión: trabajando 100% offline.', 'warn');
  });
}

function applyAppUpdateReload() {
  if ('caches' in window) {
    caches.keys().then(function (keys) {
      return Promise.all(keys.map(function (k) { return caches.delete(k); }));
    }).finally(function () { location.reload(); });
  } else {
    location.reload();
  }
}

/* =========================================================================
   5. THEMES, SOLSTICE SNOW, OFFLINE SOUNDS & BOOTSTRAP
   ========================================================================= */
function loadDesktopPrefs() {
  try {
    const raw = localStorage.getItem(MN.PREFS_KEY);
    if (raw) desktopPrefs = Object.assign({}, DEFAULT_PREFS, JSON.parse(raw));
  } catch (e) {
    desktopPrefs = Object.assign({}, DEFAULT_PREFS);
  }
  applyDesktopPrefs();
}

function saveDesktopPrefs() {
  try { localStorage.setItem(MN.PREFS_KEY, JSON.stringify(desktopPrefs)); } catch (e) {}
  applyDesktopPrefs();
}

function applyDesktopPrefs() {
  const root = document.documentElement;
  root.setAttribute('data-base', desktopPrefs.baseMode || 'dark');
  root.setAttribute('data-pack', desktopPrefs.pack || 'gold');
  root.setAttribute('data-density', desktopPrefs.density || 'normal');
  root.setAttribute('data-snow', desktopPrefs.snow ? 'on' : 'off');
  root.setAttribute('data-colors', desktopPrefs.excelColors !== false ? 'on' : 'off');
  const sBtn = document.getElementById('btnSolstice');
  if (sBtn) sBtn.className = 'btn btn-sm ' + (desktopPrefs.pack === 'solsticio' ? 'btn-gold' : 'btn-ghost');
  syncSolsticeSnow();
}

function setDesktopPref(key, val) {
  desktopPrefs[key] = val;
  saveDesktopPrefs();
  if (MN.ui.tab === 'CONFIG') renderConfigSheet();
}

function toggleBaseModeQuick() {
  const order = ['dark', 'amoled', 'light'];
  const next = order[(order.indexOf(desktopPrefs.baseMode) + 1) % order.length];
  desktopPrefs.baseMode = next;
  saveDesktopPrefs();
  if (MN.ui.tab === 'CONFIG') renderConfigSheet();
  MN.toast('Modo pantalla: ' + next.toUpperCase(), 'ok');
}

function toggleSolsticeQuick() {
  if (desktopPrefs.pack === 'solsticio') {
    desktopPrefs.pack = 'gold';
    MN.toast('Tema Clásico Oro activado.', 'ok');
  } else {
    desktopPrefs.pack = 'solsticio';
    desktopPrefs.snow = true;
    MN.toast('Tema Navideño Solsticio activado.', 'ok');
  }
  saveDesktopPrefs();
  if (MN.ui.tab === 'CONFIG') renderConfigSheet();
}

function resetDesktopPrefs() {
  desktopPrefs = Object.assign({}, DEFAULT_PREFS);
  saveDesktopPrefs();
  if (MN.ui.tab === 'CONFIG') renderConfigSheet();
  MN.toast('Temas restablecidos.', 'ok');
}

function playUiSound(kind) {
  if (!desktopPrefs.sounds) return;
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    if (!window._mnAudioCtx) window._mnAudioCtx = new Ctx();
    const ctx = window._mnAudioCtx;
    if (ctx.state === 'suspended') ctx.resume();
    const now = ctx.currentTime;
    const tone = function (f, dur, delay, vol) {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = kind === 'cash' ? 'triangle' : 'sine';
      o.frequency.setValueAtTime(f, now + delay);
      g.gain.setValueAtTime(0.0001, now + delay);
      g.gain.exponentialRampToValueAtTime(vol, now + delay + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, now + delay + dur);
      o.connect(g); g.connect(ctx.destination);
      o.start(now + delay); o.stop(now + delay + dur + 0.02);
    };
    if (kind === 'cash') { tone(659.25, 0.09, 0, 0.05); tone(880, 0.14, 0.08, 0.06); }
    else { tone(587.33, 0.05, 0, 0.035); }
  } catch (e) {}
}

function syncSolsticeSnow() {
  const canvas = document.getElementById('solsticeSnowCanvas');
  if (!canvas) return;
  const active = desktopPrefs.pack === 'solsticio' && !!desktopPrefs.snow;
  if (!active) {
    if (snowRafId) { cancelAnimationFrame(snowRafId); snowRafId = null; }
    const ctx0 = canvas.getContext('2d');
    if (ctx0) ctx0.clearRect(0, 0, canvas.width, canvas.height);
    return;
  }
  const resize = function () { canvas.width = window.innerWidth; canvas.height = window.innerHeight; };
  resize();
  if (!window._mnSnowBound) { window.addEventListener('resize', resize); window._mnSnowBound = true; }
  if (!snowFlakes.length) {
    for (let i = 0; i < 38; i++) {
      snowFlakes.push({
        x: Math.random() * canvas.width,
        y: Math.random() * canvas.height,
        r: 1.2 + Math.random() * 2.2,
        vy: 0.4 + Math.random() * 0.8,
        vx: -0.3 + Math.random() * 0.6,
        o: 0.25 + Math.random() * 0.45
      });
    }
  }
  if (snowRafId) return;
  const ctx = canvas.getContext('2d');
  const step = function () {
    if (!(desktopPrefs.pack === 'solsticio' && desktopPrefs.snow)) {
      snowRafId = null; ctx.clearRect(0, 0, canvas.width, canvas.height); return;
    }
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const isLight = desktopPrefs.baseMode === 'light';
    for (let i = 0; i < snowFlakes.length; i++) {
      const f = snowFlakes[i];
      f.y += f.vy;
      f.x += f.vx + Math.sin(f.y * 0.015) * 0.22;
      if (f.y > canvas.height + 6) { f.y = -6; f.x = Math.random() * canvas.width; }
      if (f.x > canvas.width + 6) f.x = -6;
      if (f.x < -6) f.x = canvas.width + 6;
      ctx.beginPath();
      ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
      ctx.fillStyle = isLight ? ('rgba(185,28,28,' + (f.o * 0.35) + ')') : ('rgba(255,248,235,' + f.o + ')');
      ctx.fill();
    }
    snowRafId = requestAnimationFrame(step);
  };
  snowRafId = requestAnimationFrame(step);
}

function startClock() {
  const tick = function () {
    const el = document.getElementById('hdrClock');
    if (!el) return;
    const d = new Date();
    const ds = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
    el.textContent = ds[d.getDay()] + ' ' + String(d.getDate()).padStart(2, '0') + '/' + String(d.getMonth() + 1).padStart(2, '0') + ' · ' + MN.nowTimeStr();
  };
  tick();
  setInterval(tick, 15000);
}

function bootstrap() {
  loadDesktopPrefs();
  startClock();

  const ov = document.getElementById('modalOverlay');
  if (ov) {
    ov.addEventListener('click', function (e) { if (e.target.id === 'modalOverlay') MN.closeModal(); });
  }
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && ov && ov.classList.contains('show')) MN.closeModal();
  });

  try {
    const raw = localStorage.getItem(MN.STORAGE_KEY);
    MN.state = raw ? MN.normalizeState(JSON.parse(raw)) : MN.createDefaultState();
  } catch (e) {
    MN.state = MN.createDefaultState();
  }
  MN.saveState();
  MN.switchSheet(MN.ui.tab);
}

/* ---------------- EXPOSE MODULE 2 HANDLERS ---------------- */
MN.renderNominasSheet = renderNominasSheet;
MN.renderConfigSheet = renderConfigSheet;
MN.playUiSound = playUiSound;

Object.assign(window, {
  onBarberRateEdit: onBarberRateEdit,
  toggleReceptionDay: toggleReceptionDay,
  onReceptionDayInput: onReceptionDayInput,
  onReceptionRateEdit: onReceptionRateEdit,
  printBarberPayroll80mm: printBarberPayroll80mm,
  printReceptionPayroll80mm: printReceptionPayroll80mm,
  printAllPayrollSummary80mm: printAllPayrollSummary80mm,
  onCfgBranchEdit: onCfgBranchEdit,
  onCfgReceptionName: onCfgReceptionName,
  addCfgService: addCfgService,
  onCfgServiceEdit: onCfgServiceEdit,
  deleteCfgService: deleteCfgService,
  onCfgDrinksEdit: onCfgDrinksEdit,
  clearCurrentWeekConfirm: clearCurrentWeekConfirm,
  exportBackupJson: exportBackupJson,
  importBackupJson: importBackupJson,
  checkAppUpdate: checkAppUpdate,
  applyAppUpdateReload: applyAppUpdateReload,
  setDesktopPref: setDesktopPref,
  toggleBaseModeQuick: toggleBaseModeQuick,
  toggleSolsticeQuick: toggleSolsticeQuick,
  resetDesktopPrefs: resetDesktopPrefs
});

document.addEventListener('DOMContentLoaded', bootstrap);

})();
