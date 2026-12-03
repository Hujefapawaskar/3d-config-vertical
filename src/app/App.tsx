import { useEffect, useState } from 'react';
import { forgetDesignParam, resolveInitialConfiguration } from '@/app/bootstrap';
import { ConfiguratorShell } from '@/app/ConfiguratorShell';
import { ConfiguratorStoreProvider } from '@/core/store/ConfiguratorStoreProvider';
import { createConfiguratorStore, type ConfiguratorStore } from '@/core/store/configuratorStore';
import { startDraftAutosave } from '@/core/store/draftPersistence';
import { useEditorShortcuts } from '@/features/editor2d/useEditorShortcuts';
import { usePricingSync } from '@/features/pricing/usePricingSync';
import { getProduct } from '@/products';
import { getEmbedContext, postToHost, startAutoResize } from '@/services/embed/bridge';
import { Spinner } from '@/ui/Spinner';
import { toast } from '@/ui/toast';

/**
 * Composition root: picks the product (`?product=`), restores the configuration
 * (shared link → local draft → new), creates the store and wires the app-wide effects
 * (pricing, draft autosave, keyboard shortcuts, iframe embedding).
 */

type BootState = { status: 'loading' } | { status: 'ready'; store: ConfiguratorStore };

export function App() {
  const [boot, setBoot] = useState<BootState>({ status: 'loading' });

  useEffect(() => {
    let cancelled = false;
    const params = new URLSearchParams(window.location.search);
    const product = getProduct(params.get('product'));
    void resolveInitialConfiguration(product, params).then(({ configuration, source, notice }) => {
      if (cancelled) return;
      setBoot({ status: 'ready', store: createConfiguratorStore(product, configuration) });
      if (source === 'shared') {
        forgetDesignParam();
        toast.success('Saved design loaded');
      }
      if (notice) toast.info(notice);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (boot.status !== 'ready') return;
    const stopAutosave = startDraftAutosave(boot.store);
    const stopResize = startAutoResize();
    postToHost({ type: 'ready', payload: { productId: boot.store.getState().product.id } });
    // Development only: a handle for debugging and automated browser checks.
    if (import.meta.env.DEV) window.__configuratorStore = boot.store;
    return () => {
      stopAutosave();
      stopResize();
      if (import.meta.env.DEV) delete window.__configuratorStore;
    };
  }, [boot]);

  if (boot.status === 'loading') return <BootScreen />;

  return (
    <ConfiguratorStoreProvider store={boot.store}>
      <AppEffects />
      <ConfiguratorShell />
    </ConfiguratorStoreProvider>
  );
}

/** App-wide behaviours that need the store but render nothing. */
function AppEffects() {
  usePricingSync();
  useEditorShortcuts();
  return null;
}

function BootScreen() {
  const embedded = getEmbedContext().embedded;
  return (
    <div className={embedded ? 'grid h-[640px] place-items-center' : 'grid h-dvh place-items-center'}>
      <div className="text-ink-muted flex items-center gap-3 text-sm">
        <Spinner className="text-accent size-5" />
        Loading configurator…
      </div>
    </div>
  );
}
