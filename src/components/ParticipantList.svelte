<script lang="ts">
    import zoomSdk, { type Participant } from '@zoom/appssdk';
    import { DateTime } from "luxon";


    let participants: Participant[] = [];
    let time: DateTime;

    const getParticipants = async () => {
        participants = (await zoomSdk.getMeetingParticipants()).participants;
        time = DateTime.now();
    };
</script>

<button on:click={getParticipants}> 获取名单 </button>

{#if time}
    <p>最后更新: {time.toLocal().toString()}</p>
{:else}
    <p>未获取名单</p>
{/if}

<ol>
    {#each participants as p}
        <li>{p.screenName}</li>
    {/each}
</ol>
