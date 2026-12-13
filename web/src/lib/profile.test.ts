import { describe, expect, it } from 'vitest';
import { resolveProfile } from './profile';

describe('personal installation', () => {
  it('names two independent installations without inheriting the original identity', () => {
    const alex = resolveProfile({ NEXT_PUBLIC_YOUROS_FIRST_NAME: 'Alex' });
    const maria = resolveProfile({ NEXT_PUBLIC_YOUROS_FIRST_NAME: 'Maria', NEXT_PUBLIC_YOUROS_APP_NAME: 'My place', NEXT_PUBLIC_YOUROS_TIME_ZONE: 'America/New_York' });
    expect(alex.appName).toBe('AlexOS');
    expect(alex.ownerKey).toBe('Alex');
    expect(maria.appName).toBe('My place');
    expect(maria.ownerKey).toBe('Maria');
    expect(maria.timeZone).toBe('America/New_York');
    expect(resolveProfile({}).appName).toBe('YourOS');
  });
  it('rejects invalid timezone and currency preferences', () => {
    expect(() => resolveProfile({ NEXT_PUBLIC_YOUROS_TIME_ZONE: 'Moon' })).toThrow();
    expect(() => resolveProfile({ NEXT_PUBLIC_YOUROS_CURRENCY: 'NOT-A-CURRENCY' })).toThrow();
  });
});
