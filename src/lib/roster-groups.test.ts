import Dexie from 'dexie';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { db, MySubClassedDexie } from '../database/db';
import * as fileTransfer from './file-transfer';
import { previewGroupImport } from './group-import';
import { setExportLanguage, setUiLanguage } from './i18n-core';
import { FACTORY_DEFAULT_PROFILE, type MeetingProfile, type RosterPerson } from './models';
import { getGroupSortOrderIndex, matchesSimpleWildcardPattern, parseDelimitedEntries, profileIncludesGroup } from './profile-patterns';
import {
  applyConfigSnapshot, bulkEditMeetingProfiles, bulkEditRosterPeople, commitConfigImportText, commitRosterGroupsCsv,
  deleteRosterGroup, exportAllAppData, exportRosterCsv, exportSelectedRosterCsv,
  getConfigSnapshot, getConfigVersion, importAllAppData,
  populateExampleConfig, previewAppDataRestore, previewConfigImportText,
  previewRosterGroupChange, previewRosterGroupsCsv, readMeetingProfileDraft, readRosterDraft, saveMeetingProfileEntry,
  saveRosterGroup, saveRosterPersonEntry,
} from './repository';
import {
  ensureRosterGroups, groupCodeError, groupMatchesSearch, groupName, groupNameError,
  profileGroupPatternError,
} from './roster-groups';

const timestamp = '2026-01-01T00:00:00.000Z';

function person(personId: number, group: string): RosterPerson {
  return {
    personId, canonicalName: `Person ${personId}`, pinyin: '', group, active: true,
    createdAt: timestamp, updatedAt: timestamp,
  };
}

function profile(includedSubgroups: string[], groupSortOrder: string[] = []): MeetingProfile {
  return {
    ...FACTORY_DEFAULT_PROFILE, id: 'test-profile', name: 'Test profile',
    includedSubgroups, groupSortOrder, isDefault: false,
  };
}

async function savePerson(group: string) {
  await saveRosterPersonEntry({ canonicalName: 'Sample person', active: true, group });
  return db.rosterPeople.toCollection().first();
}

describe('roster group rules', () => {
  it('validates Unicode code and name lengths, reserved codes, delimiters and controls', () => {
    const groups = [{ code: 'West', name: '' }];
    expect(groupCodeError(`  ${'😀'.repeat(32)}  `, groups)).toBeUndefined();
    expect(groupCodeError('教学-A', groups)).toBeUndefined();
    expect(groupCodeError(' west ', groups, 'West')).toBeUndefined();
    for (const code of ['', '😀'.repeat(33), 'wEST', '__ungrouped__', '未分组', 'Ungrouped',
      'x*', 'a,b', 'a，b', 'a、b', 'a;b', 'a；b', 'a\nb', '\tWest', 'a\u0000', 'a\ud800']) {
      expect(groupCodeError(code, groups), code).toBeDefined();
    }
    expect(groupNameError('')).toBeUndefined();
    expect(groupNameError('名'.repeat(80))).toBeUndefined();
    for (const name of ['名'.repeat(81), 'line\n', 'control\u0085']) {
      expect(groupNameError(name)).toBeDefined();
    }
  });

  it('uses one case-sensitive wildcard grammar and splits pasted tokens on ASCII commas and newlines', () => {
    expect(parseDelimitedEntries('A，B;C、D；E,F\n G')).toEqual(['A，B;C、D；E', 'F', 'G']);
    expect(profileGroupPatternError('A**[x]?{y}', [])).toBeUndefined();
    expect(profileGroupPatternError('A*,B', [])).toBeDefined();
    expect(profileGroupPatternError('A，B', [])).toBeDefined();
    expect(profileGroupPatternError(' A，B ', [], [' A，B '])).toBeUndefined();
    expect(matchesSimpleWildcardPattern('A**[x]?{y}', 'A[x]?{y}[x]?{y}')).toBe(true);
    expect(matchesSimpleWildcardPattern('A**[x]?{y}', 'a[x]?{y}')).toBe(false);
    expect(profileIncludesGroup(['__UNGROUPED__'], '')).toBe(true);
    expect(getGroupSortOrderIndex(['__UNGROUPED__'], '  ')).toBe(0);
  });

  it('matches by case-insensitive code or name using exact trimmed identity for names', () => {
    const groups = [{ code: 'A', name: 'North Team' }, { code: 'a', name: 'South Team' }];
    expect(groupName(' A ', groups)).toBe('North Team');
    expect(groupName('a', groups)).toBe('South Team');
    expect(groupMatchesSearch('A', 'north TEAM', groups)).toBe(true);
    expect(groupMatchesSearch('A', 'south', groups)).toBe(false);
    expect(groupMatchesSearch('HIST-1', 'hist', groups)).toBe(true);
    expect(groupMatchesSearch('HIST-1', 'north', groups)).toBe(false);
    expect(groupMatchesSearch('__UNGROUPED__', '未分组', groups)).toBe(true);
  });

  it('previews exact case matches, ambiguous and repeated targets, and invalid delete flags', () => {
    const groups = [{ code: 'AB', name: 'Upper' }, { code: 'ab', name: 'Lower' }, { code: 'C', name: 'Current' }];
    const result = previewGroupImport(
      'code,name,delete\nAb,Ambiguous,\nAB,"New，name",false\nAB,Duplicate,\nc,,\nD,Name,maybe\nE,Name,yes',
      groups, [], []
    );
    expect(result.changes.map((row) => row.action)).toEqual(['reject', 'update', 'reject', 'update', 'reject', 'reject']);
    expect(result.changes[1].after).toEqual({ code: 'AB', name: 'New，name' });
    expect(result.changes[3].after).toEqual({ code: 'C', name: 'Current' });
    expect(result.changes[0].notes[0]).toMatch(/multiple existing/);
    expect(result.changes[2].notes[0]).toMatch(/more than once/);
    expect(result.changes[4].notes[0]).toMatch(/delete flag/);
  });

  it('keeps the Groups CSV path comma-delimited even with a fullwidth header', () => {
    const result = previewGroupImport('code，name\nA，North', [], [], []);
    expect(result.changes).toMatchObject([{ action: 'reject', code: '' }]);
  });
});

describe('Dexie roster groups', () => {
  beforeEach(async () => {
    setUiLanguage('en');
    await db.transaction('rw', db.tables, () => Promise.all(db.tables.map((table) => table.clear())));
  });

  it.each(['main', 'companion-meeting'])('upgrades the %s schema and preserves legacy roster values', async (surface) => {
    const name = `roster-group-migration-${surface}`;
    const older = new Dexie(name);
    older.version(1).stores({
      rosterPeople: '&personId, canonicalName, pinyin, group, active',
      meetingProfiles: '&id, name, active',
      appMeta: '&key',
    });
    const roster = [' A ', 'a', 'a,b', 'x*', '__UNGROUPED__', '', '  '].map((group, index) => person(index + 1, group));
    await older.table('rosterPeople').bulkPut(roster);
    await older.table('meetingProfiles').put(profile([' OnlyProfile ', 'pattern*'], ['OnlySort', '__UNGROUPED__']));
    await older.table('appMeta').put({ key: 'configVersion', value: 6, updatedAt: timestamp });
    older.close();
    const isMeeting = surface === 'companion-meeting';
    const upgraded = new MySubClassedDexie(name, isMeeting);
    const upgradedVersion = isMeeting ? 6 : 7;
    try {
      await upgraded.open();
      const groups = await upgraded.rosterGroups.toArray();
      expect(groups.map((group) => group.code)).toEqual(['A', 'OnlyProfile', 'OnlySort', 'a', 'a,b', 'x*']);
      expect(await upgraded.rosterPeople.toArray()).toEqual(roster);
      expect(await upgraded.appMeta.get('configVersion')).toMatchObject({ value: upgradedVersion });
      for (const code of ['A', 'a', 'a,b', 'x*']) expect(groupCodeError(code, groups, code)).toBeDefined();
      await upgraded.rosterGroups.update('A', { name: 'Keep this' });
      expect(await upgraded.transaction('rw', [upgraded.rosterGroups, upgraded.rosterPeople, upgraded.meetingProfiles],
        () => ensureRosterGroups(upgraded))).toBe(0);
      expect(await upgraded.rosterGroups.get('A')).toEqual({ code: 'A', name: 'Keep this' });
      await upgraded.rosterPeople.add(person(20, 'Derive-on-open'));
      upgraded.close();
      await upgraded.open();
      expect(await upgraded.rosterGroups.get('Derive-on-open')).toEqual({ code: 'Derive-on-open', name: '' });
      expect(await upgraded.appMeta.get('configVersion')).toMatchObject({ value: isMeeting ? 6 : 8 });
    } finally {
      await upgraded.delete();
    }
  });

  it('ensures groups on profile and roster saves and rejects invalid inputs without changing the version', async () => {
    await savePerson(' A ');
    await saveMeetingProfileEntry(profile([' A ', 'Profile-only', 'A**'], ['Sort-only']));
    expect((await getConfigSnapshot()).rosterGroups).toEqual([
      { code: 'A', name: '' }, { code: 'Profile-only', name: '' }, { code: 'Sort-only', name: '' },
    ]);
    const version = await getConfigVersion();
    await expect(saveRosterPersonEntry({ canonicalName: 'Other', group: 'a', active: true })).rejects.toThrow(/already exists/);
    await expect(saveMeetingProfileEntry(profile(['bad,name']))).rejects.toThrow(/separators/);
    expect(await getConfigVersion()).toBe(version);
    await bulkEditRosterPeople({ personIds: [1], group: '', active: false });
    expect(await db.rosterPeople.get(1)).toMatchObject({ group: '', active: false });
  });

  it('previews wildcard impact and renames trimmed identities while preserving ended rows', async () => {
    await db.rosterPeople.bulkAdd([person(1, ' A '), person(2, ' B ')]);
    await db.rosterGroups.bulkAdd([{ code: 'A', name: 'Old name' }, { code: 'B', name: '' }]);
    await db.meetingProfiles.add(profile(['A ', 'A*', 'B'], [' A', '*']));
    const ended = { id: 1, isActive: false, selectedIncludedSubgroups: ['A'], derivedRows: [{ group: 'A' }] };
    await db.sessions.add(ended as never);
    const impact = await previewRosterGroupChange('A', 'C');
    expect(impact.members.map((member) => member.personId)).toEqual([1]);
    expect(impact.lostWildcards.map((item) => item.pattern)).toEqual(['A*']);
    await expect(saveRosterGroup({ from: 'A', code: 'b', name: '' })).rejects.toThrow(/already exists/);
    await saveRosterGroup({ from: 'A', code: 'C', name: 'New name', expectedVersion: impact.configVersion });
    expect(await getConfigVersion()).toBe(impact.configVersion + 1);
    expect(await db.rosterGroups.get('A')).toBeUndefined();
    expect(await db.rosterGroups.get('C')).toEqual({ code: 'C', name: 'New name' });
    expect(await db.rosterPeople.get(1)).toMatchObject({ group: 'C' });
    expect(await db.rosterPeople.get(2)).toMatchObject({ group: ' B ' });
    expect(await db.meetingProfiles.get('test-profile')).toMatchObject({
      includedSubgroups: ['C', 'A*', 'B'], groupSortOrder: ['C', '*'],
    });
    expect(await db.sessions.get(1)).toEqual(ended);
    await expect(deleteRosterGroup('C', impact.configVersion)).rejects.toThrow(/changed/);
    await saveRosterGroup({ from: 'C', code: 'c', name: 'Case change' });
    expect(await db.rosterGroups.get('c')).toMatchObject({ name: 'Case change' });
  });

  it('blocks a scope-widening delete and allows a delete with wildcard and sort order cascades', async () => {
    await savePerson('A');
    await db.meetingProfiles.put(profile(['A', ' A '], ['A', 'A*']));
    const version = await getConfigVersion();
    await expect(deleteRosterGroup('A')).rejects.toThrow(/Test profile.*Change them first/);
    expect(await getConfigVersion()).toBe(version);
    expect(await db.rosterPeople.get(1)).toMatchObject({ group: 'A' });
    expect(await db.rosterGroups.get('A')).toBeDefined();
    await db.meetingProfiles.put(profile([' A ', 'A*'], ['A', 'A*']));
    await deleteRosterGroup('A');
    expect(await db.rosterPeople.get(1)).toMatchObject({ group: '' });
    expect(await db.rosterGroups.get('A')).toBeUndefined();
    expect(await db.meetingProfiles.get('test-profile')).toMatchObject({
      includedSubgroups: ['A*'], groupSortOrder: ['A*'],
    });
  });

  it.each(['rename', 'delete'])('keeps a group %s when older roster and profile drafts are saved', async (operation) => {
    await savePerson('A');
    await saveMeetingProfileEntry(profile(['A', 'Other'], ['A']));
    const rosterDraft = await readRosterDraft(1);
    const profileDraft = await readMeetingProfileDraft('test-profile');
    const bulkDraftVersion = await getConfigVersion();
    if (operation === 'rename') {
      await saveRosterGroup({ from: 'A', code: 'New', name: '' });
    } else {
      await deleteRosterGroup('A');
    }
    const changedVersion = await getConfigVersion();

    await expect(saveRosterPersonEntry({
      ...rosterDraft.person!, active: false, expectedVersion: rosterDraft.version,
    })).rejects.toThrow(/Configuration changed/);
    await expect(bulkEditRosterPeople({
      personIds: [1], group: 'A', active: false, expectedVersion: bulkDraftVersion,
    })).rejects.toThrow(/Configuration changed/);
    await expect(saveMeetingProfileEntry({
      ...profileDraft.profile!, active: false, expectedVersion: profileDraft.version,
    })).rejects.toThrow(/Configuration changed/);
    expect(await getConfigVersion()).toBe(changedVersion);
    expect(await db.rosterGroups.get('A')).toBeUndefined();
    expect(await db.rosterPeople.get(1)).toMatchObject({ group: operation === 'rename' ? 'New' : '', active: true });

    await expect(bulkEditMeetingProfiles(['test-profile'], { active: false })).resolves.toBe(1);
    expect(await db.meetingProfiles.get('test-profile')).toMatchObject({
      includedSubgroups: operation === 'rename' ? ['New', 'Other'] : ['Other'],
      groupSortOrder: operation === 'rename' ? ['New'] : [],
      active: false,
    });
  });

  it('allows a current roster draft to create and select a group using its committed version', async () => {
    await savePerson('A');
    const draft = await readRosterDraft(1);
    const version = await saveRosterGroup({ code: 'B', name: '', expectedVersion: draft.version });
    await saveRosterPersonEntry({ ...draft.person!, group: 'B', expectedVersion: version });
    expect(await db.rosterPeople.get(1)).toMatchObject({ group: 'B' });

    await saveRosterGroup({ from: 'B', code: 'C', name: '' });
    await expect(saveRosterGroup({ code: 'B', name: '', expectedVersion: version })).rejects.toThrow(/Configuration changed/);
    expect(await db.rosterGroups.get('B')).toBeUndefined();
  });

  it('previews cascading Groups CSV deletions in order and rejects stale commits', async () => {
    await db.rosterGroups.bulkAdd([{ code: 'A', name: '' }, { code: 'B', name: '' }]);
    await db.meetingProfiles.add(profile(['A', 'B'], ['A']));
    const text = '分组代码,分组名称,删除\nA,,是\nB,,yes\nC,"海，山",no';
    const preview = await previewRosterGroupsCsv(text);
    expect(preview.changes.map((change) => change.action)).toEqual(['delete', 'reject', 'add']);
    expect(preview.changes[1].notes[0]).toContain('Test profile');
    await expect(commitRosterGroupsCsv(text, preview.configVersion)).resolves.toBe(2);
    await expect(commitRosterGroupsCsv(text, preview.configVersion)).rejects.toThrow(/changed/);
    expect(await db.rosterGroups.toArray()).toEqual([{ code: 'B', name: '' }, { code: 'C', name: '海，山' }]);
    expect(await db.meetingProfiles.get('test-profile')).toMatchObject({ includedSubgroups: ['B'], groupSortOrder: [] });
  });

  it('keeps blank roster CSV cells, clears explicit tokens and accepts quoted legacy cells', async () => {
    await db.rosterGroups.bulkAdd([{ code: 'A', name: '' }, { code: 'a，b', name: '' }]);
    await db.rosterPeople.bulkAdd([1, 2, 3, 4, 5, 6].map((id) => person(id, 'A')));
    const preview = await previewConfigImportText({
      kind: 'roster',
      rawText: 'id,group,active\n1,,false\n2,__UNGROUPED__,\n3,未分组,\n4,Ungrouped,\n5,"a，b",\n6,"new，bad",',
    });
    expect(preview.summary.rejectCount).toBe(1);
    await commitConfigImportText({ kind: 'roster', commitPlan: preview.commitPlan });
    expect((await db.rosterPeople.toArray()).map((row) => row.group)).toEqual(['A', '', '', '', 'a，b', 'A']);
    expect(await db.rosterPeople.get(1)).toMatchObject({ active: false });
  });

  it('prefers an exact legacy group code over a roster CSV clear token', async () => {
    await db.rosterGroups.bulkAdd([{ code: 'A', name: '' }, { code: '__ungrouped__', name: 'Legacy' }]);
    await db.rosterPeople.bulkAdd([person(1, 'A'), person(2, 'A')]);
    const preview = await previewConfigImportText({
      kind: 'roster', rawText: 'id,group\n1, __ungrouped__ \n2,__UNGROUPED__',
    });
    await commitConfigImportText({ kind: 'roster', commitPlan: preview.commitPlan });
    expect((await db.rosterPeople.toArray()).map((row) => row.group)).toEqual(['__ungrouped__', '']);
  });

  it.each([
    { language: 'en', token: 'Ungrouped', runExport: exportRosterCsv },
    { language: 'zh-CN', token: '未分组', runExport: () => exportSelectedRosterCsv([1, 2]) },
  ] as const)('round trips the $language roster export', async ({ language, token, runExport }) => {
    const download = vi.spyOn(fileTransfer, 'downloadTextFile').mockResolvedValue({
      id: 'roster-csv', filename: 'roster.csv', downloadUrl: 'https://example.test/roster.csv',
    });
    setExportLanguage(language);
    try {
      await db.rosterGroups.bulkAdd([{ code: 'A', name: '' }, { code: 'a，b', name: 'Legacy' }]);
      await db.rosterPeople.bulkAdd([
        { ...person(1, 'a，b'), canonicalName: 'Last，First', pinyin: 'word "quote",\nnext line' },
        person(2, '__UNGROUPED__'),
      ]);
      await runExport();
      const csv = download.mock.calls[0][1];
      expect(csv).toContain(',"a，b",');
      expect(csv).toContain(`,${token},`);
      expect(csv).toContain(',"Last，First","word ""quote"",\nnext line",');

      await bulkEditRosterPeople({ personIds: [1, 2], group: 'A', active: null });
      const preview = await previewConfigImportText({ kind: 'roster', rawText: csv });
      await commitConfigImportText({ kind: 'roster', commitPlan: preview.commitPlan });
      expect((await db.rosterPeople.toArray()).map((row) => row.group)).toEqual(['a，b', '']);
    } finally {
      download.mockRestore();
      setExportLanguage('zh-CN');
    }
  });

  it.each([
    { language: 'en', code: 'Ungrouped', runExport: exportRosterCsv },
    { language: 'zh-CN', code: '未分组', runExport: () => exportSelectedRosterCsv([1, 2]) },
  ] as const)('uses the sentinel when the $language roster export token is a legacy group', async ({ language, code, runExport }) => {
    const download = vi.spyOn(fileTransfer, 'downloadTextFile').mockResolvedValue({
      id: 'roster-csv', filename: 'roster.csv', downloadUrl: 'https://example.test/roster.csv',
    });
    setExportLanguage(language);
    try {
      await db.rosterGroups.add({ code, name: 'Legacy' });
      await db.rosterPeople.bulkAdd([person(1, code), person(2, '')]);
      await runExport();
      const csv = download.mock.calls[0][1];
      expect(csv).toContain(`,${code},`);
      expect(csv).toContain(',__UNGROUPED__,');
      await db.rosterPeople.update(1, { group: '' });
      await db.rosterPeople.update(2, { group: code });
      const preview = await previewConfigImportText({ kind: 'roster', rawText: csv });
      await commitConfigImportText({ kind: 'roster', commitPlan: preview.commitPlan });
      expect((await db.rosterPeople.toArray()).map((row) => row.group)).toEqual([code, '']);
    } finally {
      download.mockRestore();
      setExportLanguage('zh-CN');
    }
  });

  it('validates imported profile tokens, retaining an existing legacy token and ensuring new exact groups', async () => {
    await db.meetingProfiles.add(profile([' x,y ']));
    await db.rosterGroups.add({ code: 'x,y', name: 'Legacy' });
    const version = await getConfigVersion();
    const preview = await previewConfigImportText({
      kind: 'profiles',
      rawText: JSON.stringify([
        profile([' x,y ', 'New', 'New**'], ['Sort']),
        { ...profile(['new']), id: 'case-collision' },
        { ...profile(['x，y']), id: 'bad-token' },
      ]),
    });
    expect(preview.changes.map((row) => row.action)).toEqual(['update', 'reject', 'reject']);
    await commitConfigImportText({ kind: 'profiles', commitPlan: preview.commitPlan });
    expect(await db.meetingProfiles.get('test-profile')).toMatchObject({ includedSubgroups: [' x,y ', 'New', 'New**'] });
    expect(await db.rosterGroups.toArray()).toEqual([
      { code: 'New', name: '' }, { code: 'Sort', name: '' }, { code: 'x,y', name: 'Legacy' },
    ]);
    expect(await getConfigVersion()).toBe(version + 1);
  });

  it('round trips named, legacy and case-colliding groups and derives older backups', async () => {
    await db.rosterGroups.bulkAdd([{ code: 'A', name: 'Named' }, { code: 'a', name: 'Lower' }, { code: 'a,b', name: 'Legacy' }]);
    await db.rosterPeople.bulkAdd([person(1, ' A '), person(2, 'a,b'), person(3, '__UNGROUPED__')]);
    await db.meetingProfiles.add(profile(['a'], ['Sort']));
    const raw = await exportAllAppData();
    const backup = JSON.parse(raw);
    expect(backup.version).toBe(3);
    const preview = await previewAppDataRestore({ rawText: raw });
    expect(preview.incomingTotals.rosterGroups).toBe(4);
    await importAllAppData(raw);
    expect(await db.rosterGroups.toArray()).toEqual([
      { code: 'A', name: 'Named' }, { code: 'Sort', name: '' }, { code: 'a', name: 'Lower' }, { code: 'a,b', name: 'Legacy' },
    ]);
    const version = await getConfigVersion();
    for (const rosterGroups of [null, [{ code: 'A', name: 1 }],
      [{ code: 'A', name: '' }, { code: 'A', name: 'Duplicate' }]]) {
      await expect(importAllAppData(JSON.stringify({ ...backup, rosterGroups }))).rejects.toThrow(/invalid or contains duplicate/);
    }
    expect(await getConfigVersion()).toBe(version);
    delete backup.rosterGroups;
    await importAllAppData(JSON.stringify(backup));
    expect(await db.rosterGroups.get('A')).toEqual({ code: 'A', name: '' });
    expect(await db.rosterGroups.get('a,b')).toEqual({ code: 'a,b', name: '' });
    expect(await db.rosterPeople.get(1)).toMatchObject({ group: ' A ' });
  });

  it('replaces groups in sync and derives legacy snapshots while accepting the Main version', async () => {
    await saveRosterGroup({ code: 'Previous', name: 'Replace me' });
    const snapshot = {
      ...await getConfigSnapshot(), configVersion: 0,
      rosterPeople: [person(1, ' Legacy,code '), person(2, '__UNGROUPED__')],
      meetingProfiles: [profile(['Exact', 'wild*'])],
      rosterGroups: [{ code: 'Exact', name: 'Exact name' }],
    };
    await applyConfigSnapshot(snapshot);
    expect(await getConfigVersion()).toBe(0);
    expect(await db.rosterGroups.toArray()).toEqual([
      { code: 'Exact', name: 'Exact name' }, { code: 'Legacy,code', name: '' },
    ]);
    const { rosterGroups, ...older } = snapshot;
    await applyConfigSnapshot(older);
    expect(await db.rosterGroups.get(rosterGroups[0].code)).toEqual({ code: 'Exact', name: '' });
    await expect(applyConfigSnapshot({ ...older, rosterGroups: [...rosterGroups, ...rosterGroups] })).rejects.toThrow();
    expect(await db.rosterPeople.count()).toBe(2);
  });

  it('updates matching example group names and aborts the whole seed on case-only collisions', async () => {
    await saveRosterGroup({ code: 'staff-adm', name: 'Case collision' });
    const version = await getConfigVersion();
    await expect(populateExampleConfig('en')).rejects.toThrow(/conflicts with existing group/);
    expect(await getConfigVersion()).toBe(version);
    expect(await db.rosterPeople.count()).toBe(0);
    expect(await db.meetingProfiles.count()).toBe(0);
    await saveRosterGroup({ from: 'staff-adm', code: 'STAFF-ADM', name: 'Old name' });
    await expect(populateExampleConfig('en')).resolves.toMatchObject({ rosterGroups: 6, rosterPeople: 12 });
    await expect(populateExampleConfig('zh-CN')).resolves.toMatchObject({ rosterGroups: 6, rosterPeople: 12 });
    expect(await db.rosterGroups.get('STAFF-ADM')).toMatchObject({ name: 'Administrative staff' });
    expect(await db.rosterGroups.get('员工-行政')).toMatchObject({ name: '行政人员（校长室、教务处、财务）' });
    expect(await db.meetingProfiles.get('example-staff-meetings')).toMatchObject({
      includedSubgroups: ['STAFF-*'], groupSortOrder: ['STAFF-ADM', 'STAFF-TCH', 'STAFF-SUP'],
    });
  });
});
