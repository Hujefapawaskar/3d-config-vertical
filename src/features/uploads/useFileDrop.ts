import { useEffect, useRef, useState, type DragEvent } from 'react';

export interface FileDropHandlers {
  onDragEnter: (event: DragEvent<HTMLElement>) => void;
  onDragOver: (event: DragEvent<HTMLElement>) => void;
  onDragLeave: (event: DragEvent<HTMLElement>) => void;
  onDrop: (event: DragEvent<HTMLElement>) => void;
}

export function dragHasFiles(dataTransfer: DataTransfer | null): boolean {
  return dataTransfer?.types.includes('Files') ?? false;
}

/**
 * Makes an element a drop target for files from the desktop. Only drags that carry files
 * are accepted (text, links and in-page drags are left alone), and `isOver` tells the
 * element to show its "drop here" state.
 */
export function useFileDrop(
  onFiles: (files: File[]) => void,
  { disabled = false }: { disabled?: boolean } = {},
): { isOver: boolean; dropHandlers: FileDropHandlers } {
  const [isOver, setIsOver] = useState(false);
  // dragenter/dragleave also fire for every child crossed, so nesting depth is counted.
  const depth = useRef(0);

  useEffect(() => {
    if (!isOver) return;
    // A drop on another target never sends us a dragleave: reset when the drag ends anywhere.
    const reset = () => {
      depth.current = 0;
      setIsOver(false);
    };
    window.addEventListener('drop', reset);
    window.addEventListener('dragend', reset);
    return () => {
      window.removeEventListener('drop', reset);
      window.removeEventListener('dragend', reset);
    };
  }, [isOver]);

  /** Accepts the drag (allows dropping) when it carries files and the target is enabled. */
  const accept = (event: DragEvent<HTMLElement>): boolean => {
    if (disabled || !dragHasFiles(event.dataTransfer)) return false;
    event.preventDefault();
    event.dataTransfer.dropEffect = 'copy';
    return true;
  };

  return {
    isOver,
    dropHandlers: {
      onDragEnter: (event) => {
        if (!accept(event)) return;
        depth.current += 1;
        setIsOver(true);
      },
      onDragOver: (event) => {
        accept(event);
      },
      onDragLeave: (event) => {
        if (!dragHasFiles(event.dataTransfer)) return;
        depth.current = Math.max(0, depth.current - 1);
        if (depth.current === 0) setIsOver(false);
      },
      onDrop: (event) => {
        if (!accept(event)) return;
        depth.current = 0;
        setIsOver(false);
        onFiles(Array.from(event.dataTransfer.files));
      },
    },
  };
}

/**
 * Browsers open a file dropped anywhere outside a drop target, replacing the configurator
 * (and the customer's work). Refuse such drops page-wide; drop targets accept them first.
 */
export function usePreventFileDropNavigation(): void {
  useEffect(() => {
    const refuse = (event: globalThis.DragEvent) => {
      if (event.defaultPrevented || !dragHasFiles(event.dataTransfer)) return;
      event.preventDefault();
      if (event.type === 'dragover' && event.dataTransfer) event.dataTransfer.dropEffect = 'none';
    };
    window.addEventListener('dragover', refuse);
    window.addEventListener('drop', refuse);
    return () => {
      window.removeEventListener('dragover', refuse);
      window.removeEventListener('drop', refuse);
    };
  }, []);
}
