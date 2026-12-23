import { QueryClient, queryOptions, useMutation, useQueryClient } from '@tanstack/react-query';
import { z } from 'zod';
import { type Me, meSchema } from '../../shared/account.ts';
import { api, ApiError } from '../api/client.ts';

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // An answer from the server is final, only a lost connection is worth another try.
      retry: (count, error) => count < 2 && !(error instanceof ApiError && error.status > 0),
    },
  },
});

/** The signed-in person, or null when nobody is signed in. */
export const meQuery = queryOptions({
  queryKey: ['me'],
  queryFn: async (): Promise<Me | null> => {
    try {
      return await api('/me', meSchema);
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) return null;
      throw error;
    }
  },
  staleTime: 60_000,
});

export const signIn = (body: { email: string; password: string }) =>
  api('/auth/sign-in/email', z.object({ twoFactorRedirect: z.boolean().optional() }), {
    method: 'POST',
    body,
  });

export type CodeKind = 'totp' | 'backup-code';

export const verifyCode = (kind: CodeKind, code: string) =>
  api(`/auth/two-factor/verify-${kind}`, z.unknown(), { method: 'POST', body: { code } });

const enrolmentSchema = z.object({ totpURI: z.string(), backupCodes: z.array(z.string()) });
export type Enrolment = z.infer<typeof enrolmentSchema>;

export const enableTwoFactor = (password: string) =>
  api('/auth/two-factor/enable', enrolmentSchema, { method: 'POST', body: { password } });

export function useSignOut() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: () => api('/auth/sign-out', z.unknown(), { method: 'POST', body: {} }),
    onSuccess: () => {
      // Nothing of this person may stay in memory for the next one.
      client.removeQueries({ predicate: ({ queryKey }) => queryKey[0] !== 'me' });
      client.setQueryData(meQuery.queryKey, null);
    },
  });
}
