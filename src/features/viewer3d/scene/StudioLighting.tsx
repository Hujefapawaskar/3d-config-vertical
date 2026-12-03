import { Environment, Lightformer } from '@react-three/drei';
import { memo } from 'react';

const SUBJECT: [number, number, number] = [0, 1.4, 0];

/**
 * Soft product-studio lighting built only from Lightformers – no HDR download. A large
 * overhead softbox, a front-left key, a cool fill and a rim strip behind are rendered once
 * into the environment map; one directional key light adds crisp form. Tuned so panels facing
 * the key show the customer's colours at about 95 % of their value. Memoized: re-rendering
 * the environment would re-render its cube map.
 */
export const StudioLighting = memo(function StudioLighting() {
  return (
    <>
      <ambientLight intensity={0.5} />
      <directionalLight position={[-5, 9, 7]} intensity={1.6} />
      <Environment resolution={256} frames={1}>
        <Lightformer
          form="rect"
          intensity={2}
          position={[0, 9, 0]}
          rotation-x={Math.PI / 2}
          scale={[14, 14, 1]}
        />
        <Lightformer form="rect" intensity={1.6} position={[-8, 4, 8]} scale={[9, 6, 1]} target={SUBJECT} />
        <Lightformer
          form="rect"
          intensity={0.9}
          position={[9, 3, 4]}
          scale={[7, 6, 1]}
          target={SUBJECT}
          color="#eef4ff"
        />
        <Lightformer form="rect" intensity={1.1} position={[0, 4, -10]} scale={[12, 4, 1]} target={SUBJECT} />
        <Lightformer
          form="rect"
          intensity={0.5}
          position={[0, -4, 0]}
          rotation-x={-Math.PI / 2}
          scale={[24, 24, 1]}
        />
      </Environment>
    </>
  );
});
