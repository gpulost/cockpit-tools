import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  computeOverrideHiddenPlatformIds,
  DEFAULT_OVERRIDE_CONFIG,
  isApiRelayAllowed,
  isAxonHubAllowed,
  isDashboardDefaultAllAccounts,
  isMorePlatformsAllowed,
  isTopPromoAllowed,
  parseOverridePatch,
  resolveOverrideConfig,
  resolveSideNavEntriesWithOverride,
} from './overrideStore';

test('default override config hides red-boxed items and enables all-accounts dashboard layout', () => {
  assert.equal(DEFAULT_OVERRIDE_CONFIG.enabled, true);
  assert.equal(isDashboardDefaultAllAccounts(DEFAULT_OVERRIDE_CONFIG), true);
  assert.equal(isTopPromoAllowed(DEFAULT_OVERRIDE_CONFIG), false);
  assert.equal(isApiRelayAllowed(DEFAULT_OVERRIDE_CONFIG), false);
  assert.equal(isMorePlatformsAllowed(DEFAULT_OVERRIDE_CONFIG), false);
  assert.equal(isAxonHubAllowed(DEFAULT_OVERRIDE_CONFIG), true);

  const hidden = computeOverrideHiddenPlatformIds(DEFAULT_OVERRIDE_CONFIG);
  assert.equal(hidden.includes('claude_manager'), false);
  assert.equal(hidden.includes('codex'), false);
  assert.equal(hidden.includes('codex_api_service'), false);
  assert.equal(hidden.includes('antigravity'), false);
  assert.equal(hidden.includes('antigravity_ide'), false);

  assert.equal(hidden.includes('t3code'), true);
  assert.equal(hidden.includes('zed'), true);
  assert.equal(hidden.includes('github-copilot'), true);
});

test('disabling override config restores upstream behavior', () => {
  const disabled = resolveOverrideConfig(parseOverridePatch({ enabled: false }));
  assert.equal(isDashboardDefaultAllAccounts(disabled), false);
  assert.equal(isTopPromoAllowed(disabled), true);
  assert.equal(isApiRelayAllowed(disabled), true);
  assert.equal(isMorePlatformsAllowed(disabled), true);
  assert.equal(isAxonHubAllowed(disabled), false);
  assert.deepEqual(computeOverrideHiddenPlatformIds(disabled), []);
});

test('side nav entries flatten visible top-level entries when more-platforms button is hidden', () => {
  const entries = [
    { id: 'platform:claude_manager', hidden: false },
    { id: 'group:codex-suite', hidden: false },
    { id: 'platform:antigravity', hidden: false },
  ];
  const resolved = resolveSideNavEntriesWithOverride(
    entries,
    { sidebar: entries.slice(0, 2), more: entries.slice(2) },
    DEFAULT_OVERRIDE_CONFIG,
  );
  assert.equal(resolved.sidebar.length, 3);
  assert.equal(resolved.more.length, 0);
});
