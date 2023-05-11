<script lang="ts">
    import zoomSdk from '@zoom/appssdk';
    import { DateTime } from 'luxon';
    import pinyin from 'tiny-pinyin';

    import DataTable, {
        Head,
        Body,
        Row,
        Cell,
        Label,
        SortValue,
    } from '@smui/data-table';
    import IconButton from '@smui/icon-button';
    import Textfield from '@smui/textfield';
    import Icon from '@smui/textfield/icon';
    import EntranceHistory from './EntranceHistory.svelte';

    interface User {
        participantUUID: string;
        screenName: string;
        screenNamePinyin: string;
    }

    let participants: User[] = [];
    let time: DateTime;
    let error: string;

    const getParticipants = async () => {
        try {
            participants = (
                await zoomSdk.getMeetingParticipants()
            ).participants.map((res) => {
                return {
                    participantUUID: res.participantUUID,
                    screenName: res.screenName,
                    screenNamePinyin: pinyin.convertToPinyin(
                        res.screenName,
                        '',
                        true
                    ),
                };
            });
            time = DateTime.now();
            error = '';
        } catch (e) {
            error = JSON.stringify(e);
            if (e.code === '10047') {
                error =
                    '需要 Host 或 Co-Host 权限才能使用此功能。获得权限后请刷新重试。';
            }
        }
    };

    function handleSort() {
        participants.sort((a, b) => {
            const [aVal, bVal] = [a[sort], b[sort]][
                sortDirection === 'ascending' ? 'slice' : 'reverse'
            ]();
            if (typeof aVal === 'string' && typeof bVal === 'string') {
                return aVal.localeCompare(bVal, 'zh-CN');
            }
            return Number(aVal) - Number(bVal);
        });
        participants = participants;
    }

    let sort: keyof User = 'participantUUID';
    let sortDirection: Lowercase<keyof typeof SortValue> = 'ascending';
    let filterName: string = '';

    let filteredParticipants: User[] = [];
    $: if (filterName.trim()) {
        let name = filterName.trim();
        filteredParticipants = participants.filter((p) => {
            return (
                p.screenName.includes(filterName) ||
                p.screenNamePinyin.includes(filterName.toLowerCase())
            );
        });
    } else {
        filteredParticipants = participants;
    }
</script>

<button on:click={getParticipants}> 获取名单 </button>

{#if error}
    <p class="error">错误：{error}</p>
{:else if time}
    <br />
    <br />
    <div>
        <Textfield
            variant="outlined"
            bind:value={filterName}
            label="输入姓名或拼音以筛选名单"
        >
            <Icon class="material-icons" slot="leadingIcon">person</Icon>
            <!-- <HelperText slot="helper">输入姓名或拼音以筛选名单</HelperText> -->
        </Textfield>
    </div>
    <p>最后更新: {time.toLocal().toString()}</p>
    <p>注：名单中不包括等候室 (Waiting Room) 人员</p>

    <DataTable
        sortable
        bind:sort
        bind:sortDirection
        on:SMUIDataTable:sorted={handleSort}
        table$aria-label="User list"
        style="width: 100%;"
    >
        <Head>
            <Row>
                <Cell numeric sortable={false} columnId="order">
                    <!-- For numeric columns, icon comes first. -->
                    <!-- <IconButton class="material-icons">arrow_upward</IconButton> -->
                    <Label>序号</Label>
                </Cell>
                <Cell columnId="screenName" style="width: 100%;">
                    <Label>Zoom名称</Label>
                    <!-- For non-numeric columns, icon comes second. -->
                    <IconButton class="material-icons">arrow_upward</IconButton>
                </Cell>
            </Row>
        </Head>
        <Body>
            {#each filteredParticipants as p, i (p.participantUUID)}
                <Row>
                    <Cell numeric>{i + 1}</Cell>
                    <Cell>{p.screenName}</Cell>
                </Row>
            {/each}
        </Body>
    </DataTable>
{/if}

<hr />

<EntranceHistory />

<style>
    .error {
        color: red;
    }
</style>
