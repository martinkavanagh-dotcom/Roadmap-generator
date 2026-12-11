/**
 * Roadmap Generator - Standalone Web Application
 * Google Apps Script Web App Entry Point & Client API Bridge
 */

function doGet(e) {
  return HtmlService.createTemplateFromFile('Index')
    .evaluate()
    .setTitle('Roadmap Generator - OSTTRA')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

/**
 * Modular template inclusion helper.
 */
function include(filename) {
  return HtmlService.createHtmlOutputFromFile(filename).getContent();
}

/**
 * Verification helper for Google Apps Script permissions.
 */
function testPermissions() {
  const email = Session.getEffectiveUser().getEmail();
  return "Permissions successfully verified for: " + email;
}

/**
 * Client-facing API endpoints called via google.script.run
 */
function apiGetInitialConfig() {
  return getInitialConfig();
}

function apiImportGoogleSheetData(sheetUrlOrId, tabName) {
  return importGoogleSheetData(sheetUrlOrId, tabName);
}

function apiSyncToWorkplan(payload) {
  return syncToWorkplan(payload);
}

function apiSetWorkplanSpreadsheetId(newId) {
  return setWorkplanSpreadsheetId(newId);
}

function apiCreateCentralizedWorkplanSpreadsheet(customTitle) {
  return createCentralizedWorkplanSpreadsheet(customTitle);
}
