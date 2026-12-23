import { useCallback, useEffect, useState } from 'react';
import { userModel } from '../models/userModel';
import { compressAvatarToWebP } from '../services/imageCompressionService';
import { normalizeError, type AppError } from '../services/errorService';
import {
  validateBikerNickname,
  validateFullName,
  validateMotorcycleFields,
  validateVenezuelanPhone,
} from '../services/validationService';
import { useAuthController } from './AuthContext';
import type { Motorcycle } from '../models/types';

export function useProfileController() {
  const { profile, refreshProfile } = useAuthController();
  const [motorcycles, setMotorcycles] = useState<Motorcycle[]>([]);
  const [loadingBikes, setLoadingBikes] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<AppError | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const loadMotorcycles = useCallback(async () => {
    if (!profile?.id) return;
    setLoadingBikes(true);
    try {
      const bikes = await userModel.listUserMotorcycles(profile.id);
      setMotorcycles(bikes);
    } catch (err) {
      setError(normalizeError(err, 'Profile.loadMotorcycles'));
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
        const validFullName = validateFullName(payload.full_name, 'Profile.updateProfile');
        const validNickname = validateBikerNickname(
          payload.biker_nickname,
          'Profile.updateProfile'
        );
        const validPhone = validateVenezuelanPhone(payload.phone, 'Profile.updateProfile');

        await userModel.updateOwnProfile(profile.id, {
          full_name: validFullName,
          biker_nickname: validNickname,
          phone: validPhone,
        });
        await refreshProfile();
        setFeedback('Perfil actualizado correctamente.');
      } catch (err) {
        setError(normalizeError(err, 'Profile.updateProfile'));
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
        setError(normalizeError(err, 'Profile.uploadAvatar'));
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
        const validBike = validateMotorcycleFields(
          {
            brand: payload.brand,
            model: payload.model,
            displacement_cc: payload.displacement_cc,
            plate_number: payload.plate_number,
          },
          'Profile.addMotorcycle'
        );

        await userModel.createMotorcycle({
          userId: profile.id,
          brand: validBike.brand,
          model: validBike.model,
          displacement_cc: validBike.displacement_cc,
          plate_number: validBike.plate_number,
          is_primary: motorcycles.length === 0 ? true : payload.is_primary,
        });
        await loadMotorcycles();
        setFeedback('Motocicleta agregada.');
        return true;
      } catch (err) {
        setError(normalizeError(err, 'Profile.addMotorcycle'));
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
        setError(normalizeError(err, 'Profile.setPrimaryBike'));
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
        setError(normalizeError(err, 'Profile.deleteBike'));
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
