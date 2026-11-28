import type { TimetablePeriod, Weekday } from '../types/room101';

const WEEKDAYS: Weekday[] = [
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
];

export function getWeekdayName(date: Date): Weekday | 'Sunday' {
  const day = date.getDay();
  if (day === 0) return 'Sunday';
  return WEEKDAYS[day - 1];
}

export function formatDateISO(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatTime24(date: Date): string {
  const h = String(date.getHours()).padStart(2, '0');
  const m = String(date.getMinutes()).padStart(2, '0');
  return `${h}:${m}`;
}

export function formatTimeWithSeconds(date: Date): string {
  const h = String(date.getHours()).padStart(2, '0');
  const m = String(date.getMinutes()).padStart(2, '0');
  const s = String(date.getSeconds()).padStart(2, '0');
  return `${h}:${m}:${s}`;
}

export function timeToMinutes(hhmm: string): number {
  const [hStr, mStr] = hhmm.split(':');
  const h = Number(hStr);
  const m = Number(mStr);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return 0;
  return h * 60 + m;
}

export function resolveCurrentPeriod(
  periods: TimetablePeriod[],
  now: Date
): TimetablePeriod | null {
  const weekday = getWeekdayName(now);
  if (weekday === 'Sunday') return null;
  const nowMinutes = now.getHours() * 60 + now.getMinutes();

  const todayPeriods = periods
    .filter((p) => p.dayOfWeek === weekday)
    .sort((a, b) => a.periodNumber - b.periodNumber);

  return (
    todayPeriods.find((p) => {
      const start = timeToMinutes(p.startTime);
      const end = timeToMinutes(p.endTime);
      return nowMinutes >= start && nowMinutes < end;
    }) || null
  );
}

export function parseQrIdentifier(raw: string): {
  personType?: 'student' | 'teacher';
  personId: string;
} {
  const trimmed = raw.trim();
  if (trimmed.startsWith('ROOM101:STUDENT:')) {
    return {
      personType: 'student',
      personId: trimmed.replace('ROOM101:STUDENT:', '').trim(),
    };
  }
  if (trimmed.startsWith('ROOM101:TEACHER:')) {
    return {
      personType: 'teacher',
      personId: trimmed.replace('ROOM101:TEACHER:', '').trim(),
    };
  }
  if (trimmed.toUpperCase().startsWith('STU-')) {
    return { personType: 'student', personId: trimmed.toUpperCase() };
  }
  if (trimmed.toUpperCase().startsWith('TCH-')) {
    return { personType: 'teacher', personId: trimmed.toUpperCase() };
  }
  return { personId: trimmed };
}

export function sanitizeDocId(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9_\-]/g, '_').slice(0, 120);
}

export function downloadCsv(filename: string, headers: string[], rows: Array<Array<string | number>>) {
  const escape = (val: string | number) => {
    const str = String(val ?? '');
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  const csvContent = [
    headers.map(escape).join(','),
    ...rows.map((r) => r.map(escape).join(',')),
  ].join('\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
