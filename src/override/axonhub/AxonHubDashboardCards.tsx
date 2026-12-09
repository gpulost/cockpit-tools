import { useEffect, useMemo, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import type { Page } from '../../types/navigation';
import type { PlatformId } from '../../types/platform';
import { isAxonHubAllowed, useOverrideConfigStore } from '../overrideStore';
import { AxonHubIcon } from './AxonHubIcon';
import { formatAxonHubRemaining, type AxonHubAccountView } from './axonhubService';
import { AXONHUB_AUTO_REFRESH_MS, useAxonHubStore } from './useAxonHubStore';

interface DashboardCard {
  id: string;
  platformId: PlatformId;
  header?: ReactNode;
  render: () => ReactNode;
}

const formatTime = (value: string | null) =>
  value ? new Date(value).toLocaleString('zh-CN', { hour12: false }) : '';

function AxonHubDashboardCard({ account, onOpen }: { account: AxonHubAccountView; onOpen: () => void }) {
  const remaining = formatAxonHubRemaining(account);
  const problem =
    account.modelsStatus === 'invalid'
      ? 'Key 无效'
      : account.quotaStatus === 'stale'
        ? '额度更新失败'
        : account.quotaStatus === 'error'
          ? '额度暂不可查'
          : null;
  return (
    <div className="account-mini-card" onClick={onOpen} style={{ cursor: 'pointer' }} title="打开 AxonHub">
      <div className="account-mini-header">
        <div className="account-info-row">
          <span className="account-email" title={account.name}>{account.name}</span>
          <span className="tier-badge">…{account.suffix}</span>
        </div>
      </div>
      {problem && <div className="account-mini-subline" style={{ color: '#b45309' }}>{problem}</div>}
      <div className="account-mini-quotas">
        <div className="mini-quota-row-stacked">
          <div className="mini-quota-header">
            <span className="model-name">剩余额度</span>
            <span className={`model-pct ${remaining ? 'high' : ''}`}>{remaining ?? '暂无数据'}</span>
          </div>
          <div className="mini-reset-time">
            {Array.isArray(account.models) ? `支持模型 ${account.models.length} 个` : ''}
            {account.quotaUpdatedAt ? ` · 更新于 ${formatTime(account.quotaUpdatedAt)}` : ''}
          </div>
        </div>
      </div>
    </div>
  );
}

/** AxonHub accounts as cards for the dashboard "all accounts" grid. */
export function useAxonHubDashboardCards(enabled: boolean, onNavigate: (page: Page) => void): DashboardCard[] {
  const { t } = useTranslation();
  const allowed = useOverrideConfigStore((state) => isAxonHubAllowed(state.config));
  const result = useAxonHubStore((state) => state.result);
  const ensureFresh = useAxonHubStore((state) => state.ensureFresh);
  const active = enabled && allowed;

  useEffect(() => {
    if (!active) return;
    void ensureFresh();
    const timer = window.setInterval(() => void ensureFresh(), AXONHUB_AUTO_REFRESH_MS);
    return () => window.clearInterval(timer);
  }, [active, ensureFresh]);

  return useMemo(() => {
    if (!active || !result) return [];
    const header = (
      <>
        <AxonHubIcon size={16} />
        {t('axonhub.nav', 'AxonHub')}
      </>
    );
    return result.accounts.map((account) => ({
      id: `axonhub:${account.keyId ?? 'remote'}:${account.suffix}`,
      platformId: 'codex' as PlatformId,
      header,
      render: () => <AxonHubDashboardCard account={account} onOpen={() => onNavigate('axonhub')} />,
    }));
  }, [active, result, onNavigate, t]);
}
