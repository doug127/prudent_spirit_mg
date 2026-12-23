import { createValidationError } from './errorService';

export const INPUT_LIMITS = {
  FULL_NAME_MIN: 2,
  FULL_NAME_MAX: 70,
  NICKNAME_MAX: 20,
  PHONE_VE_MAX: 20,
  RANK_NAME_MAX: 40,
  BIKE_TEXT_MAX: 40,
  PLATE_MAX: 12,
  ANNOUNCEMENT_TITLE_MAX: 100,
  ANNOUNCEMENT_BODY_MAX: 1500,
  ANNOUNCEMENT_LOCATION_MAX: 120,
  RIDE_TITLE_MAX: 80,
  RIDE_DESCRIPTION_MAX: 800,
  WAYPOINT_NAME_MAX: 90,
  MILEAGE_NOTES_MAX: 300,
  REVIEW_NOTES_MAX: 250,
} as const;

const FULL_NAME_REGEX = /^[A-Za-zÁÉÍÓÚáéíóúÑñÜü]+(?: [A-Za-zÁÉÍÓÚáéíóúÑñÜü]+)*$/;
const NICKNAME_REGEX = /^[A-Za-z0-9ÁÉÍÓÚáéíóúÑñÜü]+(?:[ -][A-Za-z0-9ÁÉÍÓÚáéíóúÑñÜü]+)*$/;
const CLEAN_LABEL_REGEX = /^[A-Za-z0-9ÁÉÍÓÚáéíóúÑñÜü]+(?:[ /.-][A-Za-z0-9ÁÉÍÓÚáéíóúÑñÜü]+)*$/;
const PLATE_REGEX = /^[A-Za-z0-9-]{3,12}$/;

// Operadoras móviles de Venezuela: 412, 414, 416, 422, 424, 426 + 7 dígitos
const VE_PHONE_DIGITS_REGEX = /^(412|414|416|422|424|426)(\d{7})$/;

function collapseSpaces(value: string): string {
  return value.trim().replace(/\s+/g, ' ');
}

export function validateFullName(raw: string, context = 'Validation.fullName'): string {
  const clean = collapseSpaces(raw);

  if (clean.length < INPUT_LIMITS.FULL_NAME_MIN) {
    throw createValidationError(
      `El nombre completo debe tener al menos ${INPUT_LIMITS.FULL_NAME_MIN} caracteres.`,
      context
    );
  }

  if (clean.length > INPUT_LIMITS.FULL_NAME_MAX) {
    throw createValidationError(
      `El nombre completo no puede superar los ${INPUT_LIMITS.FULL_NAME_MAX} caracteres.`,
      context
    );
  }

  if (!FULL_NAME_REGEX.test(clean)) {
    throw createValidationError(
      'El nombre completo solo puede contener letras y espacios (sin números ni símbolos raros).',
      context
    );
  }

  return clean;
}

export function validateBikerNickname(
  raw: string | null | undefined,
  context = 'Validation.nickname'
): string | null {
  if (!raw || !raw.trim()) return null;
  const clean = collapseSpaces(raw);

  if (clean.length > INPUT_LIMITS.NICKNAME_MAX) {
    throw createValidationError(
      `El apodo motero no puede superar los ${INPUT_LIMITS.NICKNAME_MAX} caracteres.`,
      context
    );
  }

  if (!NICKNAME_REGEX.test(clean)) {
    throw createValidationError(
      'El apodo solo permite letras, números, espacios o guion (sin símbolos raros).',
      context
    );
  }

  return clean;
}

export function validateVenezuelanPhone(
  raw: string | null | undefined,
  context = 'Validation.phoneVE'
): string | null {
  if (!raw || !raw.trim()) return null;

  const trimmed = raw.trim();
  if (!/^[+\d\s()-]+$/.test(trimmed)) {
    throw createValidationError(
      'El teléfono contiene símbolos no válidos. Usa formato venezolano, ej: 0412-1234567 o +58 412-1234567.',
      context
    );
  }

  let digits = trimmed.replace(/\D/g, '');

  if (digits.startsWith('58')) {
    digits = digits.slice(2);
  }
  if (digits.startsWith('0')) {
    digits = digits.slice(1);
  }

  const match = digits.match(VE_PHONE_DIGITS_REGEX);
  if (!match) {
    throw createValidationError(
      'Número venezolano inválido. Debe iniciar con 0412, 0414, 0416, 0422, 0424 o 0426 seguido de 7 dígitos (ej: 0412-1234567).',
      context
    );
  }

  const [, operator, subscriber] = match;
  return `+58 ${operator}-${subscriber}`;
}

export function validateRankName(raw: string, context = 'Validation.rankName'): string {
  const clean = collapseSpaces(raw);

  if (clean.length < 2 || clean.length > INPUT_LIMITS.RANK_NAME_MAX) {
    throw createValidationError(
      `El nombre del rango debe tener entre 2 y ${INPUT_LIMITS.RANK_NAME_MAX} caracteres.`,
      context
    );
  }

  if (!CLEAN_LABEL_REGEX.test(clean)) {
    throw createValidationError(
      'El nombre del rango contiene símbolos no permitidos.',
      context
    );
  }

  return clean;
}

export function validateMotorcycleFields(
  params: {
    brand: string;
    model: string;
    displacement_cc: number | null;
    plate_number: string;
  },
  context = 'Validation.motorcycle'
) {
  const brand = collapseSpaces(params.brand);
  const model = collapseSpaces(params.model);

  if (brand.length < 2 || brand.length > INPUT_LIMITS.BIKE_TEXT_MAX || !CLEAN_LABEL_REGEX.test(brand)) {
    throw createValidationError(
      `La marca debe tener entre 2 y ${INPUT_LIMITS.BIKE_TEXT_MAX} caracteres sin símbolos raros.`,
      context
    );
  }

  if (model.length < 1 || model.length > INPUT_LIMITS.BIKE_TEXT_MAX || !CLEAN_LABEL_REGEX.test(model)) {
    throw createValidationError(
      `El modelo debe tener entre 1 y ${INPUT_LIMITS.BIKE_TEXT_MAX} caracteres sin símbolos raros.`,
      context
    );
  }

  if (
    params.displacement_cc !== null &&
    (!Number.isInteger(params.displacement_cc) ||
      params.displacement_cc < 50 ||
      params.displacement_cc > 3000)
  ) {
    throw createValidationError(
      'La cilindrada debe ser un número entero entre 50 cc y 3000 cc.',
      context
    );
  }

  let plate_number: string | null = null;
  if (params.plate_number.trim()) {
    const cleanPlate = params.plate_number.trim().toUpperCase();
    if (!PLATE_REGEX.test(cleanPlate)) {
      throw createValidationError(
        'La placa solo permite letras, números y guion (entre 3 y 12 caracteres).',
        context
      );
    }
    plate_number = cleanPlate;
  }

  return {
    brand,
    model,
    displacement_cc: params.displacement_cc,
    plate_number,
  };
}

export function validateAnnouncementFields(
  params: {
    title: string;
    body: string;
    location_name?: string;
  },
  context = 'Validation.announcement'
) {
  const title = collapseSpaces(params.title);
  const body = params.body.trim();
  const locationRaw = params.location_name ? collapseSpaces(params.location_name) : '';

  if (title.length < 3 || title.length > INPUT_LIMITS.ANNOUNCEMENT_TITLE_MAX) {
    throw createValidationError(
      `El título del anuncio debe tener entre 3 y ${INPUT_LIMITS.ANNOUNCEMENT_TITLE_MAX} caracteres.`,
      context
    );
  }

  if (body.length < 5 || body.length > INPUT_LIMITS.ANNOUNCEMENT_BODY_MAX) {
    throw createValidationError(
      `El mensaje del anuncio debe tener entre 5 y ${INPUT_LIMITS.ANNOUNCEMENT_BODY_MAX} caracteres.`,
      context
    );
  }

  if (locationRaw.length > INPUT_LIMITS.ANNOUNCEMENT_LOCATION_MAX) {
    throw createValidationError(
      `La ubicación no puede superar los ${INPUT_LIMITS.ANNOUNCEMENT_LOCATION_MAX} caracteres.`,
      context
    );
  }

  return {
    title,
    body,
    location_name: locationRaw || null,
  };
}

export function validateRideFields(
  params: {
    title: string;
    description?: string;
    meetupAt: string;
    departureAt: string;
  },
  context = 'Validation.ride'
) {
  const title = collapseSpaces(params.title);
  const description = params.description?.trim() || null;

  if (title.length < 3 || title.length > INPUT_LIMITS.RIDE_TITLE_MAX) {
    throw createValidationError(
      `El nombre de la rodada debe tener entre 3 y ${INPUT_LIMITS.RIDE_TITLE_MAX} caracteres.`,
      context
    );
  }

  if (description && description.length > INPUT_LIMITS.RIDE_DESCRIPTION_MAX) {
    throw createValidationError(
      `Las indicaciones no pueden superar los ${INPUT_LIMITS.RIDE_DESCRIPTION_MAX} caracteres.`,
      context
    );
  }

  if (!params.meetupAt || !params.departureAt) {
    throw createValidationError(
      'Debes indicar la hora de encuentro y la hora de salida (KSU).',
      context
    );
  }

  const meetupMs = new Date(params.meetupAt).getTime();
  const departureMs = new Date(params.departureAt).getTime();

  if (Number.isNaN(meetupMs) || Number.isNaN(departureMs)) {
    throw createValidationError('Las fechas de encuentro o salida no son válidas.', context);
  }

  if (departureMs < meetupMs) {
    throw createValidationError(
      'La hora de salida (KSU) debe ser igual o posterior a la hora de concentración.',
      context
    );
  }

  return {
    title,
    description,
    meetupAtIso: new Date(params.meetupAt).toISOString(),
    departureAtIso: new Date(params.departureAt).toISOString(),
  };
}

export function validateRejectionReason(
  raw: string,
  context = 'Validation.mileageReject'
): string {
  const clean = collapseSpaces(raw);
  if (clean.length < 4 || clean.length > INPUT_LIMITS.REVIEW_NOTES_MAX) {
    throw createValidationError(
      `Debes escribir un motivo de rechazo (entre 4 y ${INPUT_LIMITS.REVIEW_NOTES_MAX} caracteres).`,
      context
    );
  }
  return clean;
}
