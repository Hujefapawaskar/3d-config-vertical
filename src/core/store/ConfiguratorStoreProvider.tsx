import type { ReactNode } from 'react';
import type { ConfiguratorStore } from '@/core/store/configuratorStore';
import { ConfiguratorStoreContext } from '@/core/store/storeContext';

export function ConfiguratorStoreProvider({
  store,
  children,
}: {
  store: ConfiguratorStore;
  children: ReactNode;
}) {
  return <ConfiguratorStoreContext.Provider value={store}>{children}</ConfiguratorStoreContext.Provider>;
}
