import { useMemo } from 'react';
import { isSupabaseConfigured } from '../models/supabaseClient';

export type MobilePlatform = 'ios' | 'android' | 'mobile-web';

export interface AppStatusState {
  clubName: string;
  isSupabaseConfigured: boolean;
  platform: MobilePlatform;
  isStandalone: boolean;
  needsIosInstallForPush: boolean;
}

export function useAppStatusController(): AppStatusState {
  return useMemo(() => {
    const ua = typeof navigator !== 'undefined' ? navigator.userAgent : '';
    const isIOS = /iPhone|iPad|iPod/i.test(ua);
    const isAndroid = /Android/i.test(ua);
    const isStandalone =
      typeof window !== 'undefined' &&
      (window.matchMedia('(display-mode: standalone)').matches ||
        window.navigator.standalone === true);

    return {
      clubName: 'Prudent Spirit MG',
      isSupabaseConfigured,
      platform: isIOS ? 'ios' : isAndroid ? 'android' : 'mobile-web',
      isStandalone,
      needsIosInstallForPush: isIOS && !isStandalone,
    };
  }, []);
}
