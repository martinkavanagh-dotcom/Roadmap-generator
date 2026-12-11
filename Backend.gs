/**
 * Roadmap Generator - Centralized Backend Service Module
 * Handles Google Sheet ingestion, normalization, manual milestone persistence,
 * and automated synchronization to the centralized Workplan Google Sheet.
 */

const SCRIPT_PROP_WORKPLAN_SSID = 'WORKPLAN_SPREADSHEET_ID';
const DEFAULT_HEADERS = [
  'ID',
  'Workstream',
  'Milestone',
  'Date',
  'Horizon',
  'UAT',
  'Live',
  'Completed',
  'Last Updated'
];

function getWorkplanSpreadsheetId_() {
  try {
    const props = PropertiesService.getScriptProperties();
    const id = props.getProperty(SCRIPT_PROP_WORKPLAN_SSID);
    return id ? id.trim() : '';
  } catch (e) {
    console.warn('ScriptProperties lookup notice:', e.message);
    return '';
  }
}

function setWorkplanSpreadsheetId(newId) {
  if (!newId || typeof newId !== 'string') {
    throw new Error('Invalid Spreadsheet ID provided.');
  }
  const cleanId = extractSpreadsheetId_(newId);
  PropertiesService.getScriptProperties().setProperty(SCRIPT_PROP_WORKPLAN_SSID, cleanId);
  return {
    success: true,
    spreadsheetId: cleanId,
    message: 'Workplan Spreadsheet ID updated successfully.'
  };
}

function extractSpreadsheetId_(input) {
  if (!input || typeof input !== 'string') return '';
  const trimmed = input.trim();
  const match = trimmed.match(/[-\w]{25,}/);
  return match ? match[0] : trimmed;
}

function getInitialConfig() {
  let email = 'user@osttra.com';
  try {
    email = Session.getEffectiveUser().getEmail() || email;
  } catch (e) {
    // Ignore in local execution
  }

  const activeWorkplanId = getWorkplanSpreadsheetId_();
  let workplanUrl = '';
  let workplanName = '';
  let existingTabs = [];

  if (activeWorkplanId) {
    try {
      const ss = SpreadsheetApp.openById(activeWorkplanId);
      workplanUrl = ss.getUrl();
      workplanName = ss.getName();
      existingTabs = ss.getSheets().map(function(s) {
        return s.getName();
      });
    } catch (e) {
      console.warn('Could not open configured workplan sheet:', e.message);
    }
  }

  return {
    userEmail: email,
    workplanSpreadsheetId: activeWorkplanId,
    workplanUrl: workplanUrl,
    workplanName: workplanName,
    existingTabs: existingTabs
  };
}

function createCentralizedWorkplanSpreadsheet(customTitle) {
  const title = customTitle || 'OSTTRA Master Workplan - Centralized Roadmaps';
  const ss = SpreadsheetApp.create(title);
  const sheet = ss.getActiveSheet();
  sheet.setName('Overview');

  sheet.getRange(1, 1).setValue('OSTTRA Centralized Workplan Portal');
  sheet.getRange(1, 1).setFontSize(14).setFontWeight('bold');
  sheet.getRange(2, 1).setValue('Tabs in this spreadsheet correspond to distinct workstreams managed via Roadmap Generator.');
  sheet.getRange(3, 1).setValue('Created: ' + new Date().toISOString());

  const newId = ss.getId();
  PropertiesService.getScriptProperties().setProperty(SCRIPT_PROP_WORKPLAN_SSID, newId);

  return {
    success: true,
    spreadsheetId: newId,
    spreadsheetUrl: ss.getUrl(),
    name: ss.getName(),
    message: 'Centralized Workplan spreadsheet created and linked successfully!'
  };
}

function importGoogleSheetData(sheetUrlOrId, tabName) {
  const ssId = extractSpreadsheetId_(sheetUrlOrId);
  if (!ssId) {
    throw new Error('Please enter a valid Google Sheet URL or Spreadsheet ID.');
  }

  let ss;
  try {
    ss = SpreadsheetApp.openById(ssId);
  } catch (e) {
    throw new Error('Could not access Google Sheet. Please ensure you have permission to view this sheet. Details: ' + e.message);
  }

  let sheet;
  if (tabName && tabName.trim()) {
    sheet = ss.getSheetByName(tabName.trim());
    if (!sheet) {
      throw new Error('Tab "' + tabName + '" was not found in the spreadsheet.');
    }
  } else {
    sheet = ss.getSheets()[0];
  }

  const values = sheet.getDataRange().getValues();
  return parseSheetValues_(values, sheet.getName(), ss.getName());
}

function parseSheetValues_(values, sheetName, spreadsheetTitle, referenceDate) {
  if (!values || values.length < 1) {
    return {
      success: true,
      items: [],
      workstreams: [],
      sourceSheetName: sheetName || 'Sheet1',
      sourceSpreadsheetTitle: spreadsheetTitle || 'Spreadsheet',
      message: 'Sheet is empty.'
    };
  }

  const headerRow = values[0];
  const colMap = mapHeadersToColumns_(headerRow);

  const items = [];
  const workstreamSet = {};

  for (let r = 1; r < values.length; r++) {
    const row = values[r];
    let hasVal = false;
    for (let c = 0; c < row.length; c++) {
      if (row[c] !== '' && row[c] !== null && row[c] !== undefined) {
        hasVal = true;
        break;
      }
    }
    if (!hasVal) continue;

    const milestoneTitle = colMap.milestone !== -1 ? String(row[colMap.milestone] || '').trim() : '';
    if (!milestoneTitle) continue;

    const rawId = colMap.id !== -1 ? String(row[colMap.id] || '').trim() : '';
    const id = rawId || ('WS-' + String(r).padStart(3, '0'));

    let workstream = colMap.workstream !== -1 ? String(row[colMap.workstream] || '').trim() : '';
    if (!workstream) {
      workstream = sheetName || 'General';
    }
    workstreamSet[workstream] = true;

    const rawDate = colMap.date !== -1 ? toCleanDateString_(row[colMap.date]) : '';
    const uatVal = colMap.uat !== -1 ? parseBooleanVal_(row[colMap.uat]) : false;
    const liveVal = colMap.live !== -1 ? parseBooleanVal_(row[colMap.live]) : false;
    const completedVal = colMap.completed !== -1 ? parseBooleanVal_(row[colMap.completed]) : false;

    let explicitHorizon = colMap.horizon !== -1 ? String(row[colMap.horizon] || '').trim().toLowerCase() : '';
    let horizon = 'now';

    if (explicitHorizon === 'now' || explicitHorizon === 'next' || explicitHorizon === 'later') {
      horizon = explicitHorizon;
    } else {
      horizon = determineHorizonFromDate_(rawDate, liveVal, completedVal, referenceDate);
    }

    items.push({
      id: id,
      workstream: workstream,
      milestone: milestoneTitle,
      date: rawDate,
      horizon: horizon,
      uat: uatVal,
      live: liveVal,
      completed: completedVal
    });
  }

  return {
    success: true,
    items: items,
    workstreams: Object.keys(workstreamSet),
    sourceSheetName: sheetName || 'Sheet1',
    sourceSpreadsheetTitle: spreadsheetTitle || 'Spreadsheet',
    totalParsed: items.length
  };
}

function mapHeadersToColumns_(headerRow) {
  function findIndex(patterns) {
    for (let p = 0; p < patterns.length; p++) {
      for (let i = 0; i < headerRow.length; i++) {
        const val = String(headerRow[i] || '').trim();
        if (patterns[p].test(val)) return i;
      }
    }
    return -1;
  }

  return {
    id: findIndex([/^id$/i, /^item\s*id$/i, /^milestone\s*id$/i, /^key$/i, /^code$/i, /^ref$/i]),
    workstream: findIndex([/^workstream$/i, /^stream$/i, /^team$/i, /^domain$/i, /^product$/i, /^category$/i]),
    milestone: findIndex([/^milestone$/i, /^title$/i, /^deliverable$/i, /^summary$/i, /^feature$/i, /^item$/i, /^task$/i]),
    date: findIndex([/^date$/i, /^target\s*date$/i, /^quarter$/i, /^fix\s*version$/i, /^due\s*date$/i, /^target$/i, /^timeline$/i]),
    horizon: findIndex([/^horizon$/i, /^now\s*\/\s*next\s*\/\s*later$/i, /^bucket$/i, /^roadmap$/i]),
    uat: findIndex([/^uat$/i, /^uat\s*checkbox$/i, /^uat\s*ready$/i, /^in\s*uat$/i, /^uat\s*pass/i]),
    live: findIndex([/^live$/i, /^live\s*checkbox$/i, /^in\s*live$/i, /^released$/i, /^production$/i, /^prod$/i]),
    completed: findIndex([/^completed$/i, /^done$/i, /^is\s*completed$/i, /^finished$/i, /^closed$/i])
  };
}

function parseBooleanVal_(val) {
  if (typeof val === 'boolean') return val;
  if (typeof val === 'number') return val === 1;
  if (!val) return false;
  const s = String(val).trim().toLowerCase();
  return s === 'true' || s === 'yes' || s === 'y' || s === '1' || s === 'checked' || s === 'x';
}

function toCleanDateString_(raw) {
  if (raw === null || raw === undefined || raw === '') return '';
  if (raw instanceof Date) {
    const year = raw.getFullYear();
    const month = String(raw.getMonth() + 1).padStart(2, '0');
    const day = String(raw.getDate()).padStart(2, '0');
    return year + '-' + month + '-' + day;
  }
  return String(raw).trim();
}

function determineHorizonFromDate_(dateStr, isLive, isCompleted, referenceDate) {
  if (!dateStr) {
    if (isCompleted || isLive) return 'now';
    return 'later';
  }

  const s = String(dateStr).trim().toLowerCase();
  if (s.includes('now')) return 'now';
  if (s.includes('next')) return 'next';
  if (s.includes('later') || s.includes('backlog') || s === 'bl') return 'later';

  const now = referenceDate ? new Date(referenceDate) : new Date();
  const currentYear = now.getFullYear();
  const currentQuarter = Math.floor(now.getMonth() / 3) + 1;

  const qMatch = s.match(/(?:q([1-4])\s*(?:of|-|\/)?\s*(\d{4}))|(?:(\d{4})\s*(?:-|\/)?\s*q([1-4]))/);
  if (qMatch) {
    const itemQuarter = parseInt(qMatch[1] || qMatch[4], 10);
    const itemYear = parseInt(qMatch[2] || qMatch[3], 10);
    const deltaQuarters = (itemYear - currentYear) * 4 + (itemQuarter - currentQuarter);

    if (deltaQuarters <= 0) return 'now';
    if (deltaQuarters <= 2) return 'next';
    return 'later';
  }

  // Check if string contains full date with month (e.g. YYYY-MM-DD, DD/MM/YYYY, etc.)
  if (/\d{4}[\-\/]\d{1,2}|\d{1,2}[\-\/]\d{1,2}[\-\/]\d{2,4}/.test(s)) {
    const parsedDate = new Date(dateStr);
    if (!isNaN(parsedDate.getTime()) && parsedDate.getFullYear() > 2000) {
      const itemYear = parsedDate.getFullYear();
      const itemQuarter = Math.floor(parsedDate.getMonth() / 3) + 1;
      const deltaQuarters = (itemYear - currentYear) * 4 + (itemQuarter - currentQuarter);

      if (deltaQuarters <= 0) return 'now';
      if (deltaQuarters <= 2) return 'next';
      return 'later';
    }
  }

  // Standalone Year pattern (e.g. 2026, 2027)
  const yMatch = s.match(/\b(20\d\d)\b/);
  if (yMatch) {
    const itemYear = parseInt(yMatch[1], 10);
    if (itemYear > currentYear) return 'later';
    return 'now';
  }

  return 'now';
}

function sanitizeTabName_(workstream) {
  const raw = workstream || 'Workstream';
  return raw.replace(/[\[\]\*\/\\\?\:]/g, '-').trim().substring(0, 80) || 'Workstream';
}

function syncToWorkplan(payload) {
  if (!payload || !payload.items || !Array.isArray(payload.items)) {
    throw new Error('Invalid payload: items array is required.');
  }

  let ssId = payload.workplanSpreadsheetId ? extractSpreadsheetId_(payload.workplanSpreadsheetId) : getWorkplanSpreadsheetId_();
  let ss;

  if (ssId) {
    try {
      ss = SpreadsheetApp.openById(ssId);
    } catch (e) {
      console.warn('Could not open existing workplan sheet:', e.message);
    }
  }

  if (!ss) {
    const created = createCentralizedWorkplanSpreadsheet('OSTTRA Master Workplan - Centralized Roadmaps');
    ss = SpreadsheetApp.openById(created.spreadsheetId);
    ssId = created.spreadsheetId;
  }

  const rawWorkstream = payload.workstream || 'General';
  const sanitizedTabName = sanitizeTabName_(rawWorkstream);

  let sheet = ss.getSheetByName(sanitizedTabName);
  const isNewTab = !sheet;
  if (isNewTab) {
    sheet = ss.insertSheet(sanitizedTabName);
  }

  const lastRow = sheet.getLastRow();
  const lastCol = Math.max(sheet.getLastColumn(), DEFAULT_HEADERS.length);
  if (lastRow > 0 && lastCol > 0) {
    sheet.getRange(1, 1, lastRow, lastCol).clear();
  }

  sheet.getRange(1, 1, 1, DEFAULT_HEADERS.length).setValues([DEFAULT_HEADERS]);

  sheet.setFrozenRows(1);
  const headerRange = sheet.getRange(1, 1, 1, DEFAULT_HEADERS.length);
  headerRange.setBackground('#0F172A');
  headerRange.setFontColor('#FFFFFF');
  headerRange.setFontWeight('bold');
  headerRange.setFontFamily('Segoe UI');
  headerRange.setHorizontalAlignment('center');

  if (payload.items.length > 0) {
    const rows = [];
    const nowIso = new Date().toISOString();

    for (let i = 0; i < payload.items.length; i++) {
      const item = payload.items[i];
      rows.push([
        item.id || ('WS-' + String(i + 1).padStart(3, '0')),
        item.workstream || rawWorkstream,
        item.milestone || '',
        item.date || '',
        (item.horizon || 'now').toUpperCase(),
        item.uat === true,
        item.live === true,
        item.completed === true,
        nowIso
      ]);
    }

    const dataRange = sheet.getRange(2, 1, rows.length, DEFAULT_HEADERS.length);
    dataRange.setValues(rows);
    dataRange.setFontFamily('Segoe UI');
    dataRange.setVerticalAlignment('middle');

    const checkboxValidation = SpreadsheetApp.newDataValidation().requireCheckbox().build();
    sheet.getRange(2, 6, rows.length, 3).setDataValidation(checkboxValidation);

    sheet.getRange(2, 1, rows.length, 1).setHorizontalAlignment('center');
    sheet.getRange(2, 4, rows.length, 1).setHorizontalAlignment('center');
    sheet.getRange(2, 5, rows.length, 1).setHorizontalAlignment('center');
    sheet.getRange(2, 6, rows.length, 3).setHorizontalAlignment('center');
    sheet.getRange(2, 9, rows.length, 1).setHorizontalAlignment('center');
  }

  for (let c = 1; c <= DEFAULT_HEADERS.length; c++) {
    sheet.autoResizeColumn(c);
  }

  return {
    success: true,
    spreadsheetId: ss.getId(),
    spreadsheetUrl: ss.getUrl(),
    tabName: sheet.getName(),
    isNewTab: isNewTab,
    syncedRows: payload.items.length,
    timestamp: new Date().toISOString(),
    message: 'Successfully synced ' + payload.items.length + ' milestones to tab "' + sheet.getName() + '" in the Centralized Workplan!'
  };
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    DEFAULT_HEADERS,
    extractSpreadsheetId_,
    mapHeadersToColumns_,
    parseBooleanVal_,
    toCleanDateString_,
    determineHorizonFromDate_,
    sanitizeTabName_,
    parseSheetValues_
  };
}
