const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');

const Backend = require('../Backend.gs');

test('extractSpreadsheetId_ accurately extracts spreadsheet ID from various inputs', () => {
  const url1 = 'https://docs.google.com/spreadsheets/d/1F9zTOWQV6lUVt0Iy3uUPzJIDFoIM_jJlEyecFHCKAdsQgs0Qj50eOj5v/edit#gid=0';
  assert.equal(Backend.extractSpreadsheetId_(url1), '1F9zTOWQV6lUVt0Iy3uUPzJIDFoIM_jJlEyecFHCKAdsQgs0Qj50eOj5v');

  const bareId = '1y0HAQ9GFqDKigJtHWugH0mf2fRURLRclwJ_viLEPn1Y';
  assert.equal(Backend.extractSpreadsheetId_(bareId), '1y0HAQ9GFqDKigJtHWugH0mf2fRURLRclwJ_viLEPn1Y');

  assert.equal(Backend.extractSpreadsheetId_(''), '');
  assert.equal(Backend.extractSpreadsheetId_(null), '');
});

test('mapHeadersToColumns_ maps standard and synonym headers accurately', () => {
  const standardHeaders = ['ID', 'Workstream', 'Milestone', 'Date', 'UAT', 'Live', 'Completed'];
  const map1 = Backend.mapHeadersToColumns_(standardHeaders);
  assert.equal(map1.id, 0);
  assert.equal(map1.workstream, 1);
  assert.equal(map1.milestone, 2);
  assert.equal(map1.date, 3);
  assert.equal(map1.uat, 4);
  assert.equal(map1.live, 5);
  assert.equal(map1.completed, 6);

  const synonymHeaders = ['Item ID', 'Stream', 'Deliverable', 'Target Date', 'Horizon', 'In UAT', 'Released', 'Done'];
  const map2 = Backend.mapHeadersToColumns_(synonymHeaders);
  assert.equal(map2.id, 0);
  assert.equal(map2.workstream, 1);
  assert.equal(map2.milestone, 2);
  assert.equal(map2.date, 3);
  assert.equal(map2.horizon, 4);
  assert.equal(map2.uat, 5);
  assert.equal(map2.live, 6);
  assert.equal(map2.completed, 7);
});

test('parseBooleanVal_ handles truthy and falsy representations', () => {
  assert.equal(Backend.parseBooleanVal_(true), true);
  assert.equal(Backend.parseBooleanVal_('true'), true);
  assert.equal(Backend.parseBooleanVal_('TRUE'), true);
  assert.equal(Backend.parseBooleanVal_('yes'), true);
  assert.equal(Backend.parseBooleanVal_('Y'), true);
  assert.equal(Backend.parseBooleanVal_('1'), true);
  assert.equal(Backend.parseBooleanVal_(1), true);
  assert.equal(Backend.parseBooleanVal_('checked'), true);
  assert.equal(Backend.parseBooleanVal_('x'), true);

  assert.equal(Backend.parseBooleanVal_(false), false);
  assert.equal(Backend.parseBooleanVal_('false'), false);
  assert.equal(Backend.parseBooleanVal_('no'), false);
  assert.equal(Backend.parseBooleanVal_('0'), false);
  assert.equal(Backend.parseBooleanVal_(0), false);
  assert.equal(Backend.parseBooleanVal_(''), false);
  assert.equal(Backend.parseBooleanVal_(null), false);
  assert.equal(Backend.parseBooleanVal_(undefined), false);
});

test('determineHorizonFromDate_ correctly calculates horizons based on quarters and reference dates', () => {
  const refDate = new Date(2026, 0, 15); // Q1 2026

  // Q1 2026 -> Now
  assert.equal(Backend.determineHorizonFromDate_('Q1 2026', false, false, refDate), 'now');
  assert.equal(Backend.determineHorizonFromDate_('2026-Q1', false, false, refDate), 'now');

  // Q2 2026 & Q3 2026 (delta 1, 2) -> Next
  assert.equal(Backend.determineHorizonFromDate_('Q2 2026', false, false, refDate), 'next');
  assert.equal(Backend.determineHorizonFromDate_('Q3 2026', false, false, refDate), 'next');

  // Q4 2026 and 2027 (delta 3+) -> Later
  assert.equal(Backend.determineHorizonFromDate_('Q4 2026', false, false, refDate), 'later');
  assert.equal(Backend.determineHorizonFromDate_('2027', false, false, refDate), 'later');

  // Explicit keywords
  assert.equal(Backend.determineHorizonFromDate_('Now Horizon', false, false, refDate), 'now');
  assert.equal(Backend.determineHorizonFromDate_('Next Horizon', false, false, refDate), 'next');
  assert.equal(Backend.determineHorizonFromDate_('Later / Backlog', false, false, refDate), 'later');
  assert.equal(Backend.determineHorizonFromDate_('BL', false, false, refDate), 'later');

  // Fallbacks
  assert.equal(Backend.determineHorizonFromDate_('', true, false, refDate), 'now');
  assert.equal(Backend.determineHorizonFromDate_('', false, false, refDate), 'later');
});

test('sanitizeTabName_ cleans illegal characters and bounds string length', () => {
  assert.equal(Backend.sanitizeTabName_('Cash/Flow [Management]: FX?'), 'Cash-Flow -Management-- FX-');
  assert.equal(Backend.sanitizeTabName_(''), 'Workstream');

  const longName = 'A'.repeat(120);
  assert.equal(Backend.sanitizeTabName_(longName).length, 80);
});

test('parseSheetValues_ parses full sheet 2D array and normalizes data structure', () => {
  const mockValues = [
    ['ID', 'Workstream', 'Milestone', 'Date', 'UAT', 'Live', 'Completed'],
    ['WS-101', 'Trade Ops', 'Bilateral Netting Engine', 'Q1 2026', 'TRUE', '1', 'yes'],
    ['', 'Clearing', 'STP Protocol Ingestion', 'Q2 2026', 'false', '0', 'no'],
    ['', '', 'Strategic Order Router v3', '2027', '', '', ''],
    ['', '', '', '', '', '', ''] // completely empty row should be skipped
  ];

  const refDate = new Date(2026, 0, 15); // Q1 2026
  const result = Backend.parseSheetValues_(mockValues, 'Operations Tab', 'Master Project Sheet', refDate);
  assert.equal(result.success, true);
  assert.equal(result.totalParsed, 3);
  assert.equal(result.items.length, 3);

  // Item 1
  const item1 = result.items[0];
  assert.equal(item1.id, 'WS-101');
  assert.equal(item1.workstream, 'Trade Ops');
  assert.equal(item1.milestone, 'Bilateral Netting Engine');
  assert.equal(item1.uat, true);
  assert.equal(item1.live, true);
  assert.equal(item1.completed, true);
  assert.equal(item1.horizon, 'now');

  // Item 2 (auto-generated ID and Next horizon)
  const item2 = result.items[1];
  assert.equal(item2.id, 'WS-002');
  assert.equal(item2.workstream, 'Clearing');
  assert.equal(item2.milestone, 'STP Protocol Ingestion');
  assert.equal(item2.uat, false);
  assert.equal(item2.live, false);
  assert.equal(item2.completed, false);
  assert.equal(item2.horizon, 'next');

  // Item 3 (fallback workstream from sheet name and Later horizon)
  const item3 = result.items[2];
  assert.equal(item3.id, 'WS-003');
  assert.equal(item3.workstream, 'Operations Tab');
  assert.equal(item3.milestone, 'Strategic Order Router v3');
  assert.equal(item3.horizon, 'later');

  assert.deepEqual(result.workstreams.sort(), ['Clearing', 'Operations Tab', 'Trade Ops'].sort());
});

test('determineHorizonFromDate_ correctly parses ISO dates and explicit horizons', () => {
  const refDate = new Date(2026, 0, 15); // Jan 2026 (Q1)

  // ISO Dates in Q1, Q2, Q4
  assert.equal(Backend.determineHorizonFromDate_('2026-02-10', false, false, refDate), 'now');
  assert.equal(Backend.determineHorizonFromDate_('2026-05-20', false, false, refDate), 'next');
  assert.equal(Backend.determineHorizonFromDate_('2026-11-15', false, false, refDate), 'later');

  // Past dates
  assert.equal(Backend.determineHorizonFromDate_('2025-10-01', false, false, refDate), 'now');

  // Case-insensitive explicit horizons
  assert.equal(Backend.determineHorizonFromDate_('NOW', false, false, refDate), 'now');
  assert.equal(Backend.determineHorizonFromDate_('nExT', false, false, refDate), 'next');
  assert.equal(Backend.determineHorizonFromDate_('LATER', false, false, refDate), 'later');
  assert.equal(Backend.determineHorizonFromDate_('Backlog', false, false, refDate), 'later');
});

test('parseSheetValues_ skips empty rows and handles explicit horizon overrides', () => {
  const mockValues = [
    ['Milestone', 'Workstream', 'Horizon', 'UAT', 'Live', 'Completed'],
    ['Deliberate Later Initiative', 'Core', 'Later', 'FALSE', 'FALSE', 'FALSE'],
    ['', '', '', '', '', ''],
    ['Deliberate Now Initiative', 'Core', 'NOW', 'TRUE', 'TRUE', 'TRUE']
  ];

  const result = Backend.parseSheetValues_(mockValues, 'Sheet1', 'TestDoc');
  assert.equal(result.items.length, 2);
  assert.equal(result.items[0].horizon, 'later');
  assert.equal(result.items[1].horizon, 'now');
  assert.equal(result.items[1].uat, true);
  assert.equal(result.items[1].live, true);
  assert.equal(result.items[1].completed, true);
});

test('extractSpreadsheetId_ handles URLs with various query params and fragments', () => {
  const urlWithParams = 'https://docs.google.com/spreadsheets/d/1y0HAQ9GFqDKigJtHWugH0mf2fRURLRclwJ_viLEPn1Y/edit?usp=sharing#gid=12345';
  assert.equal(Backend.extractSpreadsheetId_(urlWithParams), '1y0HAQ9GFqDKigJtHWugH0mf2fRURLRclwJ_viLEPn1Y');

  const shortUrl = 'https://docs.google.com/spreadsheets/d/1F9zTOWQV6lUVt0Iy3uUPzJIDFoIM_jJlEyecFHCKAdsQgs0Qj50eOj5v/';
  assert.equal(Backend.extractSpreadsheetId_(shortUrl), '1F9zTOWQV6lUVt0Iy3uUPzJIDFoIM_jJlEyecFHCKAdsQgs0Qj50eOj5v');
});
