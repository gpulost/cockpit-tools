import assert from 'node:assert/strict';
import { test } from 'node:test';
import i18n from 'i18next';
import { installI18nOverrides } from './i18nOverrides';

const CJK_RE = /[\u4e00-\u9fff]/;

test('dashboard label is overridden and English mode has no Chinese fork copy', async () => {
  await i18n.init({
    resources: {
      en: { translation: { nav: { dashboard: 'Dashboard', settings: 'Settings' } } },
      'zh-cn': { translation: { nav: { dashboard: '仪表盘', settings: '设置' } } },
    },
    lng: 'en',
    lowerCaseLng: true,
    fallbackLng: 'en',
  });
  installI18nOverrides();

  assert.equal(i18n.t('nav.dashboard'), 'Overview');
  assert.equal(i18n.t('nav.settings'), 'Settings');

  const enBundle = i18n.getResourceBundle('en', 'translation') as Record<string, unknown>;
  const checkNoCjk = (obj: unknown, path = '') => {
    if (typeof obj === 'string') {
      assert.equal(CJK_RE.test(obj), false, `Unexpected Chinese text in en at ${path}: ${obj}`);
    } else if (obj && typeof obj === 'object') {
      for (const [k, v] of Object.entries(obj)) checkNoCjk(v, `${path}.${k}`);
    }
  };
  checkNoCjk(enBundle);

  await i18n.changeLanguage('zh-cn');
  assert.equal(i18n.t('nav.dashboard'), 'Overview');
  assert.equal(i18n.t('axonhub.refresh'), '刷新');

  i18n.addResourceBundle('ja', 'translation', { nav: { dashboard: 'ダッシュボード' } }, true, true);
  await i18n.changeLanguage('ja');
  assert.equal(i18n.t('nav.dashboard'), 'Overview');
  assert.equal(CJK_RE.test(i18n.t('axonhub.refresh')), false);
});
