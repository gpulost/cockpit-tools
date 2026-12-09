import { create } from 'zustand';
import rawDefaultOverrideConfig from './override.config.json';
import { ALL_PLATFORM_IDS, type PlatformId } from '../types/platform';
import {
  readDurableUiSetting,
  saveDurableUiSetting,
  subscribeDurableUiSetting,
} from '../utils/durableUiSettings';

export const OVERRIDE_CONFIG_PREF_KEY = 'agtools.fork.override_config.v1' as const;

export interface OverrideConfig {
  /** 是否启用覆盖配置（关闭后完全恢复上游原版展示） */
  enabled: boolean;
  /** 仪表盘默认是否平铺展示全部账号卡片（默认 true） */
  dashboardDefaultAllAccounts: boolean;
  /** 是否展示顶部推广横幅（默认 false） */
  showTopPromo: boolean;
  /** 是否展示左侧与仪表盘「中转站」入口（默认 false） */
  showApiRelay: boolean;
  /** 是否展示左侧「更多平台」按钮（默认 false） */
  showMorePlatforms: boolean;
  /** 是否展示左侧 AxonHub 入口（默认 true） */
  showAxonHub: boolean;
  /** 允许展示的平台白名单；为 null 时不限制平台列表 */
  visiblePlatforms: PlatformId[] | null;
}

export type OverrideConfigPatch = Partial<OverrideConfig>;

function sanitizePlatforms(raw: unknown): PlatformId[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<PlatformId>();
  const out: PlatformId[] = [];
  for (const item of raw) {
    if (typeof item !== 'string') continue;
    const id = item as PlatformId;
    if (!ALL_PLATFORM_IDS.includes(id) || seen.has(id)) continue;
    seen.add(id);
    out.push(id);
  }
  return out;
}

export function parseOverridePatch(raw: unknown): OverrideConfigPatch {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const record = raw as Record<string, unknown>;
  const patch: OverrideConfigPatch = {};
  if (typeof record.enabled === 'boolean') patch.enabled = record.enabled;
  if (typeof record.dashboardDefaultAllAccounts === 'boolean') {
    patch.dashboardDefaultAllAccounts = record.dashboardDefaultAllAccounts;
  }
  if (typeof record.showTopPromo === 'boolean') patch.showTopPromo = record.showTopPromo;
  if (typeof record.showApiRelay === 'boolean') patch.showApiRelay = record.showApiRelay;
  if (typeof record.showMorePlatforms === 'boolean') {
    patch.showMorePlatforms = record.showMorePlatforms;
  }
  if (typeof record.showAxonHub === 'boolean') patch.showAxonHub = record.showAxonHub;
  if (Object.prototype.hasOwnProperty.call(record, 'visiblePlatforms')) {
    if (record.visiblePlatforms === null) {
      patch.visiblePlatforms = null;
    } else if (Array.isArray(record.visiblePlatforms)) {
      patch.visiblePlatforms = sanitizePlatforms(record.visiblePlatforms);
    }
  }
  return patch;
}

export function resolveOverrideConfig(
  patch: OverrideConfigPatch,
  base: OverrideConfig = DEFAULT_OVERRIDE_CONFIG,
): OverrideConfig {
  const hasVisiblePlatforms = Object.prototype.hasOwnProperty.call(patch, 'visiblePlatforms');
  const rawVisible = hasVisiblePlatforms ? patch.visiblePlatforms : base.visiblePlatforms;
  return {
    enabled: patch.enabled ?? base.enabled,
    dashboardDefaultAllAccounts:
      patch.dashboardDefaultAllAccounts ?? base.dashboardDefaultAllAccounts,
    showTopPromo: patch.showTopPromo ?? base.showTopPromo,
    showApiRelay: patch.showApiRelay ?? base.showApiRelay,
    showMorePlatforms: patch.showMorePlatforms ?? base.showMorePlatforms,
    showAxonHub: patch.showAxonHub ?? base.showAxonHub,
    visiblePlatforms: rawVisible === null || rawVisible === undefined ? null : [...rawVisible],
  };
}

export const DEFAULT_OVERRIDE_CONFIG: OverrideConfig = (() => {
  const parsed = parseOverridePatch(rawDefaultOverrideConfig);
  return {
    enabled: parsed.enabled ?? true,
    dashboardDefaultAllAccounts: parsed.dashboardDefaultAllAccounts ?? true,
    showTopPromo: parsed.showTopPromo ?? false,
    showApiRelay: parsed.showApiRelay ?? false,
    showMorePlatforms: parsed.showMorePlatforms ?? false,
    showAxonHub: parsed.showAxonHub ?? true,
    visiblePlatforms:
      parsed.visiblePlatforms !== undefined
        ? parsed.visiblePlatforms
        : [
            'claude_manager',
            'codex',
            'codex_api_service',
            'antigravity',
            'antigravity_ide',
          ],
  };
})();

/** 自动放行套件关联子平台，避免隐藏分组内部子页 */
export function expandAllowedPlatforms(platforms: readonly PlatformId[]): Set<PlatformId> {
  const allowed = new Set<PlatformId>(platforms);
  if (allowed.has('codex')) allowed.add('codex_api_service');
  if (allowed.has('antigravity')) allowed.add('antigravity_ide');
  return allowed;
}

export function computeOverrideHiddenPlatformIds(config: OverrideConfig): PlatformId[] {
  if (!config.enabled || config.visiblePlatforms === null) return [];
  const allowed = expandAllowedPlatforms(config.visiblePlatforms);
  return ALL_PLATFORM_IDS.filter((id) => !allowed.has(id));
}

export function isTopPromoAllowed(config = getOverrideConfigSnapshot()): boolean {
  return !config.enabled || config.showTopPromo;
}

export function isApiRelayAllowed(config = getOverrideConfigSnapshot()): boolean {
  return !config.enabled || config.showApiRelay;
}

export function isMorePlatformsAllowed(config = getOverrideConfigSnapshot()): boolean {
  return !config.enabled || config.showMorePlatforms;
}

export function isAxonHubAllowed(config = getOverrideConfigSnapshot()): boolean {
  return config.enabled && config.showAxonHub;
}

export function isDashboardDefaultAllAccounts(config = getOverrideConfigSnapshot()): boolean {
  return config.enabled ? config.dashboardDefaultAllAccounts : false;
}

function readPersistedPatch(): OverrideConfigPatch {
  const raw = readDurableUiSetting(OVERRIDE_CONFIG_PREF_KEY);
  if (!raw) return {};
  try {
    return parseOverridePatch(JSON.parse(raw));
  } catch {
    return {};
  }
}

type OverrideListener = (config: OverrideConfig, hiddenPlatformIds: PlatformId[]) => void;
const listeners = new Set<OverrideListener>();

export function subscribeOverrideConfigChanges(listener: OverrideListener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function notifyListeners(config: OverrideConfig, hiddenPlatformIds: PlatformId[]) {
  for (const listener of listeners) {
    try {
      listener(config, hiddenPlatformIds);
    } catch (error) {
      console.error('[override] listener error:', error);
    }
  }
}

interface OverrideConfigStoreState {
  patch: OverrideConfigPatch;
  config: OverrideConfig;
  hiddenPlatformIds: PlatformId[];
  hasCustomPatch: boolean;
  saving: boolean;
  updateConfig: (nextPatch: OverrideConfigPatch) => Promise<OverrideConfig>;
  resetConfig: () => Promise<OverrideConfig>;
}

function buildSnapshotFromPatch(patch: OverrideConfigPatch) {
  const config = resolveOverrideConfig(patch, DEFAULT_OVERRIDE_CONFIG);
  const hiddenPlatformIds = computeOverrideHiddenPlatformIds(config);
  const hasCustomPatch = Object.keys(patch).length > 0;
  return { patch, config, hiddenPlatformIds, hasCustomPatch };
}

export const useOverrideConfigStore = create<OverrideConfigStoreState>((set, get) => ({
  ...buildSnapshotFromPatch(readPersistedPatch()),
  saving: false,

  updateConfig: async (incoming: OverrideConfigPatch) => {
    const mergedPatch = parseOverridePatch({ ...get().patch, ...incoming });
    const next = buildSnapshotFromPatch(mergedPatch);
    set({ ...next, saving: true });
    notifyListeners(next.config, next.hiddenPlatformIds);
    try {
      await saveDurableUiSetting(OVERRIDE_CONFIG_PREF_KEY, JSON.stringify(mergedPatch), true);
    } finally {
      set({ saving: false });
    }
    return next.config;
  },

  resetConfig: async () => {
    const next = buildSnapshotFromPatch({});
    set({ ...next, saving: true });
    notifyListeners(next.config, next.hiddenPlatformIds);
    try {
      await saveDurableUiSetting(OVERRIDE_CONFIG_PREF_KEY, '{}', true);
    } finally {
      set({ saving: false });
    }
    return next.config;
  },
}));

subscribeDurableUiSetting(OVERRIDE_CONFIG_PREF_KEY, () => {
  const next = buildSnapshotFromPatch(readPersistedPatch());
  const prev = useOverrideConfigStore.getState().config;
  useOverrideConfigStore.setState(next);
  if (JSON.stringify(prev) !== JSON.stringify(next.config)) {
    notifyListeners(next.config, next.hiddenPlatformIds);
  }
});

export function getOverrideConfigSnapshot(): OverrideConfig {
  return useOverrideConfigStore.getState().config;
}

export function getOverrideHiddenPlatformIds(): PlatformId[] {
  return useOverrideConfigStore.getState().hiddenPlatformIds;
}

export function isPlatformHiddenByOverride(platformId: string): boolean {
  return (useOverrideConfigStore.getState().hiddenPlatformIds as readonly string[]).includes(
    platformId,
  );
}

/**
 * 当覆盖配置隐藏了「更多平台」按钮且启用了平台白名单时，
 * 直接在侧边栏平铺展示所有未隐藏的白名单顶层平台，避免勾选的平台落入被隐藏的「更多平台」弹层。
 */
export function resolveSideNavEntriesWithOverride<T extends { hidden: boolean }>(
  orderedTopLevelEntries: readonly T[],
  computed: { sidebar: T[]; more: T[] },
  config: OverrideConfig,
): { sidebar: T[]; more: T[] } {
  if (!isMorePlatformsAllowed(config) && config.enabled && config.visiblePlatforms !== null) {
    return {
      sidebar: orderedTopLevelEntries.filter((entry) => !entry.hidden),
      more: [],
    };
  }
  return computed;
}

export function mergeTrayPayloadWithOverride<
  T extends {
    trayPlatformIds: PlatformId[];
    hiddenPlatformIds: PlatformId[];
    disabledPlatformIds: PlatformId[];
  },
>(state: T): T {
  const overrideHidden = getOverrideHiddenPlatformIds();
  if (overrideHidden.length === 0) return state;
  const hiddenSet = new Set<PlatformId>(overrideHidden);
  return {
    ...state,
    trayPlatformIds: state.trayPlatformIds.filter((id) => !hiddenSet.has(id)),
    hiddenPlatformIds: Array.from(new Set<PlatformId>([...state.hiddenPlatformIds, ...overrideHidden])),
    disabledPlatformIds: Array.from(new Set<PlatformId>([...state.disabledPlatformIds, ...overrideHidden])),
  };
}
