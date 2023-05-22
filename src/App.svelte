<script lang="ts">
    import zoomSdk from '@zoom/appssdk';

    import Router, { push, replace } from 'svelte-spa-router';

    import { onMount } from 'svelte';
    import ParticipantList from './components/tracker/ParticipantList.svelte';
    import { entranceEvents, userRole } from './stores/zoom';
    import TrackerRouter from './components/tracker/TrackerRouter.svelte';
    import Home from './components/Home.svelte';
    import Client from './components/Client.svelte';
    import { get } from 'svelte/store';

    let context: string;
    let isZoom = false;
    let isMainClient: boolean;

    onMount(async () => {
        try {
            const configResponse = await zoomSdk.config({
                size: { width: 480, height: 360 },
                capabilities: [
                    'getMeetingUUID',
                    'getMeetingParticipants',
                    'onParticipantChange',
                    'getUserContext',
                ],
            });

            isZoom = true;

            context = configResponse.runningContext;
            console.debug('Zoom JS SDK Configuration', configResponse);

            isMainClient = context === 'inMainClient';

            zoomSdk.onParticipantChange(
                (e) => ($entranceEvents = [...$entranceEvents, e])
            );


            if (isMainClient) {
                push('/client');
            } else if (isZoom) {
                push('/tracker');
            }

            const userContextRes = await zoomSdk.getUserContext();
            userRole.set(userContextRes.role);
            console.log(get(userRole));
        } catch (e) {
            console.error(e);
        }
    });

    $: console.log(`Context: ${context}`);

    const routes = {
        '/tracker/': TrackerRouter,
        '/tracker/*': TrackerRouter, 
        '/client/': Client,
        '/*': Home,
    };
    // import TodoList from '../components/Todo/List.vue';
    // import { computed } from 'vue';
</script>

<main>
    <h1>Zoom考勤</h1>

    <Router {routes} />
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
