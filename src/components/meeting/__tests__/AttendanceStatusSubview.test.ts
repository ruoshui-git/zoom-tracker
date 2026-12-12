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

describe('Live attendance table', () => {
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
    return [...target.querySelectorAll('thead th .cell-content')].map((label) => label.textContent?.trim());
  }

  function tableCells() {
    return [...target.querySelectorAll('tbody td')].map((cell) => cell.textContent?.trim());
  }

  function rowNames() {
    return [...target.querySelectorAll('tbody .sticky-name strong')].map((name) => name.textContent);
  }

  function sortHeader(label: string) {
    return [...target.querySelectorAll<HTMLButtonElement>('thead th button')]
      .find((button) => button.querySelector('.cell-content')?.textContent === label)!;
  }

  async function clickSortHeader(label: string) {
    sortHeader(label).click();
    await tick();
  }

  function expectActiveSort(label: string, direction: 'ascending' | 'descending') {
    const sortedHeaders = [...target.querySelectorAll('thead th[aria-sort]')];
    expect(sortedHeaders).toEqual([sortHeader(label).closest('th')]);
    expect(sortedHeaders[0].getAttribute('aria-sort')).toBe(direction);
  }

  async function mountStatus() {
    view = mount(AttendanceStatusSubview, { target });
    await vi.waitFor(() => expect(columnsButton()).toBeDefined());
  }

  async function mountGroupedRows() {
    const rows = [
      { canonicalName: 'Alice', group: 'A', totalPresenceMinutes: 20, currentStatus: 'present' },
      { canonicalName: 'Betty', group: 'A', totalPresenceMinutes: 45, currentStatus: 'late' },
      { canonicalName: 'Clara', group: 'B', totalPresenceMinutes: 70, currentStatus: 'present' },
      { canonicalName: 'Evan', group: 'B', totalPresenceMinutes: 45, currentStatus: 'present' },
      { canonicalName: 'Drew', group: 'B', totalPresenceMinutes: 45, currentStatus: 'present' },
    ] as const;
    await seedRosterPeople(rows.map((row, index) => ({ ...row, personId: index + 1 })));
    const session = await startNewSession({});
    await db.sessions.put({
      ...session,
      mode: 'roster',
      derivedRows: rows.map((row, index) => ({
        ...participant,
        ...row,
        entityId: row.canonicalName,
        personId: index + 1,
        zoomName: row.canonicalName,
        zoomNames: [row.canonicalName],
        matchStatus: 'matched',
      })),
    });
    await mountStatus();
    await vi.waitFor(() => expect(rowNames()).toEqual(['Alice', 'Betty', 'Clara', 'Drew', 'Evan']));
  }

  async function openFilters() {
    const filterBar = target.querySelector<HTMLElement>('.filter-section-bar')!;
    if (filterBar.getAttribute('aria-expanded') === 'false') {
      filterBar.click();
      await tick();
    }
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

  it('sorts Minutes Present within each roster group in both directions, with name ascending for ties', async () => {
    await mountGroupedRows();
    expectActiveSort('Name', 'ascending');
    expect(sortHeader('Minutes Present').textContent).toContain('↕');

    await clickSortHeader('Minutes Present');
    expect(rowNames()).toEqual(['Betty', 'Alice', 'Clara', 'Drew', 'Evan']);
    expectActiveSort('Minutes Present', 'descending');
    expect(sortHeader('Minutes Present').textContent).toContain('↓');

    await clickSortHeader('Minutes Present');
    expect(rowNames()).toEqual(['Alice', 'Betty', 'Drew', 'Evan', 'Clara']);
    expectActiveSort('Minutes Present', 'ascending');
    expect(sortHeader('Minutes Present').textContent).toContain('↑');
  });

  it('ranks Minutes Present across roster groups when Groups is switched off', async () => {
    await mountGroupedRows();
    await openFilters();
    const groups = [...target.querySelectorAll('.chip-header')]
      .find((header) => header.querySelector('.chip-title')?.textContent === 'Groups')!;
    const groupSwitch = groups.querySelector<HTMLButtonElement>('.active-toggle-btn')!;
    expect(groupSwitch.textContent?.trim()).toBe('On');
    groupSwitch.click();
    await tick();
    expect(groupSwitch.textContent?.trim()).toBe('Off');

    await clickSortHeader('Minutes Present');
    expect(rowNames()).toEqual(['Clara', 'Betty', 'Drew', 'Evan', 'Alice']);
  });

  it('keeps a manual group order when attendance and available groups change', async () => {
    await mountGroupedRows();
    await openFilters();
    const session = (await db.sessions.filter((row) => row.isActive).first())!;
    const groupFilter = () => [...target.querySelectorAll('.chip-filter')]
      .find((filter) => filter.querySelector('.chip-title')?.textContent === 'Groups')!;
    const groupHeader = groupFilter().querySelector<HTMLElement>('.chip-header')!;
    if (groupHeader.getAttribute('aria-expanded') === 'false') {
      groupHeader.click();
      await tick();
    }
    const groupChips = () => [...groupFilter().querySelectorAll('.chip-label')]
      .map((chip) => chip.textContent);

    await db.meetingProfiles.update(session.selectedProfileId!, { groupSortOrder: ['D*', 'C*', 'B', 'A'] });
    await vi.waitFor(() => expect(groupChips()).toEqual(['B', 'A']));
    const reverse = [...groupFilter().querySelectorAll<HTMLButtonElement>('.chip-header button')]
      .find((button) => button.textContent?.trim() === '⇄')!;
    reverse.click();
    await tick();
    expect(groupChips()).toEqual(['A', 'B']);

    await db.sessions.update(session.id!, {
      derivedRows: session.derivedRows.map((row) =>
        row.canonicalName === 'Alice' ? { ...row, canonicalName: 'Alicia' } : row
      ),
    });
    await vi.waitFor(() => expect(rowNames()).toContain('Alicia'));
    expect(rowNames()).toEqual(['Alicia', 'Betty', 'Clara', 'Drew', 'Evan']);

    await db.rosterGroups.bulkAdd([{ code: 'C', name: '' }, { code: 'D', name: '' }]);
    await vi.waitFor(() => expect(groupChips()).toEqual(['A', 'B', 'D', 'C']));
    expect(rowNames()).toEqual(['Alicia', 'Betty', 'Clara', 'Drew', 'Evan']);

    await db.rosterGroups.delete('D');
    await vi.waitFor(() => expect(groupChips()).toEqual(['A', 'B', 'C']));
    expect(rowNames()).toEqual(['Alicia', 'Betty', 'Clara', 'Drew', 'Evan']);

    await db.meetingProfiles.update(session.selectedProfileId!, { groupSortOrder: ['C*', 'B', 'A'] });
    await vi.waitFor(() => expect(groupChips()).toEqual(['C', 'B', 'A']));
    expect(rowNames()).toEqual(['Clara', 'Drew', 'Evan', 'Alicia', 'Betty']);
  });

  it('keeps rows with missing times last in both directions for First Join and Last Entry/Exit', async () => {
    const session = await startNewSession({});
    const times = [
      { zoomName: 'Alice' },
      { zoomName: 'Marty', firstJoinAt: '2026-03-31T19:42:00Z', lastSeenAt: '2026-03-31T19:44:00Z' },
      { zoomName: 'Zoe', firstJoinAt: '2026-03-31T19:41:00Z', lastSeenAt: '2026-03-31T19:45:00Z' },
    ];
    await db.sessions.put({
      ...session,
      mode: 'generic',
      derivedRows: times.map((row) => ({
        ...participant,
        ...row,
        entityId: row.zoomName,
        zoomNames: [row.zoomName],
      })),
    });
    await mountStatus();

    await clickSortHeader('First Join');
    expect(rowNames()).toEqual(['Zoe', 'Marty', 'Alice']);
    expectActiveSort('First Join', 'ascending');
    await clickSortHeader('First Join');
    expect(rowNames()).toEqual(['Marty', 'Zoe', 'Alice']);
    expectActiveSort('First Join', 'descending');

    await clickSortHeader('Last Entry/Exit');
    expect(rowNames()).toEqual(['Marty', 'Zoe', 'Alice']);
    expectActiveSort('Last Entry/Exit', 'ascending');
    await clickSortHeader('Last Entry/Exit');
    expect(rowNames()).toEqual(['Zoe', 'Marty', 'Alice']);
    expectActiveSort('Last Entry/Exit', 'descending');
  });

  it('reflects and reverses the active sort in the direction button and resets to Name A→Z', async () => {
    await mountGroupedRows();
    await openFilters();
    const direction = target.querySelector<HTMLButtonElement>('.sort-dir-btn')!;
    expect(direction.textContent?.trim()).toBe('A→Z');
    direction.click();
    await tick();
    expect(direction.textContent?.trim()).toBe('Z→A');
    expectActiveSort('Name', 'descending');

    await clickSortHeader('Minutes Present');
    expect(direction.textContent?.trim()).toBe('Minutes Present ↓');
    direction.click();
    await tick();
    expect(direction.textContent?.trim()).toBe('Minutes Present ↑');
    expectActiveSort('Minutes Present', 'ascending');
    expect(rowNames()).toEqual(['Alice', 'Betty', 'Drew', 'Evan', 'Clara']);

    target.querySelector<HTMLButtonElement>('button[aria-label="Reset All"]')!.click();
    await tick();
    expect(direction.textContent?.trim()).toBe('A→Z');
    expectActiveSort('Name', 'ascending');
    expect(rowNames()).toEqual(['Alice', 'Betty', 'Clara', 'Drew', 'Evan']);
  });
});
