function buildCallbackLink(search) {
  const recognized = ['code', 'state', 'error', 'error_description'];
  const params = new URLSearchParams();
  for (const [key, value] of new URLSearchParams(search)) {
    if (!recognized.includes(key)) continue;
    if (params.has(key)) return null;
    params.append(key, value);
  }

  const hasCode = Boolean(params.get('code'));
  const hasError = Boolean(params.get('error'));
  if (!params.get('state') || hasCode === hasError) return null;

  // URLSearchParams serializes to ASCII, so the resulting length is in bytes.
  const href = `org.attendflow.desktop:/oauth/callback?${params}`;
  return href.length <= 4096 ? { href, hasError } : null;
}
