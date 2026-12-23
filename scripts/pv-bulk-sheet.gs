const PV_OPTIONS_URL = 'https://estuary.arus.cc/api/v1/payment-vouchers/bulk/google-sheet/options';
const PV_ENTRY_TAB = 'Payment Vouchers';
const PV_REFERENCE_TAB = 'Estuary lookup';

function onOpen() {
  SpreadsheetApp.getUi().createMenu('Estuary')
    .addItem('Refresh dropdowns', 'refreshPvDropdowns')
    .addToUi();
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
