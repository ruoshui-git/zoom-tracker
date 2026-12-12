<script lang="ts">
  import type { Snippet } from 'svelte';
  import type { RosterGroup } from '../../lib/models';
  import { pickText, uiLanguage } from '../../lib/i18n-core';
  import { compareGroupCodes, groupIdentity, groupName } from '../../lib/roster-groups';
  import { matchesSimpleWildcardPattern } from '../../lib/profile-patterns';
  import Tooltip from './Tooltip.svelte';

  let { code, groups, pattern = false, descriptionId, controls }: {
    code?: string | null;
    groups: RosterGroup[];
    pattern?: boolean;
    descriptionId?: string;
    controls?: Snippet<[string | undefined]>;
  } = $props();

  let identity = $derived(groupIdentity(code));
  let tooltip = $derived.by(() => {
    if (pattern && identity.includes('*')) {
      const matches = groups.map((group) => group.code)
        .filter((group) => matchesSimpleWildcardPattern(identity, group))
        .sort(compareGroupCodes);
      return matches.join(', ') || pickText($uiLanguage, '没有匹配的分组', 'No matching groups');
    }
    return groupName(identity, groups);
  });
</script>

<Tooltip content={tooltip} {descriptionId}>
  <span>{identity || pickText($uiLanguage, '未分组', 'Ungrouped')}</span>
  {@render controls?.(tooltip ? descriptionId : undefined)}
</Tooltip>
