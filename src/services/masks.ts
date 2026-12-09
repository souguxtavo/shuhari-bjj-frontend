import type { DocumentType } from '../types/api';

export function onlyDigits(value: string): string {
  return value.replace(/\D/g, '');
}

/**
 * Formats Brazilian CPF: 000.000.000-00 (up to 11 digits)
 */
export function maskCpf(value: string): string {
  const digits = onlyDigits(value).slice(0, 11);
  if (digits.length <= 3) return digits;
  if (digits.length <= 6) return `${digits.slice(0, 3)}.${digits.slice(3)}`;
  if (digits.length <= 9) return `${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(6)}`;
  return `${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(6, 9)}-${digits.slice(9)}`;
}

/**
 * Formats Brazilian CNPJ: 00.000.000/0000-00 (up to 14 digits)
 */
export function maskCnpj(value: string): string {
  const digits = onlyDigits(value).slice(0, 14);
  if (digits.length <= 2) return digits;
  if (digits.length <= 5) return `${digits.slice(0, 2)}.${digits.slice(2)}`;
  if (digits.length <= 8) return `${digits.slice(0, 2)}.${digits.slice(2, 5)}.${digits.slice(5)}`;
  if (digits.length <= 12) {
    return `${digits.slice(0, 2)}.${digits.slice(2, 5)}.${digits.slice(5, 8)}/${digits.slice(8)}`;
  }
  return `${digits.slice(0, 2)}.${digits.slice(2, 5)}.${digits.slice(5, 8)}/${digits.slice(8, 12)}-${digits.slice(12)}`;
}

export function maskDocument(value: string, type: DocumentType): string {
  return type === 'CPF' ? maskCpf(value) : maskCnpj(value);
}

/**
 * Formats Brazilian phone numbers:
 *  - 10 digits: (00) 0000-0000
 *  - 11 digits: (00) 00000-0000
 */
export function maskPhone(value: string): string {
  const digits = onlyDigits(value).slice(0, 11);
  if (digits.length === 0) return '';
  if (digits.length <= 2) return `(${digits}`;
  if (digits.length <= 6) return `(${digits.slice(0, 2)}) ${digits.slice(2)}`;
  if (digits.length <= 10) {
    return `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`;
  }
  return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`;
}

/**
 * Formats Brazilian date: DD/MM/YYYY (up to 8 digits)
 */
export function maskBirthDate(value: string): string {
  const digits = onlyDigits(value).slice(0, 8);
  if (digits.length <= 2) return digits;
  if (digits.length <= 4) return `${digits.slice(0, 2)}/${digits.slice(2)}`;
  return `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4)}`;
}

export function isValidDocumentLength(value: string, type: DocumentType): boolean {
  const len = onlyDigits(value).length;
  return type === 'CPF' ? len === 11 : len === 14;
}

export function isValidPhoneLength(value: string): boolean {
  const len = onlyDigits(value).length;
  return len === 10 || len === 11;
}
