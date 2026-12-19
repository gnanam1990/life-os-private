import { createContext, useContext } from 'react';

// When private display is on, every amount and name is masked across Today,
// Receipt and the standard view (T26).
export const PrivateDisplayContext = createContext(false);

export function usePrivateDisplay(): boolean {
  return useContext(PrivateDisplayContext);
}

export function Masked({ children }: { children: string }) {
  const privateDisplay = usePrivateDisplay();
  return <span>{privateDisplay ? '\u2022\u2022\u2022' : children}</span>;
}
