import { expect, test } from "@playwright/test";

test("mobile landing opens the flight deck and reaches the game actions", async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "Own the strait." }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Connect wallet" }),
  ).toHaveCount(0);
  expect(await page.locator("body").evaluate((body) => body.scrollWidth)).toBe(
    360,
  );
  await page.getByRole("link", { name: "Play Altair" }).click();
  await expect(page).toHaveURL(/\/app$/);
  await expect(
    page.getByRole("heading", { name: "Flight Deck" }),
  ).toBeVisible();
  const menu = page.getByRole("button", { name: "Menu", exact: true });
  const nav = page.getByRole("navigation", { name: "Game navigation" });
  await expect(nav).toBeHidden();
  await menu.focus();
  await menu.press("Enter");
  await expect(menu).toHaveAttribute("aria-expanded", "true");
  await expect(nav.getByRole("link", { name: "Flight Deck" })).toHaveAttribute(
    "aria-current",
    "page",
  );
  await nav.getByRole("link", { name: "Duels" }).focus();
  await page.keyboard.press("Escape");
  await expect(menu).toBeFocused();
  await expect(nav).toBeHidden();
  await menu.click();
  await expect(
    page.getByRole("button", { name: "Connect wallet" }),
  ).toBeVisible();
  expect(await page.locator("body").evaluate((body) => body.scrollWidth)).toBe(
    360,
  );

  await nav.getByRole("link", { name: "Duels" }).click();
  await expect(page).toHaveURL(/\/app\/duel$/);
  await expect(page.getByLabel("Rival pilot address")).toBeVisible();
  await menu.click();
  await nav.getByRole("link", { name: "Weekly League" }).click();
  await expect(page).toHaveURL(/\/app\/weekly$/);
  await expect(
    page.getByRole("heading", { name: "Weekly League", exact: true }),
  ).toBeVisible();
  await menu.click();
  await nav.getByRole("link", { name: "Shop" }).click();
  await expect(page).toHaveURL(/\/app\/shop$/);
  await menu.click();
  await nav.getByRole("link", { name: "Pilot Profile" }).click();
  await expect(page).toHaveURL(/\/app\/pilot$/);
  await expect(page.getByLabel("Pilot address")).toBeVisible();
});

test("desktop keeps game navigation and actions beside the page", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/app");
  const nav = page.getByRole("navigation", { name: "Game navigation" });
  const sidebar = page.getByRole("complementary");
  await expect(
    sidebar.getByRole("button", { name: "Connect wallet" }),
  ).toBeVisible();
  await expect(
    sidebar.getByRole("link", { name: "Game overview" }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Menu", exact: true }),
  ).toBeHidden();
  const content = await page.getByRole("main").boundingBox();
  const navigation = await sidebar.boundingBox();
  expect(content?.x).toBeGreaterThan(
    (navigation?.x ?? 0) + (navigation?.width ?? 0),
  );
  await nav.getByRole("link", { name: "Practice" }).click();
  await expect(nav.getByRole("link", { name: "Practice" })).toHaveAttribute(
    "aria-current",
    "page",
  );
  await expect(
    page.getByRole("button", { name: "Launch practice" }),
  ).toBeVisible();
  await expect(
    sidebar.getByRole("button", { name: "Connect wallet" }),
  ).toBeHidden();
});
