const search = location.search;
history.replaceState(null, '', location.pathname);

const callback = buildCallbackLink(search);

document.addEventListener('DOMContentLoaded', () => {
  const panels = document.querySelectorAll('[data-callback-language]');
  const languageSwitch = document.querySelector('[data-language-switch]');

  function showLanguage(isChinese) {
    const language = isChinese ? 'zh-CN' : 'en';
    document.documentElement.lang = language;
    for (const panel of panels) {
      panel.hidden = panel.lang !== language;
    }
    languageSwitch.textContent = isChinese ? 'English' : '简体中文';
    languageSwitch.lang = isChinese ? 'en' : 'zh-CN';
  }

  if (callback) {
    for (const panel of panels) {
      panel.querySelector('[data-open-app]').href = callback.href;
      panel.querySelector('[data-error]').hidden = !callback.hasError;
      panel.querySelector('[data-valid]').hidden = false;
      panel.querySelector('[data-invalid]').hidden = true;
    }
  }

  showLanguage(navigator.language.startsWith('zh'));
  languageSwitch.hidden = false;
  languageSwitch.addEventListener('click', () => showLanguage(languageSwitch.lang === 'zh-CN'));

  if (callback) location.href = callback.href;
}, { once: true });
