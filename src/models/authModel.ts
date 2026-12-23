import type { AuthChangeEvent, Session } from '@supabase/supabase-js';
import { supabase } from './supabaseClient';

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

  async signInWithPassword(email: string, password: string) {
    const client = requireSupabase();
    const { data, error } = await client.auth.signInWithPassword({
      email: email.trim().toLowerCase(),
      password,
    });
    if (error) throw error;
    return data;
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

  async signOut() {
    const client = requireSupabase();
    const { error } = await client.auth.signOut();
    if (error) throw error;
  },
};
