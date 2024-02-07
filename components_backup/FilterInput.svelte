<script lang="ts">
    import Textfield from '@smui/textfield';
    import Icon from '@smui/textfield/icon';

    export let filterName: string;

</script>

<Textfield
    variant="outlined"
    bind:value={filterName}
    label="输入姓名或拼音以筛选名单"
>
    <Icon class="material-icons" slot="leadingIcon">person</Icon>
    <!-- <HelperText slot="helper">输入姓名或拼音以筛选名单</HelperText> -->
</Textfield>
