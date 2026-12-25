/**
 * LAUNCH-7: the age an account needs. 16 is the highest age any EU country
 * asks for, so one rule fits everywhere. Playing without an account has no
 * age limit, because nothing about the player is sent.
 */
export const ACCOUNT_AGE = 16;

/** The age surely reached this year, or null when it is no year at all. */
export function ageFromYear(text, thisYear = new Date().getFullYear()) {
  const year = /^\s*\d{4}\s*$/.test(String(text ?? '')) ? Number(text) : NaN;
  if (!(year >= thisYear - 120 && year <= thisYear)) return null;
  return thisYear - year - 1; // the birthday may still be to come
}
