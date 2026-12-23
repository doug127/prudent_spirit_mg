import { useCallback, useEffect, useState } from 'react';
import { pushModel, type PushDispatchResult } from '../models/pushModel';
import {
  getCurrentBrowserPushSubscription,
  getNotificationPermission,
  isVapidPublicKeyConfigured,
  isWebPushSupported,
  subscribeBrowserToPush,
  unsubscribeBrowserFromPush,
} from '../services/webPushService';
import { normalizeError, type AppError } from '../services/errorService';
import { useAuthController } from './AuthContext';
import { useAppStatusController } from './useAppStatusController';

export function usePushController() {
  const { profile } = useAuthController();
  const { needsIosInstallForPush, platform } = useAppStatusController();

  const [isSubscribed, setIsSubscribed] = useState(false);
  const [deviceCount, setDeviceCount] = useState(0);
  const [permission, setPermission] = useState<NotificationPermission>(
    getNotificationPermission
  );
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<AppError | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const isSupported = isWebPushSupported();
  const isVapidConfigured = isVapidPublicKeyConfigured();

  const refreshStatus = useCallback(async () => {
    if (!profile?.id) {
      setIsSubscribed(false);
      setDeviceCount(0);
      setLoading(false);
      return;
    }

    setLoading(true);
    try {
      setPermission(getNotificationPermission());
      const [browserSub, dbSubs] = await Promise.all([
        getCurrentBrowserPushSubscription(),
        pushModel.listUserSubscriptions(profile.id),
      ]);

      setDeviceCount(dbSubs.length);
      setIsSubscribed(
        Boolean(
          browserSub && dbSubs.some((item) => item.endpoint === browserSub.endpoint)
        )
      );
    } catch {
      // No bloquear la pantalla de perfil si falla una comprobación pasiva
    } finally {
      setLoading(false);
    }
  }, [profile?.id]);

  useEffect(() => {
    void refreshStatus();
  }, [refreshStatus]);

  const enablePush = useCallback(async () => {
    if (!profile?.id) return false;
    setBusy(true);
    setError(null);
    setFeedback(null);

    try {
      const sub = await subscribeBrowserToPush();
      await pushModel.upsertSubscription({
        userId: profile.id,
        ...sub,
      });
      await refreshStatus();
      setFeedback(
        '¡Notificaciones Push activadas en este teléfono! Recibirás anuncios, rodadas, orden de formación y aprobaciones de km.'
      );
      return true;
    } catch (err) {
      setError(normalizeError(err, 'Push.enable'));
      return false;
    } finally {
      setBusy(false);
    }
  }, [profile?.id, refreshStatus]);

  const disablePush = useCallback(async () => {
    setBusy(true);
    setError(null);
    setFeedback(null);

    try {
      const endpoint = await unsubscribeBrowserFromPush();
      if (endpoint) {
        await pushModel.deleteSubscriptionByEndpoint(endpoint);
      }
      await refreshStatus();
      setFeedback('Notificaciones Push desactivadas en este dispositivo.');
      return true;
    } catch (err) {
      setError(normalizeError(err, 'Push.disable'));
      return false;
    } finally {
      setBusy(false);
    }
  }, [refreshStatus]);

  const sendTestPush = useCallback(async (): Promise<PushDispatchResult | null> => {
    if (!profile?.id) return null;
    setBusy(true);
    setError(null);
    setFeedback(null);

    try {
      const result = await pushModel.dispatchPush({
        event: 'admin.test',
        title: 'Prueba Push • Prudent Spirit MG',
        body: `¡Notificación en tiempo real funcionando correctamente para ${
          profile?.biker_nickname || profile?.full_name || 'Superadmin'
        }!`,
        url: '/',
        tag: 'psmg-test',
        targetUserIds: [profile.id],
      });

      if (result.skipped) {
        setFeedback(
          result.reason ||
            'El servidor aún no tiene configuradas las llaves VAPID (VAPID_PUBLIC_KEY / VAPID_PRIVATE_KEY).'
        );
      } else if (result.sent > 0) {
        setFeedback(
          `Notificación de prueba enviada a ${result.sent} dispositivo(s).${
            result.cleaned > 0 ? ` (${result.cleaned} vencidos limpiados)` : ''
          }`
        );
      } else {
        setFeedback(
          'No tienes dispositivos suscritos todavía. Activa las notificaciones Push desde tu Perfil primero.'
        );
      }
      return result;
    } catch (err) {
      setError(normalizeError(err, 'Push.sendTest'));
      return null;
    } finally {
      setBusy(false);
    }
  }, [profile?.id, profile?.biker_nickname, profile?.full_name]);

  return {
    isSupported,
    needsIosInstallForPush,
    isVapidConfigured,
    platform,
    permission,
    isSubscribed,
    deviceCount,
    loading,
    busy,
    error,
    feedback,
    enablePush,
    disablePush,
    sendTestPush,
    refreshStatus,
  };
}
