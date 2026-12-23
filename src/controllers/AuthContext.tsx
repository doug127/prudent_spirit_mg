import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import type { Session } from '@supabase/supabase-js';
import { authModel } from '../models/authModel';
import { userModel } from '../models/userModel';
import {
  hasEffectivePermission,
  permissionModel,
  SYSTEM_ROLES,
} from '../models/permissionModel';
import { isSupabaseConfigured } from '../models/supabaseClient';
import {
  clearStoredBiometric,
  enrollBiometricOnDevice,
  getStoredBiometricMeta,
  isBiometricLocked,
  isBiometricSupported,
  setBiometricLocked,
  syncBiometricRefreshToken,
  verifyBiometricOnDevice,
  type BiometricBindingMeta,
} from '../services/biometricService';
import type { PermissionCode, ProfileWithRank } from '../models/types';

interface AuthContextValue {
  session: Session | null;
  profile: ProfileWithRank | null;
  grantedPermissions: PermissionCode[];
  loading: boolean;
  isAuthenticated: boolean;
  isPasswordRecovery: boolean;
  isSuperAdmin: boolean;
  isPresident: boolean;
  biometricAvailable: boolean;
  biometricMeta: BiometricBindingMeta | null;
  hasPermission: (code: PermissionCode) => boolean;
  refreshProfile: () => Promise<void>;
  signIn: (identifier: string, password: string) => Promise<void>;
  signInWithBiometric: () => Promise<void>;
  enableBiometric: () => Promise<void>;
  disableBiometric: () => Promise<void>;
  signUp: (params: {
    email: string;
    password: string;
    fullName: string;
    bikerNickname?: string;
  }) => Promise<{ needsEmailConfirmation: boolean }>;
  resetPassword: (email: string) => Promise<void>;
  updatePassword: (newPassword: string) => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<ProfileWithRank | null>(null);
  const [grantedPermissions, setGrantedPermissions] = useState<PermissionCode[]>([]);
  const [biometricAvailable, setBiometricAvailable] = useState<boolean>(false);
  const [biometricMeta, setBiometricMeta] = useState<BiometricBindingMeta | null>(() =>
    getStoredBiometricMeta()
  );
  const [biometricLocked, setBiometricLockedState] = useState<boolean>(
    () => isBiometricLocked() && Boolean(getStoredBiometricMeta())
  );
  const [isPasswordRecovery, setIsPasswordRecovery] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return (
      window.location.pathname === '/reset-password' ||
      window.location.hash.includes('type=recovery')
    );
  });
  const [loading, setLoading] = useState<boolean>(true);

  const loadUserContext = useCallback(async (activeSession: Session | null) => {
    if (!activeSession?.user || !isSupabaseConfigured) {
      setProfile(null);
      setGrantedPermissions([]);
      return;
    }

    if (activeSession.refresh_token) {
      syncBiometricRefreshToken(activeSession.user.id, activeSession.refresh_token);
    }

    try {
      const [loadedProfile, perms] = await Promise.all([
        userModel.getProfileWithRank(activeSession.user.id),
        permissionModel.getUserPermissionCodes(activeSession.user.id),
      ]);
      setProfile(loadedProfile);
      setGrantedPermissions(perms);
    } catch (err) {
      console.error('Error cargando perfil/permisos:', err);
    }
  }, []);

  useEffect(() => {
    let mounted = true;

    void isBiometricSupported().then((supported) => {
      if (mounted) setBiometricAvailable(supported);
    });

    async function bootstrap() {
      try {
        const currentSession = await authModel.getSession();
        if (!mounted) return;
        setSession(currentSession);
        await loadUserContext(currentSession);
      } catch (err) {
        console.error('Error inicializando sesión:', err);
      } finally {
        if (mounted) setLoading(false);
      }
    }

    bootstrap();

    const subscription = authModel.onAuthStateChange((event, nextSession) => {
      if (!mounted) return;
      if (event === 'PASSWORD_RECOVERY') {
        setIsPasswordRecovery(true);
      } else if (event === 'SIGNED_OUT') {
        setIsPasswordRecovery(false);
      }
      setSession(nextSession);
      void loadUserContext(nextSession).finally(() => {
        if (mounted) setLoading(false);
      });
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, [loadUserContext]);

  const refreshProfile = useCallback(async () => {
    await loadUserContext(session);
  }, [loadUserContext, session]);

  const signIn = useCallback(async (identifier: string, password: string) => {
    setBiometricLocked(false);
    setBiometricLockedState(false);
    await authModel.signInWithIdentifier(identifier, password);
  }, []);

  const signInWithBiometric = useCallback(async () => {
    const { credentialId, refreshToken } = await verifyBiometricOnDevice();
    try {
      const { session: refreshed } = await authModel.signInWithRefreshToken(refreshToken);
      if (refreshed?.user && refreshed.refresh_token) {
        syncBiometricRefreshToken(refreshed.user.id, refreshed.refresh_token);
      }
      setBiometricLocked(false);
      setBiometricLockedState(false);
      setSession(refreshed);
      await loadUserContext(refreshed);
      await authModel.touchBiometricCredential(credentialId);
    } catch (err) {
      clearStoredBiometric();
      setBiometricLockedState(false);
      setBiometricMeta(null);
      throw err;
    }
  }, [loadUserContext]);

  const enableBiometric = useCallback(async () => {
    if (!session?.user || !session.refresh_token) {
      throw new Error('Debes tener una sesión activa para activar biometría.');
    }
    const meta = await enrollBiometricOnDevice({
      userId: session.user.id,
      email: profile?.email || session.user.email || '',
      displayName: profile?.biker_nickname || profile?.full_name || 'Motociclista',
      refreshToken: session.refresh_token,
    });
    await authModel.registerBiometricCredential({
      userId: session.user.id,
      credentialId: meta.credentialId,
      deviceLabel: meta.deviceLabel,
    });
    setBiometricMeta(meta);
  }, [session, profile]);

  const disableBiometric = useCallback(async () => {
    const removedId = clearStoredBiometric();
    setBiometricMeta(null);
    if (removedId) {
      await authModel.removeBiometricCredential(removedId);
    }
  }, []);

  const signUp = useCallback(
    async (params: {
      email: string;
      password: string;
      fullName: string;
      bikerNickname?: string;
    }) => {
      const data = await authModel.signUp(params);
      return { needsEmailConfirmation: !data.session };
    },
    []
  );

  const resetPassword = useCallback(async (email: string) => {
    await authModel.resetPassword(email);
  }, []);

  const updatePassword = useCallback(async (newPassword: string) => {
    await authModel.updatePassword(newPassword);
    setIsPasswordRecovery(false);
  }, []);

  const signOut = useCallback(async () => {
    const localMeta = getStoredBiometricMeta();
    const isMyBiometricDevice =
      Boolean(localMeta) && localMeta?.userId === session?.user?.id;

    if (isMyBiometricDevice) {
      // Mantiene el refresh_token válido en Supabase pero bloquea el acceso exigiendo huella/Face ID
      setBiometricLocked(true);
      setBiometricLockedState(true);
      setIsPasswordRecovery(false);
      setProfile(null);
      setGrantedPermissions([]);
      return;
    }

    await authModel.signOut('local');
    setIsPasswordRecovery(false);
    setProfile(null);
    setGrantedPermissions([]);
  }, [session?.user?.id]);

  const value = useMemo<AuthContextValue>(() => {
    const isSuperAdmin =
      Boolean(profile?.is_active) && profile?.system_role === SYSTEM_ROLES.SUPERADMIN;
    const isPresident =
      Boolean(profile?.is_active) && profile?.system_role === SYSTEM_ROLES.PRESIDENT;

    return {
      session,
      profile,
      grantedPermissions,
      loading,
      isAuthenticated: Boolean(session?.user) && !biometricLocked,
      isPasswordRecovery,
      isSuperAdmin,
      isPresident,
      biometricAvailable,
      biometricMeta,
      hasPermission: (code: PermissionCode) =>
        hasEffectivePermission(profile, grantedPermissions, code),
      refreshProfile,
      signIn,
      signInWithBiometric,
      enableBiometric,
      disableBiometric,
      signUp,
      resetPassword,
      updatePassword,
      signOut,
    };
  }, [
    session,
    profile,
    grantedPermissions,
    loading,
    biometricLocked,
    isPasswordRecovery,
    biometricAvailable,
    biometricMeta,
    refreshProfile,
    signIn,
    signInWithBiometric,
    enableBiometric,
    disableBiometric,
    signUp,
    resetPassword,
    updatePassword,
    signOut,
  ]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuthController(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuthController debe usarse dentro de <AuthProvider>');
  }
  return ctx;
}
