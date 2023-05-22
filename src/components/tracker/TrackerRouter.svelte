<script lang="ts">
    import Router, { link } from 'svelte-spa-router';

    import zoomSdk from '@zoom/appssdk';

    import EntranceHistory from './EntranceHistory.svelte';
    import InsufficientPrivilege from './InsufficientPrivilege.svelte';
    import ParticipantList from './ParticipantList.svelte';
    import { onMount } from 'svelte';
    import Loading from './Loading.svelte';
    import { userRole } from '../../stores/zoom';

    import Accordion, { Panel, Header, Content } from '@smui-extra/accordion';
</script>

{#if $userRole === 'host' || $userRole === 'coHost'}
    <div class="accordion-container">
        <Accordion multiple>
            <Panel>
                <Header>
                    <h2>人员名单</h2></Header
                >
                <Content>
                    <ParticipantList />
                </Content>
            </Panel>
            <Panel>
                <Header>
                    <h2>人员进出记录</h2></Header
                >
                <Content>
                    <EntranceHistory />
                </Content>
            </Panel>
        </Accordion>
    </div>
{:else if $userRole === ''}
    <Loading />
{:else}
    <InsufficientPrivilege />
{/if}
