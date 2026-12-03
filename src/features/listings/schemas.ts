import { z } from 'zod';

const nonNegativeAmount = z
  .string()
  .trim()
  .min(1, 'Introduce un importe.')
  .transform(Number)
  .pipe(z.number().finite().min(0, 'El importe no puede ser negativo.'));

const optionalAmount = z
  .union([z.literal(''), nonNegativeAmount])
  .transform((value) => (value === '' ? undefined : value));

const positiveInteger = z
  .string()
  .trim()
  .min(1, 'Introduce un número.')
  .transform(Number)
  .pipe(z.number().int('Debe ser un número entero.').min(1, 'Debe ser al menos 1.'));

const optionalPositiveInteger = z
  .union([z.literal(''), positiveInteger])
  .transform((value) => (value === '' ? undefined : value));

const optionalDate = z
  .union([z.literal(''), z.iso.date('Usa el formato AAAA-MM-DD.')])
  .transform((value) => (value === '' ? undefined : value));

const optionalText = z.string().trim().transform((value) => value || undefined);

export const listingFeaturesSchema = z.object({
  wifi: z.boolean(),
  equipped_kitchen: z.boolean(),
  washing_machine: z.boolean(),
  elevator: z.boolean(),
  heating: z.boolean(),
  desk: z.boolean(),
});

const listingFields = {
  property_type: z.enum(['room', 'studio', 'apartment']),
  title: z.string().trim().min(5, 'El título debe tener al menos 5 caracteres.').max(100),
  city: z.string().trim().min(1, 'Introduce una ciudad.').default('Alcoy'),
  zone: z.string().trim().min(1, 'Indica la zona o barrio.'),
  price_monthly: nonNegativeAmount,
  expenses_included: z.boolean(),
  expenses_detail: optionalText,
  deposit_amount: optionalAmount,
  available_from: optionalDate,
  min_stay_months: optionalPositiveInteger,
  capacity: positiveInteger,
  is_furnished: z.boolean(),
  features: listingFeaturesSchema,
  description: z.string().trim(),
};

export const listingDraftSchema = z.object(listingFields);

export const listingPublishSchema = listingDraftSchema.superRefine((listing, context) => {
  if (listing.description.length < 20) {
    context.addIssue({
      code: 'custom',
      path: ['description'],
      message: 'La descripción debe tener al menos 20 caracteres para publicar.',
    });
  }
});

export type ListingFormValues = z.input<typeof listingDraftSchema>;
export type ListingData = z.output<typeof listingDraftSchema>;
