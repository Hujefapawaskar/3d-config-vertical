import { useThree } from '@react-three/fiber';
import { useEffect, type RefObject } from 'react';
import { useConfiguratorStoreApi } from '@/core/store/hooks';
import { captureViews, type CaptureSubject } from '@/features/viewer3d/capture/captureViews';
import { getViewerApi, registerViewerApi, type ViewerApi } from '@/features/viewer3d/viewerApi';

/** Publishes this viewer's capture API while it is mounted (PDF product shots, cart previews). */
export function useViewerApi(subject: RefObject<CaptureSubject | null>): void {
  const getThree = useThree((state) => state.get);
  const store = useConfiguratorStoreApi();

  useEffect(() => {
    const api: ViewerApi = {
      captureViews: (presets, size) =>
        captureViews({ getThree, store, getSubject: () => subject.current }, presets, size),
    };
    registerViewerApi(api);
    return () => {
      // Another viewer may have registered since; only withdraw our own API.
      if (getViewerApi() === api) registerViewerApi(null);
    };
  }, [getThree, store, subject]);
}
