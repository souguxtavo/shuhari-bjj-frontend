import assert from 'node:assert/strict';
import test from 'node:test';

import {
  formatBillingCycleLabel,
  formatCurrencyCents,
  formatInvoiceStatusLabel,
  formatPixKeyTypeLabel,
  formatReferenceMonthLabel,
  isPdfUrl,
  maskCurrencyInput,
  maskPixKeyInput,
  parseCurrencyInputToCents,
  shiftReferenceMonth,
  validateReceiptFile,
} from '../src/services/phase5-helpers.ts';

test('currency formatting, masking and parsing work cleanly in BRL', () => {
  assert.equal(formatCurrencyCents(0), 'R$ 0,00');
  assert.equal(formatCurrencyCents(18000), 'R$ 180,00');
  assert.equal(formatCurrencyCents(125050), 'R$ 1.250,50');
  assert.equal(maskCurrencyInput('18000'), '180,00');
  assert.equal(maskCurrencyInput('125050'), '1.250,50');
  assert.equal(parseCurrencyInputToCents('180,00'), 18000);
  assert.equal(parseCurrencyInputToCents(''), 0);
});

test('reference month formatting and shifting handle year rollovers', () => {
  assert.equal(formatReferenceMonthLabel('2026-12'), 'Dez/2026');
  assert.equal(formatReferenceMonthLabel('2026-01', true), 'Janeiro de 2026');
  assert.equal(shiftReferenceMonth('2026-12', 1), '2027-01');
  assert.equal(shiftReferenceMonth('2026-01', -1), '2025-12');
});

test('status, billing cycle and Pix labels + masks work as expected', () => {
  assert.equal(formatBillingCycleLabel('MONTHLY'), 'Mensal');
  assert.equal(formatBillingCycleLabel('SEMIANNUAL'), 'Semestral');
  assert.equal(formatPixKeyTypeLabel('RANDOM'), 'Chave aleatória');
  assert.equal(maskPixKeyInput('CPF', '12345678901'), '123.456.789-01');
  assert.equal(maskPixKeyInput('PHONE', '11999887766'), '(11) 99988-7766');
  assert.equal(formatInvoiceStatusLabel('OVERDUE', 1), 'Vencida há 1 dia');
  assert.equal(formatInvoiceStatusLabel('OVERDUE', 5), 'Vencida há 5 dias');
  assert.equal(formatInvoiceStatusLabel('PAID'), 'Pago');
});

test('receipt validation enforces 2MB PDF and 5MB image limits and detects PDF URLs', () => {
  assert.equal(validateReceiptFile({ mimeType: 'application/pdf', fileSizeBytes: 1_500_000 }).valid, true);
  assert.equal(validateReceiptFile({ mimeType: 'application/pdf', fileSizeBytes: 2_500_000 }).valid, false);
  assert.equal(validateReceiptFile({ mimeType: 'image/jpeg', fileSizeBytes: 450_000 }).valid, true);
  assert.equal(validateReceiptFile({ mimeType: 'text/plain', fileSizeBytes: 100 }).valid, false);
  assert.equal(isPdfUrl('http://192.168.0.10:9000/shuhari-media/receipts/abc.pdf?v=1'), true);
  assert.equal(isPdfUrl('http://192.168.0.10:9000/shuhari-media/receipts/abc.jpg'), false);
});
