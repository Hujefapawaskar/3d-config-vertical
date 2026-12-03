import { hexToRgb } from '@/lib/color';

/** Upper hue bound (degrees) of each name, in order around the colour wheel. */
const HUE_NAMES: ReadonlyArray<readonly [number, string]> = [
  [15, 'red'],
  [30, 'orange'],
  [45, 'amber'],
  [70, 'yellow'],
  [165, 'green'],
  [190, 'teal'],
  [210, 'sky blue'],
  [255, 'blue'],
  [290, 'purple'],
  [340, 'pink'],
  [360, 'red'],
];

/** Below this HSL saturation a colour reads as a grey. */
const GREY_SATURATION = 0.2;

/**
 * Plain-language name of a colour ("Dark blue", "Light grey"), so a swatch is announced as
 * something a customer recognises instead of a hex code.
 */
export function colorName(hex: string): string {
  const [r, g, b] = hexToRgb(hex).map((channel) => channel / 255);
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const chroma = max - min;
  const lightness = (max + min) / 2;
  if (lightness < 0.12) return 'Black';
  if (lightness > 0.95) return 'White';

  const saturation = chroma / (1 - Math.abs(2 * lightness - 1));
  if (saturation < GREY_SATURATION) {
    if (lightness < 0.4) return 'Dark grey';
    return lightness > 0.75 ? 'Light grey' : 'Grey';
  }

  const hue = hueOf(r, g, b, max, chroma);
  const name = HUE_NAMES.find(([limit]) => hue < limit)?.[1] ?? 'red';
  const shade = lightness < 0.3 ? 'dark ' : lightness > 0.75 ? 'light ' : '';
  const phrase = `${shade}${name}`;
  return phrase.charAt(0).toUpperCase() + phrase.slice(1);
}

function hueOf(r: number, g: number, b: number, max: number, chroma: number): number {
  let sector: number;
  if (max === r) sector = (g - b) / chroma;
  else if (max === g) sector = (b - r) / chroma + 2;
  else sector = (r - g) / chroma + 4;
  return (sector * 60 + 360) % 360;
}
