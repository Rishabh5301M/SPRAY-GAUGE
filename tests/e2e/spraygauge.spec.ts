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

  test("locks /mix when incomplete and unlocks cleanly with sample demo", async ({
    page,
  }) => {
    await page.goto("/mix", { waitUntil: "networkidle" });
    await expect(page.getByRole("heading", { name: /Calibration locked/i })).toBeVisible();

    await page.goto("/", { waitUntil: "networkidle" });
    await page.getByRole("button", { name: /Load sample demo/i }).click();
    await expect(page.getByText(/SIMULATED DEMO DATA/i)).toBeVisible();

    await page.goto("/mix", { waitUntil: "networkidle" });
    await expect(page.getByRole("heading", { name: /Exact mixing instructions/i })).toBeVisible();
    await expect(page.locator("text=Shield Score")).toHaveCount(0);
  });

  test("switches to Arabic RTL via Settings popover with zero horizontal overflow", async ({
    page,
  }) => {
    await page.goto("/mix", { waitUntil: "networkidle" });
    await page.getByRole("button", { name: /^Settings$/i }).click();
    const dialog = page.getByRole("dialog", { name: /Settings/i });
    await dialog.locator("select[aria-label='Language']").selectOption("ar");
    await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth + 1
    );
    expect(overflow).toBe(false);
  });

  test("clears all local data via Settings popover", async ({ page }) => {
    await page.goto("/", { waitUntil: "networkidle" });
    await page.getByRole("button", { name: /^Settings$/i }).click();
    const dialog = page.getByRole("dialog", { name: /Settings/i });
    await expect(dialog).toBeVisible();
    await dialog.getByRole("button", { name: /Clear local data/i }).click();
    await expect(
      page.getByText(/Saved calibrations and settings cleared/i)
    ).toBeVisible();
  });
});
