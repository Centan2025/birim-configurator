import { test, expect, type Page } from "@playwright/test";

async function waitForStudioReady(page: Page) {
  await page.goto("/", { waitUntil: "domcontentloaded" });
  await expect(page.getByTestId("v11-birim-studio-workspace")).toBeVisible({ timeout: 20000 });
  await expect(page.getByTestId("v11-studio-header")).toBeVisible({ timeout: 10000 });
}

test.describe("BİRİM Studio Workspace E2E Browser Smoke Suite", () => {
  test("1. Application loads cleanly and renders 3D workspace chrome", async ({ page }) => {
    const pageErrors: string[] = [];
    page.on("pageerror", (err) => pageErrors.push(err.message));

    await waitForStudioReady(page);

    await expect(page.getByTestId("v11-left-launcher")).toBeVisible();
    await expect(page.getByTestId("v11-bottom-scene-dock")).toBeVisible();
    await expect(page.locator("canvas").first()).toBeVisible({ timeout: 15000 });

    expect(pageErrors).toEqual([]);
  });

  test("2. Workspace mode switching: 3B -> 2B -> Plan -> Sunum -> 3B", async ({ page }) => {
    await waitForStudioReady(page);

    await page.getByTestId("v11-mode-2d").click();
    await expect(page.locator("button:has-text('Cephe')").first()).toBeVisible({ timeout: 10000 });

    await page.getByTestId("v11-mode-plan").click();
    await expect(page.getByTestId("v11-birim-studio-workspace")).toBeVisible();

    await page.getByTestId("v11-mode-showroom").click();
    await expect(page.getByTestId("v11-showroom-summary-card")).toBeVisible({ timeout: 10000 });
    await expect(page.getByTestId("v11-showroom-exit-btn")).toBeVisible();

    await page.getByTestId("v11-showroom-exit-btn").click();
    await expect(page.getByTestId("v11-mode-3d")).toBeVisible();
  });

  test("3. Left catalog launcher submenus open and switch cleanly", async ({ page }) => {
    await waitForStudioReady(page);

    await page.getByTestId("v11-launcher-catalog").click();
    await expect(page.getByTestId("v11-left-submenu-add")).toBeVisible();

    await page.getByTestId("v11-launcher-modules").click();
    await expect(page.getByTestId("v11-left-submenu-modules")).toBeVisible();

    await page.getByTestId("v11-launcher-space").click();
    await expect(page.getByTestId("v11-left-submenu-room")).toBeVisible();
  });

  test("4. Right parametric inspector tabs and dimension inputs respond", async ({ page }) => {
    await waitForStudioReady(page);

    const expandBtn = page.getByTestId("v11-expand-inspector-btn");
    if (await expandBtn.isVisible().catch(() => false)) {
      await expandBtn.click();
    }

    const inspector = page.getByTestId("v11-right-inspector");
    await expect(inspector).toBeVisible({ timeout: 10000 });

    await page.getByTestId("v11-tab-interior").click();
    await page.getByTestId("v11-tab-doors").click();
    await page.getByTestId("v11-tab-materials").click();
    await page.getByTestId("v11-tab-dimensions").click();

    const firstNumberInput = inspector.locator("input[type='number']").first();
    await expect(firstNumberInput).toBeVisible();
    const initialVal = await firstNumberInput.inputValue();
    expect(Number(initialVal)).toBeGreaterThan(0);
  });

  test("5. Guided setup wizard modal opens and closes cleanly", async ({ page }) => {
    await waitForStudioReady(page);

    await page.getByTestId("v11-launcher-wizard").click();
    const modal = page.getByTestId("v11-guided-setup-modal");
    await expect(modal).toBeVisible({ timeout: 10000 });

    await modal.locator("button").first().click();
    await expect(modal).toBeHidden({ timeout: 5000 });
  });

  test("6. Quote summary modal and production sheet studio open cleanly", async ({ page }) => {
    await waitForStudioReady(page);

    await page.getByTestId("v11-open-quote-cta").click();
    const quoteModal = page.getByTestId("v11-quote-summary-modal");
    await expect(quoteModal).toBeVisible({ timeout: 10000 });
    await page.keyboard.press("Escape");
    await expect(quoteModal).toBeHidden({ timeout: 5000 });

    await page.getByTestId("v11-outputs-menu-btn").click();
    await expect(page.getByTestId("v11-outputs-dropdown")).toBeVisible();
    await page.getByTestId("v11-open-production-sheet").click();
    const sheetModal = page.getByTestId("production-sheet-studio-modal");
    await expect(sheetModal).toBeVisible({ timeout: 10000 });
  });
});
