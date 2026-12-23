// Renders public/icons/icon.svg to the PNG sizes that the manifest and iOS need.
// The drawing keeps clear of the outer 20 percent, so the same picture also works as a maskable icon.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

const folder = fileURLToPath(new URL('../public/icons/', import.meta.url));
const svg = readFileSync(`${folder}icon.svg`, 'utf8');
const executablePath = process.env.PLAYWRIGHT_CHROMIUM_PATH;

const browser = await chromium.launch(executablePath ? { executablePath } : {});
const page = await browser.newPage();
await page.setContent(`<style>body{margin:0}svg{display:block;width:100vw}</style>${svg}`);
for (const size of [180, 192, 512]) {
  // oxlint-disable-next-line no-await-in-loop -- one page is resized step by step
  await page.setViewportSize({ width: size, height: size });
  // oxlint-disable-next-line no-await-in-loop -- see above
  await page.screenshot({ path: `${folder}icon-${size}.png` });
}
await browser.close();
