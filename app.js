const STORAGE_KEY = 'bp-readings-v1';

const state = {
  readings: [],
  page: 1,
};

let deferredInstallPrompt = null;

const els = {
  form: document.querySelector('#readingForm'),
  readingId: document.querySelector('#readingId'),
  date: document.querySelector('#date'),
  time: document.querySelector('#time'),
  systolic: document.querySelector('#systolic'),
  diastolic: document.querySelector('#diastolic'),
  pulse: document.querySelector('#pulse'),
  arm: document.querySelector('#arm'),
  position: document.querySelector('#position'),
  moment: document.querySelector('#moment'),
  context: document.querySelector('#context'),
  medication: document.querySelector('#medication'),
  notes: document.querySelector('#notes'),
  formMessage: document.querySelector('#formMessage'),
  formTitle: document.querySelector('#formTitle'),
  cancelEdit: document.querySelector('#cancelEdit'),
  recordsBody: document.querySelector('#recordsBody'),
  emptyState: document.querySelector('#emptyState'),
  totalCount: document.querySelector('#totalCount'),
  avg7: document.querySelector('#avg7'),
  avg30: document.querySelector('#avg30'),
  lastReading: document.querySelector('#lastReading'),
  lastReadingDate: document.querySelector('#lastReadingDate'),
  chart: document.querySelector('#chart'),
  chartRange: document.querySelector('#chartRange'),
  installApp: document.querySelector('#installApp'),
  exportXlsx: document.querySelector('#exportXlsx'),
  exportCsv: document.querySelector('#exportCsv'),
  exportJson: document.querySelector('#exportJson'),
  importCsv: document.querySelector('#importCsv'),
  loadSample: document.querySelector('#loadSample'),
  clearAll: document.querySelector('#clearAll'),
  printReport: document.querySelector('#printReport'),
  search: document.querySelector('#search'),
  categoryFilter: document.querySelector('#categoryFilter'),
  pageSize: document.querySelector('#pageSize'),
  prevPage: document.querySelector('#prevPage'),
  nextPage: document.querySelector('#nextPage'),
  pageInfo: document.querySelector('#pageInfo'),
};

function init() {
  state.readings = loadReadings();
  setDefaultDateTime();
  bindEvents();
  render();
  registerServiceWorker();
}

function bindEvents() {
  els.form.addEventListener('submit', handleSubmit);
  els.cancelEdit.addEventListener('click', resetForm);
  els.installApp.addEventListener('click', installApp);
  els.exportXlsx.addEventListener('click', exportXlsx);
  els.exportCsv.addEventListener('click', exportCsv);
  els.exportJson.addEventListener('click', exportJson);
  els.importCsv.addEventListener('change', importCsv);
  els.loadSample.addEventListener('click', loadSample);
  els.clearAll.addEventListener('click', clearAll);
  els.printReport.addEventListener('click', () => window.print());
  els.chartRange.addEventListener('change', renderChart);
  els.search.addEventListener('input', () => { state.page = 1; renderTable(); });
  els.categoryFilter.addEventListener('change', () => { state.page = 1; renderTable(); });
  els.pageSize.addEventListener('change', () => { state.page = 1; renderTable(); });
  els.prevPage.addEventListener('click', () => { state.page -= 1; renderTable(); });
  els.nextPage.addEventListener('click', () => { state.page += 1; renderTable(); });

  window.addEventListener('beforeinstallprompt', event => {
    event.preventDefault();
    deferredInstallPrompt = event;
    els.installApp.classList.remove('hidden');
  });
}

async function installApp() {
  if (!deferredInstallPrompt) return;
  deferredInstallPrompt.prompt();
  await deferredInstallPrompt.userChoice.catch(() => undefined);
  deferredInstallPrompt = null;
  els.installApp.classList.add('hidden');
}

function setDefaultDateTime() {
  const now = new Date();
  els.date.value = now.toISOString().slice(0, 10);
  els.time.value = now.toTimeString().slice(0, 5);
}

function loadReadings() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function saveReadings() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state.readings));
}

function handleSubmit(event) {
  event.preventDefault();
  clearMessage();

  const reading = getFormData();
  const validation = validateReading(reading);
  if (!validation.ok) {
    showMessage(validation.message, 'error');
    return;
  }

  const existingIndex = state.readings.findIndex(item => item.id === reading.id);
  if (existingIndex >= 0) {
    reading.createdAt = state.readings[existingIndex].createdAt || reading.createdAt;
    state.readings[existingIndex] = reading;
    showMessage('Medición actualizada.', 'ok');
  } else {
    state.readings.push(reading);
    showMessage('Medición guardada.', 'ok');
  }

  sortReadings();
  saveReadings();
  resetForm(false);
  render();
}


function makeId() {
  if (globalThis.crypto && typeof globalThis.crypto.randomUUID === 'function') {
    return globalThis.crypto.randomUUID();
  }
  return `bp-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function getFormData() {
  const id = els.readingId.value || makeId();
  const systolic = Number(els.systolic.value);
  const diastolic = Number(els.diastolic.value);
  const pulse = els.pulse.value === '' ? null : Number(els.pulse.value);
  const reading = {
    id,
    date: els.date.value,
    time: els.time.value,
    systolic,
    diastolic,
    pulse,
    arm: els.arm.value,
    position: els.position.value,
    moment: els.moment.value,
    context: els.context.value,
    medication: els.medication.checked,
    notes: els.notes.value.trim(),
    createdAt: new Date().toISOString(),
  };
  reading.category = classify(reading.systolic, reading.diastolic);
  return reading;
}

function validateReading(reading) {
  if (!reading.date || !reading.time) return { ok: false, message: 'Completá fecha y hora.' };
  if (!Number.isFinite(reading.systolic) || !Number.isFinite(reading.diastolic)) return { ok: false, message: 'Completá sistólica y diastólica.' };
  if (reading.systolic < 50 || reading.systolic > 260) return { ok: false, message: 'La sistólica debe estar entre 50 y 260 mm Hg.' };
  if (reading.diastolic < 30 || reading.diastolic > 180) return { ok: false, message: 'La diastólica debe estar entre 30 y 180 mm Hg.' };
  if (reading.diastolic >= reading.systolic) return { ok: false, message: 'La diastólica debe ser menor que la sistólica.' };
  if (reading.pulse !== null && (reading.pulse < 30 || reading.pulse > 220)) return { ok: false, message: 'El pulso debe estar entre 30 y 220 lpm.' };
  return { ok: true };
}

function classify(sys, dia) {
  if (sys > 180 || dia > 120) return 'Crisis hipertensiva';
  if (sys < 90 || dia < 60) return 'Baja';
  if (sys >= 140 || dia >= 90) return 'Hipertensión etapa 2';
  if ((sys >= 130 && sys <= 139) || (dia >= 80 && dia <= 89)) return 'Hipertensión etapa 1';
  if (sys >= 120 && sys <= 129 && dia < 80) return 'Elevada';
  if (sys < 120 && dia < 80) return 'Normal';
  return 'Revisar';
}

function categoryClass(category) {
  return {
    'Baja': 'low',
    'Normal': 'normal',
    'Elevada': 'elevated',
    'Hipertensión etapa 1': 'stage1',
    'Hipertensión etapa 2': 'stage2',
    'Crisis hipertensiva': 'crisis',
  }[category] || 'elevated';
}

function render() {
  renderStats();
  renderChart();
  renderTable();
}

function sortReadings() {
  state.readings.sort((a, b) => new Date(`${b.date}T${b.time}`) - new Date(`${a.date}T${a.time}`));
}

function renderStats() {
  sortReadings();
  els.totalCount.textContent = state.readings.length;
  els.avg7.textContent = formatAverage(daysAgo(7));
  els.avg30.textContent = formatAverage(daysAgo(30));

  const last = state.readings[0];
  if (!last) {
    els.lastReading.textContent = '—';
    els.lastReadingDate.textContent = 'sin datos';
    return;
  }
  els.lastReading.textContent = `${last.systolic}/${last.diastolic}`;
  els.lastReadingDate.textContent = `${formatDate(last.date)} ${last.time} · ${last.category}`;
}

function daysAgo(days) {
  const date = new Date();
  date.setDate(date.getDate() - days);
  date.setHours(0, 0, 0, 0);
  return date;
}

function formatAverage(startDate) {
  const filtered = state.readings.filter(reading => new Date(`${reading.date}T${reading.time}`) >= startDate);
  if (!filtered.length) return '—';
  const sys = Math.round(avg(filtered.map(item => item.systolic)));
  const dia = Math.round(avg(filtered.map(item => item.diastolic)));
  return `${sys}/${dia}`;
}

function avg(values) {
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

function renderChart() {
  const range = els.chartRange.value;
  let readings = [...state.readings].reverse();
  if (range !== 'all') {
    const start = daysAgo(Number(range));
    readings = readings.filter(reading => new Date(`${reading.date}T${reading.time}`) >= start);
  }

  if (readings.length < 2) {
    els.chart.innerHTML = '<div class="empty">Cargá al menos dos mediciones para ver la tendencia.</div>';
    return;
  }

  const width = 900;
  const height = 280;
  const padding = { top: 22, right: 24, bottom: 34, left: 44 };
  const values = readings.flatMap(reading => [reading.systolic, reading.diastolic]);
  const minValue = Math.max(40, Math.floor(Math.min(...values) / 10) * 10 - 10);
  const maxValue = Math.min(260, Math.ceil(Math.max(...values) / 10) * 10 + 10);
  const xStep = readings.length === 1 ? 0 : (width - padding.left - padding.right) / (readings.length - 1);
  const yScale = value => padding.top + (maxValue - value) * (height - padding.top - padding.bottom) / (maxValue - minValue);
  const xScale = index => padding.left + index * xStep;

  const points = key => readings.map((reading, index) => `${xScale(index)},${yScale(reading[key])}`).join(' ');
  const gridLines = [];
  for (let value = Math.ceil(minValue / 20) * 20; value <= maxValue; value += 20) {
    const y = yScale(value);
    gridLines.push(`<line x1="${padding.left}" y1="${y}" x2="${width - padding.right}" y2="${y}" stroke="#e2e8f0" />`);
    gridLines.push(`<text x="8" y="${y + 4}" font-size="11" fill="#64748b">${value}</text>`);
  }

  const labelEvery = Math.max(1, Math.ceil(readings.length / 5));
  const labels = readings
    .map((reading, index) => ({ reading, index }))
    .filter(({ index }) => index === 0 || index === readings.length - 1 || index % labelEvery === 0)
    .map(({ reading, index }) => `<text x="${xScale(index)}" y="${height - 10}" font-size="11" text-anchor="middle" fill="#64748b">${shortDate(reading.date)}</text>`)
    .join('');

  els.chart.innerHTML = `
    <svg viewBox="0 0 ${width} ${height}" role="img" aria-label="Evolución de presión arterial">
      ${gridLines.join('')}
      <polyline fill="none" stroke="var(--sys)" stroke-width="3" points="${points('systolic')}" />
      <polyline fill="none" stroke="var(--dia)" stroke-width="3" points="${points('diastolic')}" />
      ${readings.map((reading, index) => `
        <circle cx="${xScale(index)}" cy="${yScale(reading.systolic)}" r="4" fill="var(--sys)"><title>${formatDate(reading.date)} ${reading.time}: ${reading.systolic}/${reading.diastolic}</title></circle>
        <circle cx="${xScale(index)}" cy="${yScale(reading.diastolic)}" r="4" fill="var(--dia)"><title>${formatDate(reading.date)} ${reading.time}: ${reading.systolic}/${reading.diastolic}</title></circle>
      `).join('')}
      ${labels}
    </svg>
  `;
}

function renderTable() {
  const filtered = getFilteredReadings();
  const pageSize = els.pageSize.value === 'all' ? filtered.length || 1 : Number(els.pageSize.value);
  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  if (state.page > totalPages) state.page = totalPages;
  if (state.page < 1) state.page = 1;

  const start = (state.page - 1) * pageSize;
  const rows = filtered.slice(start, start + pageSize);
  els.recordsBody.innerHTML = '';

  if (!rows.length) {
    els.recordsBody.appendChild(els.emptyState.content.cloneNode(true));
  } else {
    rows.forEach(reading => els.recordsBody.appendChild(createRow(reading)));
  }

  els.prevPage.disabled = state.page <= 1;
  els.nextPage.disabled = state.page >= totalPages;
  els.pageInfo.textContent = `Página ${state.page} de ${totalPages} · ${filtered.length} resultado(s)`;
}

function getFilteredReadings() {
  const query = els.search.value.trim().toLowerCase();
  const category = els.categoryFilter.value;
  return state.readings.filter(reading => {
    const matchesQuery = !query || [reading.notes, reading.context, reading.moment, reading.arm, reading.position]
      .join(' ')
      .toLowerCase()
      .includes(query);
    const matchesCategory = category === 'all' || reading.category === category;
    return matchesQuery && matchesCategory;
  });
}

function createRow(reading) {
  const tr = document.createElement('tr');
  tr.innerHTML = `
    <td data-label="Fecha">${escapeHtml(formatDate(reading.date))}</td>
    <td data-label="Hora">${escapeHtml(reading.time)}</td>
    <td data-label="Sistólica"><strong>${reading.systolic}</strong></td>
    <td data-label="Diastólica"><strong>${reading.diastolic}</strong></td>
    <td data-label="Pulso">${reading.pulse ?? '—'}</td>
    <td data-label="Categoría"><span class="badge ${categoryClass(reading.category)}">${escapeHtml(reading.category)}</span></td>
    <td data-label="Contexto">${escapeHtml(reading.moment)} · ${escapeHtml(reading.context)}<br><small>${escapeHtml(reading.arm)} · ${escapeHtml(reading.position)}${reading.medication ? ' · medicación' : ''}</small></td>
    <td data-label="Observaciones">${escapeHtml(reading.notes || '—')}</td>
    <td data-label="Acciones" class="actions no-print">
      <button class="secondary" type="button" data-action="edit" data-id="${reading.id}">Editar</button>
      <button class="danger" type="button" data-action="delete" data-id="${reading.id}">Borrar</button>
    </td>
  `;
  tr.querySelector('[data-action="edit"]').addEventListener('click', () => editReading(reading.id));
  tr.querySelector('[data-action="delete"]').addEventListener('click', () => deleteReading(reading.id));
  return tr;
}

function editReading(id) {
  const reading = state.readings.find(item => item.id === id);
  if (!reading) return;
  els.readingId.value = reading.id;
  els.date.value = reading.date;
  els.time.value = reading.time;
  els.systolic.value = reading.systolic;
  els.diastolic.value = reading.diastolic;
  els.pulse.value = reading.pulse ?? '';
  els.arm.value = reading.arm;
  els.position.value = reading.position;
  els.moment.value = reading.moment;
  els.context.value = reading.context;
  els.medication.checked = Boolean(reading.medication);
  els.notes.value = reading.notes || '';
  els.formTitle.textContent = 'Editar registro';
  els.cancelEdit.classList.remove('hidden');
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function deleteReading(id) {
  if (!confirm('¿Borrar esta medición?')) return;
  state.readings = state.readings.filter(item => item.id !== id);
  saveReadings();
  render();
}

function resetForm(resetMessage = true) {
  els.form.reset();
  els.readingId.value = '';
  els.formTitle.textContent = 'Cargar registro';
  els.cancelEdit.classList.add('hidden');
  setDefaultDateTime();
  if (resetMessage) clearMessage();
}

function showMessage(text, kind) {
  els.formMessage.textContent = text;
  els.formMessage.className = `message ${kind}`;
}

function clearMessage() {
  els.formMessage.textContent = '';
  els.formMessage.className = 'message';
}

function exportCsv() {
  const headers = ['id','date','time','systolic','diastolic','pulse','category','arm','position','moment','context','medication','notes','createdAt'];
  const rows = state.readings.map(reading => headers.map(header => csvEscape(reading[header] ?? '')).join(','));
  downloadBlob(new Blob([headers.join(','), '\n', ...rows.map(row => `${row}\n`)], { type: 'text/csv;charset=utf-8' }), 'registro-presion-arterial.csv');
}

function exportJson() {
  downloadBlob(new Blob([JSON.stringify(state.readings, null, 2)], { type: 'application/json;charset=utf-8' }), 'registro-presion-arterial.json');
}

function exportXlsx() {
  const sorted = [...state.readings].sort((a, b) => new Date(`${a.date}T${a.time}`) - new Date(`${b.date}T${b.time}`));
  const rows = [
    ['Fecha', 'Hora', 'Sistólica', 'Diastólica', 'Pulso', 'Categoría', 'Brazo', 'Posición', 'Momento', 'Contexto', 'Medicación previa', 'Observaciones'],
    ...sorted.map(reading => [
      formatDate(reading.date),
      reading.time,
      reading.systolic,
      reading.diastolic,
      reading.pulse ?? '',
      reading.category,
      reading.arm,
      reading.position,
      reading.moment,
      reading.context,
      reading.medication ? 'Sí' : 'No',
      reading.notes || '',
    ]),
  ];

  const summaryRows = buildSummaryRows(sorted);
  const files = buildXlsxFiles([
    { name: 'Mediciones', rows, widths: [13, 10, 12, 12, 10, 24, 12, 13, 12, 18, 18, 42] },
    { name: 'Resumen', rows: summaryRows, widths: [28, 22, 22] },
  ]);
  const blob = createZip(files);
  downloadBlob(blob, `registro-presion-arterial-${new Date().toISOString().slice(0, 10)}.xlsx`);
}

function buildSummaryRows(readings) {
  const latest = readings.length ? readings[readings.length - 1] : null;
  const categories = ['Baja', 'Normal', 'Elevada', 'Hipertensión etapa 1', 'Hipertensión etapa 2', 'Crisis hipertensiva'];
  const categoryRows = categories.map(category => [category, readings.filter(reading => reading.category === category).length, '']);
  return [
    ['Resumen del registro', '', ''],
    ['Total de mediciones', readings.length, ''],
    ['Promedio últimos 7 días', formatAverage(daysAgo(7)), 'sistólica/diastólica'],
    ['Promedio últimos 30 días', formatAverage(daysAgo(30)), 'sistólica/diastólica'],
    ['Última medición', latest ? `${latest.systolic}/${latest.diastolic}` : '—', latest ? `${formatDate(latest.date)} ${latest.time}` : ''],
    ['', '', ''],
    ['Categoría', 'Cantidad', ''],
    ...categoryRows,
    ['', '', ''],
    ['Aviso', 'La clasificación es orientativa y no sustituye diagnóstico ni indicación médica.', ''],
  ];
}

function buildXlsxFiles(sheets) {
  const sheetContentTypes = sheets.map((_, index) => `<Override PartName="/xl/worksheets/sheet${index + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('');
  const sheetWorkbookEntries = sheets.map((sheet, index) => `<sheet name="${xmlEscape(sheet.name)}" sheetId="${index + 1}" r:id="rId${index + 1}"/>`).join('');
  const sheetRels = sheets.map((_, index) => `<Relationship Id="rId${index + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${index + 1}.xml"/>`).join('');

  const files = {
    '[Content_Types].xml': `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
  <Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>
  ${sheetContentTypes}
</Types>`,
    '_rels/.rels': `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`,
    'xl/workbook.xml': `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <sheets>${sheetWorkbookEntries}</sheets>
</workbook>`,
    'xl/_rels/workbook.xml.rels': `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  ${sheetRels}
  <Relationship Id="rId${sheets.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>`,
    'xl/styles.xml': `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/><color rgb="FFFFFFFF"/></font></fonts>
  <fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF0F172A"/><bgColor indexed="64"/></patternFill></fill></fills>
  <borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>
  <cellXfs count="2"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="1" borderId="0" xfId="0" applyFont="1" applyFill="1"/></cellXfs>
</styleSheet>`,
  };

  sheets.forEach((sheet, index) => {
    files[`xl/worksheets/sheet${index + 1}.xml`] = sheetToXml(sheet.rows, sheet.widths || []);
  });
  return files;
}

function sheetToXml(rows, widths) {
  const cols = widths.length ? `<cols>${widths.map((width, index) => `<col min="${index + 1}" max="${index + 1}" width="${width}" customWidth="1"/>`).join('')}</cols>` : '';
  const sheetRows = rows.map((row, rowIndex) => {
    const cells = row.map((value, colIndex) => cellToXml(value, rowIndex + 1, colIndex + 1, rowIndex === 0 || (rowIndex === 6 && row[0] === 'Categoría'))).join('');
    return `<row r="${rowIndex + 1}">${cells}</row>`;
  }).join('');
  const lastCol = columnName(Math.max(...rows.map(row => row.length), 1));
  const lastRow = Math.max(rows.length, 1);
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <dimension ref="A1:${lastCol}${lastRow}"/>
  ${cols}
  <sheetData>${sheetRows}</sheetData>
</worksheet>`;
}

function cellToXml(value, row, col, header = false) {
  const ref = `${columnName(col)}${row}`;
  const style = header ? ' s="1"' : '';
  if (value === null || value === undefined || value === '') return `<c r="${ref}"${style}/>`;
  if (typeof value === 'number' && Number.isFinite(value)) return `<c r="${ref}"${style}><v>${value}</v></c>`;
  return `<c r="${ref}" t="inlineStr"${style}><is><t>${xmlEscape(String(value))}</t></is></c>`;
}

function columnName(index) {
  let name = '';
  while (index > 0) {
    const remainder = (index - 1) % 26;
    name = String.fromCharCode(65 + remainder) + name;
    index = Math.floor((index - 1) / 26);
  }
  return name;
}

function xmlEscape(value) {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;');
}

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let crc = i;
    for (let j = 0; j < 8; j++) crc = (crc & 1) ? (0xedb88320 ^ (crc >>> 1)) : (crc >>> 1);
    table[i] = crc >>> 0;
  }
  return table;
})();

function crc32(bytes) {
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) crc = CRC_TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

function createZip(files) {
  const encoder = new TextEncoder();
  const localParts = [];
  const centralParts = [];
  let offset = 0;
  const entries = Object.entries(files);

  for (const [path, content] of entries) {
    const nameBytes = encoder.encode(path);
    const dataBytes = encoder.encode(content);
    const crc = crc32(dataBytes);
    const localHeader = new Uint8Array(30 + nameBytes.length);
    const localView = new DataView(localHeader.buffer);
    localView.setUint32(0, 0x04034b50, true);
    localView.setUint16(4, 20, true);
    localView.setUint16(6, 0, true);
    localView.setUint16(8, 0, true);
    localView.setUint16(10, 0, true);
    localView.setUint16(12, 0, true);
    localView.setUint32(14, crc, true);
    localView.setUint32(18, dataBytes.length, true);
    localView.setUint32(22, dataBytes.length, true);
    localView.setUint16(26, nameBytes.length, true);
    localView.setUint16(28, 0, true);
    localHeader.set(nameBytes, 30);

    localParts.push(localHeader, dataBytes);

    const centralHeader = new Uint8Array(46 + nameBytes.length);
    const centralView = new DataView(centralHeader.buffer);
    centralView.setUint32(0, 0x02014b50, true);
    centralView.setUint16(4, 20, true);
    centralView.setUint16(6, 20, true);
    centralView.setUint16(8, 0, true);
    centralView.setUint16(10, 0, true);
    centralView.setUint16(12, 0, true);
    centralView.setUint16(14, 0, true);
    centralView.setUint32(16, crc, true);
    centralView.setUint32(20, dataBytes.length, true);
    centralView.setUint32(24, dataBytes.length, true);
    centralView.setUint16(28, nameBytes.length, true);
    centralView.setUint16(30, 0, true);
    centralView.setUint16(32, 0, true);
    centralView.setUint16(34, 0, true);
    centralView.setUint16(36, 0, true);
    centralView.setUint32(38, 0, true);
    centralView.setUint32(42, offset, true);
    centralHeader.set(nameBytes, 46);
    centralParts.push(centralHeader);

    offset += localHeader.length + dataBytes.length;
  }

  const centralSize = centralParts.reduce((sum, part) => sum + part.length, 0);
  const endHeader = new Uint8Array(22);
  const endView = new DataView(endHeader.buffer);
  endView.setUint32(0, 0x06054b50, true);
  endView.setUint16(4, 0, true);
  endView.setUint16(6, 0, true);
  endView.setUint16(8, entries.length, true);
  endView.setUint16(10, entries.length, true);
  endView.setUint32(12, centralSize, true);
  endView.setUint32(16, offset, true);
  endView.setUint16(20, 0, true);

  return new Blob([...localParts, ...centralParts, endHeader], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
}

function importCsv(event) {
  const file = event.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const imported = parseCsv(String(reader.result));
      const normalized = imported.map(row => normalizeImportedRow(row)).filter(Boolean);
      if (!normalized.length) {
        alert('No se encontraron mediciones válidas en el CSV.');
        return;
      }
      const byId = new Map(state.readings.map(item => [item.id, item]));
      normalized.forEach(item => byId.set(item.id, item));
      state.readings = [...byId.values()];
      sortReadings();
      saveReadings();
      render();
      alert(`Se importaron ${normalized.length} medición(es).`);
    } catch (error) {
      alert(`No se pudo importar el CSV: ${error.message}`);
    } finally {
      event.target.value = '';
    }
  };
  reader.readAsText(file);
}

function normalizeImportedRow(row) {
  const systolic = Number(row.systolic);
  const diastolic = Number(row.diastolic);
  const pulse = row.pulse === '' || row.pulse == null ? null : Number(row.pulse);
  const reading = {
    id: row.id || makeId(),
    date: row.date,
    time: row.time,
    systolic,
    diastolic,
    pulse,
    arm: row.arm || 'Izquierdo',
    position: row.position || 'Sentado',
    moment: row.moment || 'Otro',
    context: row.context || 'Otro',
    medication: String(row.medication).toLowerCase() === 'true' || row.medication === '1' || String(row.medication).toLowerCase() === 'sí',
    notes: row.notes || '',
    createdAt: row.createdAt || new Date().toISOString(),
  };
  reading.category = classify(reading.systolic, reading.diastolic);
  return validateReading(reading).ok ? reading : null;
}

function parseCsv(text) {
  const rows = [];
  let row = [];
  let value = '';
  let inQuotes = false;
  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    const next = text[i + 1];
    if (char === '"' && inQuotes && next === '"') {
      value += '"';
      i++;
    } else if (char === '"') {
      inQuotes = !inQuotes;
    } else if (char === ',' && !inQuotes) {
      row.push(value);
      value = '';
    } else if ((char === '\n' || char === '\r') && !inQuotes) {
      if (char === '\r' && next === '\n') i++;
      row.push(value);
      rows.push(row);
      row = [];
      value = '';
    } else {
      value += char;
    }
  }
  if (value || row.length) {
    row.push(value);
    rows.push(row);
  }
  const [headers, ...data] = rows.filter(item => item.some(cell => cell.trim() !== ''));
  if (!headers) return [];
  return data.map(cells => Object.fromEntries(headers.map((header, index) => [header.trim(), cells[index] ?? ''])));
}

function csvEscape(value) {
  const str = String(value);
  if (/[",\n\r]/.test(str)) return `"${str.replaceAll('"', '""')}"`;
  return str;
}

function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 250);
}

function clearAll() {
  if (!state.readings.length) return;
  if (!confirm('¿Borrar todos los registros? Esta acción no se puede deshacer.')) return;
  state.readings = [];
  saveReadings();
  render();
}

function loadSample() {
  const now = new Date();
  const sample = Array.from({ length: 12 }, (_, index) => {
    const date = new Date(now);
    date.setDate(now.getDate() - (11 - index) * 2);
    const systolic = [128, 132, 126, 138, 135, 130, 142, 136, 131, 127, 124, 129][index];
    const diastolic = [82, 84, 78, 86, 85, 80, 90, 84, 82, 79, 78, 81][index];
    return {
      id: makeId(),
      date: date.toISOString().slice(0, 10),
      time: index % 2 === 0 ? '08:00' : '21:00',
      systolic,
      diastolic,
      pulse: 68 + (index % 5),
      arm: 'Izquierdo',
      position: 'Sentado',
      moment: index % 2 === 0 ? 'Mañana' : 'Noche',
      context: 'Reposo',
      medication: index % 2 === 0,
      notes: 'Registro de ejemplo',
      category: classify(systolic, diastolic),
      createdAt: new Date().toISOString(),
    };
  });
  state.readings = [...sample, ...state.readings];
  sortReadings();
  saveReadings();
  render();
}

function formatDate(dateString) {
  if (!dateString) return '';
  const [year, month, day] = dateString.split('-');
  return `${day}/${month}/${year}`;
}

function shortDate(dateString) {
  const [year, month, day] = dateString.split('-');
  return `${day}/${month}`;
}

function escapeHtml(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;');
}

function registerServiceWorker() {
  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    navigator.serviceWorker.register('sw.js').catch(() => undefined);
  }
}

init();
