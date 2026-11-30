// Submits the demo's key react-hook-form forms on a production build and
// asserts each one saves. Run through `pnpm e2e`, which builds the demo and
// previews it; opt-in, since it needs a browser. Why it exists: the React
// Compiler once left a form's values empty on `vite build` only (#479), and
// neither the dev server nor the unit tests could see it.
import { chromium } from 'playwright';

const base = process.env.E2E_BASE ?? 'http://localhost:4173';
const browser = await chromium.launch({
  channel: process.env.E2E_CHANNEL ?? 'chrome',
  headless: true,
});
const page = await (
  await browser.newContext({ viewport: { width: 1440, height: 900 }, serviceWorkers: 'block' })
).newPage();
const wait = { timeout: 5000 };
const forms = [];

const form = (name, run) => forms.push([name, run]);
const open = async (path) => {
  await page.goto(base + path);
  await page.waitForLoadState('networkidle');
};
const closes = (locator) => locator.waitFor({ state: 'hidden', ...wait });

form('geofence create', async () => {
  await open('/dashboard/geofences');
  await page.getByRole('button', { name: /add geofence/i }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByPlaceholder('e.g. main depot').fill('E2E depot');
  await dialog.getByPlaceholder('52.5200').fill('52.23');
  await dialog.getByPlaceholder('13.4050').fill('21.01');
  await dialog.getByRole('button', { name: /^create$/i }).click();
  await closes(dialog);
  await page.getByText('E2E depot').first().waitFor(wait);
});

form('maintenance record create', async () => {
  await open('/dashboard/maintenance');
  await page.getByRole('button', { name: 'Log work' }).click();
  await page.getByRole('combobox', { name: 'Vehicle' }).click();
  await page.getByRole('option').first().click();
  await page.getByRole('textbox', { name: 'Service' }).fill('E2E oil change');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await page.getByText('E2E oil change').first().waitFor(wait);
});

form('driver create', async () => {
  await open('/dashboard/drivers');
  await page
    .getByRole('button', { name: /add driver/i })
    .first()
    .click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('textbox').first().fill('E2E Driver');
  await dialog.locator('button[type=submit]').click();
  await closes(dialog);
  await page.getByText('E2E Driver').first().waitFor(wait);
});

form('vehicle edit', async () => {
  await open('/dashboard/vehicles/manage');
  await page.getByRole('row').nth(1).click();
  const name = page.locator('input[name=name]');
  await name.waitFor(wait);
  await name.fill('E2E vehicle');
  await page.getByRole('button', { name: /^save/i }).first().click();
  await page.getByText('E2E vehicle').first().waitFor(wait);
});

form('webhook create', async () => {
  await open('/dashboard/admin/webhooks');
  await page.getByRole('button', { name: /add webhook/i }).click();
  const dialog = page.getByRole('dialog');
  await dialog.locator('input[type=url]').fill('https://example.com/e2e');
  await dialog.locator('input[type=checkbox]').first().check();
  await dialog.locator('button[type=submit]').click();
  await closes(dialog);
});

form('group create', async () => {
  await open('/dashboard/vehicles/groups');
  await page.getByRole('button', { name: /add group/i }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('textbox').first().fill('E2E group');
  await dialog.locator('button[type=submit]').click();
  await closes(dialog);
});

let failed = 0;
for (const [name, run] of forms) {
  try {
    await run();
    console.log('PASS', name);
  } catch (error) {
    failed += 1;
    console.log('FAIL', name, String(error).split('\n')[0]);
  }
}
await browser.close();
process.exit(failed ? 1 : 0);
