/**
 * Imperative bridge out of the 3D canvas. The viewer registers an implementation while
 * mounted; other features (production PDF, cart preview image) call it without knowing
 * anything about three.js.
 */

export interface ViewPreset {
  id: string;
  label: string;
  /** 0° = looking at the front (+Z) side; 90° = looking at the right (+X) side. */
  azimuthDeg: number;
  /** 0° = horizontal, 90° = straight down. */
  elevationDeg: number;
}

export interface CapturedView {
  id: string;
  label: string;
  /** JPEG or PNG data URL. */
  dataUrl: string;
  width: number;
  height: number;
}

export interface ViewerApi {
  /**
   * Renders clean product shots (no editor highlights, fixed angles) at the given pixel
   * size, restoring the interactive camera afterwards.
   */
  captureViews(
    presets: readonly ViewPreset[],
    size: { width: number; height: number },
  ): Promise<CapturedView[]>;
}

export const DEFAULT_VIEW_PRESETS: readonly ViewPreset[] = [
  { id: 'front-left', label: 'Front ¾ view', azimuthDeg: -38, elevationDeg: 16 },
  { id: 'back-right', label: 'Back ¾ view', azimuthDeg: 142, elevationDeg: 16 },
  { id: 'front', label: 'Front', azimuthDeg: 0, elevationDeg: 8 },
  { id: 'top', label: 'Top', azimuthDeg: 0, elevationDeg: 78 },
];

let registered: ViewerApi | null = null;

export function registerViewerApi(api: ViewerApi | null): void {
  registered = api;
}

export function getViewerApi(): ViewerApi | null {
  return registered;
}
