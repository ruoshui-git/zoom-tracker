<script lang="ts">
  let meetingOpen = true;
  let mainOpen = true;
  const windowId = crypto.randomUUID();
  const query = location.search.replace(/([?&])surface=[^&]*/g, '$1').replace(/[?&]$/, '');
  const suffix = query ? `${query}&` : '?';
</script>

<svelte:head><title>AttendFlow Companion</title></svelte:head>
<main class="companion-shell">
  <header><strong>AttendFlow Companion</strong><nav>
    <button onclick={() => mainOpen = !mainOpen}>{mainOpen ? 'Hide' : 'Show'} settings</button>
    <button onclick={() => meetingOpen = !meetingOpen}>{meetingOpen ? 'Hide' : 'Show'} meeting</button>
  </nav></header>
  <section class:one={mainOpen !== meetingOpen}>
    {#if mainOpen}<iframe title="AttendFlow settings" src={`${location.pathname}${suffix}surface=main&windowId=${windowId}`}></iframe>{/if}
    {#if meetingOpen}<iframe title="AttendFlow meeting" src={`${location.pathname}${suffix}surface=meeting&windowId=${windowId}`}></iframe>{/if}
  </section>
</main>

<style>
  .companion-shell { height: 100vh; display: flex; flex-direction: column; background: var(--haven-bg); color: var(--haven-text); }
  header { display:flex; align-items:center; justify-content:space-between; padding:8px 12px; border-bottom:1px solid var(--haven-border); }
  nav { display:flex; gap:8px; }
  button { font: inherit; padding:5px 9px; color:var(--haven-text); background:var(--haven-surface); border:1px solid var(--haven-border); border-radius:6px; cursor:pointer; }
  section { display:grid; grid-template-columns:minmax(0, 1fr) minmax(0, 1fr); gap:8px; padding:8px; flex:1; min-height:0; }
  section.one { grid-template-columns:minmax(0, 1fr); }
  iframe { width:100%; height:100%; min-height:0; border:1px solid var(--haven-border); border-radius:8px; background:var(--haven-bg); }
  @media (max-width: 760px) { section:not(.one) { grid-template-columns:minmax(0,1fr); grid-template-rows:minmax(0,1fr) minmax(0,1fr); } }
</style>
