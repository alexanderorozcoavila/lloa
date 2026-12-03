import { z } from 'zod';

export const createInquirySchema = z.object({
  listingId: z.uuid('El alojamiento no es válido.'),
  ownerId: z.uuid('El anunciante no es válido.'),
  message: z
    .string()
    .trim()
    .min(5, 'El mensaje debe tener al menos 5 caracteres.')
    .max(2000, 'El mensaje no puede superar los 2000 caracteres.'),
  requestedVisitDate: z.union([z.literal(''), z.iso.datetime()]).optional(),
});

export const sendMessageSchema = z.object({
  body: z.string().trim().min(1, 'Escribe un mensaje.').max(2000, 'El mensaje no puede superar los 2000 caracteres.'),
});

export type CreateInquiryPayload = z.input<typeof createInquirySchema>;
export type SendMessagePayload = z.input<typeof sendMessageSchema>;
