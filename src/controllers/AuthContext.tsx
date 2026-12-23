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
  hasPermission: (code: PermissionCode) => boolean;
  refreshProfile: () => Promise<void>;
  signIn: (email: string, password: string) => Promise<void>;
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

  const signIn = useCallback(async (email: string, password: string) => {
    await authModel.signInWithPassword(email, password);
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
    await authModel.signOut();
    setIsPasswordRecovery(false);
    setProfile(null);
    setGrantedPermissions([]);
  }, []);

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
      isAuthenticated: Boolean(session?.user),
      isPasswordRecovery,
      isSuperAdmin,
      isPresident,
      hasPermission: (code: PermissionCode) =>
        hasEffectivePermission(profile, grantedPermissions, code),
      refreshProfile,
      signIn,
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
    isPasswordRecovery,
    refreshProfile,
    signIn,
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
