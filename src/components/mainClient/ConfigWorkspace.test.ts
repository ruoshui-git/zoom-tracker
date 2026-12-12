import { render, screen } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { db } from '../../database/db';
import { clearDatabase } from '../../lib/__tests__/recording-test-helpers';
import { setUiLanguage } from '../../lib/i18n-core';
import { saveRosterGroup, saveRosterPersonEntry } from '../../lib/repository';
import ConfigWorkspace from './ConfigWorkspace.svelte';

afterEach(clearDatabase);

describe('Roster editor', () => {
  it('rejects a draft opened before a group rename and keeps the new code', async () => {
    const user = userEvent.setup();
    setUiLanguage('en');
    await clearDatabase();
    await saveRosterPersonEntry({ canonicalName: 'Sample person', group: 'Old', active: true });
    render(ConfigWorkspace);
    await user.click(await screen.findByText('Sample person'));
    await screen.findByRole('heading', { name: 'Edit Roster Person' });
    expect(screen.getByRole('button', { name: 'Old' })).toBeDefined();

    await saveRosterGroup({ from: 'Old', code: 'New', name: '' });
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      await user.click(screen.getByRole('button', { name: 'Save' }));
      await screen.findByText(/Configuration changed\. Reopen the editor/);
      expect(await db.rosterPeople.get(1)).toMatchObject({ group: 'New' });
      expect(await db.rosterGroups.get('Old')).toBeUndefined();
    } finally {
      log.mockRestore();
    }
  });
});
