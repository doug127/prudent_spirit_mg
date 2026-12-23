import { useEffect, useMemo, useState } from 'react';
import { userModel } from '../models/userModel';
import { normalizeError, type AppError } from '../services/errorService';
import type { Motorcycle, ProfileWithRank } from '../models/types';

export interface EmergencyPhoneLinks {
  display: string;
  telHref: string;
  whatsappHref: string;
}

export function buildEmergencyPhoneLinks(
  phone: string | null | undefined
): EmergencyPhoneLinks | null {
  if (!phone || !phone.trim()) return null;
  const digits = phone.replace(/\D/g, '');
  if (!digits) return null;

  return {
    display: phone.trim(),
    telHref: `tel:+${digits}`,
    whatsappHref: `https://wa.me/${digits}`,
  };
}

export function useMemberSummaryController(member: ProfileWithRank | null) {
  const [motorcycles, setMotorcycles] = useState<Motorcycle[]>([]);
  const [loadingBikes, setLoadingBikes] = useState(false);
  const [error, setError] = useState<AppError | null>(null);

  useEffect(() => {
    if (!member) {
      setMotorcycles([]);
      setError(null);
      setLoadingBikes(false);
      return;
    }

    let cancelled = false;
    setLoadingBikes(true);
    setError(null);

    userModel
      .listUserMotorcycles(member.id)
      .then((bikes) => {
        if (!cancelled) setMotorcycles(bikes);
      })
      .catch((err) => {
        if (!cancelled) {
          setError(normalizeError(err, 'MemberSummary.loadMotorcycles'));
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingBikes(false);
      });

    return () => {
      cancelled = true;
    };
  }, [member]);

  const phoneLinks = useMemo(
    () => buildEmergencyPhoneLinks(member?.phone),
    [member?.phone]
  );

  return {
    motorcycles,
    loadingBikes,
    error,
    phoneLinks,
  };
}
