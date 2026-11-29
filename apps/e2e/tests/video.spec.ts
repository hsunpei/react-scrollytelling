import { test, expect, type Page } from "@playwright/test";

interface Write {
  time: number;
  seeking: boolean;
}

/** Records every write to the video's currentTime, and whether a seek was running then. */
async function recordWrites(page: Page) {
  await page.evaluate(() => {
    const video = document.querySelector("video")!;
    const native = Object.getOwnPropertyDescriptor(
      HTMLMediaElement.prototype,
      "currentTime"
    )!;
    const writes: { time: number; seeking: boolean }[] = [];
    Object.assign(window, { writes });
    Object.defineProperty(video, "currentTime", {
      configurable: true,
      get(this: HTMLMediaElement) {
        return native.get!.call(this);
      },
      set(this: HTMLMediaElement, time: number) {
        writes.push({ time, seeking: this.seeking });
        native.set!.call(this, time);
      },
    });
  });
}

/** Waits until the video rests on `time`, then a moment more for a stray seek. */
async function settleOn(page: Page, time: number) {
  await page.waitForFunction((target) => {
    const video = document.querySelector("video")!;
    return !video.seeking && Math.abs(video.currentTime - target) < 0.01;
  }, time);
  await page.waitForTimeout(300);
}

function readWrites(page: Page) {
  return page.evaluate(() => (window as unknown as { writes: Write[] }).writes);
}

test.describe("Video seeking", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/video.html");
    // Loaded, and done with its own first seek, to #t=0.1.
    await page.waitForFunction(() => {
      const video = document.querySelector("video");
      return !!video && video.readyState >= 2 && !video.seeking;
    });
    await recordWrites(page);
  });

  test("60 ratios at once seek to the first, then only to the last", async ({
    page,
  }) => {
    const duration = await page.evaluate(
      () => document.querySelector("video")!.duration
    );

    await page.getByTestId("ask-ratios").click();
    await settleOn(page, 0.8 * duration);

    const writes = await readWrites(page);
    expect(writes).toHaveLength(2);
    expect(writes[0].time).toBeCloseTo(0.21 * duration, 3);
    expect(writes[1].time).toBeCloseTo(0.8 * duration, 3);
    expect(writes.some((write) => write.seeking)).toBe(false);
  });

  test("60 times at once seek to the first, then only to the last", async ({
    page,
  }) => {
    await page.getByTestId("ask-times").click();
    await settleOn(page, 1.5);

    const writes = await readWrites(page);
    expect(writes).toHaveLength(2);
    expect(writes[0].time).toBeCloseTo(0.32, 3);
    expect(writes[1].time).toBeCloseTo(1.5, 3);
    expect(writes.some((write) => write.seeking)).toBe(false);
  });

  test("a time a frame never seeks while a seek is running, and ends on the last", async ({
    page,
  }) => {
    await page.getByTestId("sweep-times").click();
    await settleOn(page, 1.5);

    const writes = await readWrites(page);
    expect(writes.length).toBeGreaterThanOrEqual(2);
    expect(writes.length).toBeLessThanOrEqual(60);
    expect(writes.at(-1)!.time).toBeCloseTo(1.5, 3);
    expect(writes.some((write) => write.seeking)).toBe(false);
  });
});
