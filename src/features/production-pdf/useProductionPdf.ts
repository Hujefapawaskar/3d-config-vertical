import { useCallback, useRef, useState } from 'react';
import { useConfiguratorStoreApi } from '@/core/store/hooks';
import { quoteForConfiguration } from '@/features/production-pdf/currentQuote';
import { downloadBlob } from '@/features/production-pdf/downloadBlob';
import { generateProductionPdf } from '@/features/production-pdf/generateProductionPdf';
import { toast } from '@/ui/toast';

export type ProductionPdfStatus = 'idle' | 'working' | 'error';

/**
 * "Download proof (PDF)": builds the production sheet from the store at click time (so
 * it always documents the latest design without re-rendering on every edit) and
 * downloads it. Clicks while a document is being built are ignored.
 */
export function useProductionPdf(): { status: ProductionPdfStatus; download: () => Promise<void> } {
  const store = useConfiguratorStoreApi();
  const [status, setStatus] = useState<ProductionPdfStatus>('idle');
  const working = useRef(false);

  const download = useCallback(async () => {
    if (working.current) return;
    working.current = true;
    setStatus('working');
    try {
      const { product, configuration } = store.getState();
      const quote = await quoteForConfiguration(product, configuration);
      const { blob, fileName } = await generateProductionPdf({ product, configuration, quote });
      downloadBlob(blob, fileName);
      setStatus('idle');
      toast.success('Proof downloaded', fileName);
    } catch {
      setStatus('error');
      toast.error('The PDF could not be created', 'Please try again in a moment.');
    } finally {
      working.current = false;
    }
  }, [store]);

  return { status, download };
}
