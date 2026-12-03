import { describe, expect, it } from 'vitest';

import { loginSchema, registerSchema } from '../../src/features/auth/schemas';
import {
  createReportSchema,
  moderationActionSchema,
  sponsorshipInterestSchema,
} from '../../src/features/admin/schemas';
import {
  listingDraftSchema,
  listingPublishSchema,
} from '../../src/features/listings/schemas';
import {
  createInquirySchema,
  sendMessageSchema,
} from '../../src/features/messaging/schemas';

const validListing = {
  property_type: 'room',
  title: 'Habitación tranquila',
  city: 'Alcoy',
  zone: 'Centro',
  price_monthly: '420',
  expenses_included: true,
  expenses_detail: '',
  deposit_amount: '420',
  available_from: '2027-01-15',
  min_stay_months: '3',
  capacity: '1',
  is_furnished: true,
  features: {
    wifi: true,
    equipped_kitchen: true,
    washing_machine: false,
    elevator: false,
    heating: true,
    desk: true,
  },
  description: 'Habitación luminosa cerca del campus universitario.',
};

describe('esquemas de autenticación', () => {
  it('acepta login válido y rechaza correo incorrecto', () => {
    expect(loginSchema.safeParse({ email: 'estudiante@example.com', password: 'Lloa1234' }).success)
      .toBe(true);
    expect(loginSchema.safeParse({ email: 'correo-inválido', password: 'Lloa1234' }).success)
      .toBe(false);
  });

  it('valida coincidencia de contraseñas y aceptación de condiciones', () => {
    const registration = {
      fullName: 'Ana Estudiante',
      email: 'ana@example.com',
      password: 'Estudiante123',
      confirmPassword: 'Estudiante123',
      initialRole: 'student',
      acceptTerms: true,
    };

    expect(registerSchema.safeParse(registration).success).toBe(true);
    expect(
      registerSchema.safeParse({ ...registration, confirmPassword: 'Otra123', acceptTerms: false })
        .success,
    ).toBe(false);
  });
});

describe('esquemas de alojamientos', () => {
  it('acepta datos válidos y transforma importes numéricos', () => {
    const result = listingDraftSchema.safeParse(validListing);
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.price_monthly).toBe(420);
    }
  });

  it('permite borradores incompletos pero exige descripción para publicar', () => {
    const draft = { ...validListing, description: '' };
    expect(listingDraftSchema.safeParse(draft).success).toBe(true);
    expect(listingPublishSchema.safeParse(draft).success).toBe(false);
    expect(
      listingDraftSchema.safeParse({ ...validListing, price_monthly: '-1' }).success,
    ).toBe(false);
  });
});

describe('esquemas de mensajería', () => {
  it('valida una consulta con UUIDs y fecha de visita ISO', () => {
    expect(
      createInquirySchema.safeParse({
        listingId: '20000000-0000-4000-8000-000000000001',
        ownerId: '10000000-0000-4000-8000-000000000001',
        message: '¿Sigue disponible la habitación?',
        requestedVisitDate: '2027-01-15T17:00:00.000Z',
      }).success,
    ).toBe(true);
    expect(
      createInquirySchema.safeParse({
        listingId: 'not-a-uuid',
        ownerId: '10000000-0000-4000-8000-000000000001',
        message: 'Hola',
      }).success,
    ).toBe(false);
  });

  it('rechaza mensajes vacíos o demasiado largos', () => {
    expect(sendMessageSchema.safeParse({ body: '  Hola  ' }).success).toBe(true);
    expect(sendMessageSchema.safeParse({ body: '   ' }).success).toBe(false);
    expect(sendMessageSchema.safeParse({ body: 'x'.repeat(2001) }).success).toBe(false);
  });
});

describe('esquemas de administración y comunidad', () => {
  it('acepta reportes predefinidos y rechaza motivos desconocidos', () => {
    const report = {
      targetType: 'listing',
      targetId: '20000000-0000-4000-8000-000000000001',
      reason: 'Información engañosa',
      details: 'La descripción necesita revisión.',
    };

    expect(createReportSchema.safeParse(report).success).toBe(true);
    expect(createReportSchema.safeParse({ ...report, reason: 'Otro motivo' }).success).toBe(false);
    expect(createReportSchema.safeParse({ ...report, details: 'x'.repeat(1001) }).success).toBe(false);
  });

  it('exige motivo suficiente en una acción de moderación', () => {
    expect(moderationActionSchema.safeParse({ reason: 'Revisión manual' }).success).toBe(true);
    expect(moderationActionSchema.safeParse({ reason: 'No' }).success).toBe(false);
  });

  it('valida intereses de estudiante y padrino con consentimiento', () => {
    const interest = {
      roleType: 'student',
      fullName: 'Ana Estudiante',
      email: 'ana@example.com',
      city: 'Alcoy',
      organization: '',
      message: '',
      consentAccepted: true,
    };

    expect(sponsorshipInterestSchema.safeParse(interest).success).toBe(true);
    expect(
      sponsorshipInterestSchema.safeParse({
        ...interest,
        roleType: 'sponsor',
        organization: 'Asociación local',
      }).success,
    ).toBe(true);
    expect(
      sponsorshipInterestSchema.safeParse({ ...interest, consentAccepted: false }).success,
    ).toBe(false);
  });
});
