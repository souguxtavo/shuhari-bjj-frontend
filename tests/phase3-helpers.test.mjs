import assert from 'node:assert/strict';
import test from 'node:test';

import {
  addDaysToIsoDate,
  buildMonthGrid,
  buildWeekStrip,
  extractQrSecret,
  formatCategoryLabel,
  formatDaysOfWeekSummary,
  formatMonthYearLabel,
  formatTimeShort,
  getMonthDateRange,
  isValidTimeString,
  maskTimeInput,
  shiftYearMonth,
} from '../src/services/phase3-helpers.ts';
import { buildQrPosterHtml } from '../src/services/qr-poster-html.ts';

test('maskTimeInput and isValidTimeString handle HH:MM cleanly', () => {
  assert.equal(maskTimeInput('2030'), '20:30');
  assert.equal(maskTimeInput('20:3099'), '20:30');
  assert.equal(maskTimeInput('9'), '9');

  assert.equal(isValidTimeString('00:00'), true);
  assert.equal(isValidTimeString('23:59'), true);
  assert.equal(isValidTimeString('24:00'), false);
  assert.equal(isValidTimeString('19:60'), false);
  assert.equal(isValidTimeString('9:30'), false);
});

test('formatTimeShort strips seconds from SQL TIME responses', () => {
  assert.equal(formatTimeShort('20:00:00'), '20:00');
  assert.equal(formatTimeShort('08:30'), '08:30');
  assert.equal(formatTimeShort(null), '');
});

test('formatDaysOfWeekSummary sorts and formats weekday lists in Portuguese', () => {
  assert.equal(formatDaysOfWeekSummary(['FRIDAY', 'MONDAY', 'WEDNESDAY']), 'Seg, Qua e Sex');
  assert.equal(formatDaysOfWeekSummary(['SATURDAY']), 'Sáb');
  assert.equal(formatDaysOfWeekSummary([]), 'Nenhum dia');
});

test('buildWeekStrip starts on Monday and marks today accurately', () => {
  // 2026-06-17 is Wednesday -> Monday is 2026-06-15, Sunday is 2026-06-21
  const strip = buildWeekStrip('2026-06-17', '2026-06-15');
  assert.equal(strip.length, 7);
  assert.equal(strip[0].isoDate, '2026-06-15');
  assert.equal(strip[0].shortWeekDay, 'Seg');
  assert.equal(strip[0].isToday, true);
  assert.equal(strip[6].isoDate, '2026-06-21');
  assert.equal(strip[6].shortWeekDay, 'Dom');
  assert.equal(strip[6].isToday, false);
});

test('addDaysToIsoDate crosses month boundaries cleanly', () => {
  assert.equal(addDaysToIsoDate('2026-06-29', 3), '2026-07-02');
  assert.equal(addDaysToIsoDate('2026-07-01', -1), '2026-06-30');
});

test('extractQrSecret strips SHUHARI:QR: prefix when present', () => {
  assert.equal(extractQrSecret('SHUHARI:QR:abc123XYZ'), 'abc123XYZ');
  assert.equal(extractQrSecret('  raw-secret-456  '), 'raw-secret-456');
});

test('formatCategoryLabel returns readable Portuguese labels', () => {
  assert.equal(formatCategoryLabel('ALL'), 'Mista');
  assert.equal(formatCategoryLabel('ADULT'), 'Adulto');
  assert.equal(formatCategoryLabel('KIDS'), 'Infantil');
});

test('month calendar helpers build Monday-first grid and date ranges', () => {
  assert.equal(formatMonthYearLabel(2026, 6), 'Junho de 2026');
  assert.deepEqual(shiftYearMonth(2026, 12, 1), { year: 2027, month: 1 });
  assert.deepEqual(shiftYearMonth(2026, 1, -1), { year: 2025, month: 12 });
  assert.deepEqual(getMonthDateRange(2026, 2), { from: '2026-02-01', to: '2026-02-28' });

  // June 2026 starts on Monday 2026-06-01 and has 30 days -> 35 cells (5 weeks)
  const grid = buildMonthGrid(2026, 6, '2026-06-15');
  assert.equal(grid.length, 35);
  assert.equal(grid[0].isoDate, '2026-06-01');
  assert.equal(grid[0].inCurrentMonth, true);
  assert.equal(grid[14].isoDate, '2026-06-15');
  assert.equal(grid[14].isToday, true);
  assert.equal(grid[30].isoDate, '2026-07-01');
  assert.equal(grid[30].inCurrentMonth, false);
});

test('buildQrPosterHtml embeds vector SVG QR, escaped academy name and logo', () => {
  const htmlWithLogo = buildQrPosterHtml({
    academyName: 'Shuhari <Matriz> & Filial',
    academyLogoSrc: 'data:image/jpeg;base64,AAA',
    qrPayload: 'SHUHARI:QR:test-secret-123',
    windowBeforeMin: 15,
    windowAfterMin: 20,
  });

  assert.match(htmlWithLogo, /<svg /);
  assert.match(htmlWithLogo, /Shuhari &lt;Matriz&gt; &amp; Filial/);
  assert.match(htmlWithLogo, /data:image\/jpeg;base64,AAA/);
  assert.match(htmlWithLogo, /15 min antes até 20 min após/);

  const htmlFallback = buildQrPosterHtml({
    academyName: 'Gracie Centro',
    academyLogoSrc: null,
    qrPayload: 'SHUHARI:QR:test-secret-123',
    windowBeforeMin: 15,
    windowAfterMin: 15,
  });
  assert.match(htmlFallback, /class="logo-fallback">GC</);
});
