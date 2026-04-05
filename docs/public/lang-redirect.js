(() => {
  const STORAGE_KEY = 'attendflow-docs-language';

  const currentLang = (pathname) =>
    pathname === '/zh-cn' || pathname.startsWith('/zh-cn/') ? 'zh-cn' : 'root';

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
      const withoutPrefix = pathname.slice(7);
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
      return 'zh-cn';
    }
    return 'root';
  };

  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    const desiredLang = saved === 'root' || saved === 'zh-cn' ? saved : getBrowserPreferredLang();
    const current = currentLang(window.location.pathname);

    if (desiredLang !== current) {
      const targetPath = toTargetPath(window.location.pathname, desiredLang);
      const targetUrl = `${targetPath}${window.location.search}${window.location.hash}`;
      window.location.replace(targetUrl);
      return;
    }

    document.addEventListener('change', (event) => {
      const target = event.target;
      if (!(target instanceof HTMLSelectElement)) {
        return;
      }

      const isLangSelect = target.closest('starlight-lang-select');
      if (!isLangSelect) {
        return;
      }

      const targetLang = currentLang(target.value);
      const cur = currentLang(window.location.pathname);
      if (targetLang !== cur) {
        localStorage.setItem(STORAGE_KEY, targetLang);
      }
    });

    document.addEventListener('click', (event) => {
      const target = event.target;
      if (!(target instanceof Element)) {
        return;
      }

      const anchor = target.closest('a[href]');
      if (!(anchor instanceof HTMLAnchorElement)) {
        return;
      }

      const href = anchor.getAttribute('href');
      if (!href || !href.startsWith('/')) {
        return;
      }

      const targetLang = href.startsWith('/zh-cn/') || href === '/zh-cn' ? 'zh-cn' : 'root';
      const cur = currentLang(window.location.pathname);

      if (targetLang !== cur) {
        localStorage.setItem(STORAGE_KEY, targetLang);
      }
    });
  } catch {
    // Ignore storage or navigation errors and keep current language route.
  }
})();
