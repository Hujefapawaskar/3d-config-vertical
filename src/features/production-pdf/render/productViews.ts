import { COLORS } from '@/features/production-pdf/pdf/theme';
import { flattenToJpeg } from '@/features/production-pdf/render/jpeg';
import { DEFAULT_VIEW_PRESETS, getViewerApi, type CapturedView } from '@/features/viewer3d/viewerApi';

const CAPTURE_SIZE = { width: 1200, height: 900 };
/** Software-rendered WebGL can be slow; the sheet is never held up longer than this. */
const CAPTURE_TIMEOUT_MS = 20_000;

/**
 * Product shots for the cover: the caller's views, or fresh captures from the mounted 3D
 * viewer, as JPEGs. Resolves to [] when there is no viewer or capturing fails – the cover
 * then explains why the shots are missing instead of failing the whole document.
 */
export async function resolveProductViews(
  views: readonly CapturedView[] | undefined,
): Promise<CapturedView[]> {
  try {
    const source = views ?? (await captureFromViewer());
    return await Promise.all(
      source.map(async (view) => ({ ...view, dataUrl: await flattenToJpeg(view.dataUrl, COLORS.stage) })),
    );
  } catch {
    return [];
  }
}

async function captureFromViewer(): Promise<readonly CapturedView[]> {
  const viewer = getViewerApi();
  if (!viewer) return [];
  return withTimeout(viewer.captureViews(DEFAULT_VIEW_PRESETS, CAPTURE_SIZE), CAPTURE_TIMEOUT_MS);
}

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error(`Timed out after ${ms} ms`)), ms);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}
