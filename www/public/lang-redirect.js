(() => {
  const STORAGE_KEY = 'attendflow-www-language';

  const currentLang = (pathname) =>
    pathname === '/zh-cn' || pathname.startsWith('/zh-cn/') ? 'zh-cn' : 'en';

  const toTargetPath = (pathname, targetLang) => {
    if (targetLang === 'zh-cn') {
      if (pathname === '/zh-cn' || pathname === '/zh-cn/') {
        return '/zh-cn/';
      }
      if (pathname.startsWith('/zh-cn/')) {
        return pathname;
      }
      return pathname === '/' ? '/zh-cn/' : `/zh-cn${pathname}`;
    }

    if (pathname === '/zh-cn' || pathname === '/zh-cn/') {
      return '/';
    }
    if (pathname.startsWith('/zh-cn/')) {
      const withoutPrefix = pathname.slice('/zh-cn'.length);
      return withoutPrefix.length > 0 ? withoutPrefix : '/';
    }
    return pathname;
  };

  const getBrowserPreferredLang = () => {
    const langs =
      Array.isArray(navigator.languages) && navigator.languages.length > 0
        ? navigator.languages
        : [navigator.language];

    const normalized = langs
      .filter((value) => typeof value === 'string')
      .map((value) => value.toLowerCase());

    if (normalized.some((value) => value.startsWith('zh'))) {
      return 'zh-cn';
    }
    return 'en';
  };

  try {
    const rawSaved = localStorage.getItem(STORAGE_KEY);
    if (rawSaved === 'zh') localStorage.setItem(STORAGE_KEY, 'zh-cn');

    const saved = localStorage.getItem(STORAGE_KEY);
    const current = currentLang(window.location.pathname);

    // Explicit locale in URL takes precedence over saved/browser preference.
    if (current === 'zh-cn') {
      if (saved !== 'zh-cn') {
        localStorage.setItem(STORAGE_KEY, 'zh-cn');
      }
    } else {
      const desiredLang =
        saved === 'en' || saved === 'zh-cn' ? saved : getBrowserPreferredLang();

      if (desiredLang !== current) {
        const targetPath = toTargetPath(window.location.pathname, desiredLang);
        const targetUrl = `${targetPath}${window.location.search}${window.location.hash}`;
        window.location.replace(targetUrl);
        return;
      }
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
      if (lang === 'en' || lang === 'zh-cn') {
        localStorage.setItem(STORAGE_KEY, lang);
      }
    });
  } catch {
    // Ignore storage or navigation errors and keep current language route.
  }
})();
