/**
 * Visual check of the 3D print mapping and the main screens.
 *
 *   npm run verify:visual             screenshots in artifacts/visual/
 *   npm run verify:visual -- --docs   also refreshes docs/screenshots/ (README images)
 *
 * Starts the Vite dev server, opens the configurator in the installed Chrome (set
 * CHROME_PATH to use another Chromium build), captures the main screens, then writes
 * each panel's own name on it ("FRONT PEAK", "LEFT VALANCE"…) and photographs every tent
 * size from all four sides through the viewer's capture API. Upright, readable,
 * unmirrored and unstretched labels on all eight panels = correct, undistorted mapping.
 *
 * The page is driven through `window.__configuratorStore`, which App.tsx exposes in
 * development builds only. Exits with code 1 when the page logs errors.
 */
import { copyFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { chromium, type Browser, type Page } from 'playwright-core';
import { createServer } from 'vite';

const PORT = 5190;
const OUT_DIR = resolve('artifacts/visual');
const DOCS_DIR = resolve('docs/screenshots');
const VIEWER_API_URL = '/src/features/viewer3d/viewerApi.ts';
const SIZES = ['5x5', '6.5x6.5', '8x8'];
const SIDE_VIEWS = [
  { id: 'front', label: 'Front', azimuthDeg: 0, elevationDeg: 24 },
  { id: 'right', label: 'Right', azimuthDeg: 90, elevationDeg: 24 },
  { id: 'back', label: 'Back', azimuthDeg: 180, elevationDeg: 24 },
  { id: 'left', label: 'Left', azimuthDeg: 270, elevationDeg: 24 },
];

/** The slice of the configurator store this script uses. */
interface DevWindow {
  __configuratorStore: {
    getState(): {
      product: { sections: Array<{ id: string; label: string }> };
      configuration: { sections: Record<string, { layers: Array<{ id: string }> }> };
      actions: {
        setOption(groupId: string, value: string): void;
        setStep(stepId: string): void;
        selectSection(sectionId: string, options?: { focusCamera?: boolean }): void;
        selectLayer(layerId: string | null, sectionId?: string): void;
        clearSection(sectionId: string): void;
        addTextLayer(sectionId: string, init?: Record<string, unknown>): string | null;
        addImageLayer(sectionId: string, asset: Record<string, unknown>): string | null;
      };
    };
  };
}

interface ViewerModule {
  getViewerApi(): {
    captureViews(
      presets: unknown,
      size: { width: number; height: number },
    ): Promise<Array<{ id: string; dataUrl: string }>>;
  } | null;
}

/** A neutral sample logo, so the screenshots show an uploaded image as well as text. */
const SAMPLE_LOGO_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400">
  <circle cx="200" cy="200" r="190" fill="#ffffff"/>
  <circle cx="200" cy="200" r="172" fill="none" stroke="#14213d" stroke-width="10"/>
  <path d="M70 270 L160 130 L215 210 L250 165 L330 270 Z" fill="#14213d"/>
  <circle cx="275" cy="120" r="26" fill="#fca311"/>
  <text x="200" y="330" text-anchor="middle" font-family="Arial, sans-serif" font-weight="700"
    font-size="44" fill="#14213d">SUMMIT CO.</text>
</svg>`;

const errors: string[] = [];

function saveDataUrl(path: string, dataUrl: string): void {
  writeFileSync(path, Buffer.from(dataUrl.slice(dataUrl.indexOf(',') + 1), 'base64'));
}

async function openConfigurator(
  browser: Browser,
  viewport: { width: number; height: number },
  mobile = false,
) {
  const page = await browser.newPage({ viewport, isMobile: mobile, hasTouch: mobile, deviceScaleFactor: 1 });
  page.on('pageerror', (error) => errors.push(`pageerror: ${error.message}`));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(`console: ${message.text()}`);
  });
  await page.goto(`http://localhost:${PORT}/`, { waitUntil: 'networkidle' });
  await page.waitForFunction(() => '__configuratorStore' in window, null, { timeout: 60_000 });
  await page.waitForFunction(
    async (url) => ((await import(url)) as ViewerModule).getViewerApi() !== null,
    VIEWER_API_URL,
    { timeout: 60_000 },
  );
  await page.waitForTimeout(6000); // model, fonts and the first software-rendered frames
  return page;
}

async function captureScreens(browser: Browser): Promise<string[]> {
  const page = await openConfigurator(browser, { width: 1440, height: 900 });
  await page.screenshot({ path: join(OUT_DIR, 'ui-desktop-tent.png') });

  const logo = `data:image/svg+xml;base64,${Buffer.from(SAMPLE_LOGO_SVG).toString('base64')}`;
  await page.evaluate((src) => {
    const store = (window as unknown as DevWindow).__configuratorStore;
    const { actions } = store.getState();
    const asset = {
      id: 'ast_sample',
      name: 'summit-logo.svg',
      mimeType: 'image/svg+xml',
      width: 400,
      height: 400,
      src,
    };
    actions.addImageLayer('roof-right', asset);
    actions.setStep('design');
    actions.selectSection('roof-front');
    const [text] = store.getState().configuration.sections['roof-front'].layers;
    if (text) actions.selectLayer(text.id, 'roof-front');
  }, logo);
  await page.waitForTimeout(4000);
  await page.screenshot({ path: join(OUT_DIR, 'ui-desktop-design.png') });

  await page.evaluate(() =>
    (window as unknown as DevWindow).__configuratorStore.getState().actions.setStep('review'),
  );
  await page.waitForTimeout(2500);
  await page.screenshot({ path: join(OUT_DIR, 'ui-desktop-review.png') });
  await page.close();

  const mobile = await openConfigurator(browser, { width: 390, height: 844 }, true);
  await mobile.evaluate(() =>
    (window as unknown as DevWindow).__configuratorStore.getState().actions.setStep('design'),
  );
  await mobile.waitForTimeout(2500);
  await mobile.screenshot({ path: join(OUT_DIR, 'ui-mobile-design.png'), fullPage: true });
  await mobile.close();

  return ['ui-desktop-tent.png', 'ui-desktop-design.png', 'ui-desktop-review.png', 'ui-mobile-design.png'];
}

async function captureMapping(page: Page): Promise<void> {
  await page.evaluate(() => {
    const { product, actions } = (window as unknown as DevWindow).__configuratorStore.getState();
    for (const section of product.sections) {
      actions.clearSection(section.id);
      actions.addTextLayer(section.id, {
        text: section.label.toUpperCase(),
        color: '#ffffff',
        fontWeight: 800,
      });
    }
    actions.selectLayer(null);
  });

  for (const size of SIZES) {
    await page.evaluate(
      (value) =>
        (window as unknown as DevWindow).__configuratorStore.getState().actions.setOption('size', value),
      size,
    );
    await page.waitForTimeout(7000);
    const views = await page.evaluate(
      async ({ url, presets }) =>
        (await ((await import(url)) as ViewerModule)
          .getViewerApi()
          ?.captureViews(presets, { width: 960, height: 720 })) ?? [],
      { url: VIEWER_API_URL, presets: SIDE_VIEWS },
    );
    for (const view of views) saveDataUrl(join(OUT_DIR, `mapping-${size}-${view.id}.jpg`), view.dataUrl);
    console.log(`  ${size}: ${views.length} views`);
  }
}

async function main(): Promise<void> {
  mkdirSync(OUT_DIR, { recursive: true });
  const server = await createServer({ logLevel: 'error', server: { port: PORT, strictPort: true } });
  await server.listen();
  const browser = await chromium.launch({
    ...(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: 'chrome' }),
    args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
  });

  try {
    console.log('Capturing screens…');
    const shots = await captureScreens(browser);
    console.log('Capturing the print mapping of every size from four sides…');
    const page = await openConfigurator(browser, { width: 1280, height: 800 });
    await captureMapping(page);
    await page.close();

    if (process.argv.includes('--docs')) {
      mkdirSync(DOCS_DIR, { recursive: true });
      for (const shot of [...shots, 'mapping-8x8-front.jpg'])
        copyFileSync(join(OUT_DIR, shot), join(DOCS_DIR, shot));
    }
  } finally {
    await browser.close();
    await server.close();
  }

  console.log(`Screenshots written to ${OUT_DIR}`);
  if (errors.length) {
    console.error(`\n${errors.length} page error(s):\n${errors.map((error) => `  - ${error}`).join('\n')}`);
    process.exitCode = 1;
  }
}

await main();
