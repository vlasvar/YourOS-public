/** Public installation preferences. Never place secrets in NEXT_PUBLIC_* values. */
export type ProfileEnvironment = Record<string, string | undefined>;

export function resolveProfile(env: ProfileEnvironment) {
  const firstName = env.NEXT_PUBLIC_YOUROS_FIRST_NAME?.trim() || 'Owner';
  const appName = env.NEXT_PUBLIC_YOUROS_APP_NAME?.trim() || (firstName === 'Owner' ? 'YourOS' : `${firstName}OS`);
  const ownerKey = env.NEXT_PUBLIC_YOUROS_OWNER_KEY?.trim() || firstName;
  const timeZone = env.NEXT_PUBLIC_YOUROS_TIME_ZONE?.trim() || 'UTC';
  const currency = env.NEXT_PUBLIC_YOUROS_CURRENCY?.trim().toUpperCase() || 'EUR';
  const locale = env.NEXT_PUBLIC_YOUROS_LOCALE?.trim() || 'en-GB';
  const numberLocale = env.NEXT_PUBLIC_YOUROS_NUMBER_LOCALE?.trim() || 'de-DE';
  new Intl.DateTimeFormat(locale, { timeZone });
  new Intl.NumberFormat(numberLocale, { style: 'currency', currency });
  return { firstName, appName, ownerKey, timeZone, currency, locale, numberLocale };
}

// Explicit references allow Next.js to inline public preferences in browser bundles.
export const profile = resolveProfile({
  NEXT_PUBLIC_YOUROS_FIRST_NAME: process.env.NEXT_PUBLIC_YOUROS_FIRST_NAME,
  NEXT_PUBLIC_YOUROS_APP_NAME: process.env.NEXT_PUBLIC_YOUROS_APP_NAME,
  NEXT_PUBLIC_YOUROS_OWNER_KEY: process.env.NEXT_PUBLIC_YOUROS_OWNER_KEY,
  NEXT_PUBLIC_YOUROS_TIME_ZONE: process.env.NEXT_PUBLIC_YOUROS_TIME_ZONE,
  NEXT_PUBLIC_YOUROS_CURRENCY: process.env.NEXT_PUBLIC_YOUROS_CURRENCY,
  NEXT_PUBLIC_YOUROS_LOCALE: process.env.NEXT_PUBLIC_YOUROS_LOCALE,
  NEXT_PUBLIC_YOUROS_NUMBER_LOCALE: process.env.NEXT_PUBLIC_YOUROS_NUMBER_LOCALE,
});
