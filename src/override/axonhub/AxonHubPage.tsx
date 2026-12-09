import { useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Copy, Pencil, Plus, RefreshCw, Settings2, Trash2, X } from 'lucide-react';
import {
  deleteAxonHubKey,
  formatAxonHubRemaining,
  getAxonHubConfig,
  refreshAxonHub,
  revealAxonHubKey,
  saveAxonHubSettings,
  sumAxonHubCostRemaining,
  upsertAxonHubKey,
  type AxonHubAccountView,
  type AxonHubConfigView,
  type AxonHubRefreshResult,
} from './axonhubService';
import './AxonHubPage.css';

const AUTO_REFRESH_MS = 5 * 60 * 1000;

let cachedResult: AxonHubRefreshResult | null = null;

interface KeyFormState {
  id?: string;
  name: string;
  key: string;
  note: string;
}

const formatTime = (value: string | null | undefined) =>
  value ? new Date(value).toLocaleString('zh-CN', { hour12: false }) : '';

function statusText(account: AxonHubAccountView): string | null {
  if (account.modelsStatus === 'invalid') return `Key 无效（${account.modelsError ?? '鉴权失败'}）`;
  if (account.modelsStatus === 'error') return `模型查询失败：${account.modelsError ?? '未知错误'}`;
  if (account.quotaStatus === 'stale') return `额度更新失败 · 最近成功 ${formatTime(account.quotaUpdatedAt)}`;
  if (account.quotaStatus === 'error') return '额度暂时无法查询';
  return null;
}

export function AxonHubPage() {
  const { t } = useTranslation();
  const [config, setConfig] = useState<AxonHubConfigView | null>(null);
  const [result, setResult] = useState<AxonHubRefreshResult | null>(cachedResult);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [showSettings, setShowSettings] = useState(false);
  const [settingsDraft, setSettingsDraft] = useState({ baseUrl: '', quotaEndpoint: '' });
  const [form, setForm] = useState<KeyFormState | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const next = await refreshAxonHub();
      cachedResult = next;
      setResult(next);
    } catch (reason) {
      setError(String(reason));
    } finally {
      setLoading(false);
    }
  }, []);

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
    void refresh();
    const timer = window.setInterval(() => void refresh(), AUTO_REFRESH_MS);
    return () => window.clearInterval(timer);
  }, [loadConfig, refresh]);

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

  return (
    <main className="main-content axonhub-page fade-in">
      <div className="page-tabs-row" style={{ minHeight: '60px' }}>
        <div className="page-tabs-label">
          <span>{t('axonhub.title', 'AxonHub')}</span>
        </div>
        <div className="axonhub-actions">
          <button type="button" className="header-action-btn" onClick={() => void refresh()} disabled={loading}>
            <RefreshCw size={14} className={loading ? 'axonhub-spin' : undefined} />
            <span>{t('axonhub.refresh', '刷新')}</span>
          </button>
          <button type="button" className="header-action-btn" onClick={() => setForm({ name: '', key: '', note: '' })}>
            <Plus size={14} />
            <span>{t('axonhub.addKey', '添加 Key')}</span>
          </button>
          <button
            type="button"
            className={`header-action-btn ${showSettings ? 'active' : ''}`}
            onClick={() => setShowSettings((value) => !value)}
          >
            <Settings2 size={14} />
            <span>{t('axonhub.settings', '连接设置')}</span>
          </button>
        </div>
      </div>

      <div className="axonhub-summary">
        <div className="axonhub-summary-item">
          <span className="axonhub-summary-label">{t('axonhub.totalRemaining', '合计剩余')}</span>
          <span className="axonhub-summary-value">
            {new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(total)}
          </span>
        </div>
        <div className="axonhub-summary-item">
          <span className="axonhub-summary-label">{t('axonhub.accounts', '账号')}</span>
          <span className="axonhub-summary-value">{accounts.length}</span>
        </div>
        <div className="axonhub-summary-meta">
          {result?.quotaLastPollAt && <span>额度服务最近查询 {formatTime(result.quotaLastPollAt)}</span>}
          {result?.refreshedAt && <span>本机刷新 {formatTime(result.refreshedAt)}</span>}
          {result?.quotaConfigured && !result.quotaOk && (
            <span className="axonhub-warn">额度服务不可用：{result.quotaError ?? '未知错误'}</span>
          )}
        </div>
      </div>

      {error && <div className="axonhub-error" role="alert">{error}</div>}

      {showSettings && (
        <section className="axonhub-settings">
          <label>
            <span>Base URL（OpenAI 兼容，用于校验 Key 与读取模型列表）</span>
            <input
              value={settingsDraft.baseUrl}
              placeholder="https://your-axonhub.example.com/v1"
              onChange={(e) => setSettingsDraft((d) => ({ ...d, baseUrl: e.target.value }))}
            />
          </label>
          <label>
            <span>额度服务 URL（返回 {'{ accounts: [...] }'} 的 JSON 接口，可选）</span>
            <input
              value={settingsDraft.quotaEndpoint}
              placeholder="http://quota-service.example.com/tokens/api"
              onChange={(e) => setSettingsDraft((d) => ({ ...d, quotaEndpoint: e.target.value }))}
            />
          </label>
          <div className="axonhub-settings-footer">
            <code>{config?.filePath ? `仅保存在本机：${config.filePath}` : ''}</code>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() =>
                void applyConfig(() => saveAxonHubSettings(settingsDraft.baseUrl, settingsDraft.quotaEndpoint)).then(
                  (ok) => ok && setShowSettings(false),
                )
              }
            >
              保存
            </button>
          </div>
        </section>
      )}

      {accounts.length === 0 && !loading ? (
        <div className="axonhub-empty">
          {t('axonhub.empty', '还没有账号。添加 API Key，或在连接设置里配置额度服务。')}
        </div>
      ) : (
        <div className="axonhub-grid">
          {accounts.map((account) => {
            const remaining = formatAxonHubRemaining(account);
            const status = statusText(account);
            const localKey = account.keyId ? keyById.get(account.keyId) : undefined;
            return (
              <section className="axonhub-card" key={`${account.keyId ?? 'remote'}:${account.suffix}`}>
                <div className="axonhub-card-head">
                  <div className="axonhub-card-title">
                    <h3>{account.name}</h3>
                    <span className="axonhub-suffix">…{account.suffix}</span>
                  </div>
                  <span className={`axonhub-badge axonhub-badge-${account.source}`}>
                    {account.source === 'both' ? '本地 Key · 额度' : account.source === 'local' ? '本地 Key' : '额度服务'}
                  </span>
                </div>
                <div className="axonhub-card-balance">
                  <span className="axonhub-card-label">剩余</span>
                  <span className={`axonhub-card-amount ${remaining ? '' : 'empty'}`}>
                    {remaining ?? (account.source === 'local' ? '无额度数据' : '待更新')}
                  </span>
                </div>
                {status && <p className="axonhub-card-status">{status}</p>}
                {localKey?.note && <p className="axonhub-card-note">{localKey.note}</p>}
                {Array.isArray(account.models) ? (
                  <details className="axonhub-models">
                    <summary>支持模型 · {account.models.length}</summary>
                    <ul>
                      {account.models.map((model) => <li key={model}>{model}</li>)}
                    </ul>
                  </details>
                ) : (
                  <p className="axonhub-card-muted">
                    {account.modelsStatus === 'skipped' ? '未配置 Base URL，跳过模型查询' : '模型列表暂不可用'}
                  </p>
                )}
                <div className="axonhub-card-footer">
                  {account.quotaUpdatedAt && <span>额度更新 {formatTime(account.quotaUpdatedAt)}</span>}
                  {localKey && (
                    <div className="axonhub-card-buttons">
                      <button type="button" title="复制 Key" onClick={() => void handleCopy(localKey.id)}>
                        <Copy size={14} />
                        {copiedId === localKey.id && <span>已复制</span>}
                      </button>
                      <button
                        type="button"
                        title="编辑"
                        onClick={() => setForm({ id: localKey.id, name: localKey.name, key: '', note: localKey.note })}
                      >
                        <Pencil size={14} />
                      </button>
                      <button
                        type="button"
                        title="删除"
                        onClick={() => {
                          if (window.confirm(`删除 Key「${localKey.name || localKey.masked}」？`)) {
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
              <h3>{form.id ? '编辑 Key' : '添加 Key'}</h3>
              <button type="button" onClick={() => setForm(null)} aria-label="关闭"><X size={16} /></button>
            </div>
            <label>
              <span>名称</span>
              <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="例如 lk" />
            </label>
            <label>
              <span>API Key{form.id ? '（留空则不修改）' : ''}</span>
              <input
                type="password"
                autoComplete="off"
                value={form.key}
                onChange={(e) => setForm({ ...form, key: e.target.value })}
                placeholder="ah-..."
              />
            </label>
            <label>
              <span>备注</span>
              <input value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} />
            </label>
            <p className="axonhub-card-muted">Key 仅保存在本机数据目录（权限 600），不会上传。</p>
            <div className="axonhub-modal-footer">
              <button type="button" className="btn btn-secondary" onClick={() => setForm(null)}>取消</button>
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
                保存
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}

export default AxonHubPage;
