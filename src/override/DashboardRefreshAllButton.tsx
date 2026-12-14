import { useCallback, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useAccountStore } from '../stores/useAccountStore';
import { useCodexAccountStore } from '../stores/useCodexAccountStore';
import { useClaudeAccountStore } from '../stores/useClaudeAccountStore';
import { useGitHubCopilotAccountStore } from '../stores/useGitHubCopilotAccountStore';
import { useWindsurfAccountStore } from '../stores/useWindsurfAccountStore';
import { useKiroAccountStore } from '../stores/useKiroAccountStore';
import { useCursorAccountStore } from '../stores/useCursorAccountStore';
import { useGrokAccountStore } from '../stores/useGrokAccountStore';
import { useCodebuddyAccountStore } from '../stores/useCodebuddyAccountStore';
import { useCodebuddyCnAccountStore } from '../stores/useCodebuddyCnAccountStore';
import { useQoderAccountStore } from '../stores/useQoderAccountStore';
import { useQoderCnAccountStore } from '../stores/useQoderCnAccountStore';
import { useZcodeAccountStore } from '../stores/useZcodeAccountStore';
import { useT3codeAccountStore } from '../stores/useT3codeAccountStore';
import { useTraeAccountStore } from '../stores/useTraeAccountStore';
import { useWorkbuddyAccountStore } from '../stores/useWorkbuddyAccountStore';
import { useMinimaxCodeAccountStore } from '../stores/useMinimaxCodeAccountStore';
import { useZedAccountStore } from '../stores/useZedAccountStore';
import { isPlatformDisabled } from '../stores/usePlatformLayoutStore';
import { useRemoteConfigStore } from '../stores/useRemoteConfigStore';
import type { PlatformId } from '../types/platform';
import { isAxonHubAllowed, useOverrideConfigStore } from './overrideStore';
import { useAxonHubStore } from './axonhub/useAxonHubStore';

interface StandardStoreRef {
  platformId: PlatformId;
  getState: () => {
    accounts: readonly unknown[];
    refreshAllTokens: () => Promise<void>;
  };
}

const STANDARD_STORES: readonly StandardStoreRef[] = [
  { platformId: 'claude_manager', getState: () => useClaudeAccountStore.getState() },
  { platformId: 'github-copilot', getState: () => useGitHubCopilotAccountStore.getState() },
  { platformId: 'windsurf', getState: () => useWindsurfAccountStore.getState() },
  { platformId: 'kiro', getState: () => useKiroAccountStore.getState() },
  { platformId: 'cursor', getState: () => useCursorAccountStore.getState() },
  { platformId: 'grok', getState: () => useGrokAccountStore.getState() },
  { platformId: 'codebuddy', getState: () => useCodebuddyAccountStore.getState() },
  { platformId: 'codebuddy_cn', getState: () => useCodebuddyCnAccountStore.getState() },
  { platformId: 'qoder', getState: () => useQoderAccountStore.getState() },
  { platformId: 'qoder_cn', getState: () => useQoderCnAccountStore.getState() },
  { platformId: 'zcode', getState: () => useZcodeAccountStore.getState() },
  { platformId: 't3code', getState: () => useT3codeAccountStore.getState() },
  { platformId: 'trae', getState: () => useTraeAccountStore.getState() },
  { platformId: 'workbuddy', getState: () => useWorkbuddyAccountStore.getState() },
  { platformId: 'minimaxcode', getState: () => useMinimaxCodeAccountStore.getState() },
  { platformId: 'zed', getState: () => useZedAccountStore.getState() },
];

export async function refreshAllVisiblePlatforms(): Promise<void> {
  const hiddenSet = new Set(useRemoteConfigStore.getState().hiddenPlatformIds);
  const isActive = (platformId: PlatformId) =>
    !hiddenSet.has(platformId) && !isPlatformDisabled(platformId);

  const tasks: Array<Promise<unknown>> = [];

  if (isActive('antigravity') || isActive('antigravity_ide')) {
    const ag = useAccountStore.getState();
    if (ag.accounts.length > 0) {
      tasks.push(ag.refreshAllQuotas('manual'));
    }
  }

  if (isActive('codex')) {
    const codex = useCodexAccountStore.getState();
    if (codex.accounts.length > 0) {
      tasks.push(codex.refreshAllQuotas());
    }
  }

  for (const { platformId, getState } of STANDARD_STORES) {
    if (!isActive(platformId)) continue;
    const store = getState();
    if (store.accounts.length > 0) {
      tasks.push(store.refreshAllTokens());
    }
  }

  if (isAxonHubAllowed(useOverrideConfigStore.getState().config)) {
    tasks.push(useAxonHubStore.getState().refresh());
  }

  if (tasks.length > 0) {
    await Promise.allSettled(tasks);
  }
}

export function DashboardRefreshAllButton() {
  const { t } = useTranslation();
  const [refreshing, setRefreshing] = useState(false);

  const handleClick = useCallback(async () => {
    if (refreshing) return;
    setRefreshing(true);
    try {
      await refreshAllVisiblePlatforms();
    } finally {
      setRefreshing(false);
    }
  }, [refreshing]);

  const label = refreshing
    ? t('overview.refreshingAll', 'Refreshing...')
    : t('overview.refreshAll', 'Refresh All');

  return (
    <button
      type="button"
      className="header-action-btn"
      onClick={() => void handleClick()}
      disabled={refreshing}
      title={t('overview.refreshAllTooltip', 'Refresh quotas for all visible platforms and AxonHub')}
      style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}
    >
      <RefreshCw size={14} className={refreshing ? 'spin' : undefined} />
      <span>{label}</span>
    </button>
  );
}
