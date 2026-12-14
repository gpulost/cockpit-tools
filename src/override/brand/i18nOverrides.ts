import i18n from 'i18next';

const EN_OVERRIDES = {
  nav: { dashboard: 'Overview' },
  overview: {
    refreshAll: 'Refresh All',
    refreshingAll: 'Refreshing...',
    refreshAllTooltip: 'Refresh quotas for all visible platforms and AxonHub',
  },
  settings: {
    override: {
      title: 'Override Config (Minimal UI & Default Layout)',
      desc: 'Uses src/override/override.config.json to hide promos, API relay, extra platforms, and "More Platforms" by default, and opens Overview in the all-accounts grid.',
      reset: 'Reset Defaults',
      resetHint: 'Restore defaults from override.config.json',
      dashboardAllAccounts: 'Default Overview to All Accounts Grid',
      dashboardAllAccountsDesc: 'Enabled by default; opens Overview directly in the flat all-accounts card grid.',
      showTopPromo: 'Show Top Promo Banner',
      showTopPromoDesc: 'Off by default; hides the top promotional banner.',
      showApiRelay: 'Show API Relay Entry',
      showApiRelayDesc: 'Off by default; hides API Relay from the sidebar and Overview.',
      showMorePlatforms: 'Show "More Platforms" Button',
      showMorePlatformsDesc: 'Off by default; hides the "More Platforms" button in the sidebar.',
      showAxonHub: 'Show AxonHub Entry',
      showAxonHubDesc: 'Shows AxonHub in the sidebar and Overview to track key balances and available models.',
      visiblePlatforms: 'Visible Platforms',
      visiblePlatformsDesc: 'Unselected platforms are hidden from the sidebar, Overview, menu bar card, and background polling.',
      presetCore: 'Core Only',
      presetAll: 'Allow All',
    },
  },
  axonhub: {
    nav: 'AxonHub',
    title: 'AxonHub',
    refresh: 'Refresh',
    addKey: 'Add Key',
    settings: 'Connection',
    totalRemaining: 'Total Remaining',
    accounts: 'Accounts',
    quotaLastPoll: 'Quota service polled {{time}}',
    localRefreshed: 'Refreshed {{time}}',
    quotaUnavailable: 'Quota service unavailable: {{error}}',
    baseUrlLabel: 'Base URL (OpenAI-compatible, used to validate keys & list models)',
    quotaEndpointLabel: 'Quota Endpoint URL (JSON returning { accounts: [...] }, optional)',
    localOnlyHint: 'Stored locally only: {{path}}',
    save: 'Save',
    cancel: 'Cancel',
    close: 'Close',
    empty: 'No accounts yet. Add an API key or configure a quota endpoint in Connection.',
    sourceBoth: 'Local Key · Quota',
    sourceLocal: 'Local Key',
    sourceRemote: 'Quota Service',
    remaining: 'Remaining',
    remainingQuota: 'Remaining Quota',
    noQuotaData: 'No quota data',
    pending: 'Pending',
    unlimited: 'Unlimited',
    requestsUnit: 'requests',
    modelsSummary: 'Models · {{count}}',
    modelsCount: '{{count}} models',
    modelsSkipped: 'Base URL not set; skipped model check',
    modelsUnavailable: 'Model list unavailable',
    quotaUpdated: 'Quota updated {{time}}',
    updatedAt: 'Updated {{time}}',
    copyKey: 'Copy Key',
    copied: 'Copied',
    edit: 'Edit',
    delete: 'Delete',
    deleteConfirm: 'Delete key "{{name}}"?',
    editKeyTitle: 'Edit Key',
    addKeyTitle: 'Add Key',
    nameLabel: 'Name',
    namePlaceholder: 'e.g. lk',
    apiKeyLabel: 'API Key',
    apiKeyKeepHint: ' (leave blank to keep unchanged)',
    noteLabel: 'Note',
    keyStorageHint: 'Keys are stored locally only (mode 0600) and never uploaded.',
    openAxonHub: 'Open AxonHub',
    statusKeyInvalid: 'Invalid key ({{error}})',
    statusKeyInvalidShort: 'Invalid key',
    statusAuthFailed: 'Auth failed',
    statusModelsError: 'Model check failed: {{error}}',
    statusQuotaStale: 'Quota refresh failed · last OK {{time}}',
    statusQuotaStaleShort: 'Quota refresh failed',
    statusQuotaError: 'Quota temporarily unavailable',
    statusQuotaErrorShort: 'Quota unavailable',
    unknownError: 'Unknown error',
  },
};

const ZH_OVERRIDES = {
  nav: { dashboard: 'Overview' },
  overview: {
    refreshAll: '刷新全部',
    refreshingAll: '刷新中...',
    refreshAllTooltip: '一键刷新所有已启用平台与 AxonHub 的配额',
  },
  settings: {
    override: {
      title: '覆盖配置（精简展示与默认布局）',
      desc: '内置 src/override/override.config.json 默认隐藏推广、中转站、多余平台及「更多平台」，Overview 默认平铺展示全部账号。',
      reset: '恢复默认',
      resetHint: '恢复 override.config.json 默认配置',
      dashboardAllAccounts: 'Overview 默认平铺展示全部账号',
      dashboardAllAccountsDesc: '默认开启，打开 Overview 直接并排展示所有账号配额与重置时间卡片。',
      showTopPromo: '显示顶部推广',
      showTopPromoDesc: '默认关闭，隐藏顶部推广横幅。',
      showApiRelay: '显示中转站入口',
      showApiRelayDesc: '默认关闭，隐藏左侧栏与 Overview 中的「中转站」。',
      showMorePlatforms: '显示「更多平台」按钮',
      showMorePlatformsDesc: '默认关闭，隐藏左侧栏「更多平台」按钮。',
      showAxonHub: '显示 AxonHub 入口',
      showAxonHubDesc: '在左侧栏与 Overview 显示 AxonHub，查看各 Key 剩余额度与可用模型。',
      visiblePlatforms: '允许展示的平台',
      visiblePlatformsDesc: '未勾选的平台将从侧边栏、Overview、状态栏浮窗及后台轮询中隐藏。',
      presetCore: '仅核心三项',
      presetAll: '允许全部',
    },
  },
  axonhub: {
    nav: 'AxonHub',
    title: 'AxonHub',
    refresh: '刷新',
    addKey: '添加 Key',
    settings: '连接设置',
    totalRemaining: '合计剩余',
    accounts: '账号',
    quotaLastPoll: '额度服务最近查询 {{time}}',
    localRefreshed: '本机刷新 {{time}}',
    quotaUnavailable: '额度服务不可用：{{error}}',
    baseUrlLabel: 'Base URL（OpenAI 兼容，用于校验 Key 与读取模型列表）',
    quotaEndpointLabel: '额度服务 URL（返回 { accounts: [...] } 的 JSON 接口，可选）',
    localOnlyHint: '仅保存在本机：{{path}}',
    save: '保存',
    cancel: '取消',
    close: '关闭',
    empty: '还没有账号。添加 API Key，或在连接设置里配置额度服务。',
    sourceBoth: '本地 Key · 额度',
    sourceLocal: '本地 Key',
    sourceRemote: '额度服务',
    remaining: '剩余',
    remainingQuota: '剩余额度',
    noQuotaData: '无额度数据',
    pending: '待更新',
    unlimited: '不限额',
    requestsUnit: '次',
    modelsSummary: '支持模型 · {{count}}',
    modelsCount: '支持模型 {{count}} 个',
    modelsSkipped: '未配置 Base URL，跳过模型查询',
    modelsUnavailable: '模型列表暂不可用',
    quotaUpdated: '额度更新 {{time}}',
    updatedAt: '更新于 {{time}}',
    copyKey: '复制 Key',
    copied: '已复制',
    edit: '编辑',
    delete: '删除',
    deleteConfirm: '删除 Key「{{name}}」？',
    editKeyTitle: '编辑 Key',
    addKeyTitle: '添加 Key',
    nameLabel: '名称',
    namePlaceholder: '例如 lk',
    apiKeyLabel: 'API Key',
    apiKeyKeepHint: '（留空则不修改）',
    noteLabel: '备注',
    keyStorageHint: 'Key 仅保存在本机数据目录（权限 600），不会上传。',
    openAxonHub: '打开 AxonHub',
    statusKeyInvalid: 'Key 无效（{{error}}）',
    statusKeyInvalidShort: 'Key 无效',
    statusAuthFailed: '鉴权失败',
    statusModelsError: '模型查询失败：{{error}}',
    statusQuotaStale: '额度更新失败 · 最近成功 {{time}}',
    statusQuotaStaleShort: '额度更新失败',
    statusQuotaError: '额度暂时无法查询',
    statusQuotaErrorShort: '额度暂不可查',
    unknownError: '未知错误',
  },
};

function overridesForLanguage(lng: string) {
  const lower = lng.toLowerCase();
  if (lower.startsWith('zh')) {
    return ZH_OVERRIDES;
  }
  return EN_OVERRIDES;
}

let installed = false;
let applying = false;

function apply(lng: string) {
  if (!lng) return;
  applying = true;
  try {
    i18n.addResourceBundle(lng, 'translation', overridesForLanguage(lng), true, true);
  } finally {
    applying = false;
  }
}

function applyAll() {
  Object.keys(i18n.store?.data ?? {}).forEach(apply);
}

/** Keep fork overrides in place for initial and lazily loaded locale bundles. */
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
