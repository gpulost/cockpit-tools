import assert from 'node:assert/strict';
import { test } from 'node:test';
import { formatResetAbsoluteUtc8 } from './formatResetUtc8';

test('formats reset time strictly in UTC+8 with English and Chinese weekdays', () => {
  // 2026-12-19T16:30:00Z -> UTC+8 is 2026-12-20 00:30 (Sunday)
  const boundary = new Date('2026-12-19T16:30:00Z');
  assert.equal(formatResetAbsoluteUtc8(boundary, 'en'), '12/20 Sun 00:30');
  assert.equal(formatResetAbsoluteUtc8(boundary, 'zh-cn'), '12/20 周日 00:30');

  // 2026-12-18T07:26:00Z -> UTC+8 is 2026-12-18 15:26 (Friday)
  const friday = new Date('2026-12-18T07:26:00Z');
  assert.equal(formatResetAbsoluteUtc8(friday, 'en'), '12/18 Fri 15:26');
  assert.equal(formatResetAbsoluteUtc8(friday, 'zh-cn'), '12/18 周五 15:26');

  assert.equal(formatResetAbsoluteUtc8(new Date(NaN), 'en'), '');
});
