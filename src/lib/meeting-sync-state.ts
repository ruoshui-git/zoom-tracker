import { derived } from 'svelte/store';
import {
  effectiveConnection,
  meetingHasLiveSession,
  isMainClient,
} from '../stores/app-state';

/**
 * Derived store: true only when connected Meeting Client has an active live session.
 * This is used in Main Client to prevent destructive operations.
 *
 * Returns true only when:
 * - This is Main Client
 * - Meeting Client is connected
 * - Meeting has an active session
 *
 * In components, use: $isMeetingLiveSessionBlocking
 */
export const isMeetingLiveSessionBlocking = derived(
  [isMainClient, meetingHasLiveSession, effectiveConnection],
  ([$isMainClient, $meetingHasLiveSession, $effectiveConnection]) =>
    $isMainClient && $meetingHasLiveSession && $effectiveConnection
);
