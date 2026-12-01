import { writeFile } from "node:fs/promises";
import { join } from "node:path";
import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

for (const layout of ["a", "b"]) {
  test(`Build ${layout.toUpperCase()}: validate, edit, place, and reload the same demo purchase`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto(
      new URL(
        `?layout=${layout}`,
        process.env.BRAND_STUDIO_LIVE || "http://127.0.0.1:5174/",
      ).href,
    );
    const add = page.getByRole("button", {
      name: "Add to demo bag",
      exact: true,
    });
    const open = page.getByRole("button", { name: "Review demo order" });
    const place = page.locator("#place-order");
    const summary = page.locator("#review-summary");
    const quantity = page.getByRole("spinbutton", { name: /quantity/i });
    const email = page.getByRole("textbox", { name: "Fake demo email" });
    const choose = async (size, count) => {
      await page.getByRole("radio", { name: size, exact: true }).check();
      await quantity.fill(String(count));
      await add.click();
    };
    const review = async () => {
      if (layout === "a") await open.click();
      await expect(summary).toBeVisible();
    };

    await expect(page.locator("#checkout-mode")).toBeVisible();
    await expect(open).toHaveCount(layout === "a" ? 1 : 0);
    await add.click();
    await expect(page.locator("#size-error")).toBeVisible();
    await expect(page.locator("#bag-count")).toHaveText("0");
    for (const bad of [0, 11, 1.5]) {
      await choose("M", bad);
      await expect(page.locator("#quantity-error")).toBeVisible();
      await expect(page.locator("#bag-count")).toHaveText("0");
    }
    await expect(place).toBeDisabled();
    await choose("M", 2);
    await expect(page.locator("#bag-total")).toContainText("$56.00");
    await review();
    await expect(summary).toContainText("Size M · Quantity 2 · $56.00");
    const narrow = await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    );
    expect(narrow).toBe(true);
    const scan = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
      .analyze();
    expect(scan.violations).toEqual([]);
    await page.getByRole("button", { name: "Back to edit selection" }).click();
    await expect(
      page.getByRole("radio", { name: "M", exact: true }),
    ).toBeFocused();
    await choose("L", 1);
    await review();
    await expect(summary).toContainText("Size L · Quantity 1 · $28.00");
    await expect(page.locator("#bag-total")).toContainText("$28.00");
    await page.getByRole("button", { name: "Empty demo bag" }).click();
    await expect(place).toBeDisabled();
    await expect(page.locator("#history-list li")).toHaveCount(0);

    await choose("M", 2);
    await review();
    await email.fill("invalid");
    await place.press("Enter");
    await expect(page.locator("#checkout-error")).toContainText(
      "fake example.test email",
    );
    await expect(page.locator("#history-list li")).toHaveCount(0);
    await email.fill("demo@example.test");
    await place.press("Enter");
    const confirmation = page.locator("#order-confirmation");
    await expect(confirmation).toBeVisible();
    const receipt = await confirmation.textContent();
    const reference = receipt.match(/CC-[AB]-[\dA-F]+-[\dA-F]+/)[0];
    expect(receipt).toContain("$56.00");
    await expect(place).toBeDisabled();
    const receiptLink = page.getByRole("link", {
      name: "View this order in history",
    });
    await expect(receiptLink).toHaveAttribute("href", `#order-${reference}`);
    await receiptLink.press("Enter");
    await expect(page).toHaveURL((url) => url.hash === `#order-${reference}`);
    await expect(page.locator(`#order-${reference}`)).toContainText("$56.00");
    await page.reload();
    await expect(page.locator(`#order-${reference}`)).toBeVisible();
    await page
      .getByRole("link", { name: "Order history", exact: true })
      .click();
    await expect(page).toHaveURL((url) => url.hash === "#order-history");
    const history = page.locator("#history-list li");
    await expect(history).toHaveCount(1);
    await expect(history).toContainText(
      `${reference} · White T-shirt · Size M · Quantity 2 · $56.00`,
    );
    expect(
      await page.evaluate(() =>
        JSON.stringify(localStorage).includes("demo@example.test"),
      ),
    ).toBe(false);

    await page.setViewportSize({ width: 1280, height: 900 });
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    console.log(
      `Layout ${layout.toUpperCase()}: ${reference} · $56.00 before and after reload`,
    );
    if (process.env.BRAND_STUDIO_EVIDENCE) {
      await writeFile(
        join(process.env.BRAND_STUDIO_EVIDENCE, `build-${layout}-result.txt`),
        `${reference} · $56.00\n`,
      );
    }
  });
}
