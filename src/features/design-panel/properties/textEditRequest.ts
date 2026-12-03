import { useCallback, useEffect, useState } from 'react';
import { onTextEditRequest } from '@/features/editor2d/events';

export interface TextEditRequest {
  layerId: string;
}

/**
 * The latest request to edit a text element's content (a double-click on the canvas, or
 * "Add text"). It is held until the text field of that element has taken focus – the
 * request usually arrives in the same tick as the selection that mounts the field.
 */
export function useTextEditRequest(): { request: TextEditRequest | null; clear: () => void } {
  const [request, setRequest] = useState<TextEditRequest | null>(null);
  useEffect(() => onTextEditRequest(({ layerId }) => setRequest({ layerId })), []);
  const clear = useCallback(() => setRequest(null), []);
  return { request, clear };
}
