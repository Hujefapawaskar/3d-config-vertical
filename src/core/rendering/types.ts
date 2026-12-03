/** Both on-screen and offscreen 2D contexts expose the same drawing API. */
export type Ctx2D = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;

/** Resolves an asset id to something drawable (undefined while it is still loading). */
export type ImageLookup = (assetId: string) => CanvasImageSource | undefined;
