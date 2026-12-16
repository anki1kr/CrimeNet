/**
 * Times are stored in UTC and read by officers in Indian time. Night is 22:00 to 06:00 IST.
 */
const OFFSET_MS = 5.5 * 60 * 60 * 1000;

const inIndia = (instant: Date) => new Date(instant.getTime() + OFFSET_MS);

export function isIstNight(instant: Date): boolean {
  const hour = inIndia(instant).getUTCHours();
  return hour >= 22 || hour < 6;
}

/**
 * Statements often give a date without a time, which is stored as the start of that day in
 * India. Such a record says nothing about the hour.
 */
export function hasTimeOfDay(instant: Date): boolean {
  return inIndia(instant).getTime() % (24 * 60 * 60 * 1000) !== 0;
}

/** SQL for a UTC `timestamp` column as a clock reading in India. */
export function istSql(column: string): string {
  return `((${column} AT TIME ZONE 'UTC') AT TIME ZONE 'Asia/Kolkata')`;
}
