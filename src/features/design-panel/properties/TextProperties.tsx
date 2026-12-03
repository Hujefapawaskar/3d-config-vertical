import { Italic, TextAlignCenter, TextAlignEnd, TextAlignStart } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { TextLayer } from '@/core/model/configuration';
import { ensureFontsLoaded } from '@/core/rendering/fonts';
import { useProduct } from '@/core/store/hooks';
import { closestWeight, fontWeightLabel } from '@/features/design-panel/properties/fontWeights';
import { LENGTH_FIELD } from '@/features/design-panel/properties/lengthField';
import type { TextEditRequest } from '@/features/design-panel/properties/textEditRequest';
import type { LayerEditor } from '@/features/design-panel/properties/useLayerEditor';
import { useTypingGesture } from '@/features/design-panel/properties/useTypingGesture';
import { mmToUnit, unitToMm, type LengthUnit } from '@/lib/units';
import { IconButton } from '@/ui/Button';
import {
  ColorPicker,
  NumberField,
  SelectField,
  TextAreaField,
  ToggleGroup,
  type SelectOption,
  type ToggleOption,
} from '@/ui/form';
import { fieldLabelClass } from '@/ui/form/styles';

const ALIGN_OPTIONS: readonly ToggleOption<TextLayer['align']>[] = [
  { value: 'left', label: 'Align left', icon: <TextAlignStart aria-hidden className="size-4" /> },
  { value: 'center', label: 'Centre', icon: <TextAlignCenter aria-hidden className="size-4" /> },
  { value: 'right', label: 'Align right', icon: <TextAlignEnd aria-hidden className="size-4" /> },
];

interface TextPropertiesProps {
  layer: TextLayer;
  editor: LayerEditor;
  unit: LengthUnit;
  /** Set when the text field should take focus (Add text, double-click on the canvas). */
  focusRequest: TextEditRequest | null;
  onFocusHandled: () => void;
}

/** Content, typeface, colour and size of a text element. */
export function TextProperties({ layer, editor, unit, focusRequest, onFocusHandled }: TextPropertiesProps) {
  const { design } = useProduct();
  const font = design.fonts.find((candidate) => candidate.family === layer.fontFamily);
  const length = LENGTH_FIELD[unit];

  const fontOptions = useMemo<SelectOption<string>[]>(
    () =>
      design.fonts.map((option) => ({
        value: option.family,
        label: option.label,
        style: { fontFamily: `"${option.family}"` },
      })),
    [design.fonts],
  );
  const weightOptions = useMemo<SelectOption<number>[]>(
    () =>
      (font?.weights ?? [layer.fontWeight]).map((weight) => ({
        value: weight,
        label: fontWeightLabel(weight),
      })),
    [font, layer.fontWeight],
  );

  // The font menu shows every family in its own typeface, so they must be loaded.
  useEffect(() => {
    void ensureFontsLoaded(
      design.fonts.map((option) => ({
        fontFamily: option.family,
        fontWeight: option.weights[0],
        italic: false,
      })),
    );
  }, [design.fonts]);

  const changeFont = (family: string) => {
    const next = design.fonts.find((candidate) => candidate.family === family);
    if (!next) return;
    editor.commit({
      fontFamily: next.family,
      fontWeight: closestWeight(next.weights, layer.fontWeight),
      italic: Boolean(next.italic) && layer.italic,
    });
  };

  return (
    <div className="flex flex-col gap-4">
      <TextContentField
        layer={layer}
        editor={editor}
        focusRequest={focusRequest}
        onFocusHandled={onFocusHandled}
      />

      <div className="grid grid-cols-[minmax(0,3fr)_minmax(0,2fr)] gap-2">
        <SelectField
          label="Font"
          value={layer.fontFamily}
          options={fontOptions}
          controlStyle={{ fontFamily: `"${layer.fontFamily}"` }}
          onChange={changeFont}
        />
        <SelectField
          label="Weight"
          value={layer.fontWeight}
          options={weightOptions}
          disabled={weightOptions.length < 2}
          onChange={(fontWeight) => editor.commit({ fontWeight })}
        />
      </div>

      <div className="flex flex-wrap items-end gap-x-3 gap-y-3">
        <div className="flex flex-col gap-1.5">
          <span className={fieldLabelClass} aria-hidden>
            Style
          </span>
          <div className="flex items-center gap-1.5">
            <ToggleGroup
              label="Alignment"
              hideLabel
              iconOnly
              options={ALIGN_OPTIONS}
              value={layer.align}
              onChange={(align) => editor.commit({ align })}
            />
            {font?.italic && (
              <IconButton
                label="Italic"
                size="sm"
                active={layer.italic}
                aria-pressed={layer.italic}
                className="border-line border"
                onClick={() => editor.commit({ italic: !layer.italic })}
              >
                <Italic aria-hidden className="size-4" />
              </IconButton>
            )}
          </div>
        </div>
        <NumberField
          label="Text height"
          className="w-28"
          value={mmToUnit(layer.fontSize, unit)}
          min={0}
          step={length.step}
          precision={length.precision}
          suffix={length.suffix}
          {...editor.field((value: number) => ({ fontSize: unitToMm(value, unit) }))}
        />
      </div>

      <ColorPicker
        label="Text colour"
        palette={design.palette}
        value={layer.color}
        {...editor.field((color: string) => ({ color }))}
      />
    </div>
  );
}

interface TextContentFieldProps {
  layer: TextLayer;
  editor: LayerEditor;
  focusRequest: TextEditRequest | null;
  onFocusHandled: () => void;
}

/**
 * The text itself. Keystrokes update the preview live; a burst of typing is one undo step.
 * The field may be emptied while retyping, but empty text is never stored: it would be an
 * invisible (yet printed and priced) element.
 */
function TextContentField({ layer, editor, focusRequest, onFocusHandled }: TextContentFieldProps) {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const [blankDraft, setBlankDraft] = useState<string | null>(null);
  const typing = useTypingGesture(editor);

  useEffect(() => {
    if (!focusRequest) return;
    textareaRef.current?.focus();
    textareaRef.current?.select();
    onFocusHandled();
  }, [focusRequest, onFocusHandled]);

  return (
    <TextAreaField
      ref={textareaRef}
      label="Text"
      rows={2}
      value={blankDraft ?? layer.text}
      error={blankDraft === null ? undefined : 'Type some text, or delete this element.'}
      onChange={(event) => {
        const text = event.target.value;
        if (!text.trim()) {
          setBlankDraft(text);
          return;
        }
        setBlankDraft(null);
        typing.touch();
        editor.preview({ text });
      }}
      onBlur={() => {
        setBlankDraft(null);
        typing.end();
      }}
    />
  );
}
