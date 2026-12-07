/**
 * Resolves static asset URLs cleanly for BOTH web hosting (HTTPS) and
 * Android WebView / Capacitor APK bundles (`file://`, `capacitor://`, `https://localhost/`).
 *
 * Converts leading root-absolute `/assets/...` paths to relative `./assets/...`
 * while preserving external `http(s)://`, `data:`, `blob:`, `/api/...`, and `./...` URLs.
 */
export function resolveAssetUrl(rawUrl?: string | null): string {
  const trimmed = typeof rawUrl === 'string' ? rawUrl.trim() : '';
  if (!trimmed) return '';
  if (
    trimmed.startsWith('http://') ||
    trimmed.startsWith('https://') ||
    trimmed.startsWith('data:') ||
    trimmed.startsWith('blob:') ||
    trimmed.startsWith('./') ||
    trimmed.startsWith('../')
  ) {
    return trimmed;
  }
  if (trimmed.startsWith('/assets/')) {
    return `.${trimmed}`;
  }
  if (trimmed.startsWith('assets/')) {
    return `./${trimmed}`;
  }
  return trimmed;
}
