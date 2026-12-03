/**
 * Render layers. The interactive and capture cameras see every layer, while the
 * contact-shadow camera only sees the default one: objects on VIEW_ONLY_LAYER (a frame
 * shown as a "not included" ghost) appear in the picture but cast no shadow.
 */
export const VIEW_ONLY_LAYER = 1;
