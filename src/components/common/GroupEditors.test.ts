import { render, screen, waitFor, within } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { tick } from 'svelte';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { setUiLanguage } from '../../lib/i18n-core';
import GroupPatternEditor from './GroupPatternEditor.svelte';
import GroupPicker from './GroupPicker.svelte';

const groups = [{ code: 'A', name: 'North Team' }, { code: 'B', name: 'South Team' }];

beforeEach(() => setUiLanguage('en'));

describe('Group picker', () => {
  it('creates the submitted code inline and returns focus to the trigger', async () => {
    const user = userEvent.setup();
    const onCreate = vi.fn(async (_code: string) => {});
    const onSelect = vi.fn();
    render(GroupPicker, { groups, label: 'Group code', onCreate, onSelect });
    const trigger = screen.getByRole('button', { name: 'Ungrouped' });
    await user.click(trigger);
    const search = screen.getByRole('combobox', { name: 'Search groups' });
    await user.type(search, 'New-Code');
    await user.click(screen.getByRole('option', { name: 'Create group “New-Code”' }));

    expect(onCreate).toHaveBeenCalledExactlyOnceWith('New-Code');
    expect(onSelect).toHaveBeenCalledExactlyOnceWith('New-Code');
    expect(screen.queryByRole('combobox')).toBeNull();
    expect(document.activeElement).toBe(trigger);
  });

  it('searches group names and uses arrow keys to select the highlighted option', async () => {
    const user = userEvent.setup();
    const onSelect = vi.fn();
    render(GroupPicker, { groups, label: 'Group code', onSelect });
    await user.click(screen.getByRole('button', { name: 'Ungrouped' }));
    const search = screen.getByRole('combobox');
    await user.type(search, 'tEaM');
    expect(screen.getAllByRole('option').map((option) => option.textContent?.trim()))
      .toEqual(['A — North Team', 'B — South Team']);

    await user.keyboard('{ArrowDown}{ArrowUp}{ArrowDown}');
    const selected = screen.getByRole('option', { name: 'B — South Team', selected: true });
    expect(search.getAttribute('aria-activedescendant')).toBe(selected.id);
    expect(document.activeElement).toBe(search);
    await user.keyboard('{Enter}');
    expect(onSelect).toHaveBeenCalledExactlyOnceWith('B');
  });

  it.each(['close', 'change search'])('ignores a pending create after operators %s the picker', async (change) => {
    const user = userEvent.setup();
    const pending = Promise.withResolvers<void>();
    const onCreate = vi.fn(() => pending.promise);
    const onSelect = vi.fn();
    const { container } = render(GroupPicker, { groups, label: 'Group code', onCreate, onSelect });
    await user.click(screen.getByRole('button', { name: 'Ungrouped' }));
    const search = screen.getByRole('combobox') as HTMLInputElement;
    await user.type(search, 'New-Code{Enter}');
    expect(onCreate).toHaveBeenCalledExactlyOnceWith('New-Code');

    const outside = document.createElement('button');
    container.append(outside);
    if (change === 'close') {
      await user.keyboard('{Escape}');
      outside.focus();
    } else {
      await user.clear(search);
      await user.type(search, 'south');
    }
    pending.resolve();
    await pending.promise;
    await tick();

    expect(onSelect).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(change === 'close' ? outside : search);
    if (change === 'change search') {
      expect(search.value).toBe('south');
      expect(screen.getByRole('option', { name: 'B — South Team' })).toBeDefined();
    }
  });
});

describe('Group pattern editor', () => {
  it('adds, removes and reorders chips by keyboard while keeping focus on the moved chip', async () => {
    const user = userEvent.setup();
    render(GroupPatternEditor, { groups, value: ['A', 'B'], label: 'Rules', placeholder: '', sortable: true });
    await user.click(screen.getByRole('button', { name: 'Add group rule' }));
    await user.type(screen.getByRole('combobox'), 'North-*{Enter}');
    expect(screen.getAllByRole('listitem')).toHaveLength(3);
    await user.click(screen.getByRole('button', { name: 'Remove North-*' }));
    expect(screen.queryByRole('button', { name: 'Remove North-*' })).toBeNull();

    const first = screen.getAllByRole('listitem')[0];
    const moveDown = within(first).getByRole('button', { name: 'Move A down' });
    moveDown.focus();
    await user.keyboard('{Enter}');
    expect(screen.getAllByRole('listitem')[1]).toBe(first);
    const moveUp = within(first).getByRole('button', { name: 'Move A up' });
    expect(document.activeElement).toBe(moveUp);
    await user.keyboard('{Enter}');
    expect(screen.getAllByRole('listitem')[0]).toBe(first);
    expect(document.activeElement).toBe(moveDown);
  });

  it('keeps duplicate legacy chips distinct and shows rule tooltips on their controls', async () => {
    const user = userEvent.setup();
    render(GroupPatternEditor, { groups, value: ['A*', 'A*', 'B'], label: 'Rules', placeholder: '', sortable: true });
    const [first, second, third] = screen.getAllByRole('listitem');
    const move = within(second).getByRole('button', { name: 'Move A* down' });
    const remove = within(second).getByRole('button', { name: 'Remove A*' });
    const descriptionId = move.getAttribute('aria-describedby');
    expect(descriptionId).toBeTruthy();
    expect(remove.getAttribute('aria-describedby')).toBe(descriptionId);
    expect(within(first).getByRole('button', { name: 'Remove A*' }).getAttribute('aria-describedby'))
      .not.toBe(descriptionId);

    move.focus();
    await waitFor(() => expect(screen.getByRole('tooltip').id).toBe(descriptionId));
    expect(screen.getByRole('tooltip').textContent).toBe('A');
    await user.keyboard('{Enter}');
    expect(screen.getAllByRole('listitem')).toEqual([first, third, second]);
    remove.focus();
    await waitFor(() => expect(screen.getByRole('tooltip').id).toBe(descriptionId));
    expect(document.activeElement).toBe(remove);
  });
});
