import i18n from 'i18next';

/** Fork-only label overrides applied on top of every loaded locale. */
const LABEL_OVERRIDES = {
  nav: { dashboard: 'Overview' },
};

let installed = false;
let applying = false;

function apply(lng: string) {
  if (!lng) return;
  applying = true;
  try {
    i18n.addResourceBundle(lng, 'translation', LABEL_OVERRIDES, true, true);
  } finally {
    applying = false;
  }
}

function applyAll() {
  Object.keys(i18n.store?.data ?? {}).forEach(apply);
}

/** Keep overrides in place even when a locale bundle is lazily loaded later. */
export function installI18nOverrides(): void {
  if (installed) return;
  installed = true;
  let storeHooked = false;
  const hookStore = () => {
    if (storeHooked || !i18n.store) return;
    storeHooked = true;
    // `added` is emitted by the resource store, not the i18n instance.
    i18n.store.on('added', (lng: string) => {
      if (!applying) apply(lng);
    });
  };
  const onReady = () => {
    hookStore();
    applyAll();
  };
  if (i18n.isInitialized) onReady();
  i18n.on('initialized', onReady);
  i18n.on('languageChanged', applyAll);
}
