import { describe, expect, it } from 'vitest';
import { entryFromLocation } from './entry.js';

describe('recipient entrance', () => {
  it('opens the shared scene for public invitation links and demo links', () => {
    expect(entryFromLocation('')).toBe('scene');
    expect(entryFromLocation('?demo')).toBe('scene');
    expect(entryFromLocation('?utm_source=telegram')).toBe('scene');
    expect(entryFromLocation('?entry=unknown')).toBe('scene');
  });

  it('keeps explicit legacy preview links usable', () => {
    expect(entryFromLocation('?entry=card')).toBe('card');
    expect(entryFromLocation('?entry=pile')).toBe('pile');
    expect(entryFromLocation('?entry=envelope')).toBe('envelope');
  });
});
