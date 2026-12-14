import { z } from 'zod';

import type { RegisterRequest } from '../../../types/domain';

export const loginSchema = z.object({
  usernameOrEmail: z
    .string()
    .trim()
    .min(1, 'Username or email is required'),
  password: z
    .string()
    .min(1, 'Password is required'),
});

export type LoginFormValues = z.infer<typeof loginSchema>;

export const registerSchema = z
  .object({
    fullName: z.string().trim().max(100, 'Full name is too long').optional(),
    username: z
      .string()
      .trim()
      .min(3, 'Username must be at least 3 characters')
      .max(100, 'Username must be at most 100 characters'),
    email: z
      .string()
      .trim()
      .min(1, 'Email is required')
      .email('Please enter a valid email address'),
    password: z
      .string()
      .min(6, 'Password must be at least 6 characters'),
    confirmPassword: z
      .string()
      .min(1, 'Please confirm your password'),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

export type RegisterFormValues = z.infer<typeof registerSchema>;

export function toRegisterRequest(values: RegisterFormValues): RegisterRequest {
  const payload: RegisterRequest = {
    username: values.username.trim(),
    email: values.email.trim(),
    password: values.password,
  };

  const trimmedFullName = values.fullName?.trim();
  if (trimmedFullName) {
    payload.fullName = trimmedFullName;
  }

  return payload;
}
