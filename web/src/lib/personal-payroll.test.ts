import { afterEach, expect, it, vi } from 'vitest';
import { paydayOfMonth, cycleFor } from './payroll-calendar';
afterEach(() => vi.unstubAllEnvs());
it('uses a user-selected monthly payday and clamps short months', () => {
  vi.stubEnv('NEXT_PUBLIC_YOUROS_PAYDAY_RULE', 'monthly');
  vi.stubEnv('NEXT_PUBLIC_YOUROS_PAYDAY_DAY', '31');
  expect(paydayOfMonth(2028,2)).toBe('2028-02-29');
  expect(cycleFor('2028-03-01')).toMatchObject({start:'2028-02-29',end:'2028-03-30'});
  vi.stubEnv('NEXT_PUBLIC_YOUROS_PAYDAY_DAY','15');
  expect(cycleFor('2026-12-12')).toMatchObject({start:'2026-11-15',end:'2026-12-14'});
  vi.stubEnv('NEXT_PUBLIC_YOUROS_PAYDAY_DAY','0');
  expect(() => paydayOfMonth(2026,12)).toThrow(/1 and 31/);
});
