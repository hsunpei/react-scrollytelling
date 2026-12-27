import { test, expect, type Page } from "@playwright/test";

type Who = "handle" | "props" | "slow";

/** How long the component lets a running seek hold the next one back. */
const SEEK_TIMEOUT_MS = 500;

interface Write {
  who: string | undefined;
  time: number;
  seeking: boolean;
  at: number;
}

interface Load {
  who: string | undefined;
  seeking: boolean;
  at: number;
}

interface Log {
  writes: Write[];
  loads: Load[];
}

/** Records, from page start, every write to a video's currentTime and every loadedmetadata, and whether a seek was running then. */
function recordSeeks() {
  const native = Object.getOwnPropertyDescriptor(
    HTMLMediaElement.prototype,
    "currentTime"
  )!;
  const log: Log = { writes: [], loads: [] };
  const whoOf = (video: Element) =>
    video.closest<HTMLElement>("[data-testid]")?.dataset.testid;
  Object.assign(window, { log });
  Object.defineProperty(HTMLMediaElement.prototype, "currentTime", {
    configurable: true,
    get(this: HTMLMediaElement) {
      return native.get!.call(this);
    },
    set(this: HTMLMediaElement, time: number) {
      log.writes.push({
        who: whoOf(this),
        time,
        seeking: this.seeking,
        at: performance.now(),
      });
      native.set!.call(this, time);
    },
  });
  document.addEventListener(
    "loadedmetadata",
    (event) => {
      const video = event.target as HTMLMediaElement;
      log.loads.push({
        who: whoOf(video),
        seeking: video.seeking,
        at: performance.now(),
      });
    },
    true
  );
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

/** The picture a video shows, as a data URL. */
function pictureOf(page: Page, who: Who) {
  return page.evaluate((selector) => {
    const video = document.querySelector<HTMLVideoElement>(selector)!;
    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    canvas.getContext("2d")!.drawImage(video, 0, 0);
    return canvas.toDataURL();
  }, `[data-testid="${who}"] video`);
}

async function readLog(page: Page, who: Who): Promise<Log> {
  const { writes, loads } = await page.evaluate(
    () => (window as unknown as { log: Log }).log
  );
  return {
    writes: writes.filter((write) => write.who === who),
    loads: loads.filter((load) => load.who === who),
  };
}

/** Writes made during a seek that had run for less than SEEK_TIMEOUT_MS: a seek starts at each write, and at each loadedmetadata. */
function cutShort({ writes, loads }: Log) {
  return writes.filter((write, i) => {
    const started = Math.max(
      i > 0 ? writes[i - 1].at : -Infinity,
      ...loads.filter((load) => load.at <= write.at).map((load) => load.at)
    );
    return write.seeking && write.at - started < SEEK_TIMEOUT_MS;
  });
}

function durationOf(page: Page, who: Who) {
  return page.evaluate(
    (selector) => document.querySelector<HTMLVideoElement>(selector)!.duration,
    `[data-testid="${who}"] video`
  );
}

test.describe("Video seeking", () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(recordSeeks);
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

    const log = await readLog(page, "handle");
    expect(log.writes).toHaveLength(2);
    expect(log.writes[0].time).toBeCloseTo(0.21 * duration, 3);
    expect(log.writes[1].time).toBeCloseTo(0.8 * duration, 3);
    expect(cutShort(log)).toEqual([]);
  });

  test("60 times at once seek to the first, then only to the last", async ({
    page,
  }) => {
    await page.getByTestId("ask-times").click();
    await settleOn(page, "handle", 1.5);

    const log = await readLog(page, "handle");
    expect(log.writes).toHaveLength(2);
    expect(log.writes[0].time).toBeCloseTo(0.32, 3);
    expect(log.writes[1].time).toBeCloseTo(1.5, 3);
    expect(cutShort(log)).toEqual([]);
  });

  test("60 times asked for one per frame never cut a seek short, and end on the last", async ({
    page,
  }) => {
    await page.getByTestId("sweep-times").click();
    await settleOn(page, "handle", 1.5);

    const log = await readLog(page, "handle");
    expect(log.writes.length).toBeGreaterThanOrEqual(2);
    expect(log.writes.length).toBeLessThanOrEqual(60);
    expect(log.writes.at(-1)!.time).toBeCloseTo(1.5, 3);
    expect(cutShort(log)).toEqual([]);
  });

  test("a time set before the video loads is sought, whatever the browser seeks to first", async ({
    page,
    browserName,
  }) => {
    // Older than the seek timeout, so the browser's own first seek would count as stuck.
    await page.waitForFunction(
      (timeout) => performance.now() > timeout + 100,
      SEEK_TIMEOUT_MS
    );
    await page.getByTestId("show-props").click();
    await settleOn(page, "props", 1.2);

    const log = await readLog(page, "props");
    expect(cutShort(log)).toEqual([]);

    // Safari starts its own seek to #t=0.1 later, over the first write, so it can take a second one.
    if (browserName !== "chromium") return;
    // Chromium is still on it when the metadata arrives.
    expect(log.loads.map((load) => load.seeking)).toEqual([true]);
    expect(log.writes.map((write) => write.time)).toEqual([1.2]);
  });

  test("the props follow time over ratio", async ({ page }) => {
    await page.getByTestId("show-props").click();
    await settleOn(page, "props", 1.2);
    const duration = await durationOf(page, "props");
    const start = (await readLog(page, "props")).writes.length;

    await page.getByTestId("props-time").click();
    await settleOn(page, "props", 0.6);

    await page.getByTestId("props-ratio").click();
    await settleOn(page, "props", 0.75 * duration);

    await page.getByTestId("props-both").click();
    await settleOn(page, "props", 0.9);

    const log = await readLog(page, "props");
    expect(log.writes.slice(start).map((write) => write.time)).toEqual([
      0.6,
      0.75 * duration,
      0.9,
    ]);
    expect(cutShort(log)).toEqual([]);
  });
});

test("a position that loads later is shown", async ({ page }) => {
  await page.goto("/video.html");
  await page.getByTestId("show-props").click();
  await page.getByTestId("show-slow").click();
  await settleOn(page, "props", 1.2);
  await settleOn(page, "slow", 1.2);

  // Safari can end a seek and still show the first frame, or none.
  const [first, fast, slow] = await Promise.all([
    pictureOf(page, "handle"),
    pictureOf(page, "props"),
    pictureOf(page, "slow"),
  ]);
  expect(fast === first).toBe(false);
  expect(slow === fast).toBe(true);
});

test("the loading overlay is there once, until the video has loaded", async ({
  page,
}) => {
  await page.goto("/video.html");
  await page.getByTestId("props").evaluate((props) => {
    const seen: boolean[] = [];
    Object.assign(window, { seen });
    new MutationObserver(() => {
      const isShown = props.textContent!.includes("Loading");
      if (isShown !== seen.at(-1)) seen.push(isShown);
    }).observe(props, { childList: true, subtree: true });
  });

  await page.getByTestId("show-props").click();
  await settleOn(page, "props", 1.2);
  const seen = await page.evaluate(
    () => (window as unknown as { seen: boolean[] }).seen
  );
  expect(seen).toEqual([true, false]);
});

test("the loading overlay goes away when the file is missing", async ({
  page,
}) => {
  await page.goto("/video.html");
  await expect(page.getByTestId("missing").locator("video")).toBeAttached();
  await expect(page.getByTestId("missing").getByText("Loading")).toHaveCount(0);
});
