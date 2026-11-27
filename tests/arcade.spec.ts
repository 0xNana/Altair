import { expect, test } from "@playwright/test";
import {
  createMission,
  INPUT,
  PRACTICE_SEED,
  replayMission,
  stepMission,
} from "../packages/simulation/src/index";

test("wallet-free practice starts with Three.js, pauses, and can launch again", async ({
  page,
}) => {
  test.setTimeout(45_000);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.addInitScript(() => {
    if (location.pathname !== "/app/practice") return;
    const schedule = window.requestAnimationFrame.bind(window);
    let firstFlight: FrameRequestCallback | undefined;
    let elapsed = 0;
    window.requestAnimationFrame = (callback) =>
      schedule((now) => {
        if (callback.name !== "frame") return callback(now);
        firstFlight ??= callback;
        // Keep the first flight alive while the test resizes and exercises the controls.
        // The retry runs at normal speed and must still end in defeat.
        if (callback === firstFlight) elapsed += 4;
        callback(callback === firstFlight ? elapsed : now);
      });
  });
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("/");
  await page.getByRole("link", { name: "Play Altair" }).click();
  await expect(page).toHaveURL(/\/app$/);
  await page
    .getByRole("main")
    .getByRole("link", { name: "Launch practice" })
    .click();
  await expect(page).toHaveURL(/\/app\/practice$/);
  await page.getByRole("button", { name: "Launch practice" }).click();
  await expect(
    page.getByRole("button", { name: "Pause flight" }),
  ).toBeVisible();
  await expect(page.getByRole("timer")).toHaveText(/1:1[0-5]/);
  const canvas = page.getByTestId("flight-stage").locator("canvas");
  const initialWidth = await canvas.evaluate((element) => element.width);
  await page.setViewportSize({ width: 900, height: 650 });
  await expect
    .poll(() => canvas.evaluate((element) => element.width))
    .toBeLessThan(initialWidth);
  await page.keyboard.down("Space");
  await expect
    .poll(() => page.getByTestId("flight-stage").getAttribute("data-shots"))
    .not.toBe("0");
  await page.keyboard.up("Space");
  await page.keyboard.press("Escape");
  await expect(
    page.getByRole("heading", { name: "Flight paused" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Resume flight" }).click();
  await expect(
    page.getByRole("heading", { name: "Flight paused" }),
  ).toHaveCount(0);
  await page.getByRole("button", { name: "End practice" }).click();
  await expect(
    page.getByRole("heading", { name: "Practice ended" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Fly again" }).click();
  await expect(
    page.getByRole("button", { name: "Pause flight" }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Aircraft lost" }),
  ).toBeVisible({
    timeout: 20_000,
  });
  expect(errors).toEqual([]);
});

test("practice environment applies on launch and can change between runs", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 720 });
  await page.goto("/practice");
  const stage = page.getByTestId("flight-stage");
  const environments = page.getByRole("group", {
    name: "Practice environment",
  });
  const golden = environments.getByRole("radio", { name: "Golden Hour" });
  const clear = environments.getByRole("radio", { name: "Clear Day" });
  const blue = environments.getByRole("radio", { name: "Blue Hour" });
  const launch = page.getByRole("button", { name: "Launch practice" });
  const end = page.getByRole("button", { name: "End practice" });
  const flyAgain = page.getByRole("button", { name: "Fly again" });
  const sky = () =>
    stage.evaluate((element) => getComputedStyle(element).backgroundImage);

  await expect(golden).toBeChecked();
  await expect(launch).toBeInViewport();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    320,
  );
  await launch.click();
  await expect(end).toBeVisible();
  const goldenSky = await sky();
  await end.click();

  await golden.focus();
  await golden.press("ArrowRight");
  await expect(clear).toBeChecked();
  expect(await sky()).toBe(goldenSky);
  await flyAgain.click();
  await expect(end).toBeVisible();
  const clearSky = await sky();
  await end.click();

  await environments.getByText("Blue Hour", { exact: true }).click();
  await expect(blue).toBeChecked();
  expect(await sky()).toBe(clearSky);
  await flyAgain.click();
  await expect(end).toBeVisible();
  const blueSky = await sky();
  expect(new Set([goldenSky, clearSky, blueSky]).size).toBe(3);
});

test("practice shows a retryable WebGL 2 status on unsupported browsers", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const getContext = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (
      type: string,
      options?: unknown,
    ) {
      if (type === "webgl2") return null;
      return Reflect.apply(getContext, this, [type, options]);
    } as typeof getContext;
  });
  await page.goto("/practice");
  await page.getByRole("button", { name: "Launch practice" }).click();
  await expect(page.getByRole("alert")).toContainText("WebGL 2 is unavailable");
  await expect(page.getByRole("button", { name: "Try again" })).toBeVisible();
});

test("browser flight clock and Node replay agree with jittered render cadence", async ({
  page,
}) => {
  let mission = createMission(PRACTICE_SEED);
  const frames = [];
  while (mission.outcome === "flying") {
    const input =
      INPUT.fire |
      (Math.floor(mission.tick / 125) % 2 ? INPUT.right : INPUT.left);
    frames.push(input);
    mission = stepMission(mission, input);
  }
  await page.goto("/practice");
  const scores = await page.evaluate(async (inputs) => {
    const fixture = "/test-fixtures/arcade-replay.ts";
    const { runFlight } = await import(/* @vite-ignore */ fixture);
    return [
      runFlight(inputs, [1000 / 60]),
      runFlight(inputs, [3, 7, 100, 9, 23]),
    ];
  }, frames);
  const verified = replayMission(PRACTICE_SEED, Uint8Array.from(frames));
  expect(scores).toEqual([verified, verified]);
});
