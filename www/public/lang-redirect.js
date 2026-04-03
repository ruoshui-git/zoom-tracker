(() => {
  const STORAGE_KEY = 'attendflow-www-language';

  const currentLang = (pathname) =>
    pathname === '/zh' || pathname.startsWith('/zh/') ? 'zh' : 'en';

  const toTargetPath = (pathname, targetLang) => {
    if (targetLang === 'zh') {
      if (pathname === '/zh' || pathname === '/zh/') {
        return '/zh/';
      }
      if (pathname.startsWith('/zh/')) {
        return pathname;
      }
      return pathname === '/' ? '/zh/' : `/zh${pathname}`;
    }

    if (pathname === '/zh' || pathname === '/zh/') {
      return '/';
    }
    if (pathname.startsWith('/zh/')) {
      const withoutPrefix = pathname.slice(3);
      return withoutPrefix.length > 0 ? withoutPrefix : '/';
    }
    return pathname;
  };

  const getBrowserPreferredLang = () => {
    const langs = Array.isArray(navigator.languages) && navigator.languages.length > 0
      ? navigator.languages
      : [navigator.language];

    const normalized = langs
      .filter((value) => typeof value === 'string')
      .map((value) => value.toLowerCase());

    if (normalized.some((value) => value.startsWith('zh'))) {
      return 'zh';
    }
    return 'en';
  };

  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    const desiredLang = saved === 'en' || saved === 'zh' ? saved : getBrowserPreferredLang();
    const current = currentLang(window.location.pathname);

    if (desiredLang !== current) {
      const targetPath = toTargetPath(window.location.pathname, desiredLang);
      const targetUrl = `${targetPath}${window.location.search}${window.location.hash}`;
      window.location.replace(targetUrl);
      return;
    }

    document.addEventListener('click', (event) => {
      const target = event.target;
      if (!(target instanceof Element)) {
        return;
      }

      const languageSwitch = target.closest('[data-language-switch]');
      if (!(languageSwitch instanceof HTMLElement)) {
        return;
      }

      const lang = languageSwitch.dataset.languageSwitch;
      if (lang === 'en' || lang === 'zh') {
        localStorage.setItem(STORAGE_KEY, lang);
      }
    });
  } catch {
    // Ignore storage or navigation errors and keep current language route.
  }
})();
