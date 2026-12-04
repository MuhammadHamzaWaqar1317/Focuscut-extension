import { useMemo, type ReactNode } from 'react';
import { Provider } from 'react-redux';
import { createAppStore } from '@/store';

/** Creates the Redux store once per page and provides it. */
export function AppShell({ children }: { children: ReactNode }) {
  const store = useMemo(() => createAppStore(), []);
  return <Provider store={store}>{children}</Provider>;
}
