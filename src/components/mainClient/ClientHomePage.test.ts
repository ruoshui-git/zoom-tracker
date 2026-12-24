import { render, screen } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { SPONSOR_LINKS } from '../../config/sponsor-links';
import { clearDatabase } from '../../lib/__tests__/recording-test-helpers';
import { setUiLanguage } from '../../lib/i18n-core';
import { zoomSdkWrapper } from '../../lib/zoom-sdk-wrapper';
import ClientHomePage from './ClientHomePage.svelte';

const original = { ...SPONSOR_LINKS };

afterEach(async () => {
  Object.assign(SPONSOR_LINKS, original);
  vi.restoreAllMocks();
  await clearDatabase();
});

describe('Home page donation links', () => {
  it('shows none while both addresses are empty', () => {
    Object.assign(SPONSOR_LINKS, { kofi: '', githubSponsors: '' });
    setUiLanguage('en');
    render(ClientHomePage);
    expect(
      screen.getByRole('button', { name: 'Open User Guide' })
    ).toBeDefined();
    expect(
      screen.queryByRole('button', { name: 'Support on Ko-fi' })
    ).toBeNull();
    expect(
      screen.queryByRole('button', { name: 'Sponsor on GitHub' })
    ).toBeNull();
  });

  it('shows only the link whose address is set and opens it outside the app', async () => {
    Object.assign(SPONSOR_LINKS, {
      kofi: 'https://ko-fi.com/example',
      githubSponsors: '',
    });
    setUiLanguage('en');
    const openUrl = vi
      .spyOn(zoomSdkWrapper, 'openUrl')
      .mockResolvedValue(undefined as never);
    render(ClientHomePage);
    await userEvent.click(
      screen.getByRole('button', { name: 'Support on Ko-fi' })
    );
    expect(openUrl).toHaveBeenCalledWith({ url: 'https://ko-fi.com/example' });
    expect(
      screen.queryByRole('button', { name: 'Sponsor on GitHub' })
    ).toBeNull();
  });
});
