import { writeFile } from "node:fs/promises";
import { join } from "node:path";
import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

for (const layout of ["a", "b"]) {
  test(`Group planner ${layout.toUpperCase()}: same task, keyboard, validation, previews and reload`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto(`/group-planner.html?layout=${layout}`);
    await page.evaluate(() =>
      localStorage.setItem(
        "common-canvas-demo-orders-v1",
        "individual-demo-sentinel",
      ),
    );
    await page.keyboard.press("Tab");
    await expect(
      page.getByRole("link", { name: "Skip to content" }),
    ).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(page.locator("#main")).toBeFocused();
    const size = page.getByLabel("Shirt size");
    const quantity = page.getByRole("spinbutton", { name: /quantity/i });
    const review = page.getByRole("button", { name: "Review outfit plan" });
    const save = page.getByRole("button", { name: "Save outfit plan" });
    const confirm = layout === "a" ? review : save;
    await expect(page.getByText("Fictional demo price")).toBeVisible();
    await expect(
      page.getByRole("radio", { name: "Skip styling" }),
    ).toBeChecked();
    await expect(page.locator(".planner-preview")).toHaveCount(3);
    expect((await page.request.get("/assets/group-styling.webp")).ok()).toBe(
      true,
    );
    for (const [index, position] of ["0%", "50%", "100%"].entries()) {
      const preview = page.locator(".planner-preview").nth(index);
      await expect(preview).toBeVisible();
      await expect(preview).toHaveCSS("background-position-x", position);
    }
    await confirm.press("Enter");
    await expect(size).toBeFocused();
    await expect(page.locator("#size-error")).toBeVisible();
    await size.selectOption("M");
    for (const bad of ["0", "6", "1.5"]) {
      await quantity.fill(bad);
      await confirm.press("Enter");
      await expect(quantity).toBeFocused();
      await expect(page.locator("#quantity-error")).toBeVisible();
    }
    await expect(page.locator("#saved-list li")).toHaveCount(0);
    await quantity.fill("2");
    await page.getByRole("radio", { name: /Keep it easy/ }).press("Space");
    const open = async () => {
      if (layout === "a") {
        await review.press("Enter");
        await expect(
          page.getByRole("heading", { name: "Review your outfit plan" }),
        ).toBeFocused();
      }
    };
    await open();
    const shortcut = page.getByRole("button", { name: "Review and save" });
    if (layout === "b") {
      for (const width of [375, 1280]) {
        await page.setViewportSize({ width, height: 812 });
        await expect(shortcut).toBeVisible();
        await shortcut.press("Enter");
        await expect(page.locator("#summary-title")).toBeFocused();
        await expect(page.locator("#saved-list li")).toHaveCount(0);
        await page.keyboard.press("Tab");
        await expect(save).toBeFocused();
      }
      await page.setViewportSize({ width: 375, height: 812 });
    } else {
      await expect(shortcut).toHaveCount(0);
    }
    await expect(page.locator("#summary-total")).toHaveText("$56.00");
    if (layout === "a")
      await page.getByRole("button", { name: "Edit choices" }).press("Enter");
    await quantity.fill("1");
    await open();
    await expect(page.locator("#summary-total")).toHaveText("$28.00");
    await expect(page.locator("#summary-style")).toHaveText("Keep it easy");
    if (layout === "a")
      await page.getByRole("button", { name: "Edit choices" }).press("Enter");
    await quantity.fill("2");
    await open();
    await save.press("Enter");
    const receipt = await page.locator("#confirmation-details").textContent();
    const reference = receipt.match(/CC-G-[A-F0-9]{12}/)[0];
    expect(receipt).toContain("Size M · Quantity 2 · Keep it easy · $56.00");
    await page
      .getByRole("link", { name: "Open this saved plan" })
      .press("Enter");
    await expect(page).toHaveURL((url) => url.hash === `#plan-${reference}`);
    await page.reload();
    const entry = page.locator(`#plan-${reference}`);
    await expect(entry).toContainText(receipt);

    await size.selectOption("M");
    await quantity.fill("2");
    await expect(
      page.getByRole("radio", { name: "Skip styling" }),
    ).toBeChecked();
    await open();
    await save.press("Enter");
    await expect(page.locator("#confirmation-details")).toContainText(
      "None · $56.00",
    );
    await page.reload();
    await expect(page.locator("#saved-list li")).toHaveCount(2);
    await expect(page.locator("#saved-list li").first()).toContainText(
      "None · $56.00",
    );
    await entry.getByRole("button").press("Enter");
    await page.reload();
    await expect(entry).toHaveCount(0);
    await expect(page.locator("#saved-list li")).toHaveCount(1);
    expect(
      await page.evaluate(() =>
        localStorage.getItem("common-canvas-demo-orders-v1"),
      ),
    ).toBe("individual-demo-sentinel");
    const scan = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
      .analyze();
    expect(scan.violations).toEqual([]);
    for (const width of [375, 1280]) {
      await page.setViewportSize({ width, height: 812 });
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true);
    }
    if (process.env.BRAND_STUDIO_EVIDENCE) {
      await writeFile(
        join(
          process.env.BRAND_STUDIO_EVIDENCE,
          `group-build-${layout}-result.txt`,
        ),
        `${reference} · M × 2 · Keep it easy · $56.00\n`,
      );
    }
    console.log(
      `Group ${layout.toUpperCase()}: ${reference} · $56.00 before and after reload`,
    );
  });
}
