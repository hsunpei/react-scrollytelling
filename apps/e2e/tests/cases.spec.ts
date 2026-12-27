import { test, expect, type Page } from "@playwright/test";

const FIXED_HEIGHT = "html, body { height: 100%; }";

/** Opens a case. Browsers can scroll along when content above changes height, here they don't. */
async function openCase(page: Page, name: string, css = "") {
  await page.goto(`/cases.html?case=${name}`);
  await page.addStyleTag({ content: `* { overflow-anchor: none; } ${css}` });
}

async function openLateSection(page: Page, css?: string) {
  await openCase(page, "late", css);
  await page.getByTestId("load").click();
}

async function scrollTo(page: Page, top: number) {
  await page.evaluate(
    (y) => window.scrollTo({ top: y, behavior: "instant" }),
    top
  );
}

/** Scrolls until the bottom of the viewport is this far into an element. */
async function scrollInto(page: Page, selector: string, share: number) {
  const top = await page.evaluate(
    ([target, part]) => {
      const rect = document.querySelector(target)!.getBoundingClientRect();
      const point = rect.top + window.scrollY + rect.height * part;
      return point - window.innerHeight;
    },
    [selector, share] as const
  );
  await scrollTo(page, top);
}

/** The progress of a section, read from the page itself. */
function realRatio(page: Page, selector: string) {
  return page.evaluate((target) => {
    const rect = document.querySelector(target)!.getBoundingClientRect();
    const ratio = (window.innerHeight - rect.top) / rect.height;
    return Math.min(1, Math.max(0, ratio));
  }, selector);
}

async function numberOf(page: Page, testId: string, attribute: string) {
  return Number(await page.getByTestId(testId).getAttribute(attribute));
}

/** Waits until the hook tells the same progress as the page shows. */
async function expectRealRatio(page: Page, testId: string, selector: string) {
  await expect
    .poll(async () => {
      const told = await numberOf(page, testId, "data-ratio");
      return Math.abs(told - (await realRatio(page, selector)));
    })
    .toBeLessThan(0.005);
}

/** Waits until a component has not rendered for half a second. */
async function expectRest(page: Page, testId: string) {
  let before = NaN;
  await expect
    .poll(
      async () => {
        const renders = await numberOf(page, testId, "data-renders");
        const isResting = renders === before;
        before = renders;
        return isResting;
      },
      { intervals: [500] }
    )
    .toBe(true);
}

async function growAbove(page: Page, height: string) {
  await page.getByTestId("above").evaluate((above, value) => {
    above.style.height = value;
  }, height);
}

test.describe("A story", () => {
  test("stops rendering when the reader stops", async ({ page }) => {
    await openCase(page, "story");
    await scrollInto(page, "#first", 0.5);
    await expectRealRatio(page, "active", "#first");
    await expectRest(page, "active");
  });

  test("tells a component that mounts later how far the section is", async ({
    page,
  }) => {
    await openCase(page, "story");
    await scrollInto(page, "#first", 0.5);
    await expectRealRatio(page, "active", "#first");
    await page.getByTestId("load").click();

    await expect(page.getByTestId("late-active")).toHaveText("first");
    const distance = await page.evaluate(() => {
      const rect = document.querySelector("#first")!.getBoundingClientRect();
      return window.innerHeight - rect.top;
    });
    expect(await numberOf(page, "late-active", "data-distance")).toBeCloseTo(
      distance,
      0
    );
  });

  test("leaves out a section that is switched off", async ({ page }) => {
    await openCase(page, "story");
    await scrollInto(page, "#switched-off", 0.5);
    await expectRealRatio(page, "active", "#first");
    await expect(page.getByTestId("active")).toHaveText("first");

    await scrollInto(page, "#second", 0.5);
    await expect(page.getByTestId("active")).toHaveText("second");
  });

  test("follows content above on a page with a fixed height", async ({
    page,
  }) => {
    await openCase(page, "story", FIXED_HEIGHT);
    await scrollInto(page, "#first", 0.8);
    await expectRealRatio(page, "active", "#first");

    await growAbove(page, "100vh");
    await expectRealRatio(page, "active", "#first");
  });
});

test.describe("A section that appears after the loading", () => {
  test("is tracked, until it is removed", async ({ page }) => {
    await openLateSection(page);
    const single = page.getByTestId("single");
    await scrollInto(page, "#late", 0.4);

    await expect(page.getByTestId("active")).toHaveText("late");
    await expectRealRatio(page, "active", "#late");
    await expectRealRatio(page, "single", "#late");
    await expect(single).toHaveAttribute("data-in-view", "true");

    await page.getByTestId("load").click();
    await expect(single).toHaveAttribute("data-in-view", "false");
  });

  test("has the right progress after a resize", async ({ page }) => {
    await openLateSection(page);
    await scrollInto(page, "#late", 0.4);
    await expectRealRatio(page, "single", "#late");

    await page.setViewportSize({ width: 600, height: 500 });
    await expectRealRatio(page, "single", "#late");
  });

  for (const [where, css] of [
    ["", undefined],
    [", on a page with a fixed height", FIXED_HEIGHT],
  ]) {
    test(`has the right progress after content above grows${where}`, async ({
      page,
    }) => {
      await openLateSection(page, css);
      await scrollInto(page, "#late", 0.6);
      await expectRealRatio(page, "single", "#late");

      await growAbove(page, "80vh");
      await expectRealRatio(page, "single", "#late");
    });
  }
});

test.describe("A story that changes", () => {
  test("follows two sections that swap places", async ({ page }) => {
    await openCase(page, "cards");
    await scrollInto(page, "#lyon", 0.4);
    await expect(page.getByTestId("active")).toHaveText("lyon");

    await page.getByTestId("swap").click();
    await expect(page.getByTestId("active")).toHaveText("paris");
    await expectRealRatio(page, "active", "#paris");
    await expectRest(page, "active");
  });

  test("stays with a section whose content loads again", async ({ page }) => {
    await openCase(page, "chapter");
    const { height } = page.viewportSize()!;
    const active = page.getByTestId("active");
    // just read, and the next one is still far away
    await scrollTo(page, 1.6 * height);
    await expect(active).toHaveText("chapter");

    await page.getByTestId("load").click();
    await expect(page.getByText("new content")).toBeAttached();
    await scrollTo(page, 1.7 * height);
    await page.waitForTimeout(300);
    await expect(active).toHaveText("chapter");
  });

  test("keeps the places of sticky sections when a modal locks the page", async ({
    page,
  }) => {
    await openCase(page, "sticky");
    const { height } = page.viewportSize()!;
    const active = page.getByTestId("active");
    // the sections have to be measured before they stick
    await expectRest(page, "active");
    await scrollTo(page, 1.5 * height);
    await expect(active).toHaveText("third");

    // the usual way to keep Safari from scrolling behind a modal
    await page.evaluate((top) => {
      const fixed = { position: "fixed", top: `-${top}px`, width: "100%" };
      Object.assign(document.body.style, fixed);
    }, 1.5 * height);
    await page.waitForTimeout(300);
    await page.evaluate(() => document.body.removeAttribute("style"));
    await scrollTo(page, 1.5 * height);
    await page.waitForTimeout(300);

    await scrollTo(page, 0.9 * height);
    await expect(active).toHaveText("second");
    await expectRealRatio(page, "active", "#second");
  });
});

test.describe("A component comes to rest", () => {
  test("when its section grows with the progress", async ({ page }) => {
    await openCase(page, "growing");
    await scrollInto(page, "[data-testid=growing]", 0.6);
    await expect
      .poll(() => numberOf(page, "growing", "data-ratio"))
      .toBeGreaterThan(0.4);
    await expectRest(page, "growing");
  });

  test("when it keeps the entry of an inline callback", async ({ page }) => {
    await openCase(page, "inline");
    await expect(page.getByTestId("inline")).toHaveText("in view");
    await expectRest(page, "inline");
  });

  test("when it shows its content once, and that is much taller", async ({
    page,
  }) => {
    await openCase(page, "lazy");
    await scrollInto(page, "[data-testid=lazy]", 0.8);
    await expectRest(page, "lazy");
    await expect(page.getByTestId("lazy")).toHaveText("content");
  });
});

test("an element that is revealed once stays, also when it renders again", async ({
  page,
}) => {
  await openCase(page, "reveal");
  const reveal = page.getByTestId("reveal");
  await expect(reveal).toHaveText("hidden");

  await scrollInto(page, "[data-testid=reveal]", 1);
  await expect(reveal).toHaveText("shown");

  await scrollTo(page, 0);
  await page.getByTestId("render").click();
  await expect(page.getByTestId("renders")).toHaveText("2");
  await page.waitForTimeout(300);
  await expect(reveal).toHaveText("shown");
});
