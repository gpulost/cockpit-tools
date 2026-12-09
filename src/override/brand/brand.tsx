import { getCurrentWindow } from '@tauri-apps/api/window';
import { installI18nOverrides } from './i18nOverrides';

export const APP_BRAND_NAME = 'WhenReset';

let applied = false;

/** Apply the fork's display name to the document and main window title (runtime only). */
export function applyAppBrand(): void {
  installI18nOverrides();
  if (applied || typeof document === 'undefined') return;
  applied = true;
  document.title = APP_BRAND_NAME;
  try {
    const win = getCurrentWindow();
    if (win.label === 'main') void win.setTitle(APP_BRAND_NAME).catch(() => {});
  } catch {
    // Not running inside Tauri (tests / browser preview).
  }
}

export function WhenResetLogo({ size = 20 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="7.5" stroke="currentColor" strokeOpacity="0.35" strokeWidth="2.8" />
      <circle
        cx="12"
        cy="12"
        r="7.5"
        stroke="currentColor"
        strokeWidth="2.8"
        strokeLinecap="round"
        strokeDasharray="35.3 47.1"
        transform="rotate(-90 12 12)"
      />
    </svg>
  );
}
