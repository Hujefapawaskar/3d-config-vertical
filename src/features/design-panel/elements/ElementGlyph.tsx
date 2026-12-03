import type { ImageAsset, Layer } from '@/core/model/configuration';
import { cn } from '@/ui/cn';

interface ElementGlyphProps {
  layer: Layer;
  /** Asset of an image element (undefined for text). */
  asset: ImageAsset | undefined;
  /** Panel background, so the glyph previews the element in its real colours. */
  background: string;
  className?: string;
}

/**
 * Small preview of an element on its panel colour: the image itself, or a "T" in the text's
 * font and colour.
 */
export function ElementGlyph({ layer, asset, background, className }: ElementGlyphProps) {
  return (
    <span
      aria-hidden
      className={cn(
        'grid size-9 shrink-0 place-items-center overflow-hidden rounded-md p-1',
        'shadow-[inset_0_0_0_1px_rgb(15_23_42/0.12)]',
        className,
      )}
      style={{ backgroundColor: background }}
    >
      {layer.type === 'image' ? (
        asset && (
          <img src={asset.src} alt="" decoding="async" className="max-h-full max-w-full object-contain" />
        )
      ) : (
        <span
          className="text-lg leading-none"
          style={{
            color: layer.color,
            fontFamily: `"${layer.fontFamily}"`,
            fontWeight: layer.fontWeight,
            fontStyle: layer.italic ? 'italic' : undefined,
          }}
        >
          T
        </span>
      )}
    </span>
  );
}
