<script lang="ts">
    import DataTable, {
        Head,
        Body,
        Row,
        Cell,
        Label,
        SortValue,
    } from '@smui/data-table';
    import { entranceHistory } from '../stores/zoom';
    import { DateTime } from 'luxon';
</script>

<h2>进出记录</h2>
<DataTable>
    <Head>
        <Row>
            <Cell columnId="order">序号</Cell>
            <Cell columnId="time">时间</Cell>
            <Cell columnId="name">Zoom名称</Cell>
            <Cell columnId="status">状态</Cell>
        </Row>
    </Head>
    <Body>
        {#each $entranceHistory as event, i}
            {#each event.participants as person, j}
                <Row>
                    <Cell>{i + j + 1}</Cell>
                    <Cell
                        >{DateTime.fromMillis(
                            event.timestamp
                        ).toISOTime()}</Cell
                    >
                    <Cell>{person.screenName}</Cell>
                    <Cell>{person.status === 'join' ? '进入' : '离开'}</Cell>
                </Row>
            {/each}
        {/each}
    </Body>
</DataTable>
