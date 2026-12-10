import { runInNewContext } from 'node:vm';
import { describe, expect, it } from 'vitest';
import source from './desktop-callback-link.js?raw';

const buildCallbackLink: (search: string) => { href: string; hasError: boolean } | null =
  runInNewContext(`${source}\nbuildCallbackLink`, { URLSearchParams });
const prefix = 'org.attendflow.desktop:/oauth/callback?';

describe('buildCallbackLink', () => {
  it('keeps only recognized keys and decodes form encoding once', () => {
    expect(buildCallbackLink('?code=a%2Bb%2520&extra=1&state=%E4%B8%AD+%26&extra=2')).toEqual({
      href: `${prefix}code=a%2Bb%2520&state=%E4%B8%AD+%26`,
      hasError: false,
    });
  });

  it('keeps the error and its description', () => {
    expect(buildCallbackLink('?error=access_denied&state=xyz&error_description=User+cancelled')).toEqual({
      href: `${prefix}error=access_denied&state=xyz&error_description=User+cancelled`,
      hasError: true,
    });
  });

  it('forwards an empty counterpart when exactly one outcome is non-empty', () => {
    expect(buildCallbackLink('?code=abc&state=xyz&error=')).toEqual({
      href: `${prefix}code=abc&state=xyz&error=`,
      hasError: false,
    });
  });

  it.each([
    '',
    '?code=abc',
    '?code=abc&state=',
    '?code=&error=&state=xyz',
    '?state=xyz',
    '?code=abc&error=denied&state=xyz',
    '?code=abc&%63ode=&state=xyz',
    '?code=abc&state=xyz&state=other',
    '?error=denied&error=&state=xyz',
    '?error=denied&state=xyz&error_description=&error_description=other',
  ])('rejects an invalid query %s', (query) => {
    expect(buildCallbackLink(query)).toBeNull();
  });

  it('limits the final encoded link to 4096 bytes', () => {
    const fixed = `${prefix}code=&state=xyz`;
    const code = 'a'.repeat(4096 - fixed.length);
    expect(buildCallbackLink(`?code=${code}&state=xyz`)?.href).toHaveLength(4096);
    expect(buildCallbackLink(`?code=${code}%C3%A9&state=xyz`)).toBeNull();
  });
});
