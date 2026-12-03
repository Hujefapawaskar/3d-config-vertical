import { createContext } from 'react';
import type { ConfiguratorStore } from '@/core/store/configuratorStore';

/** React context carrying the per-product configurator store. */
export const ConfiguratorStoreContext = createContext<ConfiguratorStore | null>(null);
