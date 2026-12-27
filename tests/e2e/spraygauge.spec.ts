import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

const ROUTES = ["/", "/nozzle", "/pace", "/field", "/mix"];

test.describe("SprayGauge Full Flow & Accessibility", () => {
  test("passes critical/serious axe accessibility checks across all 5 routes", async ({
    page,
  }) => {
    for (const route of ROUTES) {
      await page.goto(route, { waitUntil: "networkidle" });
      await expect(page.locator("h1").first()).toBeVisible();
      const results = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa"])
        .analyze();
      const severe = results.violations.filter(
        (v) => v.impact === "critical" || v.impact === "serious"
      );
      expect(
        severe,
        `Severe axe violations on ${route}: ${severe.map((v) => v.id).join(", ")}`
      ).toEqual([]);
    }
  });

  test("enforces explicit checkbox gate on / and walks through all 5 pages", async ({
    page,
  }) => {
    await page.goto("/", { waitUntil: "networkidle" });

    // Confirm button is disabled until user checks verification box
    const cta = page.getByRole("button", { name: /Continue to nozzle check/i });
    await expect(cta).toBeDisabled();

    // Check explicit verification checkbox
    await page.getByRole("checkbox").check();
    await expect(cta).toBeEnabled();
    await cta.click();

    await expect(page).toHaveURL(/\/nozzle/);
    await page.getByRole("button", { name: /Simulate 1L Worn-Nozzle Test/i }).click();
    await page.getByRole("button", { name: /Reset stopwatch/i }).click();

    // Verify reset zeroes elapsed time without snapping back
    await expect(page.locator("text=00:00.0")).toBeVisible();

    await page.goto("/pace", { waitUntil: "networkidle" });
    await expect(page.locator("h1")).toBeVisible();

    await page.goto("/field", { waitUntil: "networkidle" });
    await expect(page.locator("h1")).toBeVisible();

    await page.goto("/mix", { waitUntil: "networkidle" });
    await expect(page.locator("h1")).toBeVisible();
    // Verify invented Precision Shield Score is gone
    await expect(page.locator("text=Shield Score")).toHaveCount(0);
  });

  test("switches to Arabic RTL cleanly with zero horizontal overflow", async ({
    page,
  }) => {
    await page.goto("/mix", { waitUntil: "networkidle" });
    const langSelect = page.locator("select[aria-label='Language']:visible").first();
    await langSelect.selectOption("ar");
    await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth + 1
    );
    expect(overflow).toBe(false);
  });

  test("clears all local data via honest offline status popover", async ({ page }) => {
    await page.goto("/", { waitUntil: "networkidle" });
    await page.getByRole("button", { name: /Connection status/i }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();
    await expect(dialog.getByText(/Works offline/i)).toBeVisible();
    await expect(dialog.getByText(/Requires internet/i)).toBeVisible();
    await dialog.getByRole("button", { name: /Clear local data/i }).click();
    await expect(
      page.getByText(/Saved calibrations and settings cleared/i)
    ).toBeVisible();
  });
});
