import { mount, tick, unmount } from 'svelte';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { db } from '../../../database/db';
import { clearDatabase, seedRosterPeople } from '../../../lib/__tests__/recording-test-helpers';
import { uiLanguage } from '../../../lib/i18n-core';
import type { AttendanceRow } from '../../../lib/models';
import { startNewSession } from '../../../lib/repository';
import AttendanceStatusSubview from '../tabs/AttendanceStatusSubview.svelte';

const participant: AttendanceRow = {
  entityId: 'casey',
  zoomName: 'Casey Smith',
  zoomNames: ['Casey Smith'],
  currentLocation: 'meeting',
  matchStatus: 'not-applicable',
  isExpected: true,
  hasBeenSeen: true,
  isCurrentlyPresent: true,
  currentStatus: 'present',
  wasLate: false,
  totalPresenceMinutes: 42,
  absenceCount: 0,
  sharedName: false,
};

describe('Live attendance column picker', () => {
  let view: ReturnType<typeof mount> | undefined;
  let target: HTMLDivElement;

  function columnsButton() {
    return [...target.querySelectorAll('button')].find((button) => button.textContent === 'Columns')!;
  }

  function columnOptions() {
    return [...target.querySelectorAll<HTMLInputElement>('input[type="checkbox"]')];
  }

  async function openPicker() {
    columnsButton().click();
    await tick();
  }

  async function toggleLocation() {
    columnOptions().find((option) => option.labels?.[0]?.textContent?.trim() === 'Location')!.click();
    await tick();
  }

  function tableHeaders() {
    return [...target.querySelectorAll('thead th')].map((header) => header.textContent?.trim());
  }

  function tableCells() {
    return [...target.querySelectorAll('tbody td')].map((cell) => cell.textContent?.trim());
  }

  async function mountStatus() {
    view = mount(AttendanceStatusSubview, { target });
    await vi.waitFor(() => expect(columnsButton()).toBeDefined());
  }

  beforeEach(async () => {
    localStorage.clear();
    uiLanguage.set('en');
    await clearDatabase();
    target = document.createElement('div');
    document.body.append(target);
  });

  afterEach(async () => {
    if (view) await unmount(view);
    view = undefined;
    target.remove();
    await clearDatabase();
  });

  it('hides and restores the Location header and cells', async () => {
    const session = await startNewSession({});
    await db.sessions.put({ ...session, mode: 'generic', derivedRows: [participant] });
    await mountStatus();
    expect(tableHeaders()).toContain('Location');
    expect(tableCells()).toContain('Meeting');

    await openPicker();
    await toggleLocation();
    expect(tableHeaders()).not.toContain('Location');
    expect(tableCells()).not.toContain('Meeting');
    expect(tableCells()).toHaveLength(tableHeaders().length);

    await toggleLocation();
    expect(tableHeaders()).toContain('Location');
    expect(tableCells()).toContain('Meeting');
    expect(tableCells()).toHaveLength(tableHeaders().length);
  });

  it('remembers hidden columns after remounting and updates the empty row span', async () => {
    await startNewSession({});
    await mountStatus();
    const initialColumnCount = tableHeaders().length;
    await openPicker();
    await toggleLocation();

    await unmount(view!);
    await mountStatus();
    expect(tableHeaders()).not.toContain('Location');
    expect(target.querySelector<HTMLTableCellElement>('tbody td')?.colSpan).toBe(initialColumnCount - 1);
    await openPicker();
    expect(columnOptions().find((option) => option.labels?.[0]?.textContent?.trim() === 'Location')?.checked).toBe(false);
  });

  it('keeps # and Name fixed and offers the Group checkbox only in roster mode', async () => {
    const session = await startNewSession({});
    await db.sessions.put({ ...session, mode: 'generic' });
    await mountStatus();
    await openPicker();
    const labels = () => columnOptions().map((option) => option.labels?.[0]?.textContent?.trim());
    expect(labels()).toEqual(['Status', 'Location', 'First Join', 'Last Entry/Exit', 'Minutes Present']);
    expect(tableHeaders().slice(0, 2)).toEqual(['#', 'Zoom Name']);

    await seedRosterPeople([{ personId: 1, canonicalName: 'Casey Smith' }]);
    await db.sessions.put({ ...session, mode: 'roster' });
    await vi.waitFor(() => expect(tableHeaders().slice(0, 2)).toEqual(['#', 'Name']));
    expect(labels()).toEqual(['Status', 'Location', 'Group', 'First Join', 'Last Entry/Exit', 'Minutes Present']);
  });

  it('closes on Escape and returns focus to the Columns button', async () => {
    await startNewSession({});
    await mountStatus();
    await openPicker();
    const firstOption = columnOptions()[0];
    firstOption.focus();
    firstOption.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    await tick();
    expect(columnsButton().getAttribute('aria-expanded')).toBe('false');
    expect(columnOptions()).toHaveLength(0);
    expect(document.activeElement).toBe(columnsButton());
  });

  it('closes when clicked outside', async () => {
    await startNewSession({});
    await mountStatus();
    await openPicker();
    target.querySelector<HTMLTableCellElement>('tbody td')!.click();
    await tick();
    expect(columnOptions()).toHaveLength(0);
  });
});
