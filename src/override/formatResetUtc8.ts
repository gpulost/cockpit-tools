import i18n from 'i18next';

const UTC8_OFFSET_MS = 8 * 60 * 60 * 1000;
const WEEKDAYS_EN = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;
const WEEKDAYS_ZH = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'] as const;

function pad2(value: number): string {
  return String(value).padStart(2, '0');
}

function isChineseLanguage(lang?: string): boolean {
  const active = (lang ?? i18n.language ?? 'en').toLowerCase();
  return active.startsWith('zh');
}

/**
 * Format a timestamp strictly in UTC+8 with its day of week.
 * Example (en): `12/20 Sun 15:26`
 * Example (zh): `12/20 周日 15:26`
 */
export function formatResetAbsoluteUtc8(date: Date, lang?: string): string {
  if (Number.isNaN(date.getTime())) return '';
  const shifted = new Date(date.getTime() + UTC8_OFFSET_MS);
  const month = pad2(shifted.getUTCMonth() + 1);
  const day = pad2(shifted.getUTCDate());
  const hours = pad2(shifted.getUTCHours());
  const minutes = pad2(shifted.getUTCMinutes());
  const weekday = (isChineseLanguage(lang) ? WEEKDAYS_ZH : WEEKDAYS_EN)[shifted.getUTCDay()];
  return `${month}/${day} ${weekday} ${hours}:${minutes}`;
}
