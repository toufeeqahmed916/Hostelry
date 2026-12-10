import { describe, expect, it } from 'vitest';
import { isSlug, slugFromLocation } from './branding';

describe('slugFromLocation', () => {
  it('reads a subdomain of the main domain', () => {
    expect(slugFromLocation('alhamd.hostelry.pk', '/', 'hostelry.pk')).toBe('alhamd');
    expect(slugFromLocation('AlHamd.Hostelry.pk', '/login', 'hostelry.pk')).toBe('alhamd');
  });
  it('ignores www, the bare domain and deeper subdomains', () => {
    expect(slugFromLocation('www.hostelry.pk', '/', 'hostelry.pk')).toBeNull();
    expect(slugFromLocation('hostelry.pk', '/', 'hostelry.pk')).toBeNull();
    expect(slugFromLocation('a.b.hostelry.pk', '/', 'hostelry.pk')).toBeNull();
  });
  it('reads /h/slug on any host (Netlify, Vercel, localhost)', () => {
    expect(slugFromLocation('hostelry.vercel.app', '/h/al-hamd', undefined)).toBe('al-hamd');
    expect(slugFromLocation('localhost', '/h/Noor/', undefined)).toBe('noor');
  });
  it('refuses bad links', () => {
    expect(slugFromLocation('localhost', '/h/-bad', undefined)).toBeNull();
    expect(slugFromLocation('localhost', '/h/a b', undefined)).toBeNull();
    expect(slugFromLocation('localhost', '/students', undefined)).toBeNull();
    expect(isSlug('admin')).toBe(false);
  });
});
