import { describe, expect, it } from 'vitest';
import { resolveRegisterId } from './model';

describe('independent workbook configuration', () => {
  it('never falls back to the original owner workbook', () => {
    expect(() => resolveRegisterId({})).toThrow(/required/);
    expect(() => resolveRegisterId({ YOUROS_SHEET_ID: '  ' })).toThrow(/required/);
    expect(() => resolveRegisterId({ ALEXOS_SHEET_ID: 'legacy_personal_workbook_00000' })).toThrow(/required/);
  });
  it('uses the explicitly selected workbook in production too', () => {
    const id = 'synthetic_owner_alex_workbook_00000';
    expect(resolveRegisterId({ YOUROS_SHEET_ID: id, VERCEL_ENV: 'production' })).toBe(id);
  });
  it('rejects links and malformed identifiers', () => {
    expect(() => resolveRegisterId({ YOUROS_SHEET_ID: 'https://docs.google.com/a' })).toThrow(/valid/);
  });
});
