<script lang="ts">
  import SurfaceLoader from '../common/SurfaceLoader.svelte';
</script>

<SurfaceLoader
  params={{
    badgeZh: '会议端',
    badgeEn: 'Meeting Panel',
    titleZh: '正在检查当前权限',
    titleEn: 'Checking current privileges',
    descriptionZh: '正在确认您当前是否具备主持人或联合主持人权限。',
    descriptionEn: 'Confirming whether you currently have host or co-host privileges.',
    tone: 'meeting',
    compact: true,
    showAppName: false,
  }}
/>
