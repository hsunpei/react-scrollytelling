import { test, expect, type Page } from "@playwright/test";

const SECTIONS = [
  "RED",
  "ORANGE",
  "YELLOW",
  "GREEN",
  "BLUE",
  "PURPLE",
] as const;

/**
 * Scroll so the target section's top edge is near the viewport bottom.
 *
 * The scrollytelling library determines the active section by finding the one
 * whose `sectionTop` is closest to—but not below—the viewport bottom
 * (`scrollBottom - sectionTop >= 0, minimize distance`). Positioning the
 * target's top ~100 px above the viewport bottom guarantees it wins.
 */
async function scrollToSectionAndWait(page: Page, sectionId: string) {
  await page.evaluate((id) => {
    const el = document.querySelector(`[data-testid="section-${id}"]`);
    if (!el) throw new Error(`Section ${id} not found`);
    const rect = el.getBoundingClientRect();
    const sectionTop = rect.top + window.scrollY;
    // Place the section top 100 px above the viewport bottom.
    const target = sectionTop - window.innerHeight + 100;
    window.scrollTo({ top: Math.max(0, target), behavior: "instant" });
  }, sectionId);

  // Give the IntersectionObserver and React state time to settle.
  await expect(page.locator('[data-testid="active-section-id"]')).toHaveText(
    sectionId,
    { timeout: 5_000 }
  );
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

test.describe("Scrollytelling grouped sections", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/");
  });

  test("page loads and all sections are visible", async ({ page }) => {
    await expect(page).toHaveTitle(/react-scrollytelling e2e/);
    await expect(page.locator("#root")).toBeVisible();

    for (const id of SECTIONS) {
      await expect(page.locator(`[data-testid="section-${id}"]`)).toBeVisible();
    }
  });

  test("initial active section is RED with ratio 0 when loaded at scrollTop = 0", async ({
    page,
  }) => {
    // RED is the first section. Since scrollTop = 0 and there is a 120vh spacer above,
    // all scrollytelling sections are below the fold (out of view).
    // Our fallback logic should set the active section to the first section (RED) with ratio = 0.
    await expect(page.locator('[data-testid="active-section-id"]')).toHaveText(
      "RED"
    );
    await expect(
      page.locator('[data-testid="active-section-label"]')
    ).toHaveText("RED");
    await expect(
      page.locator('[data-testid="active-section-ratio"]')
    ).toHaveText("0");
  });

  test("initial active section is PURPLE with ratio 1 when loaded at page bottom", async ({
    page,
  }) => {
    // Navigate using the bottom spacer hash anchor so the browser scrolls to the bottom natively during initial layout
    await page.goto("/#spacer-bottom");

    // Verify it immediately renders PURPLE with ratio 1
    await expect(page.locator('[data-testid="active-section-id"]')).toHaveText(
      "PURPLE"
    );
    await expect(
      page.locator('[data-testid="active-section-label"]')
    ).toHaveText("PURPLE");
    await expect(
      page.locator('[data-testid="active-section-ratio"]')
    ).toHaveText("1");
  });

  test("initial active section is YELLOW when loaded directly at YELLOW section anchor", async ({
    page,
  }) => {
    // Navigate directly using the YELLOW section hash anchor so the browser scrolls to it natively during initial layout
    await page.goto("/#YELLOW");

    // Verify it immediately renders YELLOW
    await expect(page.locator('[data-testid="active-section-id"]')).toHaveText(
      "YELLOW"
    );
    await expect(
      page.locator('[data-testid="active-section-label"]')
    ).toHaveText("YELLOW");
  });

  test("when scrolled past all sections (into bottom spacer), active section remains PURPLE with ratio 1", async ({
    page,
  }) => {
    // First scroll to PURPLE to make it active
    await scrollToSectionAndWait(page, "PURPLE");

    // Now scroll all the way to the bottom of the page (into the 120vh spacer-bottom)
    await page.evaluate(() => {
      window.scrollTo(0, document.documentElement.scrollHeight);
    });

    // Give time for scroll handler and state updates to settle
    await page.waitForTimeout(500);

    // Active section should remain PURPLE (the last section)
    await expect(page.locator('[data-testid="active-section-id"]')).toHaveText(
      "PURPLE"
    );
    await expect(
      page.locator('[data-testid="active-section-label"]')
    ).toHaveText("PURPLE");
    await expect(
      page.locator('[data-testid="active-section-ratio"]')
    ).toHaveText("1");
  });

  test("scrolling through each section updates the active indicator", async ({
    page,
  }) => {
    for (const id of SECTIONS) {
      await scrollToSectionAndWait(page, id);

      // The label should display the section name.
      await expect(
        page.locator('[data-testid="active-section-label"]')
      ).toHaveText(id);
    }
  });

  test("scroll ratio is reported between 0 and 1", async ({ page }) => {
    // Scroll to a middle section so we have room to verify the ratio.
    await scrollToSectionAndWait(page, "GREEN");

    const ratioText = await page
      .locator('[data-testid="active-section-ratio"]')
      .textContent();
    const ratio = Number(ratioText);

    expect(ratio).toBeGreaterThanOrEqual(0);
    expect(ratio).toBeLessThanOrEqual(1);
  });

  test("active section label has the correct color CSS class", async ({
    page,
  }) => {
    const expectedClasses: Record<string, string> = {
      RED: "text-red",
      ORANGE: "text-orange",
      YELLOW: "text-yellow",
      GREEN: "text-green",
      BLUE: "text-blue",
      PURPLE: "text-purple",
    };

    for (const id of SECTIONS) {
      await scrollToSectionAndWait(page, id);

      const label = page.locator('[data-testid="active-section-label"]');
      await expect(label).toHaveClass(new RegExp(expectedClasses[id]));
    }
  });

  test("scrolling back up reverts the active section", async ({ page }) => {
    // Scroll down to BLUE then back up to ORANGE.
    await scrollToSectionAndWait(page, "BLUE");
    await expect(page.locator('[data-testid="active-section-id"]')).toHaveText(
      "BLUE"
    );

    await scrollToSectionAndWait(page, "ORANGE");
    await expect(page.locator('[data-testid="active-section-id"]')).toHaveText(
      "ORANGE"
    );
    await expect(
      page.locator('[data-testid="active-section-label"]')
    ).toHaveText("ORANGE");
  });

  test("a section gets its final progress when it leaves the viewport", async ({
    page,
  }) => {
    // RED leaves through the top of the viewport
    await scrollToSectionAndWait(page, "RED");
    await scrollToSectionAndWait(page, "BLUE");
    await expect(page.locator('[data-testid="section-RED"]')).toHaveAttribute(
      "data-progress",
      "1"
    );

    // BLUE leaves through the bottom
    await scrollToSectionAndWait(page, "RED");
    await expect(page.locator('[data-testid="section-BLUE"]')).toHaveAttribute(
      "data-progress",
      "0"
    );
  });
});

/** The section whose top passed the viewport bottom last, read from the page itself. */
async function sectionOnScreen(page: Page) {
  return page.evaluate(() => {
    const passed = [...document.querySelectorAll(".tracked-section")].filter(
      (el) => el.getBoundingClientRect().top <= window.innerHeight
    );
    return passed[passed.length - 1]?.id;
  });
}

async function activeRatio(page: Page) {
  const text = await page
    .locator('[data-testid="active-section-ratio"]')
    .textContent();
  return Number(text);
}

/** Shrink the 120vh spacer above the sections, which is inside the provider. */
async function shrinkTopSpacer(page: Page) {
  await page.locator('[data-testid="spacer-top"]').evaluate((spacer) => {
    spacer.style.height = "10vh";
  });
}

test.describe("When the page changes height above the sections", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/");
    await scrollToSectionAndWait(page, "GREEN");
  });

  test("stays at the same point when content above shrinks", async ({
    page,
  }) => {
    const ratio = await activeRatio(page);

    // The browser scrolls up by as much as the page lost, so GREEN stays where it is on the screen.
    await shrinkTopSpacer(page);
    await expect.poll(() => sectionOnScreen(page)).toBe("GREEN");
    await page.waitForTimeout(300);

    await expect(page.locator('[data-testid="active-section-id"]')).toHaveText(
      "GREEN"
    );
    expect(await activeRatio(page)).toBeCloseTo(ratio, 2);
  });

  test("stays at the same point when content is added above the provider", async ({
    page,
  }) => {
    const ratio = await activeRatio(page);

    await page.evaluate(() => {
      const banner = document.createElement("div");
      banner.style.height = "100vh";
      document.body.prepend(banner);
    });
    await expect.poll(() => sectionOnScreen(page)).toBe("GREEN");
    await page.waitForTimeout(300);

    await expect(page.locator('[data-testid="active-section-id"]')).toHaveText(
      "GREEN"
    );
    expect(await activeRatio(page)).toBeCloseTo(ratio, 2);
  });

  test("follows a section that moves while the reader does not scroll", async ({
    page,
  }) => {
    // Some browsers leave the scroll position alone, so the sections slide up without a scroll event.
    await page.addStyleTag({ content: "* { overflow-anchor: none; }" });
    const ratio = await activeRatio(page);
    const scrollY = await page.evaluate(() => window.scrollY);

    // GREEN is 150vh tall, and 110vh more of it passes the bottom of the viewport.
    await shrinkTopSpacer(page);

    await expect
      .poll(() => activeRatio(page))
      .toBeCloseTo(ratio + 110 / 150, 2);
    await expect(page.locator('[data-testid="active-section-id"]')).toHaveText(
      "GREEN"
    );
    expect(await page.evaluate(() => window.scrollY)).toBe(scrollY);
  });
});
