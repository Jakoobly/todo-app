import { CircleAlert, LoaderCircle, type LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { t } from '../i18n/language.ts';
import { Button } from './Button.tsx';

type EmptyStateProps = { icon: LucideIcon; title: string; children: ReactNode };

export function EmptyState({ icon: Icon, title, children }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center px-6 py-16 text-center">
      <Icon aria-hidden size={36} strokeWidth={1.5} className="text-secondary" />
      <p className="mt-4 font-medium">{title}</p>
      <p className="mt-1 max-w-xs text-secondary">{children}</p>
    </div>
  );
}

type ErrorMessageProps = { children: ReactNode; onRetry?: () => void };

export function ErrorMessage({ children, onRetry }: ErrorMessageProps) {
  return (
    <div
      role="alert"
      className="flex items-center gap-3 rounded-card bg-surface shadow-card px-4 py-3"
    >
      <CircleAlert aria-hidden size={20} className="shrink-0 text-danger" />
      <p className="min-w-0 flex-1">{children}</p>
      {onRetry && <Button onClick={onRetry}>{t('common.tryAgain')}</Button>}
    </div>
  );
}

export function Loading({ label = t('common.loading') }: { label?: string }) {
  return (
    <output className="flex items-center justify-center gap-2 py-8 text-secondary">
      <LoaderCircle aria-hidden size={20} className="animate-spin" />
      {label}
    </output>
  );
}
