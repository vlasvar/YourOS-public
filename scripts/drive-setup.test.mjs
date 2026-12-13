import { test } from 'node:test';
import assert from 'node:assert/strict';
import { runInNewContext } from 'node:vm';
import { setupScript } from './drive-setup.mjs';

const options = {name:'Sam', cycleStart:'2026-12-01', nextPayday:'2027-01-01', title:'Sam Home'};
function rehearsal() {
  const state = new Map(), files = new Map(), sheets = new Map(), names = new Map();
  function createFolder(title) {
    assert(!files.has(title));
    const file = {getId:()=>title, getUrl:()=>title, createFolder, getSharingAccess:()=>0,
      getEditors:()=>[], getViewers:()=>[], moveTo:parent=>{file.parent=parent;}};
    files.set(title,file);
    return file;
  }
  function insertSheet(title) {
    const sheet = {
      setName(name){ sheets.delete(title); sheets.set(name,sheet); return sheet; },
      getMaxColumns:()=>26, getMaxRows:()=>1000, insertRowsAfter(){}, insertColumnsAfter(){}, setFrozenRows(){},
      getRange(row,column){ return {row,column,isBlank:()=>!sheet.data,setValues:data=>{sheet.data=data;},
        getDisplayValues:()=>sheet.data.map(r=>r.map(String)),setNumberFormat(){}}; },
    };
    sheets.set(title,sheet);
    return sheet;
  }
  const book = {getId:()=>'book', getUrl:()=>'sheet', getSheets:()=>[...sheets.values()],
    setSpreadsheetTimeZone(){}, setSpreadsheetLocale(){}, insertSheet, getSheetByName:n=>sheets.get(n),
    setNamedRange:(k,v)=>names.set(k,v),getRangeByName:n=>names.get(n)};
  const services = {
    PropertiesService:{getUserProperties:()=>({getProperty:k=>state.get(k),setProperty:(k,v)=>state.set(k,v),deleteProperty:k=>state.delete(k)})},
    LockService:{getUserLock:()=>({waitLock(){},releaseLock(){}})},
    DriveApp:{Access:{PRIVATE:0},createFolder,getFolderById:id=>files.get(id),getFileById:id=>files.get(id)},
    SpreadsheetApp:{create(){createFolder('book'); insertSheet('Sheet1'); return book;},openById:()=>book,flush(){}},
  };
  return {run:()=>runInNewContext(setupScript(options)+'\nsetupYourOS()',services),services,sheets,names,files};
}
test('interrupted setup resumes in place and leaves user changes alone',()=>{
  const {run,services,sheets,names,files}=rehearsal();
  services.SpreadsheetApp.flush=()=>{throw Error('interrupted');};
  assert.throws(run,/interrupted/);
  services.SpreadsheetApp.flush=()=>{};
  assert.equal(run().folder,'Sam Home');
  assert.equal(files.get('book').parent.getId(),'Sam Home');
  assert.equal(sheets.size,14);
  assert.equal(names.size,11);
  assert.equal(names.get('cos_per_day').row,7);
  sheets.get('Today').data[3][1]=100;
  run();
  assert.equal(sheets.get('Today').data[3][1],100);
  assert.equal(files.size,6);
});
test('shared root blocks further provisioning',()=>{
  const {services,run,files}=rehearsal();
  services.DriveApp.Access.PRIVATE=1;
  assert.throws(run,/owner-only/);
  assert.equal(files.size,1);
});
