<script lang="ts">
    import zoomSdk from '@zoom/appssdk';
    import svelteLogo from './assets/svelte.svg';
    import Counter from './lib/Counter.svelte';
    import viteLogo from '/vite.svg';

    import { getApp } from 'firebase/app';
    import {
        connectFunctionsEmulator,
        getFunctions,
        httpsCallable,
        type HttpsCallable,
    } from 'firebase/functions';
    import { onMount } from 'svelte';
    import ParticipantList from './components/ParticipantList.svelte';
    import { entranceHistory } from './stores/zoom';

    let context: string;
    let isZoom = false;

    onMount(async () => {
        try {
            const configResponse = await zoomSdk.config({
                size: { width: 480, height: 360 },
                capabilities: [
                    'getMeetingUUID',
                    'getMeetingParticipants',
                    'onParticipantChange',
                ],
            });

            isZoom = true;

            context = configResponse.runningContext;
            console.debug('Zoom JS SDK Configuration', configResponse);

            zoomSdk.onParticipantChange(e => $entranceHistory = [...$entranceHistory, e]);

        } catch (e) {
            console.error(e);
        }
    });

    $: isMainClient = context === 'inMainClient';
    $: console.log(`Context: ${context}`);

    const functions = getFunctions(getApp());
    const install: HttpsCallable<void, string> = httpsCallable(
        functions,
        'install'
    );

    if (process.env.NODE_ENV !== 'production')
        connectFunctionsEmulator(functions, 'localhost', 5001);

    const onClick = async () => {
        try {
            const { data } = await install();
            const installURL = new URL(data);

            window.location.assign(installURL.href);
        } catch (e) {
            console.error(e);
        }
    };

    // import TodoList from '../components/Todo/List.vue';
    // import { computed } from 'vue';
</script>

<main>
    <h1>Zoom 房间考勤软件</h1>

    {#if isMainClient}
        <p>目前只能在Zoom房间中使用此软件。</p>
    {:else if isZoom}
        <p><strong>You are in a Zoom meeting!</strong></p>
        <ParticipantList />
    {:else}
        <button class="install" on:click={onClick}>安装 Tracker 考勤软件</button>
    {/if}
</main>

<style>
    .logo {
        height: 6em;
        padding: 1.5em;
        will-change: filter;
        transition: filter 300ms;
    }
    .logo:hover {
        filter: drop-shadow(0 0 2em #646cffaa);
    }
    .logo.svelte:hover {
        filter: drop-shadow(0 0 2em #ff3e00aa);
    }
</style>
