import { generateProductionPdf, type ProductionPdfInput } from '@/features/production-pdf';
import { api } from '@/services/api';

/** Generous: the proof renders product shots and every panel, which takes a while on slow devices. */
const PROOF_TIMEOUT_MS = 30_000;

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`Timed out after ${ms} ms`)), ms);
    promise.then(resolve, reject).finally(() => clearTimeout(timer));
  });
}

/**
 * Generates the production PDF and stores it with the saved design. Resolves to its URL,
 * or to undefined when it could not be attached: the sale never waits on the proof, because
 * production can regenerate it from the configuration id.
 */
export async function attachProductionProof(input: ProductionPdfInput): Promise<string | undefined> {
  try {
    const pdf = await withTimeout(generateProductionPdf(input), PROOF_TIMEOUT_MS);
    const document = await api.productionDocuments.upload(input.configuration.id, pdf.blob, pdf.fileName);
    return document.url;
  } catch {
    return undefined;
  }
}
