import { z } from 'zod';

export const reportReasons = [
  'Información engañosa',
  'Posible estafa',
  'Contenido inapropiado',
  'Otro',
] as const;

export const createReportSchema = z.object({
  targetType: z.enum(['listing', 'user', 'inquiry']),
  targetId: z.uuid('El elemento que quieres reportar no es válido.'),
  reason: z.enum(reportReasons),
  details: z
    .string()
    .trim()
    .max(1000, 'Los detalles no pueden superar los 1000 caracteres.')
    .optional(),
});

export const moderationActionSchema = z.object({
  reason: z
    .string()
    .trim()
    .min(5, 'Explica el motivo con al menos 5 caracteres.')
    .max(1000, 'El motivo no puede superar los 1000 caracteres.'),
});

export const sponsorshipInterestSchema = z.object({
  roleType: z.enum(['student', 'sponsor']),
  fullName: z.string().trim().min(2, 'Introduce tu nombre.').max(150),
  email: z
    .string()
    .trim()
    .pipe(z.email('Introduce un correo electrónico válido.')),
  city: z.string().trim().min(2, 'Introduce tu ciudad.').max(120),
  organization: z
    .string()
    .trim()
    .max(150, 'El nombre de la organización no puede superar los 150 caracteres.')
    .optional(),
  message: z
    .string()
    .trim()
    .max(1000, 'El mensaje no puede superar los 1000 caracteres.')
    .optional(),
  consentAccepted: z.literal(true, 'Debes aceptar el uso de tus datos para recibir información.'),
});

export type CreateReportPayload = z.input<typeof createReportSchema>;
export type SponsorshipInterestPayload = z.input<typeof sponsorshipInterestSchema>;
