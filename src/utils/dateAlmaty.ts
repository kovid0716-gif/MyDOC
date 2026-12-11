// Asia/Almaty (UTC+5) date utilities: strictly YYYY-MM-DD or YYYY-MM-DD HH:MM:SS without Z or +05:00

const ALMATY_OFFSET_MS = 5 * 60 * 60 * 1000;

function toAlmatyParts(date: Date = new Date()) {
  const almaty = new Date(date.getTime() + ALMATY_OFFSET_MS);
  const year = almaty.getUTCFullYear();
  const month = String(almaty.getUTCMonth() + 1).padStart(2, '0');
  const day = String(almaty.getUTCDate()).padStart(2, '0');
  const hours = String(almaty.getUTCHours()).padStart(2, '0');
  const minutes = String(almaty.getUTCMinutes()).padStart(2, '0');
  const seconds = String(almaty.getUTCSeconds()).padStart(2, '0');
  return { year, month, day, hours, minutes, seconds, weekday: almaty.getUTCDay() };
}

export function formatAlmatyDate(date: Date = new Date()): string {
  const { year, month, day } = toAlmatyParts(date);
  return `${year}-${month}-${day}`;
}

export function formatAlmatyDateTime(date: Date = new Date()): string {
  const { year, month, day, hours, minutes, seconds } = toAlmatyParts(date);
  return `${year}-${month}-${day} ${hours}:${minutes}:${seconds}`;
}

export function unixSecondsToAlmatyDate(rawVal: unknown, fallbackDate = formatAlmatyDate()): string {
  if (typeof rawVal === 'number' && rawVal > 1_000_000_000) {
    return formatAlmatyDate(new Date(rawVal * 1000));
  }
  const s = typeof rawVal === 'string' ? rawVal : '';
  if (/^\d{10}$/.test(s)) {
    return formatAlmatyDate(new Date(Number(s) * 1000));
  }
  if (s.includes('-')) return s.split(' ')[0];
  return fallbackDate;
}

export function secondsFromMidnightToHHMM(rawVal: unknown, fallback = '09:00'): string {
  if (typeof rawVal === 'number' && rawVal >= 0 && rawVal < 86400 * 2) {
    const totalMin = Math.floor(rawVal / 60);
    const hh = String(Math.floor(totalMin / 60)).padStart(2, '0');
    const mm = String(totalMin % 60).padStart(2, '0');
    return `${hh}:${mm}`;
  }
  const s = typeof rawVal === 'string' ? rawVal : '';
  if (/^\d{4,5}$/.test(s)) {
    const totalMin = Math.floor(Number(s) / 60);
    const hh = String(Math.floor(totalMin / 60)).padStart(2, '0');
    const mm = String(totalMin % 60).padStart(2, '0');
    return `${hh}:${mm}`;
  }
  if (s.includes(':')) return s.slice(0, 5);
  return fallback;
}

export function formatDisplayDateRu(dateStr: string): string {
  if (!dateStr) return '';
  const clean = dateStr.split(' ')[0];
  const parts = clean.split('-');
  if (parts.length !== 3) return dateStr;
  return `${parts[2]}.${parts[1]}.${parts[0]}`;
}

const SHORT_WEEKDAYS = ['Вс', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб'];
const SHORT_MONTHS = ['янв', 'фев', 'мар', 'апр', 'май', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'];

export interface DayOption {
  key: string; // YYYY-MM-DD
  shortLabel: string;
  fullLabel: string;
}

export function formatDayOption(dateKey: string): DayOption {
  const [y, m, d] = dateKey.split('-').map(Number);
  const utcDate = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
  const wd = SHORT_WEEKDAYS[utcDate.getUTCDay()];
  const mShort = SHORT_MONTHS[(m - 1) % 12];
  return {
    key: dateKey,
    shortLabel: `${wd}, ${d} ${mShort}`,
    fullLabel: `${String(d).padStart(2, '0')}.${String(m).padStart(2, '0')}.${y}`,
  };
}

export function getUpcomingAlmatyDays(count = 7): DayOption[] {
  const base = new Date();
  const result: DayOption[] = [];
  for (let i = 0; i < count; i += 1) {
    const d = new Date(base.getTime() + i * 24 * 60 * 60 * 1000);
    const key = formatAlmatyDate(d);
    result.push(formatDayOption(key));
  }
  return result;
}

export function formatKzt(amount: number): string {
  return `${Math.round(amount)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, ' ')} ₸`;
}
