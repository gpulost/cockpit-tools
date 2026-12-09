import { RotateCcw } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import {
  DEFAULT_OVERRIDE_CONFIG,
  expandAllowedPlatforms,
  useOverrideConfigStore,
} from './overrideStore';
import { MENU_VISIBLE_PLATFORM_IDS, type PlatformId } from '../types/platform';
import { getPlatformLabel, renderPlatformIcon } from '../utils/platformMeta';

const SELECTABLE_PLATFORM_IDS: PlatformId[] = MENU_VISIBLE_PLATFORM_IDS.filter(
  (id) => id !== 'codex_api_service',
);

export function OverrideConfigSetting() {
  const { t } = useTranslation();
  const config = useOverrideConfigStore((state) => state.config);
  const hasCustomPatch = useOverrideConfigStore((state) => state.hasCustomPatch);
  const saving = useOverrideConfigStore((state) => state.saving);
  const updateConfig = useOverrideConfigStore((state) => state.updateConfig);
  const resetConfig = useOverrideConfigStore((state) => state.resetConfig);

  const allowedSet =
    config.visiblePlatforms === null
      ? new Set<PlatformId>(MENU_VISIBLE_PLATFORM_IDS)
      : expandAllowedPlatforms(config.visiblePlatforms);

  const handleTogglePlatform = (platformId: PlatformId) => {
    const currentList: PlatformId[] =
      config.visiblePlatforms === null
        ? [...SELECTABLE_PLATFORM_IDS]
        : config.visiblePlatforms.filter(
            (id) => id !== 'codex_api_service' && id !== 'antigravity_ide',
          );

    const nextCore = currentList.includes(platformId)
      ? currentList.filter((id) => id !== platformId)
      : [...currentList, platformId];

    void updateConfig({ visiblePlatforms: Array.from(expandAllowedPlatforms(nextCore)) });
  };

  return (
    <div
      className="settings-override-config"
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: '12px',
        padding: '14px 16px',
        borderRadius: '12px',
        border: '1px solid var(--border-light, rgba(128,128,128,0.2))',
        background: 'var(--bg-secondary, rgba(128,128,128,0.04))',
      }}
    >
      <div className="settings-row" style={{ padding: 0, border: 'none' }}>
        <div className="row-label">
          <div className="row-title">
            {t('settings.override.title', '覆盖配置（精简展示与默认布局）')}
          </div>
          <div className="row-desc">
            {t(
              'settings.override.desc',
              '内置 src/override/override.config.json 默认隐藏推广、中转站、多余平台及「更多平台」，仪表盘默认平铺展示全部账号。',
            )}
          </div>
        </div>
        <div className="row-control" style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          {hasCustomPatch && (
            <button
              className="btn btn-secondary"
              type="button"
              disabled={saving}
              onClick={() => void resetConfig()}
              title={t('settings.override.resetHint', '恢复 override.config.json 默认配置')}
            >
              <RotateCcw size={14} />
              {t('settings.override.reset', '恢复默认')}
            </button>
          )}
          <label className="switch">
            <input
              type="checkbox"
              checked={config.enabled}
              disabled={saving}
              onChange={(e) => void updateConfig({ enabled: e.target.checked })}
            />
            <span className="slider"></span>
          </label>
        </div>
      </div>

      {config.enabled && (
        <>
          <div
            className="settings-row"
            style={{
              padding: '10px 0 0',
              borderTop: '1px solid var(--border-light, rgba(128,128,128,0.14))',
            }}
          >
            <div className="row-label">
              <div className="row-title">
                {t('settings.override.dashboardAllAccounts', '仪表盘默认平铺展示全部账号')}
              </div>
              <div className="row-desc">
                {t(
                  'settings.override.dashboardAllAccountsDesc',
                  '默认开启，打开仪表盘直接并排展示所有账号配额与重置时间卡片。',
                )}
              </div>
            </div>
            <div className="row-control">
              <label className="switch">
                <input
                  type="checkbox"
                  checked={config.dashboardDefaultAllAccounts}
                  disabled={saving}
                  onChange={(e) =>
                    void updateConfig({ dashboardDefaultAllAccounts: e.target.checked })
                  }
                />
                <span className="slider"></span>
              </label>
            </div>
          </div>

          <div className="settings-row" style={{ padding: '6px 0 0', border: 'none' }}>
            <div className="row-label">
              <div className="row-title">
                {t('settings.override.showTopPromo', '显示顶部推广')}
              </div>
              <div className="row-desc">
                {t('settings.override.showTopPromoDesc', '默认关闭，隐藏顶部推广横幅。')}
              </div>
            </div>
            <div className="row-control">
              <label className="switch">
                <input
                  type="checkbox"
                  checked={config.showTopPromo}
                  disabled={saving}
                  onChange={(e) => void updateConfig({ showTopPromo: e.target.checked })}
                />
                <span className="slider"></span>
              </label>
            </div>
          </div>

          <div className="settings-row" style={{ padding: '6px 0 0', border: 'none' }}>
            <div className="row-label">
              <div className="row-title">
                {t('settings.override.showApiRelay', '显示中转站入口')}
              </div>
              <div className="row-desc">
                {t('settings.override.showApiRelayDesc', '默认关闭，隐藏左侧栏与仪表盘「中转站」。')}
              </div>
            </div>
            <div className="row-control">
              <label className="switch">
                <input
                  type="checkbox"
                  checked={config.showApiRelay}
                  disabled={saving}
                  onChange={(e) => void updateConfig({ showApiRelay: e.target.checked })}
                />
                <span className="slider"></span>
              </label>
            </div>
          </div>

          <div className="settings-row" style={{ padding: '6px 0 0', border: 'none' }}>
            <div className="row-label">
              <div className="row-title">
                {t('settings.override.showMorePlatforms', '显示「更多平台」按钮')}
              </div>
              <div className="row-desc">
                {t('settings.override.showMorePlatformsDesc', '默认关闭，隐藏左侧栏「更多平台」按钮。')}
              </div>
            </div>
            <div className="row-control">
              <label className="switch">
                <input
                  type="checkbox"
                  checked={config.showMorePlatforms}
                  disabled={saving}
                  onChange={(e) => void updateConfig({ showMorePlatforms: e.target.checked })}
                />
                <span className="slider"></span>
              </label>
            </div>
          </div>

          <div className="settings-row" style={{ padding: '6px 0 0', border: 'none' }}>
            <div className="row-label">
              <div className="row-title">{t('settings.override.showAxonHub', '显示 AxonHub 入口')}</div>
              <div className="row-desc">
                {t('settings.override.showAxonHubDesc', '左侧栏显示 AxonHub，查看各 Key 剩余额度与可用模型。')}
              </div>
            </div>
            <div className="row-control">
              <label className="switch">
                <input
                  type="checkbox"
                  checked={config.showAxonHub}
                  disabled={saving}
                  onChange={(e) => void updateConfig({ showAxonHub: e.target.checked })}
                />
                <span className="slider"></span>
              </label>
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', paddingTop: '6px' }}>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: '8px',
              }}
            >
              <div>
                <div className="row-title">
                  {t('settings.override.visiblePlatforms', '允许展示的平台')}
                </div>
                <div className="row-desc">
                  {t(
                    'settings.override.visiblePlatformsDesc',
                    '未勾选的平台将从侧边栏、仪表盘、状态栏浮窗及后台轮询中隐藏。',
                  )}
                </div>
              </div>
              <div style={{ display: 'flex', gap: '8px' }}>
                <button
                  type="button"
                  className="btn btn-secondary"
                  disabled={saving}
                  onClick={() =>
                    void updateConfig({
                      visiblePlatforms: DEFAULT_OVERRIDE_CONFIG.visiblePlatforms,
                    })
                  }
                >
                  {t('settings.override.presetCore', '仅核心三项')}
                </button>
                <button
                  type="button"
                  className="btn btn-secondary"
                  disabled={saving}
                  onClick={() => void updateConfig({ visiblePlatforms: null })}
                >
                  {t('settings.override.presetAll', '允许全部')}
                </button>
              </div>
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginTop: '2px' }}>
              {SELECTABLE_PLATFORM_IDS.map((platformId) => {
                const active = allowedSet.has(platformId);
                return (
                  <button
                    key={platformId}
                    type="button"
                    disabled={saving}
                    onClick={() => handleTogglePlatform(platformId)}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '6px',
                      padding: '5px 11px',
                      borderRadius: '999px',
                      fontSize: '12px',
                      fontWeight: active ? 600 : 400,
                      cursor: 'pointer',
                      border: active
                        ? '1px solid var(--primary, #3b82f6)'
                        : '1px solid var(--border-light, rgba(128,128,128,0.25))',
                      background: active
                        ? 'color-mix(in srgb, var(--primary, #3b82f6) 14%, transparent)'
                        : 'transparent',
                      color: active
                        ? 'var(--text-primary, inherit)'
                        : 'var(--text-secondary, rgba(128,128,128,0.85))',
                      opacity: active ? 1 : 0.72,
                    }}
                  >
                    {renderPlatformIcon(platformId, 14)}
                    <span>{getPlatformLabel(platformId, t)}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
