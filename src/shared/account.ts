import { z } from 'zod';

export const passwordMinLength = 15;
export const passwordMaxLength = 128;

export const nameSchema = z.string().trim().min(1).max(80);
export const emailSchema = z.email().max(254).toLowerCase();
export const passwordSchema = z.string().min(passwordMinLength).max(passwordMaxLength);

export const roleSchema = z.enum(['admin', 'member']);

/** The signed-in person as the web app sees them. */
export const meSchema = z.object({
  id: z.string(),
  name: z.string(),
  email: z.string(),
  role: roleSchema,
  twoFactorEnabled: z.boolean(),
});
export type Me = z.infer<typeof meSchema>;

export const renameSchema = z.object({ name: nameSchema });

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1).max(passwordMaxLength),
  newPassword: passwordSchema,
});

/** Error code for administrators who still have to set up their second factor. */
export const secondFactorRequired = 'SECOND_FACTOR_REQUIRED';
