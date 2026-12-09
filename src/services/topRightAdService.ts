import { invoke } from '@tauri-apps/api/core';
import { isTopPromoAllowed } from '../override/overrideStore';
import type { TopRightAdState } from '../types/topRightAd';

export async function getTopRightAdState(): Promise<TopRightAdState> {
  if (!isTopPromoAllowed()) return { ad: null, ads: [] };
  return await invoke('announcement_get_top_right_ad');
}

export async function forceRefreshTopRightAdState(): Promise<TopRightAdState> {
  if (!isTopPromoAllowed()) return { ad: null, ads: [] };
  return await invoke('announcement_force_refresh_top_right_ad');
}
