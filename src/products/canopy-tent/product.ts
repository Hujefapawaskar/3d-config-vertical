import { parseModelZones } from '@/core/configuration/schema';
import type { ModelDefinition, ProductDefinition } from '@/core/model/product';
import { MM_PER_FOOT } from '@/lib/units';
import zones5x5 from './print-zones/tent-5x5.json';
import zones6x6 from './print-zones/tent-6.5x6.5.json';
import zones8x8 from './print-zones/tent-8x8.json';

/**
 * Custom printed canopy tent.
 *
 * Print zones are generated from the GLBs by `npm run models:extract`; this file only adds
 * business data: labels, options, design rules. Prices live in the pricing service.
 */

/** GLB material names (identical in all three tent models). */
const TENT_MATERIALS = { print: 'fabric_Mat', lining: 'Inner_fabric', frame: 'Metal_mat' } as const;

function tentModel(id: string, file: string, zones: unknown, nominalFeet: number): ModelDefinition {
  return {
    id,
    url: `${import.meta.env.BASE_URL}models/${file}`,
    zones: parseModelZones(zones),
    // The 6.5 ft model is authored at the same footprint as the 5 ft one; scaling the
    // print zones (never the mesh) to the sold size keeps production dimensions right.
    nominalWidthMm: nominalFeet * MM_PER_FOOT,
    materials: TENT_MATERIALS,
  };
}

const NAVY = '#14213d';
const AMBER = '#fca311';

export const canopyTent: ProductDefinition = {
  id: 'canopy-tent',
  title: 'Custom Canopy Tent',
  subtitle: 'Full-colour dye-sublimation print · aluminium hex frame',
  currency: 'USD',

  steps: [
    { id: 'tent', label: 'Tent', description: 'Size, frame and production time', kind: 'options' },
    { id: 'design', label: 'Design', description: 'Colours, logos and text on every panel', kind: 'design' },
    { id: 'extras', label: 'Extras', description: 'Accessories and quantity', kind: 'options' },
    { id: 'review', label: 'Review', description: 'Price, production proof and checkout', kind: 'review' },
  ],

  options: [
    {
      id: 'size',
      label: 'Tent size',
      selection: 'single',
      display: 'cards',
      stepId: 'tent',
      defaultValue: '8x8',
      values: [
        {
          id: '5x5',
          label: '5 × 5 ft',
          description: 'Compact – markets, kiosks, sidelines',
          effects: { model: '5x5' },
        },
        {
          id: '6.5x6.5',
          label: '6.5 × 6.5 ft',
          description: 'Sports teams, demos, sampling',
          effects: { model: '6.5x6.5' },
        },
        {
          id: '8x8',
          label: '8 × 8 ft',
          description: 'Room for a full booth',
          badge: 'Most popular',
          effects: { model: '8x8' },
        },
      ],
    },
    {
      id: 'frame',
      label: 'Frame',
      selection: 'single',
      display: 'cards',
      stepId: 'tent',
      defaultValue: 'aluminum',
      values: [
        {
          id: 'aluminum',
          label: 'Aluminium hex frame',
          description: '40 mm hex profile · lifetime frame warranty',
          effects: { frame: { included: true } },
        },
        {
          id: 'canopy-only',
          label: 'Canopy only',
          description: 'Printed top for a frame you already own',
          effects: { frame: { included: false } },
        },
      ],
    },
    {
      id: 'frameColor',
      label: 'Frame finish',
      selection: 'single',
      display: 'swatches',
      stepId: 'tent',
      defaultValue: 'silver',
      visibleWhen: { optionId: 'frame', oneOf: ['aluminum'] },
      values: [
        {
          id: 'silver',
          label: 'Silver anodized',
          swatch: '#c7ccd1',
          effects: { frame: { tint: '#ffffff', finish: 'anodized' } },
        },
        {
          id: 'black',
          label: 'Black powder coat',
          swatch: '#1f2226',
          effects: { frame: { tint: '#2b2e33', finish: 'powder-coat' } },
        },
        {
          id: 'white',
          label: 'White powder coat',
          swatch: '#f1f1ec',
          effects: { frame: { tint: '#f4f4ef', finish: 'powder-coat' } },
        },
      ],
    },
    {
      id: 'production',
      label: 'Production time',
      selection: 'single',
      display: 'list',
      stepId: 'tent',
      defaultValue: 'standard',
      values: [
        { id: 'standard', label: 'Standard', description: 'Ships in 5 business days' },
        { id: 'rush', label: 'Rush', description: 'Ships in 2 business days', badge: 'Fastest' },
      ],
    },
    {
      id: 'addons',
      label: 'Accessories',
      description: 'Added for every tent in the order',
      selection: 'multi',
      display: 'list',
      stepId: 'extras',
      defaultValue: [],
      values: [
        { id: 'roller-bag', label: 'Wheeled roller bag', description: 'Padded bag for frame and canopy' },
        {
          id: 'sandbags',
          label: 'Sandbag weights (set of 4)',
          description: 'Anchors the tent on hard ground',
        },
        { id: 'stake-kit', label: 'Stake & rope kit', description: 'For grass and soft ground' },
      ],
    },
  ],

  sectionGroups: [
    {
      id: 'roof',
      label: 'Canopy peaks',
      description: 'The four sloped roof panels',
      defaultBackground: NAVY,
    },
    {
      id: 'valance',
      label: 'Valances',
      description: 'The strips hanging around the edge',
      defaultBackground: AMBER,
    },
  ],

  sections: [
    { id: 'roof-front', label: 'Front peak', shortLabel: 'Front', groupId: 'roof' },
    { id: 'roof-right', label: 'Right peak', shortLabel: 'Right', groupId: 'roof' },
    { id: 'roof-back', label: 'Back peak', shortLabel: 'Back', groupId: 'roof' },
    { id: 'roof-left', label: 'Left peak', shortLabel: 'Left', groupId: 'roof' },
    { id: 'valance-front', label: 'Front valance', shortLabel: 'Front', groupId: 'valance' },
    { id: 'valance-right', label: 'Right valance', shortLabel: 'Right', groupId: 'valance' },
    { id: 'valance-back', label: 'Back valance', shortLabel: 'Back', groupId: 'valance' },
    { id: 'valance-left', label: 'Left valance', shortLabel: 'Left', groupId: 'valance' },
  ],

  models: {
    '5x5': tentModel('5x5', 'tent-5x5.glb', zones5x5, 5),
    '6.5x6.5': tentModel('6.5x6.5', 'tent-6.5x6.5.glb', zones6x6, 6.5),
    '8x8': tentModel('8x8', 'tent-8x8.glb', zones8x8, 8),
  },
  defaultModelId: '8x8',

  design: {
    maxLayersPerSection: 12,
    palette: [
      NAVY,
      '#1d4ed8',
      '#0ea5e9',
      '#047857',
      '#65a30d',
      '#facc15',
      AMBER,
      '#ea580c',
      '#dc2626',
      '#be185d',
      '#6d28d9',
      '#111111',
      '#4b5563',
      '#d1d5db',
      '#ffffff',
    ],
    fonts: [
      { family: 'Montserrat', label: 'Montserrat', weights: [400, 700, 800] },
      { family: 'Inter', label: 'Inter', weights: [400, 700, 900] },
      { family: 'Oswald', label: 'Oswald', weights: [400, 700] },
      { family: 'Bebas Neue', label: 'Bebas Neue', weights: [400] },
      { family: 'Roboto Slab', label: 'Roboto Slab', weights: [400, 700] },
      { family: 'Playfair Display', label: 'Playfair Display', weights: [400, 700], italic: true },
      { family: 'Pacifico', label: 'Pacifico', weights: [400] },
    ],
    defaultFont: 'Montserrat',
    upload: {
      acceptedTypes: ['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml'],
      maxBytes: 15 * 1024 * 1024,
      maxPreviewPx: 2048,
    },
    minElementMm: 20,
    safeAreaMm: 25,
  },

  starterDesign: {
    texts: [
      {
        sectionId: 'roof-front',
        text: 'YOUR BRAND',
        color: '#ffffff',
        fontFamily: 'Montserrat',
        fontWeight: 800,
        sizeRatio: 0.11,
        centerY: 0.68,
      },
      {
        sectionId: 'roof-back',
        text: 'YOUR BRAND',
        color: '#ffffff',
        fontFamily: 'Montserrat',
        fontWeight: 800,
        sizeRatio: 0.11,
        centerY: 0.68,
      },
      {
        sectionId: 'valance-front',
        text: 'www.yourbrand.com',
        color: NAVY,
        fontFamily: 'Montserrat',
        fontWeight: 700,
        sizeRatio: 0.42,
        centerY: 0.5,
      },
    ],
  },
};
