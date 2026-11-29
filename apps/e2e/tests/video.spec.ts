import { test, expect, type Page } from "@playwright/test";

type Who = "handle" | "props";

interface Write {
  who: string | undefined;
  time: number;
  seeking: boolean;
}

/** Records every write to a video's currentTime from page start, and whether a seek was running then. */
function recordWrites() {
  const native = Object.getOwnPropertyDescriptor(
    HTMLMediaElement.prototype,
    "currentTime"
  )!;
  const writes: Write[] = [];
  Object.assign(window, { writes });
  Object.defineProperty(HTMLMediaElement.prototype, "currentTime", {
    configurable: true,
    get(this: HTMLMediaElement) {
      return native.get!.call(this);
    },
    set(this: HTMLMediaElement, time: number) {
      const who = this.closest<HTMLElement>("[data-testid]")?.dataset.testid;
      writes.push({ who, time, seeking: this.seeking });
      native.set!.call(this, time);
    },
  });
}

/** Waits until the video rests on `time`, then a moment more for a stray seek. */
async function settleOn(page: Page, who: Who, time: number) {
  await page.waitForFunction(
    ([selector, target]) => {
      const video = document.querySelector<HTMLVideoElement>(selector);
      return (
        !!video && !video.seeking && Math.abs(video.currentTime - target) < 0.01
      );
    },
    [`[data-testid="${who}"] video`, time] as const
  );
  await page.waitForTimeout(300);
}

function readWrites(page: Page, who: Who) {
  return page.evaluate(
    (name) =>
      (window as unknown as { writes: Write[] }).writes.filter(
        (write) => write.who === name
      ),
    who
  );
}

function durationOf(page: Page, who: Who) {
  return page.evaluate(
    (selector) => document.querySelector<HTMLVideoElement>(selector)!.duration,
    `[data-testid="${who}"] video`
  );
}

test.describe("Video seeking", () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(recordWrites);
    await page.goto("/video.html");
    // Loaded, and done with its own first seek, to #t=0.1.
    await page.waitForFunction(() => {
      const video = document.querySelector<HTMLVideoElement>(
        '[data-testid="handle"] video'
      );
      return !!video && video.readyState >= 2 && !video.seeking;
    });
  });

  test("60 ratios at once seek to the first, then only to the last", async ({
    page,
  }) => {
    const duration = await durationOf(page, "handle");

    await page.getByTestId("ask-ratios").click();
    await settleOn(page, "handle", 0.8 * duration);

    const writes = await readWrites(page, "handle");
    expect(writes).toHaveLength(2);
    expect(writes[0].time).toBeCloseTo(0.21 * duration, 3);
    expect(writes[1].time).toBeCloseTo(0.8 * duration, 3);
    expect(writes.some((write) => write.seeking)).toBe(false);
  });

  test("60 times at once seek to the first, then only to the last", async ({
    page,
  }) => {
    await page.getByTestId("ask-times").click();
    await settleOn(page, "handle", 1.5);

    const writes = await readWrites(page, "handle");
    expect(writes).toHaveLength(2);
    expect(writes[0].time).toBeCloseTo(0.32, 3);
    expect(writes[1].time).toBeCloseTo(1.5, 3);
    expect(writes.some((write) => write.seeking)).toBe(false);
  });

  test("60 times asked for one per frame never seek during a seek, and end on the last", async ({
    page,
  }) => {
    await page.getByTestId("sweep-times").click();
    await settleOn(page, "handle", 1.5);

    const writes = await readWrites(page, "handle");
    expect(writes.length).toBeGreaterThanOrEqual(2);
    expect(writes.length).toBeLessThanOrEqual(60);
    expect(writes.at(-1)!.time).toBeCloseTo(1.5, 3);
    expect(writes.some((write) => write.seeking)).toBe(false);
  });

  test("a time set before the video loads waits for its first seek, then is sought", async ({
    page,
  }) => {
    // Older than the seek timeout, so the browser's own first seek would count as stuck.
    await page.waitForTimeout(600);
    await page.getByTestId("show-props").click();
    await settleOn(page, "props", 1.2);

    const writes = await readWrites(page, "props");
    expect(writes).toEqual([{ who: "props", time: 1.2, seeking: false }]);
  });

  test("the props follow time over ratio", async ({ page }) => {
    await page.getByTestId("show-props").click();
    await settleOn(page, "props", 1.2);
    const duration = await durationOf(page, "props");

    await page.getByTestId("props-time").click();
    await settleOn(page, "props", 0.6);

    await page.getByTestId("props-ratio").click();
    await settleOn(page, "props", 0.75 * duration);

    await page.getByTestId("props-both").click();
    await settleOn(page, "props", 0.9);

    const writes = await readWrites(page, "props");
    expect(writes.map((write) => write.time)).toEqual([
      1.2,
      0.6,
      0.75 * duration,
      0.9,
    ]);
    expect(writes.some((write) => write.seeking)).toBe(false);
  });
});
