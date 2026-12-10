import type { BillingCycle, InvoiceStatus, PixKeyType } from '../types/api';

export const MAX_RECEIPT_IMAGE_BYTES = 5 * 1024 * 1024;
export const MAX_RECEIPT_PDF_BYTES = 2 * 1024 * 1024;

const MONTH_ABBR = [
  'Jan',
  'Fev',
  'Mar',
  'Abr',
  'Mai',
  'Jun',
  'Jul',
  'Ago',
  'Set',
  'Out',
  'Nov',
  'Dez',
];

const MONTH_FULL = [
  'Janeiro',
  'Fevereiro',
  'Março',
  'Abril',
  'Maio',
  'Junho',
  'Julho',
  'Agosto',
  'Setembro',
  'Outubro',
  'Novembro',
  'Dezembro',
];

export function formatCurrencyCents(cents: number | null | undefined): string {
  const safe = typeof cents === 'number' && Number.isFinite(cents) ? cents : 0;
  const negative = safe < 0;
  const abs = Math.abs(Math.round(safe));
  const reais = Math.floor(abs / 100);
  const centavos = abs % 100;
  const reaisFormatted = String(reais).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `${negative ? '-' : ''}R$ ${reaisFormatted},${String(centavos).padStart(2, '0')}`;
}

export function maskCurrencyInput(raw: string): string {
  const digits = raw.replace(/\D/g, '').slice(0, 9);
  if (!digits) {
    return '';
  }
  const cents = Number(digits);
  const reais = Math.floor(cents / 100);
  const centavos = cents % 100;
  const reaisFormatted = String(reais).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `${reaisFormatted},${String(centavos).padStart(2, '0')}`;
}

export function parseCurrencyInputToCents(raw: string): number {
  const digits = raw.replace(/\D/g, '');
  if (!digits) {
    return 0;
  }
  return Number(digits);
}

export function formatBillingCycleLabel(cycle: BillingCycle): string {
  switch (cycle) {
    case 'MONTHLY':
      return 'Mensal';
    case 'QUARTERLY':
      return 'Trimestral';
    case 'SEMIANNUAL':
      return 'Semestral';
    case 'ANNUAL':
      return 'Anual';
  }
}

export function formatPixKeyTypeLabel(type: PixKeyType | string | null | undefined): string {
  switch (type) {
    case 'CPF':
      return 'CPF';
    case 'CNPJ':
      return 'CNPJ';
    case 'EMAIL':
      return 'E-mail';
    case 'PHONE':
      return 'Telefone';
    case 'RANDOM':
      return 'Chave aleatória';
    default:
      return 'Pix';
  }
}

function formatCpfDigits(raw: string): string {
  const d = raw.replace(/\D/g, '').slice(0, 11);
  if (d.length <= 3) return d;
  if (d.length <= 6) return `${d.slice(0, 3)}.${d.slice(3)}`;
  if (d.length <= 9) return `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6)}`;
  return `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6, 9)}-${d.slice(9)}`;
}

function formatCnpjDigits(raw: string): string {
  const d = raw.replace(/\D/g, '').slice(0, 14);
  if (d.length <= 2) return d;
  if (d.length <= 5) return `${d.slice(0, 2)}.${d.slice(2)}`;
  if (d.length <= 8) return `${d.slice(0, 2)}.${d.slice(2, 5)}.${d.slice(5)}`;
  if (d.length <= 12) return `${d.slice(0, 2)}.${d.slice(2, 5)}.${d.slice(5, 8)}/${d.slice(8)}`;
  return `${d.slice(0, 2)}.${d.slice(2, 5)}.${d.slice(5, 8)}/${d.slice(8, 12)}-${d.slice(12)}`;
}

function formatPhoneDigits(raw: string): string {
  const d = raw.replace(/\D/g, '').slice(0, 11);
  if (d.length === 0) return '';
  if (d.length <= 2) return `(${d}`;
  if (d.length <= 6) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
  if (d.length <= 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
}

export function maskPixKeyInput(type: PixKeyType, raw: string): string {
  switch (type) {
    case 'CPF':
      return formatCpfDigits(raw);
    case 'CNPJ':
      return formatCnpjDigits(raw);
    case 'PHONE':
      return formatPhoneDigits(raw);
    default:
      return raw;
  }
}

export function formatInvoiceStatusLabel(status: InvoiceStatus, daysOverdue = 0): string {
  switch (status) {
    case 'PAID':
      return 'Pago';
    case 'PENDING':
      return 'Em aberto';
    case 'OVERDUE':
      return daysOverdue > 0
        ? `Vencida há ${daysOverdue} ${daysOverdue === 1 ? 'dia' : 'dias'}`
        : 'Atrasada';
    case 'CANCELLED':
      return 'Cancelada';
  }
}

export function getCurrentReferenceMonth(now: Date = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

export function formatReferenceMonthLabel(referenceMonth: string, full = false): string {
  const match = /^(\d{4})-(\d{2})$/.exec(referenceMonth.trim());
  if (!match) {
    return referenceMonth;
  }
  const year = Number(match[1]);
  const monthIdx = Number(match[2]) - 1;
  if (monthIdx < 0 || monthIdx > 11) {
    return referenceMonth;
  }
  return full ? `${MONTH_FULL[monthIdx]} de ${year}` : `${MONTH_ABBR[monthIdx]}/${year}`;
}

export function shiftReferenceMonth(referenceMonth: string, deltaMonths: number): string {
  const match = /^(\d{4})-(\d{2})$/.exec(referenceMonth.trim());
  if (!match) {
    return getCurrentReferenceMonth();
  }
  const baseYear = Number(match[1]);
  const baseMonth = Number(match[2]) - 1;
  const totalMonths = baseYear * 12 + baseMonth + deltaMonths;
  const targetYear = Math.floor(totalMonths / 12);
  const targetMonth = ((totalMonths % 12) + 12) % 12;
  return `${targetYear}-${String(targetMonth + 1).padStart(2, '0')}`;
}

export function isPdfUrl(url: string | null | undefined): boolean {
  if (!url) {
    return false;
  }
  const clean = url.split('?')[0].toLowerCase();
  return clean.endsWith('.pdf');
}

export function validateReceiptFile(input: {
  mimeType: string;
  fileSizeBytes?: number | null;
}): { valid: boolean; error?: string } {
  const mime = input.mimeType.toLowerCase();
  const isPdf = mime === 'application/pdf';
  const isImage = mime === 'image/jpeg' || mime === 'image/png' || mime === 'image/webp';

  if (!isPdf && !isImage) {
    return {
      valid: false,
      error: 'Formato não suportado. Envie uma imagem (JPG, PNG, WebP) ou PDF.',
    };
  }
  if (isPdf && typeof input.fileSizeBytes === 'number' && input.fileSizeBytes > MAX_RECEIPT_PDF_BYTES) {
    return {
      valid: false,
      error: 'O comprovante em PDF deve ter no máximo 2 MB.',
    };
  }
  if (isImage && typeof input.fileSizeBytes === 'number' && input.fileSizeBytes > MAX_RECEIPT_IMAGE_BYTES) {
    return {
      valid: false,
      error: 'A imagem do comprovante deve ter no máximo 5 MB.',
    };
  }
  return { valid: true };
}
