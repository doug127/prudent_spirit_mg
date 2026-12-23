import type { AuthChangeEvent, Session } from '@supabase/supabase-js';
import { supabase } from './supabaseClient';
import { AppError } from '../services/errorService';

function requireSupabase() {
  if (!supabase) {
    throw new Error('Supabase no está configurado. Verifica tu archivo .env.');
  }
  return supabase;
}

export const authModel = {
  async getSession(): Promise<Session | null> {
    if (!supabase) return null;
    const { data, error } = await supabase.auth.getSession();
    if (error) throw error;
    return data.session;
  },

  onAuthStateChange(callback: (event: AuthChangeEvent, session: Session | null) => void) {
    if (!supabase) {
      return { unsubscribe: () => {} };
    }
    const { data } = supabase.auth.onAuthStateChange(callback);
    return data.subscription;
  },

  async resolveEmailFromIdentifier(identifier: string): Promise<string | null> {
    const clean = identifier.trim();
    if (!clean) return null;
    if (clean.includes('@')) return clean.toLowerCase();

    const client = requireSupabase();
    const { data, error } = await client.rpc('resolve_login_email', {
      p_identifier: clean,
    });
    if (error) throw error;
    return typeof data === 'string' && data.length > 0 ? data : null;
  },

  async signInWithIdentifier(identifier: string, password: string) {
    const client = requireSupabase();
    const resolvedEmail = await this.resolveEmailFromIdentifier(identifier);

    if (!resolvedEmail) {
      throw new AppError({
        code: 'AUTH_INVALID_CREDENTIALS',
        message: 'Correo, apodo o contraseña incorrectos.',
        hint: 'Verifica tu correo o apodo de carretera exacto y tu contraseña.',
        context: 'Auth.login',
        status: 400,
        rawMessage: 'Invalid login credentials (nickname not found)',
      });
    }

    const { data, error } = await client.auth.signInWithPassword({
      email: resolvedEmail,
      password,
    });
    if (error) throw error;
    return data;
  },

  async verifyActiveBiometricSession(expectedUserId: string): Promise<Session> {
    const client = requireSupabase();
    const { data: sessionData, error: sessionErr } = await client.auth.getSession();
    if (sessionErr || !sessionData.session) {
      throw new AppError({
        code: 'BIOMETRIC_SESSION_EXPIRED',
        message: 'La sesión biométrica expiró en este navegador.',
        hint: 'Inicia sesión una vez con tu correo o apodo y contraseña y vuelve a activar tu huella/Face ID en Perfil.',
        context: 'Auth.biometricLogin',
        status: 401,
        rawMessage: sessionErr?.message || 'No active Supabase session in storage',
      });
    }

    const { data: userData, error: userErr } = await client.auth.getUser();
    if (userErr || !userData.user || userData.user.id !== expectedUserId) {
      throw new AppError({
        code: 'BIOMETRIC_SESSION_EXPIRED',
        message: 'La sesión biométrica ya no es válida en el servidor.',
        hint: 'Inicia sesión con tu correo o apodo y contraseña para renovarla.',
        context: 'Auth.biometricLogin',
        status: 401,
        rawMessage: userErr?.message || 'Server user validation mismatch',
      });
    }

    const { data: latestSession } = await client.auth.getSession();
    return latestSession.session ?? sessionData.session;
  },

  async registerBiometricCredential(params: {
    userId: string;
    credentialId: string;
    deviceLabel: string;
  }) {
    const client = requireSupabase();
    const { error } = await client.from('biometric_credentials').upsert(
      {
        user_id: params.userId,
        credential_id: params.credentialId,
        device_label: params.deviceLabel,
        last_used_at: new Date().toISOString(),
      },
      { onConflict: 'credential_id' }
    );
    if (error) throw error;
  },

  async touchBiometricCredential(credentialId: string) {
    if (!supabase) return;
    await supabase
      .from('biometric_credentials')
      .update({ last_used_at: new Date().toISOString() })
      .eq('credential_id', credentialId);
  },

  async removeBiometricCredential(credentialId: string) {
    if (!supabase) return;
    await supabase
      .from('biometric_credentials')
      .delete()
      .eq('credential_id', credentialId);
  },

  async signUp(params: {
    email: string;
    password: string;
    fullName: string;
    bikerNickname?: string;
  }) {
    const client = requireSupabase();
    const { data, error } = await client.auth.signUp({
      email: params.email.trim().toLowerCase(),
      password: params.password,
      options: {
        data: {
          full_name: params.fullName.trim(),
          biker_nickname: params.bikerNickname?.trim() || null,
        },
      },
    });
    if (error) throw error;
    return data;
  },

  async resetPassword(email: string) {
    const client = requireSupabase();
    const { error } = await client.auth.resetPasswordForEmail(
      email.trim().toLowerCase(),
      {
        redirectTo: `${window.location.origin}/reset-password`,
      }
    );
    if (error) throw error;
  },

  async updatePassword(newPassword: string) {
    const client = requireSupabase();
    const { error } = await client.auth.updateUser({
      password: newPassword,
    });
    if (error) throw error;
  },

  async signOut(scope: 'global' | 'local' = 'local') {
    const client = requireSupabase();
    const { error } = await client.auth.signOut({ scope });
    if (error) throw error;
  },
};
