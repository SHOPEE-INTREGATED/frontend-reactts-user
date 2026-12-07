const idrFormatter = new Intl.NumberFormat('id-ID', {
  style: 'currency',
  currency: 'IDR',
  maximumFractionDigits: 0,
});

const dateFormatter = new Intl.DateTimeFormat('id-ID', {
  timeZone: 'Asia/Jakarta',
  day: '2-digit',
  month: 'short',
  year: 'numeric',
});

const dateTimeFormatter = new Intl.DateTimeFormat('id-ID', {
  timeZone: 'Asia/Jakarta',
  day: '2-digit',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
});

const weekdayDateFormatter = new Intl.DateTimeFormat('id-ID', {
  timeZone: 'Asia/Jakarta',
  weekday: 'long',
  day: '2-digit',
  month: 'short',
  year: 'numeric',
});

const monthShortFormatter = new Intl.DateTimeFormat('id-ID', {
  timeZone: 'Asia/Jakarta',
  month: 'short',
});

const monthYearLongFormatter = new Intl.DateTimeFormat('id-ID', {
  timeZone: 'Asia/Jakarta',
  month: 'long',
  year: 'numeric',
});

const ymdFormatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Jakarta',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

function parseJakartaNoonDate(ymd: string): Date {
  return new Date(`${ymd}T12:00:00+07:00`);
}

function getYmdParts(ymd: string): { year: number; month: number; day: number } {
  const [y, m, d] = ymd.split('-').map(Number);
  return {
    year: y || 2026,
    month: m || 1,
    day: d || 1,
  };
}

function formatFullWeekRange(weekStartYmd: string): string {
  const startDate = parseJakartaNoonDate(weekStartYmd);
  const endDate = new Date(startDate);
  endDate.setDate(endDate.getDate() + 6);
  const weekEndYmd = ymdFormatter.format(endDate);

  const from = getYmdParts(weekStartYmd);
  const to = getYmdParts(weekEndYmd);
  const padDay = (n: number) => String(n).padStart(2, '0');
  const toMonthShort = monthShortFormatter.format(endDate);

  if (from.year === to.year && from.month === to.month) {
    return `${padDay(from.day)} - ${padDay(to.day)} ${toMonthShort}`;
  }

  const fromMonthShort = monthShortFormatter.format(startDate);
  return `${padDay(from.day)} ${fromMonthShort} - ${padDay(to.day)} ${toMonthShort}`;
}

/** Format a YYYY-MM-DD date with its Indonesian weekday, e.g. `Senin, 07 Des 2026`. */
export function formatWeekdayDate(ymd: string): string {
  const parsed = parseJakartaNoonDate(ymd);
  return Number.isNaN(parsed.getTime()) ? ymd : weekdayDateFormatter.format(parsed);
}

/** Format a weekly KPI period into week-of-month, month/year, and full 7-day Monday-Sunday range. */
export function formatWeekKpiSubtitle(fromYmd: string, toYmd: string): string {
  const { year, month, day } = getYmdParts(toYmd);
  const firstOfMonth = parseJakartaNoonDate(`${year}-${String(month).padStart(2, '0')}-01`);
  const jsDay = firstOfMonth.getDay(); // 0=Sun..6=Sat (UTC+7 noon = same local weekday)
  const mondayBasedOffset = jsDay === 0 ? 6 : jsDay - 1;
  const weekOfMonth = Math.ceil((day + mondayBasedOffset) / 7);
  const monthShort = monthShortFormatter.format(parseJakartaNoonDate(toYmd));

  return `Minggu ke-${weekOfMonth} ${monthShort} ${year} (${formatFullWeekRange(fromYmd)})`;
}

/** Format a monthly KPI period into clean Indonesian month and year, e.g. `Desember 2026`. */
export function formatMonthKpiSubtitle(ymd: string): string {
  return monthYearLongFormatter.format(parseJakartaNoonDate(ymd));
}

export function formatRupiah(value: number | null | undefined): string {
  return idrFormatter.format(Number(value ?? 0));
}

export function formatDate(value: string | null | undefined): string {
  if (!value) return '-';
  const d = /^\d{4}-\d{2}-\d{2}$/.test(value) ? parseJakartaNoonDate(value) : new Date(value);
  return Number.isNaN(d.getTime()) ? value : dateFormatter.format(d);
}

export function formatDateTime(value: string | null | undefined): string {
  if (!value) return '-';
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? value : dateTimeFormatter.format(d);
}
