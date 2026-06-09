// ── Hijri calendar utilities (tabular civil calendar) ───────────────────────
// Verified formula: JDN = floor((11Y+3)/30) + 354(Y-1) + 29(M-1) + floor(M/2) + D + 1948439
// Cross-checked: June 9, 2026 CE  ↔  23 Dhul-Hijja 1447 AH

export const HIJRI_MONTHS = [
  "محرم",
  "صفر",
  "ربيع الأول",
  "ربيع الآخر",
  "جمادى الأولى",
  "جمادى الآخرة",
  "رجب",
  "شعبان",
  "رمضان",
  "شوال",
  "ذو القعدة",
  "ذو الحجة",
];

// Arabic-Indic digit formatter
const AR = "٠١٢٣٤٥٦٧٨٩";
export function toArabicDigits(n: number): string {
  return n.toString().replace(/[0-9]/g, (d) => AR[+d]);
}

// Leap years in the 30-year cycle (11 leap years per cycle)
const LEAP_CYCLE = new Set([2, 5, 7, 10, 13, 16, 18, 21, 24, 26, 29]);

export function isHijriLeapYear(hy: number): boolean {
  return LEAP_CYCLE.has(((hy % 30) + 30) % 30);
}

/** Days in a given Hijri month (29 or 30). */
export function hijriMonthDays(hy: number, hm: number): number {
  if (hm % 2 === 1) return 30; // odd months always 30
  if (hm === 12 && isHijriLeapYear(hy)) return 30; // intercalary day
  return 29;
}

/** Convert Hijri date → Julian Day Number (integer). */
export function hijriToJdn(hy: number, hm: number, hd: number): number {
  return (
    Math.floor((11 * hy + 3) / 30) +
    354 * (hy - 1) +
    29 * (hm - 1) +
    Math.floor(hm / 2) +
    hd +
    1948439
  );
}

/** Day-of-week from JDN: 0 = Sunday … 6 = Saturday. */
export function jdnWeekday(jdn: number): number {
  return (jdn + 1) % 7;
}

export interface HijriDate {
  day: number;
  month: number; // 1-indexed
  year: number;
}

/** Convert a JavaScript Date → Hijri date object. */
export function gregorianToHijri(date: Date): HijriDate {
  const d = date.getDate(),
    m = date.getMonth() + 1,
    y = date.getFullYear();
  const a = Math.floor((14 - m) / 12);
  const yr = y + 4800 - a,
    mo = m + 12 * a - 3;
  const jdn =
    d +
    Math.floor((153 * mo + 2) / 5) +
    365 * yr +
    Math.floor(yr / 4) -
    Math.floor(yr / 100) +
    Math.floor(yr / 400) -
    32045;
  const z = jdn - 1948440 + 10632,
    n = Math.floor((z - 1) / 10631);
  const z1 = z - 10631 * n + 354;
  const j =
    Math.floor((10985 - z1) / 5316) * Math.floor((50 * z1) / 17719) +
    Math.floor(z1 / 5670) * Math.floor((43 * z1) / 15238);
  const z2 =
    z1 -
    Math.floor((30 - j) / 15) * Math.floor((17719 * j) / 50) -
    Math.floor(j / 16) * Math.floor((15238 * j) / 43) +
    29;
  const month = Math.floor((24 * z2) / 709);
  const day = z2 - Math.floor((709 * month) / 24);
  const year = 30 * n + j - 30;
  return { day, month, year };
}

/** Format a HijriDate as Arabic string: e.g. "٢٣ ذو الحجة ١٤٤٧ هـ". */
export function formatHijri(h: HijriDate): string {
  return `${toArabicDigits(h.day)} ${HIJRI_MONTHS[h.month - 1] ?? ""} ${toArabicDigits(h.year)} هـ`;
}

/** Navigate one month back from (hy, hm). */
export function prevHijriMonth(hy: number, hm: number): { year: number; month: number } {
  if (hm === 1) return { year: hy - 1, month: 12 };
  return { year: hy, month: hm - 1 };
}

/** Navigate one month forward from (hy, hm). */
export function nextHijriMonth(hy: number, hm: number): { year: number; month: number } {
  if (hm === 12) return { year: hy + 1, month: 1 };
  return { year: hy, month: hm + 1 };
}
