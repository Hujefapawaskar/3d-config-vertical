import { afterEach, describe, expect, it, vi } from 'vitest';
import { getDesignSizes } from '@/core/configuration/sections';
import type { Configuration, ImageLayer, Layer, TextLayer } from '@/core/model/configuration';
import { canopyTent } from '@/products/canopy-tent/product';
import { blankConfiguration, createTestStore, imageAsset } from '@/test/fixtures';

/** A fresh store plus small readers, so each test states only what it checks. */
function setup(configuration: Configuration = blankConfiguration()) {
  const store = createTestStore(configuration);
  const { actions } = store.getState();
  const layersOf = (sectionId: string): Layer[] => store.getState().configuration.sections[sectionId].layers;
  const find = (sectionId: string, layerId: string | null): Layer => {
    const layer = layersOf(sectionId).find((candidate) => candidate.id === layerId);
    if (!layer) throw new Error(`No layer ${layerId} on ${sectionId}`);
    return layer;
  };
  const image = (sectionId: string, layerId: string | null): ImageLayer => {
    const layer = find(sectionId, layerId);
    if (layer.type !== 'image') throw new Error(`${layerId} is not an image`);
    return layer;
  };
  const text = (sectionId: string, layerId: string | null): TextLayer => {
    const layer = find(sectionId, layerId);
    if (layer.type !== 'text') throw new Error(`${layerId} is not a text`);
    return layer;
  };
  const undoSteps = () => store.getState().history.past.length;
  return { store, actions, layersOf, find, image, text, undoSteps };
}

const { minElementMm, maxLayersPerSection } = canopyTent.design;

afterEach(() => {
  vi.useRealTimers();
});

describe('options', () => {
  it('rescales every element uniformly when the tent size changes', () => {
    const { store, actions, image, text } = setup();
    const logoId = actions.addImageLayer('roof-front', imageAsset());
    const textId = actions.addTextLayer('valance-front', { text: 'www.example.com' });
    const before = { logo: image('roof-front', logoId), text: text('valance-front', textId) };
    const from = getDesignSizes(canopyTent, store.getState().configuration.options);

    actions.setOption('size', '5x5');

    const to = getDesignSizes(canopyTent, store.getState().configuration.options);
    const logo = image('roof-front', logoId);
    const roofRatio = {
      x: to['roof-front'].width / from['roof-front'].width,
      y: to['roof-front'].height / from['roof-front'].height,
    };
    expect(logo.width / logo.height).toBeCloseTo(before.logo.width / before.logo.height, 12);
    expect(logo.width / before.logo.width).toBeCloseTo(Math.min(roofRatio.x, roofRatio.y), 12);
    expect(logo.x).toBeCloseTo(before.logo.x * roofRatio.x, 9);
    expect(logo.y).toBeCloseTo(before.logo.y * roofRatio.y, 9);

    const valanceRatio = Math.min(
      to['valance-front'].width / from['valance-front'].width,
      to['valance-front'].height / from['valance-front'].height,
    );
    expect(text('valance-front', textId).fontSize).toBeCloseTo(before.text.fontSize * valanceRatio, 9);
  });

  it('records a size change as one undo step that restores the exact design', () => {
    const { store, actions, undoSteps } = setup();
    actions.addImageLayer('roof-front', imageAsset());
    const before = store.getState().configuration;

    actions.setOption('size', '6.5x6.5');
    expect(undoSteps()).toBe(2);
    actions.undo();
    expect(store.getState().configuration).toBe(before);
  });

  it('leaves elements untouched when the model does not change', () => {
    const { store, actions } = setup();
    actions.addTextLayer('roof-front');
    const sections = store.getState().configuration.sections;
    actions.setOption('frame', 'canopy-only');
    expect(store.getState().configuration.options.frame).toBe('canopy-only');
    expect(store.getState().configuration.sections['roof-front']).toBe(sections['roof-front']);
  });

  it('ignores unknown groups, invalid values and unchanged selections', () => {
    const { store, actions, undoSteps } = setup();
    const before = store.getState().configuration;
    actions.setOption('colour', 'red');
    actions.setOption('size', '12x12');
    actions.setOption('size', '8x8');
    expect(store.getState().configuration).toBe(before);
    expect(undoSteps()).toBe(0);
  });

  it('toggles add-ons on and off', () => {
    const { store, actions } = setup();
    actions.toggleOptionValue('addons', 'sandbags');
    actions.toggleOptionValue('addons', 'stake-kit');
    expect(store.getState().configuration.options.addons).toEqual(['sandbags', 'stake-kit']);
    actions.toggleOptionValue('addons', 'sandbags');
    expect(store.getState().configuration.options.addons).toEqual(['stake-kit']);
  });

  it.each([
    [3, 3],
    [2.6, 3],
    [0, 1],
    [-4, 1],
    [5000, 999],
    [Number.NaN, 1],
  ])('clamps a quantity of %d to %d', (requested, expected) => {
    const { store, actions } = setup();
    actions.setQuantity(requested);
    expect(store.getState().configuration.quantity).toBe(expected);
  });
});

describe('adding elements', () => {
  it('adds an image, registers its asset and selects it on its panel', () => {
    const { store, actions, image } = setup();
    const id = actions.addImageLayer('valance-left', imageAsset());

    const { configuration, ui } = store.getState();
    expect(configuration.assets.ast_logo).toEqual(imageAsset());
    expect(ui).toMatchObject({ activeSectionId: 'valance-left', selectedLayerId: id });
    const logo = image('valance-left', id);
    expect(logo.width / logo.height).toBeCloseTo(2, 12);
  });

  it('adds a text in the product font unless another is given', () => {
    const { actions, text } = setup();
    expect(text('roof-left', actions.addTextLayer('roof-left')).fontFamily).toBe(
      canopyTent.design.defaultFont,
    );
    expect(
      text('roof-left', actions.addTextLayer('roof-left', { fontFamily: 'Pacifico', text: 'Hi' })),
    ).toMatchObject({
      fontFamily: 'Pacifico',
      text: 'Hi',
    });
  });

  it('refuses a new element once the panel is full', () => {
    const { actions, layersOf, undoSteps } = setup();
    for (let i = 0; i < maxLayersPerSection; i++) expect(actions.addTextLayer('roof-back')).not.toBeNull();

    expect(actions.addTextLayer('roof-back')).toBeNull();
    expect(actions.addImageLayer('roof-back', imageAsset())).toBeNull();
    expect(layersOf('roof-back')).toHaveLength(maxLayersPerSection);
    expect(undoSteps()).toBe(maxLayersPerSection);
  });
});

describe('updating elements', () => {
  it('derives the height of an image from a new width, and the width from a new height', () => {
    const { actions, image } = setup();
    const id = actions.addImageLayer('roof-front', imageAsset());

    actions.updateLayer('roof-front', id ?? '', { width: 500 });
    expect(image('roof-front', id)).toMatchObject({ width: 500, height: 250 });
    actions.updateLayer('roof-front', id ?? '', { height: 400 });
    expect(image('roof-front', id)).toMatchObject({ width: 800, height: 400 });
  });

  // A patch carrying both edges must not turn a 2:1 logo into a square: the width wins.
  it('keeps the aspect ratio of an image even when both edges are patched', () => {
    const { actions, image } = setup();
    const id = actions.addImageLayer('roof-front', imageAsset());
    actions.updateLayer('roof-front', id ?? '', { width: 300, height: 300 });
    const logo = image('roof-front', id);
    expect(logo.width / logo.height).toBeCloseTo(2, 9);
  });

  it('enlarges an image below the printable minimum, keeping its aspect ratio', () => {
    const { actions, image } = setup();
    const id = actions.addImageLayer('roof-front', imageAsset());
    actions.updateLayer('roof-front', id ?? '', { width: 5 });
    expect(image('roof-front', id)).toMatchObject({ width: 2 * minElementMm, height: minElementMm });
  });

  it('keeps text above the minimum font size', () => {
    const { actions, text } = setup();
    const id = actions.addTextLayer('roof-front');
    actions.updateLayer('roof-front', id ?? '', { fontSize: 1 });
    expect(text('roof-front', id).fontSize).toBe(minElementMm / 4);
  });

  it('renames a text after its first line unless the customer named it', () => {
    const { actions, text } = setup();
    const id = actions.addTextLayer('roof-front', { text: 'Old' });
    actions.updateLayer('roof-front', id ?? '', { text: 'New brand\nsecond line' });
    expect(text('roof-front', id).name).toBe('New brand');

    actions.updateLayer('roof-front', id ?? '', { name: 'Slogan' });
    actions.updateLayer('roof-front', id ?? '', { text: 'Changed' });
    expect(text('roof-front', id).name).toBe('Slogan');
  });

  it('scales an element uniformly', () => {
    const { actions, image } = setup();
    const id = actions.addImageLayer('roof-front', imageAsset());
    const before = image('roof-front', id);
    actions.scaleLayerBy('roof-front', id ?? '', 1.25);
    expect(image('roof-front', id)).toMatchObject({
      width: before.width * 1.25,
      height: before.height * 1.25,
    });
  });

  it('ignores updates, moves and copies of unknown elements', () => {
    const { store, actions, undoSteps } = setup();
    const before = store.getState().configuration;
    actions.updateLayer('roof-front', 'lyr_missing', { x: 1 });
    actions.moveLayer('roof-front', 'lyr_missing', 'top');
    actions.duplicateLayer('roof-front', 'lyr_missing');
    expect(store.getState().configuration).toBe(before);
    expect(undoSteps()).toBe(0);
  });

  // Removing or scaling an element that is not there must not commit an empty undo step.
  it('records no undo step when removing or scaling an unknown element', () => {
    const { store, actions, undoSteps } = setup();
    const before = store.getState().configuration;
    actions.removeLayer('roof-front', 'lyr_missing');
    actions.scaleLayerBy('roof-front', 'lyr_missing', 2);
    expect(store.getState().configuration).toBe(before);
    expect(undoSteps()).toBe(0);
  });
});

describe('arranging elements', () => {
  it('removes an element and forgets the selection', () => {
    const { store, actions, layersOf } = setup();
    const id = actions.addTextLayer('roof-front');
    actions.removeLayer('roof-front', id ?? '');
    expect(layersOf('roof-front')).toEqual([]);
    expect(store.getState().ui.selectedLayerId).toBeNull();
  });

  it('duplicates an element on top, nudged by 4% of the shorter panel side, and selects the copy', () => {
    const { store, actions, layersOf } = setup();
    const id = actions.addImageLayer('valance-front', imageAsset());
    actions.duplicateLayer('valance-front', id ?? '');

    const [original, copy] = layersOf('valance-front');
    const size = getDesignSizes(canopyTent, store.getState().configuration.options)['valance-front'];
    const nudge = Math.min(size.width, size.height) * 0.04;
    expect(copy.id).not.toBe(original.id);
    expect(copy).toEqual({ ...original, id: copy.id, x: original.x + nudge, y: original.y + nudge });
    expect(store.getState().ui.selectedLayerId).toBe(copy.id);
  });

  it('reorders elements and treats moves past either end as no-ops', () => {
    const { actions, layersOf, undoSteps } = setup();
    const [a, b, c] = ['A', 'B', 'C'].map((name) => actions.addTextLayer('roof-front', { text: name }));
    const order = () => layersOf('roof-front').map((layer) => layer.id);

    actions.moveLayer('roof-front', a ?? '', 'up');
    expect(order()).toEqual([b, a, c]);
    actions.moveLayer('roof-front', c ?? '', 'bottom');
    expect(order()).toEqual([c, b, a]);
    actions.moveLayer('roof-front', c ?? '', 'top');
    expect(order()).toEqual([b, a, c]);
    actions.moveLayer('roof-front', b ?? '', 'down');

    const steps = undoSteps();
    actions.moveLayer('roof-front', c ?? '', 'up');
    expect(order()).toEqual([b, a, c]);
    expect(undoSteps()).toBe(steps);
  });

  it('selects an element and, from 3D, its panel', () => {
    const { store, actions } = setup();
    const id = actions.addTextLayer('roof-right');
    actions.selectSection('roof-front');
    actions.selectLayer(id, 'roof-right');
    expect(store.getState().ui).toMatchObject({ selectedLayerId: id, activeSectionId: 'roof-right' });
    actions.selectLayer(null);
    expect(store.getState().ui).toMatchObject({ selectedLayerId: null, activeSectionId: 'roof-right' });
  });
});

describe('history', () => {
  it('makes a live drag exactly one undo step', () => {
    const { store, actions, find, undoSteps } = setup();
    const id = actions.addTextLayer('roof-front') ?? '';
    const beforeDrag = store.getState().configuration;

    actions.beginInteraction('2d');
    expect(store.getState().ui.interaction).toEqual({ source: '2d' });
    for (let x = 100; x <= 500; x += 100)
      actions.updateLayer('roof-front', id, { x, y: x / 2 }, { transient: true });
    expect(undoSteps()).toBe(1);
    actions.endInteraction();

    expect(store.getState().ui.interaction).toBeNull();
    expect(undoSteps()).toBe(2);
    expect(find('roof-front', id)).toMatchObject({ x: 500, y: 250 });
    actions.undo();
    expect(store.getState().configuration).toBe(beforeDrag);
    actions.redo();
    expect(find('roof-front', id)).toMatchObject({ x: 500, y: 250 });
  });

  it('adds no undo step for an interaction that changed nothing', () => {
    const { actions, undoSteps } = setup();
    actions.beginInteraction('3d');
    actions.endInteraction();
    expect(undoSteps()).toBe(0);
  });

  it('undoes and redoes changes in order', () => {
    const { store, actions } = setup();
    const states = [store.getState().configuration];
    actions.setSectionBackground('roof-front', '#111111');
    states.push(store.getState().configuration);
    actions.setQuantity(4);
    states.push(store.getState().configuration);

    actions.undo();
    expect(store.getState().configuration).toBe(states[1]);
    actions.undo();
    expect(store.getState().configuration).toBe(states[0]);
    actions.undo();
    expect(store.getState().configuration).toBe(states[0]);
    actions.redo();
    actions.redo();
    expect(store.getState().configuration).toBe(states[2]);
  });

  it('forgets the redo stack after a new change', () => {
    const { store, actions } = setup();
    actions.setQuantity(2);
    actions.undo();
    expect(store.getState().history.future).toHaveLength(1);
    actions.setQuantity(3);
    expect(store.getState().history.future).toEqual([]);
    actions.redo();
    expect(store.getState().configuration.quantity).toBe(3);
  });

  it('clears a selection that undo removed', () => {
    const { store, actions } = setup();
    actions.addTextLayer('roof-front');
    actions.undo();
    expect(store.getState().ui.selectedLayerId).toBeNull();
  });

  it('keeps the last 100 steps', () => {
    const { actions, undoSteps } = setup();
    for (let quantity = 2; quantity <= 120; quantity++) actions.setQuantity(quantity);
    expect(undoSteps()).toBe(100);
  });

  it('stamps the configuration on every change', () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-03T10:00:00.000Z'));
    const { store, actions } = setup();
    actions.setQuantity(2);
    expect(store.getState().configuration.updatedAt).toBe('2026-12-03T10:00:00.000Z');
  });
});

describe('panels', () => {
  it('copies a design to other panels with new ids, rescaled without distortion', () => {
    const { store, actions, layersOf, undoSteps } = setup();
    actions.setSectionBackground('roof-front', '#0ea5e9');
    actions.addImageLayer('roof-front', imageAsset());
    actions.addTextLayer('roof-front', { text: 'BRAND' });
    const source = layersOf('roof-front');
    const steps = undoSteps();

    actions.copySectionDesign('roof-front', ['roof-front', 'roof-back', 'valance-left']);

    expect(undoSteps()).toBe(steps + 1);
    expect(layersOf('roof-front')).toBe(source);
    const sizes = getDesignSizes(canopyTent, store.getState().configuration.options);
    for (const target of ['roof-back', 'valance-left']) {
      const design = store.getState().configuration.sections[target];
      expect(design.background).toBe('#0ea5e9');
      const sx = sizes[target].width / sizes['roof-front'].width;
      const sy = sizes[target].height / sizes['roof-front'].height;
      design.layers.forEach((copy, i) => {
        expect(copy.id).not.toBe(source[i].id);
        expect(copy.x).toBeCloseTo(source[i].x * sx, 9);
        expect(copy.y).toBeCloseTo(source[i].y * sy, 9);
      });
      const [logo] = design.layers;
      if (logo.type !== 'image') throw new Error('The logo is copied first');
      expect(logo.width / logo.height).toBeCloseTo(2, 12);
    }
  });

  it('applies a background to the chosen panels only, as one step', () => {
    const { store, actions, undoSteps } = setup();
    actions.applyBackground('#dc2626', ['roof-front', 'roof-back']);
    const sections = store.getState().configuration.sections;
    expect(sections['roof-front'].background).toBe('#dc2626');
    expect(sections['roof-back'].background).toBe('#dc2626');
    expect(sections['roof-left'].background).toBe('#14213d');
    expect(undoSteps()).toBe(1);

    actions.applyBackground('#dc2626', ['roof-front', 'roof-back']);
    expect(undoSteps()).toBe(1);
  });

  it('clears a panel and its selection', () => {
    const { store, actions, layersOf } = setup();
    actions.addTextLayer('valance-back');
    actions.clearSection('valance-back');
    expect(layersOf('valance-back')).toEqual([]);
    expect(store.getState().ui.selectedLayerId).toBeNull();
  });

  it('switches panels: drops the selection and asks the camera to frame the new panel', () => {
    const { store, actions } = setup();
    actions.addTextLayer('roof-front');
    const nonce = store.getState().ui.cameraFocus.nonce;

    actions.selectSection('valance-back');
    expect(store.getState().ui).toMatchObject({
      activeSectionId: 'valance-back',
      selectedLayerId: null,
      cameraFocus: { sectionId: 'valance-back', nonce: nonce + 1 },
    });
    actions.selectSection('roof-left', { focusCamera: false });
    expect(store.getState().ui.cameraFocus).toEqual({ sectionId: 'valance-back', nonce: nonce + 1 });
  });
});

describe('ui and documents', () => {
  it('changes editor state without touching the order or its history', () => {
    const { store, actions, undoSteps } = setup();
    const configuration = store.getState().configuration;
    actions.setStep('design');
    actions.setViewMode('3d');
    actions.setShowGuides(false);
    actions.setUnit('cm');
    actions.hoverSection('roof-left');
    actions.focusCamera(null);
    actions.setCaptureMode(true);

    expect(store.getState().ui).toMatchObject({
      stepId: 'design',
      viewMode: '3d',
      showGuides: false,
      unit: 'cm',
      hoveredSectionId: 'roof-left',
      cameraFocus: { sectionId: null, nonce: 1 },
      captureMode: true,
    });
    expect(store.getState().configuration).toBe(configuration);
    expect(undoSteps()).toBe(0);
  });

  it('starts on the first step with the first panel active', () => {
    const { store } = setup();
    expect(store.getState().ui).toMatchObject({
      stepId: 'tent',
      activeSectionId: 'roof-front',
      selectedLayerId: null,
    });
  });

  it('starts over as one undoable step, without the starter design by default', () => {
    const { store, actions, layersOf } = setup();
    actions.addTextLayer('roof-front');
    const edited = store.getState().configuration;

    actions.resetConfiguration();
    expect(layersOf('roof-front')).toEqual([]);
    expect(store.getState().ui.selectedLayerId).toBeNull();
    actions.undo();
    expect(store.getState().configuration).toBe(edited);

    actions.resetConfiguration({ starter: true });
    expect(layersOf('roof-front').map((layer) => layer.type)).toEqual(['text']);
  });

  it('loads a configuration with a clean history', () => {
    const { store, actions, undoSteps } = setup();
    actions.addTextLayer('roof-front');
    const loaded = { ...blankConfiguration(), quantity: 7 };

    actions.loadConfiguration(loaded);
    expect(store.getState().configuration).toBe(loaded);
    expect(undoSteps()).toBe(0);
    expect(store.getState().history.future).toEqual([]);
    expect(store.getState().ui.selectedLayerId).toBeNull();
  });
});
