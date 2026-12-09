import type {
  CheckInMethod,
  CheckInStatus,
  ClassCategory,
  DayOfWeek,
} from '../types/api';

export const QR_PREFIX = 'SHUHARI:QR:';

export const DAY_OF_WEEK_OPTIONS: { value: DayOfWeek; short: string; label: string }[] = [
  { value: 'MONDAY', short: 'Seg', label: 'Segunda' },
  { value: 'TUESDAY', short: 'Ter', label: 'Terça' },
  { value: 'WEDNESDAY', short: 'Qua', label: 'Quarta' },
  { value: 'THURSDAY', short: 'Qui', label: 'Quinta' },
  { value: 'FRIDAY', short: 'Sex', label: 'Sexta' },
  { value: 'SATURDAY', short: 'Sáb', label: 'Sábado' },
  { value: 'SUNDAY', short: 'Dom', label: 'Domingo' },
];

const SHORT_DAY_MAP: Record<DayOfWeek, string> = {
  MONDAY: 'Seg',
  TUESDAY: 'Ter',
  WEDNESDAY: 'Qua',
  THURSDAY: 'Qui',
  FRIDAY: 'Sex',
  SATURDAY: 'Sáb',
  SUNDAY: 'Dom',
};

const JS_DAY_TO_SHORT = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];

export function maskTimeInput(raw: string): string {
  const digits = raw.replace(/\D/g, '').slice(0, 4);
  if (digits.length <= 2) {
    return digits;
  }
  return `${digits.slice(0, 2)}:${digits.slice(2)}`;
}

export function isValidTimeString(value: string): boolean {
  const match = value.trim().match(/^(\d{2}):(\d{2})$/);
  if (!match) {
    return false;
  }
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  return hours >= 0 && hours <= 23 && minutes >= 0 && minutes <= 59;
}

export function formatTimeShort(value: string | null | undefined): string {
  if (!value) {
    return '';
  }
  const match = value.match(/^(\d{2}:\d{2})/);
  return match ? match[1] : value;
}

export function formatCategoryLabel(category: ClassCategory): string {
  switch (category) {
    case 'ADULT':
      return 'Adulto';
    case 'KIDS':
      return 'Infantil';
    case 'ALL':
      return 'Mista';
  }
}

export function formatDaysOfWeekSummary(days: DayOfWeek[]): string {
  if (!days || days.length === 0) {
    return 'Nenhum dia';
  }
  const order = DAY_OF_WEEK_OPTIONS.map((d) => d.value);
  const sorted = [...days].sort((a, b) => order.indexOf(a) - order.indexOf(b));
  const labels = sorted.map((d) => SHORT_DAY_MAP[d]);
  if (labels.length === 1) {
    return labels[0];
  }
  return `${labels.slice(0, -1).join(', ')} e ${labels[labels.length - 1]}`;
}

export function formatCheckInMethodLabel(method: CheckInMethod): string {
  switch (method) {
    case 'QR_CODE':
      return 'QR Code';
    case 'APP_BUTTON':
      return 'App';
    case 'RETROACTIVE_REQUEST':
      return 'Retroativo';
    case 'INSTRUCTOR_MANUAL':
      return 'Manual';
  }
}

export function formatCheckInStatusLabel(status: CheckInStatus): string {
  switch (status) {
    case 'CONFIRMED':
      return 'Confirmada';
    case 'APPROVED':
      return 'Aprovada';
    case 'PENDING_APPROVAL':
      return 'Aguardando professor';
    case 'REJECTED':
      return 'Recusada';
  }
}

export function toLocalIsoDate(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addDaysToIsoDate(isoDate: string, deltaDays: number): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays));
  const yy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(dt.getUTCDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

export interface WeekDayStripItem {
  isoDate: string;
  shortWeekDay: string;
  dayNumber: string;
  isToday: boolean;
}

/**
 * Builds a 7-day strip starting on Monday of the week containing `anchorIsoDate`.
 */
export function buildWeekStrip(
  anchorIsoDate: string,
  todayIsoDate: string = toLocalIsoDate(),
): WeekDayStripItem[] {
  const [y, m, d] = anchorIsoDate.split('-').map(Number);
  const anchor = new Date(Date.UTC(y, m - 1, d));
  const jsDay = anchor.getUTCDay(); // 0=Sun..6=Sat
  const diffToMonday = jsDay === 0 ? -6 : 1 - jsDay;
  const mondayIso = addDaysToIsoDate(anchorIsoDate, diffToMonday);

  return Array.from({ length: 7 }).map((_, idx) => {
    const isoDate = addDaysToIsoDate(mondayIso, idx);
    const [iy, im, id] = isoDate.split('-').map(Number);
    const dt = new Date(Date.UTC(iy, im - 1, id));
    return {
      isoDate,
      shortWeekDay: JS_DAY_TO_SHORT[dt.getUTCDay()],
      dayNumber: String(id).padStart(2, '0'),
      isToday: isoDate === todayIsoDate,
    };
  });
}

export function extractQrSecret(rawPayload: string): string {
  const trimmed = rawPayload.trim();
  if (trimmed.startsWith(QR_PREFIX)) {
    return trimmed.slice(QR_PREFIX.length).trim();
  }
  return trimmed;
}

const MONTH_NAMES_PT = [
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

export const CALENDAR_WEEKDAY_HEADERS = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'];

export interface MonthCalendarCell {
  isoDate: string;
  dayNumber: number;
  inCurrentMonth: boolean;
  isToday: boolean;
}

export function formatMonthYearLabel(year: number, month1Based: number): string {
  const name = MONTH_NAMES_PT[(month1Based - 1 + 12) % 12] ?? '';
  return `${name} de ${year}`;
}

export function shiftYearMonth(
  year: number,
  month1Based: number,
  deltaMonths: number,
): { year: number; month: number } {
  const dt = new Date(Date.UTC(year, month1Based - 1 + deltaMonths, 1));
  return {
    year: dt.getUTCFullYear(),
    month: dt.getUTCMonth() + 1,
  };
}

export function getMonthDateRange(
  year: number,
  month1Based: number,
): { from: string; to: string } {
  const mm = String(month1Based).padStart(2, '0');
  const lastDay = new Date(Date.UTC(year, month1Based, 0)).getUTCDate();
  const dd = String(lastDay).padStart(2, '0');
  return {
    from: `${year}-${mm}-01`,
    to: `${year}-${mm}-${dd}`,
  };
}

/**
 * Builds a complete Monday-first calendar grid (multiple of 7 cells) for the given month.
 */
export function buildMonthGrid(
  year: number,
  month1Based: number,
  todayIsoDate: string = toLocalIsoDate(),
): MonthCalendarCell[] {
  const firstOfMonth = new Date(Date.UTC(year, month1Based - 1, 1));
  const lastDay = new Date(Date.UTC(year, month1Based, 0)).getUTCDate();
  const firstJsDay = firstOfMonth.getUTCDay(); // 0=Sun..6=Sat
  const leadingOffset = firstJsDay === 0 ? 6 : firstJsDay - 1;
  const totalUsed = leadingOffset + lastDay;
  const totalCells = Math.ceil(totalUsed / 7) * 7;

  const firstIso = `${year}-${String(month1Based).padStart(2, '0')}-01`;
  const gridStartIso = addDaysToIsoDate(firstIso, -leadingOffset);

  return Array.from({ length: totalCells }).map((_, idx) => {
    const isoDate = addDaysToIsoDate(gridStartIso, idx);
    const [cy, cm, cd] = isoDate.split('-').map(Number);
    return {
      isoDate,
      dayNumber: cd,
      inCurrentMonth: cy === year && cm === month1Based,
      isToday: isoDate === todayIsoDate,
    };
  });
}
