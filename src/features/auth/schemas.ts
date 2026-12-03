import { z } from 'zod';

export const loginSchema = z.object({
  email: z.email('Introduce un correo electrónico válido.'),
  password: z.string().min(6, 'La contraseña debe tener al menos 6 caracteres.'),
});

export const forgotPasswordSchema = z.object({
  email: z.email('Introduce un correo electrónico válido.'),
});

export const profileSchema = z.object({
  fullName: z.string().trim().min(2, 'El nombre debe tener al menos 2 caracteres.'),
  city: z.string().trim().min(2, 'Introduce una ciudad válida.'),
  phone: z.string().trim(),
});

export const registerSchema = z
  .object({
    fullName: z.string().trim().min(2, 'El nombre debe tener al menos 2 caracteres.'),
    email: z.email('Introduce un correo electrónico válido.'),
    password: z.string().min(8, 'La contraseña debe tener al menos 8 caracteres.'),
    confirmPassword: z.string(),
    initialRole: z.enum(['student', 'owner', 'sponsor']),
    acceptTerms: z.boolean().refine((accepted) => accepted, 'Debes aceptar las condiciones.'),
  })
  .refine((values) => values.password === values.confirmPassword, {
    path: ['confirmPassword'],
    message: 'Las contraseñas no coinciden.',
  });

export type LoginFormValues = z.input<typeof loginSchema>;
export type RegisterFormValues = z.input<typeof registerSchema>;

export function getFieldErrors(
  issues: readonly { path: PropertyKey[]; message: string }[],
): Record<string, string> {
  const errors: Record<string, string> = {};

  for (const issue of issues) {
    const field = issue.path[0];
    if (typeof field === 'string' && !errors[field]) {
      errors[field] = issue.message;
    }
  }

  return errors;
}

export function getAuthErrorMessage(message: string): string {
  const normalizedMessage = message.toLowerCase();

  if (normalizedMessage.includes('invalid login credentials')) {
    return 'El correo o la contraseña no son correctos.';
  }

  if (normalizedMessage.includes('email not confirmed')) {
    return 'Confirma tu correo electrónico antes de iniciar sesión.';
  }

  if (normalizedMessage.includes('user already registered')) {
    return 'Ya existe una cuenta con ese correo electrónico.';
  }

  if (normalizedMessage.includes('password should be at least')) {
    return 'La contraseña no cumple los requisitos mínimos.';
  }

  return 'No se pudo completar la operación. Inténtalo de nuevo.';
}
