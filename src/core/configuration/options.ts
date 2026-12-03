import type { Configuration } from '@/core/model/configuration';
import type {
  ModelDefinition,
  OptionEffects,
  OptionGroup,
  OptionValue,
  ProductDefinition,
} from '@/core/model/product';

/** Selection helpers shared by the UI, the 3D viewer, pricing requests and summaries. */

export type OptionSelections = Configuration['options'];

export function getOptionGroup(product: ProductDefinition, groupId: string): OptionGroup | undefined {
  return product.options.find((group) => group.id === groupId);
}

export function defaultOptionSelections(product: ProductDefinition): OptionSelections {
  return Object.fromEntries(product.options.map((group) => [group.id, group.defaultValue]));
}

export function selectedValueIds(options: OptionSelections, group: OptionGroup): string[] {
  const raw = options[group.id] ?? group.defaultValue;
  return Array.isArray(raw) ? raw : [raw];
}

/** A group is active unless its `visibleWhen` condition is unmet (e.g. frame colour without a frame). */
export function isOptionGroupActive(
  product: ProductDefinition,
  options: OptionSelections,
  group: OptionGroup,
): boolean {
  if (!group.visibleWhen) return true;
  const parent = getOptionGroup(product, group.visibleWhen.optionId);
  if (!parent) return true;
  const parentValues = selectedValueIds(options, parent);
  return parentValues.some((value) => group.visibleWhen!.oneOf.includes(value));
}

/** Active groups with their selected value objects, in definition order. */
export function activeSelections(
  product: ProductDefinition,
  options: OptionSelections,
): Array<{ group: OptionGroup; values: OptionValue[] }> {
  return product.options
    .filter((group) => isOptionGroupActive(product, options, group))
    .map((group) => {
      const ids = selectedValueIds(options, group);
      return { group, values: group.values.filter((value) => ids.includes(value.id)) };
    });
}

/** Merged effects of every active selected value (later groups win on conflicts). */
export function resolveEffects(product: ProductDefinition, options: OptionSelections): OptionEffects {
  const effects: OptionEffects = {};
  for (const { values } of activeSelections(product, options)) {
    for (const value of values) {
      if (!value.effects) continue;
      if (value.effects.model) effects.model = value.effects.model;
      if (value.effects.frame) effects.frame = { ...effects.frame, ...value.effects.frame };
    }
  }
  return effects;
}

/** The 3D model (and print zones) for the current selections. */
export function resolveModel(product: ProductDefinition, options: OptionSelections): ModelDefinition {
  const modelId = resolveEffects(product, options).model ?? product.defaultModelId;
  const model = product.models[modelId] ?? product.models[product.defaultModelId];
  if (!model) throw new Error(`Product "${product.id}" has no model "${modelId}"`);
  return model;
}

/** Returns a sanitized copy of `options`: unknown groups/values dropped, missing ones defaulted. */
export function sanitizeOptionSelections(
  product: ProductDefinition,
  options: OptionSelections,
): OptionSelections {
  const result: OptionSelections = {};
  for (const group of product.options) {
    const valid = new Set(group.values.map((value) => value.id));
    const raw = options[group.id];
    if (group.selection === 'multi') {
      const list = Array.isArray(raw) ? raw : raw ? [raw] : (group.defaultValue as string[]);
      result[group.id] = list.filter((id) => valid.has(id));
    } else {
      const value = Array.isArray(raw) ? raw[0] : raw;
      result[group.id] = value && valid.has(value) ? value : group.defaultValue;
    }
  }
  return result;
}
