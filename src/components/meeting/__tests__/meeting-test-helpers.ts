import { mount, unmount } from 'svelte';
import { expect } from 'vitest';
import Meeting from '../Meeting.svelte';
import { ensureDefaultProfile } from '../../../lib/repository';
import { uiLanguage } from '../../../lib/i18n-core';
import {
  clearDatabase,
  seedRosterPeople,
} from '../../../lib/__tests__/recording-test-helpers';
import { userRole } from '../../../stores/zoom';

export type MountedMeeting = ReturnType<typeof mount>;

export async function flushUi(ms = 0) {
  await Promise.resolve();
  await Promise.resolve();
  if (ms > 0) {
    await new Promise((resolve) => setTimeout(resolve, ms));
  }
  await Promise.resolve();
  await Promise.resolve();
}

export async function waitForCondition(
  predicate: () => Promise<void> | void,
  options: { timeoutMs?: number; stepMs?: number } = {}
) {
  const timeoutMs = options.timeoutMs ?? 4000;
  const stepMs = options.stepMs ?? 25;
  const deadline = Date.now() + timeoutMs;
  let lastError: unknown;

  while (Date.now() <= deadline) {
    try {
      await predicate();
      return;
    } catch (error) {
      lastError = error;
      await flushUi(stepMs);
    }
  }

  throw lastError instanceof Error
    ? lastError
    : new Error('Timed out waiting for test condition');
}

export async function mountMeetingComponent(
  component: typeof Meeting = Meeting
) {
  const target = document.createElement('div');
  document.body.innerHTML = '';
  document.body.appendChild(target);
  const app = mount(component, { target });
  await flushUi();
  return { app, target };
}

export async function waitForMeetingReady(target: HTMLElement) {
  await waitForCondition(() => {
    expect(target.textContent).toContain('自动考勤');
  });
}

export async function resetMeetingTestState() {
  userRole.set('host');
  uiLanguage.set('zh-CN');
  localStorage.clear();
  await clearDatabase();
  await ensureDefaultProfile();
}

export async function teardownMeetingTestState(mounted: MountedMeeting | null) {
  if (mounted) {
    unmount(mounted);
  }
  userRole.set('');
  document.body.innerHTML = '';
  await flushUi(300);
  await clearDatabase();
}

export async function seedDefaultRosterMember() {
  await seedRosterPeople([
    {
      personId: 1,
      canonicalName: '已登记成员',
    },
  ]);
}
