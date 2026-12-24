import { ChevronRight, type LucideIcon } from 'lucide-react';
import { Link } from 'react-router';

type LinkRowProps = { to: string; icon: LucideIcon; label: string };

/** One line that leads to another page. Belongs into a card. */
export const LinkRow = ({ to, icon: Icon, label }: LinkRowProps) => (
  <Link to={to} className="flex min-h-14 items-center gap-3 px-4">
    <Icon aria-hidden size={20} className="shrink-0" />
    <span className="flex-1">{label}</span>
    <ChevronRight aria-hidden size={18} className="text-secondary" />
  </Link>
);
