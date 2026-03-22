<script lang="ts">
    import { getApp } from 'firebase/app';
    import {
        connectFunctionsEmulator,
        getFunctions,
        httpsCallable,
        type HttpsCallable,
    } from 'firebase/functions';
    import { pickText, uiLanguage } from '../lib/i18n';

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

    function t(zh: string, en: string) {
        return pickText($uiLanguage, zh, en);
    }
</script>

<p>{t('目前只能在Zoom房间中使用此软件。', 'This app can only be used inside a Zoom meeting.')}</p>
<button class="install" onclick={onClick}>{t('点此安装', 'Install App')}</button>
