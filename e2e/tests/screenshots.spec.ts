import { fileURLToPath } from "node:url";
import { expect, test } from "@playwright/test";

const shot = (name: string) => fileURLToPath(new URL(`../../docs/screenshots/${name}.png`, import.meta.url));

test.skip(!process.env.SHOTS, "set SHOTS=1 to refresh the README screenshots");
test.use({ viewport: { width: 1280, height: 800 }, colorScheme: "light" });

test("capture screenshots", async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem("np_lang", "en");
    localStorage.setItem("np_theme", "light");
  });
  await page.goto("/");
  await page.waitForTimeout(1500);
  await page.screenshot({ path: shot("landing") });

  await page.getByRole("button", { name: "Try as a guest" }).click();
  await page.locator('main button[type="submit"]').click();
  await expect(page.getByText("Saved").first()).toBeVisible();
  await page.goto("/app/pantry");
  await page.getByRole("button", { name: /Basic|Staples/i }).first().click();
  await page.waitForTimeout(1000);
  await page.goto("/app/plan");
  await page.getByRole("button", { name: "Generate plan" }).click();
  await expect(page.getByRole("tab").first()).toBeVisible();
  await page.waitForTimeout(4000);
  await page.screenshot({ path: shot("plan") });

  await page.goto("/app");
  await page.waitForTimeout(1500);
  await page.screenshot({ path: shot("dashboard") });

  await page.goto("/app/recipes");
  await page.getByPlaceholder(/ingredient/i).fill("Oatmeal with banana");
  await page.getByRole("link", { name: /Oatmeal with banana/ }).first().click();
  await expect(page.getByText(/Fiber/)).toBeVisible();
  await page.screenshot({ path: shot("recipe") });

  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/app");
  await page.waitForTimeout(1500);
  await page.screenshot({ path: shot("mobile") });
});
