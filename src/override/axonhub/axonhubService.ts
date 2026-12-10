import { invoke } from '@tauri-apps/api/core';

export interface AxonHubKeyView {
  id: string;
  name: string;
  note: string;
  suffix: string;
  masked: string;
}

export interface AxonHubConfigView {
  baseUrl: string;
  quotaEndpoint: string;
  keys: AxonHubKeyView[];
  filePath: string;
}

export interface AxonHubAccountView {
  keyId: string | null;
  name: string;
  suffix: string;
  source: 'local' | 'remote' | 'both';
  remaining: number | null;
  quotaType: string | null;
  quotaStatus: string | null;
  quotaUpdatedAt: string | null;
  models: string[] | null;
  modelsStatus: 'ok' | 'invalid' | 'error' | 'skipped' | 'remote' | string;
  modelsError: string | null;
}

export interface AxonHubRefreshResult {
  accounts: AxonHubAccountView[];
  quotaConfigured: boolean;
  quotaOk: boolean;
  quotaError: string | null;
  quotaLastPollAt: string | null;
  refreshedAt: string;
}

export const getAxonHubConfig = () => invoke<AxonHubConfigView>('axonhub_get_config');

export const saveAxonHubSettings = (baseUrl: string, quotaEndpoint: string) =>
  invoke<AxonHubConfigView>('axonhub_save_settings', { baseUrl, quotaEndpoint });

export const upsertAxonHubKey = (input: { id?: string; name: string; key?: string; note?: string }) =>
  invoke<AxonHubConfigView>('axonhub_upsert_key', {
    id: input.id ?? null,
    name: input.name,
    key: input.key ?? null,
    note: input.note ?? null,
  });

export const deleteAxonHubKey = (id: string) => invoke<AxonHubConfigView>('axonhub_delete_key', { id });

export const revealAxonHubKey = (id: string) => invoke<string>('axonhub_reveal_key', { id });

export const refreshAxonHub = () => invoke<AxonHubRefreshResult>('axonhub_refresh');

export function formatAxonHubRemaining(
  account: Pick<AxonHubAccountView, 'remaining' | 'quotaType' | 'quotaStatus'>,
  labels?: { unlimited?: string; requestsUnit?: string },
): string | null {
  if (account.quotaType === 'unlimited' && ['ok', 'stale'].includes(account.quotaStatus ?? '')) {
    return labels?.unlimited ?? 'Unlimited';
  }
  if (account.remaining === null || !Number.isFinite(account.remaining)) return null;
  if (account.quotaType === 'tokens') return `${account.remaining.toLocaleString('en-US')} tokens`;
  if (account.quotaType === 'requests') {
    const unit = labels?.requestsUnit ?? 'requests';
    return `${account.remaining.toLocaleString('en-US')} ${unit}`;
  }
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(account.remaining);
}

export function sumAxonHubCostRemaining(accounts: readonly AxonHubAccountView[]): number {
  return accounts.reduce(
    (total, account) =>
      (account.quotaType ?? 'cost') === 'cost' && account.remaining !== null && Number.isFinite(account.remaining)
        ? total + account.remaining
        : total,
    0,
  );
}
