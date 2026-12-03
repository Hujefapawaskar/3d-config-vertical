/**
 * Reusable, product-agnostic form controls. Continuous controls (sliders, number
 * scrubbing, the colour picker) report gestures, so callers can turn a whole drag into
 * ONE undo step; discrete edits are reported once through `onChange`.
 */
export { CheckboxField, type CheckboxFieldProps } from '@/ui/form/CheckboxField';
export { ColorField, type ColorFieldProps } from '@/ui/form/ColorField';
export { ColorPicker, type ColorPickerProps } from '@/ui/form/ColorPicker';
export { ColorSwatches, type ColorSwatchesProps } from '@/ui/form/ColorSwatches';
export { colorName } from '@/ui/form/colorName';
export { NumberField, type NumberFieldProps } from '@/ui/form/NumberField';
export { SelectField, type SelectFieldProps, type SelectOption } from '@/ui/form/SelectField';
export { SliderField, type SliderFieldProps } from '@/ui/form/SliderField';
export { TextAreaField, type TextAreaFieldProps } from '@/ui/form/TextAreaField';
export { ToggleGroup, type ToggleGroupProps, type ToggleOption } from '@/ui/form/ToggleGroup';
export { useGesture, type Gesture, type LiveEditProps } from '@/ui/form/useGesture';
