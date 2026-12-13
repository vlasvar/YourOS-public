import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it, vi, afterEach } from 'vitest';
import { TAB_POLICIES } from './sheets/write-guard';
import { recordsFor } from './active-register/model';

const contract = JSON.parse(readFileSync(resolve(__dirname, '../../../templates/workbook-contract.json'), 'utf8'));
afterEach(() => { vi.unstubAllEnvs(); vi.resetModules(); });

describe('portable workbook compatibility', () => {
  it('keeps every guarded header at the correct position', () => {
    for (const [tab, policy] of Object.entries(TAB_POLICIES)) {
      expect(contract.tabs[tab].headerRow).toBe(policy.headerRow);
      for (const [column, text] of Object.entries(policy.headers)) expect(contract.tabs[tab].headers[Number(column)]).toBe(text);
    }
  });
  it('loads insurance terms into existing detail fields', () => {
    const policy = Array(35).fill('');
    Object.assign(policy, { 0:'policy-test',1:'Health cover',4:'Active',23:'verified_source',26:'TEST-001',27:'Inpatient care',28:'Pre-existing exclusions',29:'100 deductible',30:'Claims telephone',31:'Annual',32:100000,33:'https://example.com/policy',34:'2026-12-12' });
    const row = recordsFor({Insurance:[[],policy]}, 'Insurance Policies')[0];
    expect(row['Main Coverage']).toBe('Inpatient care');
    expect(row['Key Exclusions']).toBe('Pre-existing exclusions');
    expect(row['Coverage Limit']).toBe(100000);
    expect(row['Payment Frequency']).toBe('Annual');
  });
  it('filters a mixed worksheet for each separately configured owner', async () => {
    const row = (owner:string) => ['tx-'+owner, '2026-12-12','Coffee','Expense','Confirmed',2.8,'Wallet','','Dining',owner];
    for (const owner of ['Alex','Maria']) {
      vi.stubEnv('NEXT_PUBLIC_YOUROS_FIRST_NAME', owner);
      vi.resetModules();
      const { recordsFor: read } = await import('./active-register/model');
      expect(read({Transactions:[[],row('Alex'),row('Maria')]}, 'Transactions').map(r => r['Record ID'])).toEqual(['tx-'+owner]);
    }
  });
});
