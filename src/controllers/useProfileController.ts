import { useCallback, useEffect, useState } from 'react';
import { userModel } from '../models/userModel';
import { compressAvatarToWebP } from '../services/imageCompressionService';
import { useAuthController } from './AuthContext';
import type { Motorcycle } from '../models/types';

export function useProfileController() {
  const { profile, refreshProfile } = useAuthController();
  const [motorcycles, setMotorcycles] = useState<Motorcycle[]>([]);
  const [loadingBikes, setLoadingBikes] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const loadMotorcycles = useCallback(async () => {
    if (!profile?.id) return;
    setLoadingBikes(true);
    try {
      const bikes = await userModel.listUserMotorcycles(profile.id);
      setMotorcycles(bikes);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error cargando motocicletas');
    } finally {
      setLoadingBikes(false);
    }
  }, [profile?.id]);

  useEffect(() => {
    void loadMotorcycles();
  }, [loadMotorcycles]);

  const updateProfile = useCallback(
    async (payload: { full_name: string; biker_nickname: string; phone: string }) => {
      if (!profile?.id) return;
      setSaving(true);
      setError(null);
      setFeedback(null);
      try {
        await userModel.updateOwnProfile(profile.id, {
          full_name: payload.full_name,
          biker_nickname: payload.biker_nickname || null,
          phone: payload.phone || null,
        });
        await refreshProfile();
        setFeedback('Perfil actualizado correctamente.');
      } catch (err) {
        setError(err instanceof Error ? err.message : 'No se pudo actualizar el perfil');
      } finally {
        setSaving(false);
      }
    },
    [profile?.id, refreshProfile]
  );

  const uploadAvatar = useCallback(
    async (file: File) => {
      if (!profile?.id) return;
      setSaving(true);
      setError(null);
      setFeedback(null);
      try {
        const compressed = await compressAvatarToWebP(file);
        const publicUrl = await userModel.uploadAvatar(profile.id, compressed);
        await userModel.updateOwnProfile(profile.id, {
          full_name: profile.full_name,
          biker_nickname: profile.biker_nickname,
          phone: profile.phone,
          avatar_url: publicUrl,
        });
        await refreshProfile();
        setFeedback('Foto de perfil actualizada.');
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Error subiendo avatar');
      } finally {
        setSaving(false);
      }
    },
    [profile, refreshProfile]
  );

  const addMotorcycle = useCallback(
    async (payload: {
      brand: string;
      model: string;
      displacement_cc: number | null;
      plate_number: string;
      is_primary: boolean;
    }) => {
      if (!profile?.id) return false;
      setSaving(true);
      setError(null);
      try {
        await userModel.createMotorcycle({
          userId: profile.id,
          brand: payload.brand,
          model: payload.model,
          displacement_cc: payload.displacement_cc,
          plate_number: payload.plate_number || null,
          is_primary: motorcycles.length === 0 ? true : payload.is_primary,
        });
        await loadMotorcycles();
        setFeedback('Motocicleta agregada.');
        return true;
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Error agregando moto');
        return false;
      } finally {
        setSaving(false);
      }
    },
    [profile?.id, motorcycles.length, loadMotorcycles]
  );

  const setPrimaryBike = useCallback(
    async (motorcycleId: string) => {
      if (!profile?.id) return;
      setSaving(true);
      setError(null);
      try {
        await userModel.setPrimaryMotorcycle(profile.id, motorcycleId);
        await loadMotorcycles();
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Error cambiando moto principal');
      } finally {
        setSaving(false);
      }
    },
    [profile?.id, loadMotorcycles]
  );

  const deleteBike = useCallback(
    async (motorcycleId: string) => {
      setSaving(true);
      setError(null);
      try {
        await userModel.deleteMotorcycle(motorcycleId);
        await loadMotorcycles();
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Error eliminando moto');
      } finally {
        setSaving(false);
      }
    },
    [loadMotorcycles]
  );

  return {
    profile,
    motorcycles,
    loadingBikes,
    saving,
    error,
    feedback,
    updateProfile,
    uploadAvatar,
    addMotorcycle,
    setPrimaryBike,
    deleteBike,
  };
}
