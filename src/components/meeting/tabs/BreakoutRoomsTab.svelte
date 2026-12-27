<script lang="ts">
  import BreakoutRoomHistory from '../../common/BreakoutRoomHistory.svelte';
  import { activeSessionQuery } from '../../../lib/repository';
  const session = activeSessionQuery;
</script>

{#if $session}
  <BreakoutRoomHistory session={$session} live />
{/if}
