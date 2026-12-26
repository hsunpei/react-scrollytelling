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
    await page.waitForTimeout(300);

    const renders = await numberOf(page, "active", "data-renders");
    await page.waitForTimeout(500);
    expect(await numberOf(page, "active", "data-renders")).toBe(renders);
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
