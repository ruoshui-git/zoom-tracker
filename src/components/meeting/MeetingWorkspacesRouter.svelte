<script lang="ts">
  import Router from 'svelte-spa-router';
  import type { MeetingProfile, SessionMode, SessionRecord } from '../../lib/models';
  import MeetingOperationsWorkspace from './MeetingOperationsWorkspace.svelte';

  type WorkspaceEvent = {
    id: string;
    timestamp: string;
    participantLabel: string;
    label: string;
    locationLabel: string;
    role: string;
  };

  type WorkspaceSummary = {
    total: number;
    present: number;
    leftEarly: number;
    returnedAfterLongAbsence: number;
    missing: number;
    late: number;
    unmatched: number;
  };

  type MeetingWorkspacesRouterProps = {
    connectStatus: string;
    session?: SessionRecord;
    meetingProfiles: MeetingProfile[];
    hasRosterLoaded: boolean;
    isBusy?: boolean;
    summary: WorkspaceSummary;
    recentEvents: WorkspaceEvent[];
    onChangeMode: (mode: SessionMode) => Promise<void>;
    onRefreshLatestRoster: () => Promise<void>;
    onTakeManualSnapshot: () => Promise<void>;
    onEndCurrentSession: () => Promise<void>;
    onChangeProfile: (profileId: string) => Promise<void>;
  };

  let props: MeetingWorkspacesRouterProps = $props();

  const routes = {
    '/operations': MeetingOperationsWorkspace,
  };
</script>

<Router prefix={'/tracker/workspaces'} {routes} {...props} />
