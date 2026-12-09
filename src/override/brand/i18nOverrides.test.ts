import assert from 'node:assert/strict';
import { test } from 'node:test';
import i18n from 'i18next';
import { installI18nOverrides } from './i18nOverrides';

test('dashboard label is overridden for initial and lazily added locales', async () => {
  await i18n.init({
    resources: {
      en: { translation: { nav: { dashboard: 'Dashboard', settings: 'Settings' } } },
      'zh-cn': { translation: { nav: { dashboard: '仪表盘', settings: '设置' } } },
    },
    lng: 'zh-cn',
    lowerCaseLng: true,
    fallbackLng: 'en',
  });
  installI18nOverrides();
  assert.equal(i18n.t('nav.dashboard'), 'Overview');
  assert.equal(i18n.t('nav.settings'), '设置');

  i18n.addResourceBundle('ja', 'translation', { nav: { dashboard: 'ダッシュボード' } }, true, true);
  await i18n.changeLanguage('ja');
  assert.equal(i18n.t('nav.dashboard'), 'Overview');
});
