import { useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';
import { Copy, Pencil, Plus, RefreshCw, Settings2, Trash2, X } from 'lucide-react';
import {
  deleteAxonHubKey,
  formatAxonHubRemaining,
  getAxonHubConfig,
  revealAxonHubKey,
  saveAxonHubSettings,
  sumAxonHubCostRemaining,
  upsertAxonHubKey,
  type AxonHubAccountView,
  type AxonHubConfigView,
} from './axonhubService';
import { AXONHUB_AUTO_REFRESH_MS, useAxonHubStore } from './useAxonHubStore';
import './AxonHubPage.css';

const AUTO_REFRESH_MS = AXONHUB_AUTO_REFRESH_MS;

interface KeyFormState {
  id?: string;
  name: string;
  key: string;
  note: string;
}

const formatTime = (value: string | null | undefined, locale: string) =>
  value ? new Date(value).toLocaleString(locale || undefined, { hour12: false }) : '';

function statusText(account: AxonHubAccountView, t: TFunction, locale: string): string | null {
  if (account.modelsStatus === 'invalid') {
    return t('axonhub.statusKeyInvalid', 'Invalid key ({{error}})', {
      error: account.modelsError ?? t('axonhub.statusAuthFailed', 'Auth failed'),
    });
  }
  if (account.modelsStatus === 'error') {
    return t('axonhub.statusModelsError', 'Model check failed: {{error}}', {
      error: account.modelsError ?? t('axonhub.unknownError', 'Unknown error'),
    });
  }
  if (account.quotaStatus === 'stale') {
    return t('axonhub.statusQuotaStale', 'Quota refresh failed · last OK {{time}}', {
      time: formatTime(account.quotaUpdatedAt, locale),
    });
  }
  if (account.quotaStatus === 'error') {
    return t('axonhub.statusQuotaError', 'Quota temporarily unavailable');
  }
  return null;
}

export function AxonHubPage() {
  const { t, i18n } = useTranslation();
  const locale = i18n.language || 'en';
  const [config, setConfig] = useState<AxonHubConfigView | null>(null);
  const result = useAxonHubStore((state) => state.result);
  const loading = useAxonHubStore((state) => state.loading);
  const refreshError = useAxonHubStore((state) => state.error);
  const refresh = useAxonHubStore((state) => state.refresh);
  const ensureFresh = useAxonHubStore((state) => state.ensureFresh);
  const [actionError, setError] = useState('');
  const error = actionError || refreshError;
  const [showSettings, setShowSettings] = useState(false);
  const [settingsDraft, setSettingsDraft] = useState({ baseUrl: '', quotaEndpoint: '' });
  const [form, setForm] = useState<KeyFormState | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const loadConfig = useCallback(async () => {
    try {
      const next = await getAxonHubConfig();
      setConfig(next);
      setSettingsDraft({ baseUrl: next.baseUrl, quotaEndpoint: next.quotaEndpoint });
      if (!next.baseUrl && !next.quotaEndpoint) setShowSettings(true);
    } catch (reason) {
      setError(String(reason));
    }
  }, []);

  useEffect(() => {
    void loadConfig();
    void ensureFresh(60 * 1000);
    const timer = window.setInterval(() => void ensureFresh(), AUTO_REFRESH_MS);
    return () => window.clearInterval(timer);
  }, [loadConfig, ensureFresh]);

  const applyConfig = async (action: () => Promise<AxonHubConfigView>) => {
    setError('');
    try {
      const next = await action();
      setConfig(next);
      await refresh();
      return true;
    } catch (reason) {
      setError(String(reason));
      return false;
    }
  };

  const handleCopy = async (id: string) => {
    try {
      const key = await revealAxonHubKey(id);
      await navigator.clipboard.writeText(key);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId((current) => (current === id ? null : current)), 1500);
    } catch (reason) {
      setError(String(reason));
    }
  };

  const keyById = useMemo(
    () => new Map((config?.keys ?? []).map((key) => [key.id, key])),
    [config],
  );
  const accounts = result?.accounts ?? [];
  const total = sumAxonHubCostRemaining(accounts);
  const remainingLabels = {
    unlimited: t('axonhub.unlimited', 'Unlimited'),
    requestsUnit: t('axonhub.requestsUnit', 'requests'),
  };

  return (
    <main className="main-content axonhub-page fade-in">
      <div className="page-tabs-row" style={{ minHeight: '60px' }}>
        <div className="page-tabs-label">
          <span>{t('axonhub.title', 'AxonHub')}</span>
        </div>
        <div className="axonhub-actions">
          <button type="button" className="header-action-btn" onClick={() => void refresh()} disabled={loading}>
            <RefreshCw size={14} className={loading ? 'axonhub-spin' : undefined} />
            <span>{t('axonhub.refresh', 'Refresh')}</span>
          </button>
          <button type="button" className="header-action-btn" onClick={() => setForm({ name: '', key: '', note: '' })}>
            <Plus size={14} />
            <span>{t('axonhub.addKey', 'Add Key')}</span>
          </button>
          <button
            type="button"
            className={`header-action-btn ${showSettings ? 'active' : ''}`}
            onClick={() => setShowSettings((value) => !value)}
          >
            <Settings2 size={14} />
            <span>{t('axonhub.settings', 'Connection')}</span>
          </button>
        </div>
      </div>

      <div className="axonhub-summary">
        <div className="axonhub-summary-item">
          <span className="axonhub-summary-label">{t('axonhub.totalRemaining', 'Total Remaining')}</span>
          <span className="axonhub-summary-value">
            {new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(total)}
          </span>
        </div>
        <div className="axonhub-summary-item">
          <span className="axonhub-summary-label">{t('axonhub.accounts', 'Accounts')}</span>
          <span className="axonhub-summary-value">{accounts.length}</span>
        </div>
        <div className="axonhub-summary-meta">
          {result?.quotaLastPollAt && (
            <span>
              {t('axonhub.quotaLastPoll', 'Quota service polled {{time}}', {
                time: formatTime(result.quotaLastPollAt, locale),
              })}
            </span>
          )}
          {result?.refreshedAt && (
            <span>
              {t('axonhub.localRefreshed', 'Refreshed {{time}}', {
                time: formatTime(result.refreshedAt, locale),
              })}
            </span>
          )}
          {result?.quotaConfigured && !result.quotaOk && (
            <span className="axonhub-warn">
              {t('axonhub.quotaUnavailable', 'Quota service unavailable: {{error}}', {
                error: result.quotaError ?? t('axonhub.unknownError', 'Unknown error'),
              })}
            </span>
          )}
        </div>
      </div>

      {error && <div className="axonhub-error" role="alert">{error}</div>}

      {showSettings && (
        <section className="axonhub-settings">
          <label>
            <span>{t('axonhub.baseUrlLabel', 'Base URL (OpenAI-compatible, used to validate keys & list models)')}</span>
            <input
              value={settingsDraft.baseUrl}
              placeholder="https://your-axonhub.example.com/v1"
              onChange={(e) => setSettingsDraft((d) => ({ ...d, baseUrl: e.target.value }))}
            />
          </label>
          <label>
            <span>{t('axonhub.quotaEndpointLabel', 'Quota Endpoint URL (JSON returning { accounts: [...] }, optional)')}</span>
            <input
              value={settingsDraft.quotaEndpoint}
              placeholder="http://quota-service.example.com/tokens/api"
              onChange={(e) => setSettingsDraft((d) => ({ ...d, quotaEndpoint: e.target.value }))}
            />
          </label>
          <div className="axonhub-settings-footer">
            <code>
              {config?.filePath
                ? t('axonhub.localOnlyHint', 'Stored locally only: {{path}}', { path: config.filePath })
                : ''}
            </code>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() =>
                void applyConfig(() => saveAxonHubSettings(settingsDraft.baseUrl, settingsDraft.quotaEndpoint)).then(
                  (ok) => ok && setShowSettings(false),
                )
              }
            >
              {t('axonhub.save', 'Save')}
            </button>
          </div>
        </section>
      )}

      {accounts.length === 0 && !loading ? (
        <div className="axonhub-empty">
          {t('axonhub.empty', 'No accounts yet. Add an API key or configure a quota endpoint in Connection.')}
        </div>
      ) : (
        <div className="axonhub-grid">
          {accounts.map((account) => {
            const remaining = formatAxonHubRemaining(account, remainingLabels);
            const status = statusText(account, t, locale);
            const localKey = account.keyId ? keyById.get(account.keyId) : undefined;
            const sourceLabel =
              account.source === 'both'
                ? t('axonhub.sourceBoth', 'Local Key · Quota')
                : account.source === 'local'
                  ? t('axonhub.sourceLocal', 'Local Key')
                  : t('axonhub.sourceRemote', 'Quota Service');
            return (
              <section className="axonhub-card" key={`${account.keyId ?? 'remote'}:${account.suffix}`}>
                <div className="axonhub-card-head">
                  <div className="axonhub-card-title">
                    <h3>{account.name}</h3>
                    <span className="axonhub-suffix">…{account.suffix}</span>
                  </div>
                  <span className={`axonhub-badge axonhub-badge-${account.source}`}>{sourceLabel}</span>
                </div>
                <div className="axonhub-card-balance">
                  <span className="axonhub-card-label">{t('axonhub.remaining', 'Remaining')}</span>
                  <span className={`axonhub-card-amount ${remaining ? '' : 'empty'}`}>
                    {remaining ??
                      (account.source === 'local'
                        ? t('axonhub.noQuotaData', 'No quota data')
                        : t('axonhub.pending', 'Pending'))}
                  </span>
                </div>
                {status && <p className="axonhub-card-status">{status}</p>}
                {localKey?.note && <p className="axonhub-card-note">{localKey.note}</p>}
                {Array.isArray(account.models) ? (
                  <details className="axonhub-models">
                    <summary>{t('axonhub.modelsSummary', 'Models · {{count}}', { count: account.models.length })}</summary>
                    <ul>
                      {account.models.map((model) => <li key={model}>{model}</li>)}
                    </ul>
                  </details>
                ) : (
                  <p className="axonhub-card-muted">
                    {account.modelsStatus === 'skipped'
                      ? t('axonhub.modelsSkipped', 'Base URL not set; skipped model check')
                      : t('axonhub.modelsUnavailable', 'Model list unavailable')}
                  </p>
                )}
                <div className="axonhub-card-footer">
                  {account.quotaUpdatedAt && (
                    <span>
                      {t('axonhub.quotaUpdated', 'Quota updated {{time}}', {
                        time: formatTime(account.quotaUpdatedAt, locale),
                      })}
                    </span>
                  )}
                  {localKey && (
                    <div className="axonhub-card-buttons">
                      <button
                        type="button"
                        title={t('axonhub.copyKey', 'Copy Key')}
                        onClick={() => void handleCopy(localKey.id)}
                      >
                        <Copy size={14} />
                        {copiedId === localKey.id && <span>{t('axonhub.copied', 'Copied')}</span>}
                      </button>
                      <button
                        type="button"
                        title={t('axonhub.edit', 'Edit')}
                        onClick={() => setForm({ id: localKey.id, name: localKey.name, key: '', note: localKey.note })}
                      >
                        <Pencil size={14} />
                      </button>
                      <button
                        type="button"
                        title={t('axonhub.delete', 'Delete')}
                        onClick={() => {
                          if (
                            window.confirm(
                              t('axonhub.deleteConfirm', 'Delete key "{{name}}"?', {
                                name: localKey.name || localKey.masked,
                              }),
                            )
                          ) {
                            void applyConfig(() => deleteAxonHubKey(localKey.id));
                          }
                        }}
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  )}
                </div>
              </section>
            );
          })}
        </div>
      )}

      {form && (
        <div className="axonhub-modal-backdrop" onClick={() => setForm(null)}>
          <div className="axonhub-modal" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
            <div className="axonhub-modal-head">
              <h3>{form.id ? t('axonhub.editKeyTitle', 'Edit Key') : t('axonhub.addKeyTitle', 'Add Key')}</h3>
              <button type="button" onClick={() => setForm(null)} aria-label={t('axonhub.close', 'Close')}>
                <X size={16} />
              </button>
            </div>
            <label>
              <span>{t('axonhub.nameLabel', 'Name')}</span>
              <input
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder={t('axonhub.namePlaceholder', 'e.g. lk')}
              />
            </label>
            <label>
              <span>
                {t('axonhub.apiKeyLabel', 'API Key')}
                {form.id ? t('axonhub.apiKeyKeepHint', ' (leave blank to keep unchanged)') : ''}
              </span>
              <input
                type="password"
                autoComplete="off"
                value={form.key}
                onChange={(e) => setForm({ ...form, key: e.target.value })}
                placeholder="ah-..."
              />
            </label>
            <label>
              <span>{t('axonhub.noteLabel', 'Note')}</span>
              <input value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} />
            </label>
            <p className="axonhub-card-muted">
              {t('axonhub.keyStorageHint', 'Keys are stored locally only (mode 0600) and never uploaded.')}
            </p>
            <div className="axonhub-modal-footer">
              <button type="button" className="btn btn-secondary" onClick={() => setForm(null)}>
                {t('axonhub.cancel', 'Cancel')}
              </button>
              <button
                type="button"
                className="btn btn-primary"
                disabled={!form.id && !form.key.trim()}
                onClick={() =>
                  void applyConfig(() =>
                    upsertAxonHubKey({ id: form.id, name: form.name, key: form.key || undefined, note: form.note }),
                  ).then((ok) => ok && setForm(null))
                }
              >
                {t('axonhub.save', 'Save')}
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}

export default AxonHubPage;
