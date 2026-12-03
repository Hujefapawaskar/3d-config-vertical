import { describe, expect, it } from 'vitest';
import {
  activeSelections,
  defaultOptionSelections,
  getOptionGroup,
  isOptionGroupActive,
  resolveEffects,
  resolveModel,
  sanitizeOptionSelections,
  selectedValueIds,
  type OptionSelections,
} from '@/core/configuration/options';
import type { OptionGroup, ProductDefinition } from '@/core/model/product';
import { canopyTent } from '@/products/canopy-tent/product';

const defaults = defaultOptionSelections(canopyTent);
const withOptions = (overrides: OptionSelections): OptionSelections => ({ ...defaults, ...overrides });

function groupOf(id: string): OptionGroup {
  const group = getOptionGroup(canopyTent, id);
  if (!group) throw new Error(`Unknown option group ${id}`);
  return group;
}

/** The canopy product with its size options pointing at other models. */
function withSizeEffects(models: Record<string, string>): ProductDefinition {
  return {
    ...canopyTent,
    options: canopyTent.options.map((group) =>
      group.id === 'size'
        ? {
            ...group,
            values: group.values.map((value) => ({ ...value, effects: { model: models[value.id] } })),
          }
        : group,
    ),
  };
}

describe('defaultOptionSelections', () => {
  it('selects every group default', () => {
    expect(defaults).toEqual({
      size: '8x8',
      frame: 'aluminum',
      frameColor: 'silver',
      production: 'standard',
      addons: [],
    });
  });
});

describe('selectedValueIds', () => {
  it('lists single and multi selections, falling back to the group default', () => {
    expect(selectedValueIds(withOptions({ size: '5x5' }), groupOf('size'))).toEqual(['5x5']);
    expect(selectedValueIds(withOptions({ addons: ['sandbags', 'stake-kit'] }), groupOf('addons'))).toEqual([
      'sandbags',
      'stake-kit',
    ]);
    expect(selectedValueIds({}, groupOf('size'))).toEqual(['8x8']);
    expect(selectedValueIds({}, groupOf('addons'))).toEqual([]);
  });
});

describe('isOptionGroupActive', () => {
  it('shows the frame finish only while an aluminium frame is selected', () => {
    expect(isOptionGroupActive(canopyTent, withOptions({ frame: 'aluminum' }), groupOf('frameColor'))).toBe(
      true,
    );
    expect(
      isOptionGroupActive(canopyTent, withOptions({ frame: 'canopy-only' }), groupOf('frameColor')),
    ).toBe(false);
  });

  it('keeps unconditional groups active', () => {
    for (const id of ['size', 'frame', 'production', 'addons']) {
      expect(isOptionGroupActive(canopyTent, withOptions({ frame: 'canopy-only' }), groupOf(id))).toBe(true);
    }
  });

  it('treats a condition on an unknown group as met', () => {
    const orphan: OptionGroup = {
      ...groupOf('frameColor'),
      visibleWhen: { optionId: 'roof', oneOf: ['vented'] },
    };
    expect(isOptionGroupActive(canopyTent, defaults, orphan)).toBe(true);
  });
});

describe('activeSelections', () => {
  it('returns the selected value objects of active groups, in definition order', () => {
    const selections = activeSelections(canopyTent, withOptions({ addons: ['stake-kit', 'roller-bag'] }));
    expect(selections.map(({ group }) => group.id)).toEqual([
      'size',
      'frame',
      'frameColor',
      'production',
      'addons',
    ]);
    expect(selections.at(-1)?.values.map((value) => value.id)).toEqual(['roller-bag', 'stake-kit']);
  });

  it('omits the frame finish of a canopy-only tent', () => {
    const groups = activeSelections(canopyTent, withOptions({ frame: 'canopy-only', frameColor: 'black' }));
    expect(groups.map(({ group }) => group.id)).not.toContain('frameColor');
  });
});

describe('resolveEffects', () => {
  it('merges the model and frame effects of the selected values', () => {
    expect(resolveEffects(canopyTent, defaults)).toEqual({
      model: '8x8',
      frame: { included: true, tint: '#ffffff', finish: 'anodized' },
    });
    expect(resolveEffects(canopyTent, withOptions({ size: '5x5', frameColor: 'black' }))).toEqual({
      model: '5x5',
      frame: { included: true, tint: '#2b2e33', finish: 'powder-coat' },
    });
  });

  it('ignores the effects of inactive groups (no tint without a frame)', () => {
    expect(resolveEffects(canopyTent, withOptions({ frame: 'canopy-only', frameColor: 'black' }))).toEqual({
      model: '8x8',
      frame: { included: false },
    });
  });
});

describe('resolveModel', () => {
  it('returns the model of the selected size', () => {
    for (const size of ['5x5', '6.5x6.5', '8x8']) {
      expect(resolveModel(canopyTent, withOptions({ size }))).toBe(canopyTent.models[size]);
    }
  });

  it('falls back to the default model when no value names an existing one', () => {
    const fallback = canopyTent.models[canopyTent.defaultModelId];
    expect(resolveModel(withSizeEffects({}), withOptions({ size: '5x5' }))).toBe(fallback);
    expect(resolveModel(withSizeEffects({ '5x5': '10x10' }), withOptions({ size: '5x5' }))).toBe(fallback);
  });

  it('fails loudly when the product has no usable model', () => {
    const broken: ProductDefinition = { ...withSizeEffects({}), defaultModelId: 'missing' };
    expect(() => resolveModel(broken, defaults)).toThrow(/has no model "missing"/);
  });
});

describe('sanitizeOptionSelections', () => {
  it('keeps valid selections untouched', () => {
    const valid = withOptions({ size: '5x5', addons: ['sandbags'] });
    expect(sanitizeOptionSelections(canopyTent, valid)).toEqual(valid);
  });

  it('drops unknown groups and fills missing ones with defaults', () => {
    expect(sanitizeOptionSelections(canopyTent, { colour: 'red', size: '5x5' })).toEqual({
      ...defaults,
      size: '5x5',
    });
  });

  it('replaces invalid single values by the default and keeps the first of a list', () => {
    expect(sanitizeOptionSelections(canopyTent, withOptions({ size: '12x12' })).size).toBe('8x8');
    expect(sanitizeOptionSelections(canopyTent, withOptions({ size: ['5x5', '8x8'] })).size).toBe('5x5');
  });

  it('turns multi-select input into a list of known values', () => {
    expect(sanitizeOptionSelections(canopyTent, withOptions({ addons: 'sandbags' })).addons).toEqual([
      'sandbags',
    ]);
    expect(
      sanitizeOptionSelections(canopyTent, withOptions({ addons: ['sandbags', 'tent-pegs'] })).addons,
    ).toEqual(['sandbags']);
  });

  it('does not mutate its input', () => {
    const input = { size: ['5x5'], addons: 'sandbags' };
    sanitizeOptionSelections(canopyTent, input);
    expect(input).toEqual({ size: ['5x5'], addons: 'sandbags' });
  });
});
