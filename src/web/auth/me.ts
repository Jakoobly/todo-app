import { createContext, useContext } from 'react';
import type { Me } from '../../shared/account.ts';

export const MeContext = createContext<Me | null>(null);

/** The signed-in person. Only available inside AuthGate. */
export function useMe(): Me {
  const me = useContext(MeContext);
  if (!me) throw new Error('useMe needs AuthGate');
  return me;
}
