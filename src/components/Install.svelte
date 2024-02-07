<script lang="ts">
    import { getApp } from 'firebase/app';
    import {
        connectFunctionsEmulator,
        getFunctions,
        httpsCallable,
        type HttpsCallable,
    } from 'firebase/functions';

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
</script>

<p>目前只能在Zoom房间中使用此软件。</p>
<button class="install" on:click={onClick}>点此安装</button>
