import assert from 'node:assert/strict';
import test from 'node:test';

import {
  isValidDocumentLength,
  isValidPhoneLength,
  maskBirthDate,
  maskCnpj,
  maskCpf,
  maskDocument,
  maskPhone,
} from '../src/services/masks.ts';

test('maskCpf formats partial and complete CPF and strips non-digits', () => {
  assert.equal(maskCpf('123'), '123');
  assert.equal(maskCpf('123456'), '123.456');
  assert.equal(maskCpf('12345678901'), '123.456.789-01');
  assert.equal(maskCpf('123.456.789-01999'), '123.456.789-01');
  assert.equal(isValidDocumentLength('123.456.789-01', 'CPF'), true);
  assert.equal(isValidDocumentLength('123.456.789-0', 'CPF'), false);
});

test('maskCnpj formats partial and complete CNPJ and maskDocument switches by type', () => {
  assert.equal(maskCnpj('12345678000199'), '12.345.678/0001-99');
  assert.equal(maskDocument('12345678000199', 'CNPJ'), '12.345.678/0001-99');
  assert.equal(maskDocument('12345678901', 'CPF'), '123.456.789-01');
  assert.equal(isValidDocumentLength('12.345.678/0001-99', 'CNPJ'), true);
  assert.equal(isValidDocumentLength('12.345.678/0001-9', 'CNPJ'), false);
});

test('maskPhone handles 10-digit landline and 11-digit mobile numbers', () => {
  assert.equal(maskPhone('11999998888'), '(11) 99999-8888');
  assert.equal(maskPhone('1133334444'), '(11) 3333-4444');
  assert.equal(maskPhone('11'), '(11');
  assert.equal(isValidPhoneLength('(11) 99999-8888'), true);
  assert.equal(isValidPhoneLength('(11) 3333-4444'), true);
  assert.equal(isValidPhoneLength('(11) 9999'), false);
});

test('maskBirthDate formats DD/MM/YYYY progressively', () => {
  assert.equal(maskBirthDate('05'), '05');
  assert.equal(maskBirthDate('0503'), '05/03');
  assert.equal(maskBirthDate('05031995'), '05/03/1995');
  assert.equal(maskBirthDate('0503199599'), '05/03/1995');
});
