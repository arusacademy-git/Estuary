const PV_OPTIONS_URL = 'https://estuary.arus.cc/api/v1/payment-vouchers/bulk/google-sheet/options';
const PV_TRANSFER_URL = 'https://estuary.arus.cc/api/v1/payment-vouchers/bulk/google-sheet/transfer';
const PV_ENTRY_TAB = 'Payment Vouchers';
const PV_REFERENCE_TAB = 'Estuary lookup';

function onOpen() {
  SpreadsheetApp.getUi().createMenu('Estuary')
    .addItem('Refresh dropdowns', 'refreshPvDropdowns')
    .addItem('Send private Sheet for import', 'sendPrivatePvSheet')
    .addItem('Update submission status', 'updatePvSubmissionStatus')
    .addToUi();
}

function pvTransferCode_() {
  const ui = SpreadsheetApp.getUi();
  const prompt = ui.prompt('Private Sheet code', 'Paste a fresh private Sheet code from Estuary Bulk PV.', ui.ButtonSet.OK_CANCEL);
  return prompt.getSelectedButton() === ui.Button.OK ? prompt.getResponseText().trim() : '';
}

function pvWorkingTab_() {
  const workbook = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = workbook.getSheetByName(PV_ENTRY_TAB);
  if (!sheet) throw new Error('Payment Vouchers tab is missing.');
  return { workbook, sheet, url: workbook.getUrl().split(/[?#]/)[0] + '?gid=' + sheet.getSheetId() };
}

function sendPrivatePvSheet() {
  const code = pvTransferCode_();
  if (!code) return;
  const { workbook, sheet, url } = pvWorkingTab_();
  const keyHeader = 'Estuary Row Key';
  const headers = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getDisplayValues()[0];
  const nameColumn = headers.indexOf('Recipient Name');
  if (nameColumn < 0) throw new Error('Recipient Name column is missing.');
  let keyColumn = headers.indexOf(keyHeader);
  if (keyColumn < 0) {
    keyColumn = headers.length;
    if (keyColumn === sheet.getMaxColumns()) sheet.insertColumnsAfter(keyColumn, 1);
    sheet.getRange(1, keyColumn + 1).setValue(keyHeader);
  }
  sheet.hideColumns(keyColumn + 1);
  const values = sheet.getRange(1, 1, sheet.getLastRow(), sheet.getLastColumn()).getDisplayValues();
  const keys = values.slice(1).map((row) => [row[keyColumn] || (row[nameColumn] ? Utilities.getUuid() : '')]);
  if (keys.length) sheet.getRange(2, keyColumn + 1, keys.length).setValues(keys);
  keys.forEach(([key], index) => { values[index + 1][keyColumn] = key; });
  const purposeColumn = headers.indexOf('Purpose of Payment');
  if (!headers.includes('Line Description') && purposeColumn >= 0) {
    values[0].push('Line Description');
    for (const row of values.slice(1)) row.push(row[purposeColumn]);
  }
  const csv = values.map((row) => row.map((cell) => '"' + cell.replace(/"/g, '""') + '"').join(',')).join('\n');
  const response = UrlFetchApp.fetch(PV_TRANSFER_URL, {
    method: 'post',
    contentType: 'application/json',
    payload: JSON.stringify({ url, csv }),
    headers: { Authorization: 'Bearer ' + code },
    followRedirects: false,
    muteHttpExceptions: true,
  });
  if (response.getResponseCode() !== 200) {
    SpreadsheetApp.getUi().alert('Could not send this copy. Get a fresh private Sheet code and try again.');
    return;
  }
  workbook.toast('Private copy sent. Paste the Payment Vouchers tab link into Estuary Bulk PV.');
}

function updatePvSubmissionStatus() {
  const code = pvTransferCode_();
  if (!code) return;
  const { workbook, sheet, url } = pvWorkingTab_();
  const response = UrlFetchApp.fetch(PV_TRANSFER_URL + '?url=' + encodeURIComponent(url), {
    headers: { Authorization: 'Bearer ' + code },
    followRedirects: false,
    muteHttpExceptions: true,
  });
  if (response.getResponseCode() !== 200) {
    SpreadsheetApp.getUi().alert('Could not load submitted PV numbers. Get a fresh private Sheet code and try again.');
    return;
  }
  const values = sheet.getDataRange().getDisplayValues();
  const keyColumn = values[0].indexOf('Estuary Row Key');
  const statusColumn = values[0].indexOf('Submission Status');
  if (keyColumn < 0 || statusColumn < 0) throw new Error('This Sheet is missing an Estuary row key or status column.');
  const byKey = new Map(JSON.parse(response.getContentText()).statuses.map((item) => [item.rowKey, item.voucherNumber]));
  const keyCounts = new Map();
  values.slice(1).forEach((row) => keyCounts.set(row[keyColumn], (keyCounts.get(row[keyColumn]) || 0) + 1));
  let count = 0;
  values.slice(1).forEach((row, index) => {
    const key = row[keyColumn];
    const voucherNumber = byKey.get(key);
    if (!voucherNumber || keyCounts.get(key) !== 1) return;
    sheet.getRange(index + 2, statusColumn + 1).setValue('Yes').setNote('Estuary PV ' + voucherNumber);
    count++;
  });
  workbook.toast(count + ' submitted rows marked Yes.');
}

function refreshPvDropdowns() {
  const ui = SpreadsheetApp.getUi();
  const prompt = ui.prompt('Refresh dropdowns', 'Paste a fresh code from Estuary Bulk PV.', ui.ButtonSet.OK_CANCEL);
  if (prompt.getSelectedButton() !== ui.Button.OK) return;

  const response = UrlFetchApp.fetch(PV_OPTIONS_URL, {
    headers: { Authorization: 'Bearer ' + prompt.getResponseText().trim() },
    followRedirects: false,
    muteHttpExceptions: true,
  });
  if (response.getResponseCode() !== 200) {
    ui.alert('Could not refresh. Get a new code in Estuary Bulk PV and try again.');
    return;
  }

  const data = JSON.parse(response.getContentText());
  const workbook = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = workbook.getSheetByName(PV_ENTRY_TAB);
  if (!sheet) throw new Error('Payment Vouchers tab is missing.');
  const columns = pvColumns_(sheet);
  const reference = workbook.getSheetByName(PV_REFERENCE_TAB) || workbook.insertSheet(PV_REFERENCE_TAB);
  const rows = [['Project Name', 'Subproject', 'Project Manager Email']];
  for (const project of data.projects) {
    for (const suffix of project.subprojects.length ? project.subprojects : ['']) {
      rows.push([project.code, suffix, project.managerEmail]);
    }
  }
  reference.clearContents();
  if (rows.length > reference.getMaxRows()) {
    reference.insertRowsAfter(reference.getMaxRows(), rows.length - reference.getMaxRows());
  }
  reference.getRange(1, 1, rows.length, 3).setNumberFormat('@').setValues(rows);
  reference.hideSheet();

  setPvDropdown_(sheet.getRange(2, columns.project, sheet.getMaxRows() - 1), data.projects.map((project) => project.code));
  setPvDropdown_(sheet.getRange(2, columns.account, sheet.getMaxRows() - 1), data.accounts);
  setPvDropdown_(
    sheet.getRange(2, columns.director, sheet.getMaxRows() - 1),
    data.directors.map((director) => director.name + ' <' + director.email + '>'),
  );
  applyPvProjectOptions_(sheet, columns, rows.slice(1), 2, sheet.getLastRow() - 1, false);
  workbook.toast('Dropdowns refreshed from Estuary.');
}

function onEdit(event) {
  const range = event.range;
  const sheet = range.getSheet();
  if (sheet.getName() !== PV_ENTRY_TAB || range.getRow() < 2) return;
  const reference = sheet.getParent().getSheetByName(PV_REFERENCE_TAB);
  if (!reference || reference.getLastRow() < 2) return;
  const columns = pvColumns_(sheet);
  if (range.getColumn() > columns.project || range.getLastColumn() < columns.project) return;
  const rows = reference.getRange(2, 1, reference.getLastRow() - 1, 3).getDisplayValues();
  const includesSubproject = range.getLastColumn() >= columns.subproject;
  applyPvProjectOptions_(sheet, columns, rows, range.getRow(), range.getNumRows(), !includesSubproject);
}

function pvColumns_(sheet) {
  const headers = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getDisplayValues()[0];
  const column = (name) => {
    const index = headers.indexOf(name);
    if (index < 0) throw new Error('Missing column: ' + name);
    return index + 1;
  };
  return {
    project: column('Project Name'),
    subproject: column('Subproject'),
    manager: column('Project Manager Email'),
    director: column('Director Email'),
    account: column('Account Code'),
  };
}

function setPvDropdown_(range, values) {
  range.setDataValidation(pvValidation_(values));
}

function pvValidation_(values) {
  return values.length ? SpreadsheetApp.newDataValidation()
    .requireValueInList(values, true).setAllowInvalid(false).build() : null;
}

function applyPvProjectOptions_(sheet, columns, rows, firstRow, rowCount, clearSubprojects) {
  if (rowCount <= 0) return;
  const byProject = new Map();
  for (const [code, suffix, manager] of rows) {
    if (!byProject.has(code)) byProject.set(code, { suffixes: [], manager });
    if (suffix) byProject.get(code).suffixes.push(suffix);
  }
  const projects = sheet.getRange(firstRow, columns.project, rowCount).getDisplayValues();
  const subprojects = sheet.getRange(firstRow, columns.subproject, rowCount);
  if (clearSubprojects) subprojects.clearContent();
  subprojects.setDataValidations(projects.map(([project]) => [
    pvValidation_(byProject.get(project)?.suffixes || []),
  ]));
  sheet.getRange(firstRow, columns.manager, rowCount).setValues(
    projects.map(([project]) => [byProject.get(project)?.manager || '']),
  );
}
