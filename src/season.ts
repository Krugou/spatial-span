/** What the blocks wear, by the date and the time of day. */
import type { Hat } from './cast.ts';

export function hatFor(date: Date): Hat | null {
  const month = date.getMonth() + 1;
  const day = date.getDate();
  const weekday = date.getDay();
  if (date.getHours() < 5) return 'nightcap';
  if (month === 12 && day === 6) return 'tophat'; // Independence Day
  if (month === 12 || (month === 1 && day <= 5)) return 'santa';
  if ((month === 4 && day === 30) || (month === 5 && day === 1)) return 'student'; // Vappu
  // Midsummer Day is the Saturday from 20 to 26 June; its eve counts as well.
  if (month === 6 && ((weekday === 6 && day >= 20 && day <= 26) || (weekday === 5 && day >= 19 && day <= 25))) return 'flowers';
  return null;
}

/** Add ?date=2027-05-01 to the address to see another day. It never affects the daily challenge. */
export function dateFrom(search: string, now: Date): Date {
  const [, y, m, d] = /[?&]date=(\d{4})-(\d\d)-(\d\d)(?:&|$)/.exec(search)?.map(Number) ?? [];
  return y ? new Date(y, m! - 1, d!, now.getHours(), now.getMinutes()) : now;
}
