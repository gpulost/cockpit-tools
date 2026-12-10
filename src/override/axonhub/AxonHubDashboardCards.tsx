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

const formatTime = (value: string | null, locale: string) =>
  value ? new Date(value).toLocaleString(locale || undefined, { hour12: false }) : '';

function AxonHubDashboardCard({ account, onOpen }: { account: AxonHubAccountView; onOpen: () => void }) {
  const { t, i18n } = useTranslation();
  const locale = i18n.language || 'en';
  const remaining = formatAxonHubRemaining(account, {
    unlimited: t('axonhub.unlimited', 'Unlimited'),
    requestsUnit: t('axonhub.requestsUnit', 'requests'),
  });
  const problem =
    account.modelsStatus === 'invalid'
      ? t('axonhub.statusKeyInvalidShort', 'Invalid key')
      : account.quotaStatus === 'stale'
        ? t('axonhub.statusQuotaStaleShort', 'Quota refresh failed')
        : account.quotaStatus === 'error'
          ? t('axonhub.statusQuotaErrorShort', 'Quota unavailable')
          : null;
  const modelsText = Array.isArray(account.models)
    ? t('axonhub.modelsCount', '{{count}} models', { count: account.models.length })
    : '';
  const updatedText = account.quotaUpdatedAt
    ? t('axonhub.updatedAt', 'Updated {{time}}', { time: formatTime(account.quotaUpdatedAt, locale) })
    : '';
  const metaText = [modelsText, updatedText].filter(Boolean).join(' · ');

  return (
    <div
      className="account-mini-card"
      onClick={onOpen}
      style={{ cursor: 'pointer' }}
      title={t('axonhub.openAxonHub', 'Open AxonHub')}
    >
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
            <span className="model-name">{t('axonhub.remainingQuota', 'Remaining Quota')}</span>
            <span className={`model-pct ${remaining ? 'high' : ''}`}>
              {remaining ?? t('axonhub.noQuotaData', 'No quota data')}
            </span>
          </div>
          {metaText && <div className="mini-reset-time">{metaText}</div>}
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
