<script lang="ts">
  import ArchitecturePlaceholder from '../common/ArchitecturePlaceholder.svelte';
  import { NEW_APP_VIEW_REGISTRY } from '../../lib/new-app/contracts';

  const view = NEW_APP_VIEW_REGISTRY.find((entry) => entry.id === 'meeting-operations');

  if (!view) {
    throw new Error('meeting-operations view registration is missing.');
  }
</script>

<ArchitecturePlaceholder
  title={view.title}
  workspaceId={view.id}
  route={view.route}
  surface={view.surface}
  summary={view.summary}
  requiredFunctions={view.requiredFunctions}
  requiredState={view.requiredState}
/>
