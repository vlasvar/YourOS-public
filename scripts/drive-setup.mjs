import { pathToFileURL } from 'node:url';
import { workbookTemplate } from './workbook-template.mjs';

// This function runs inside a private standalone Google Apps Script project.
function install(template) {
  const lock = LockService.getUserLock();
  lock.waitLock(10000);
  try {
    const state = PropertiesService.getUserProperties();
    const get = key => state.getProperty(key);
    const save = (key, value) => state.setProperty(key, value);
    const title = template.properties.title;
    const config = JSON.stringify([template.properties, template.sheets[0].data]);
    if (get('config') && get('config') !== config) throw Error('Use a separate script project for a different installation.');
    save('config', config);
    function resource(key, load, create) {
      if (get(key)) return load(get(key));
      if (get('creating')) throw Error('Interrupted creation. Inspect My Drive before resuming.');
      save('creating', key);
      const item = create();
      save(key, item.getId());
      state.deleteProperty('creating');
      return item;
    }
    const root = resource('folder', id => DriveApp.getFolderById(id), () => DriveApp.createFolder(title));
    function privateOnly(file) {
      if (file.getSharingAccess() !== DriveApp.Access.PRIVATE || file.getEditors().length || file.getViewers().length)
        throw Error('Check sharing. Setup requires owner-only access.');
    }
    privateOnly(root);
    for (const name of ['Statements','Insurance','Properties','Investments']) {
      privateOnly(resource(name, id => DriveApp.getFolderById(id), () => root.createFolder(name)));
    }
    const book = resource('book', id => SpreadsheetApp.openById(id), () => SpreadsheetApp.create(title));
    const file = DriveApp.getFileById(book.getId());
    privateOnly(file);
    if (!get('finished')) {
      file.moveTo(root);
      book.setSpreadsheetTimeZone(template.properties.timeZone);
      book.setSpreadsheetLocale(template.properties.locale);
      for (const {properties, data} of template.sheets) {
        const {title, gridProperties: grid} = properties;
        let sheet = book.getSheetByName(title);
        if (!sheet) sheet = title === 'Today' ? book.getSheets()[0].setName(title) : book.insertSheet(title);
        if (sheet.getMaxColumns() < grid.columnCount)
          sheet.insertColumnsAfter(sheet.getMaxColumns(), grid.columnCount - sheet.getMaxColumns());
        if (sheet.getMaxRows() < grid.rowCount)
          sheet.insertRowsAfter(sheet.getMaxRows(), grid.rowCount - sheet.getMaxRows());
        const values = data[0].rowData.map(row => row.values.map(c => Object.values(c.userEnteredValue)[0]));
        const range = sheet.getRange((data[0].startRow || 0)+1, 1, values.length, values[0].length);
        if (range.isBlank()) range.setValues(values);
        else if (range.getDisplayValues().some((row,i) => row[0] !== values[i][0] ||
          (title !== 'Today' && row.some((v,j) => v !== values[i][j]))))
          throw Error('Unexpected existing content in ' + title);
        if (title === 'Today') sheet.getRange(1,2,3,1).setNumberFormat('yyyy-mm-dd');
        else sheet.setFrozenRows(grid.frozenRowCount);
      }
      const today = book.getSheetByName('Today');
      for (const {name,range} of template.namedRanges) {
        if (!book.getRangeByName(name)) book.setNamedRange(name, today.getRange(range.startRowIndex+1,2));
      }
      SpreadsheetApp.flush();
      if (template.namedRanges.some(({name}) => !book.getRangeByName(name))) throw Error('Named range missing');
      save('finished','yes');
    }
    return {folder: root.getUrl(), workbook: book.getUrl(), statementsId: get('Statements')};
  } finally { lock.releaseLock(); }
}

export function setupScript(options) {
  const template = workbookTemplate(options);
  if (options.title?.trim()) template.properties.title = options.title.trim();
  return 'function setupYourOS() { return install(' + JSON.stringify(template) + '); }\n\n' + install.toString();
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [name,cycleStart,nextPayday,timeZone,title] = process.argv.slice(2);
  console.log(setupScript({name,cycleStart,nextPayday,timeZone,title}));
}
