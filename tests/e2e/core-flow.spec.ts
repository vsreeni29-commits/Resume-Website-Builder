import { expect, test } from "@playwright/test";

/**
 * Core vertical-slice journey: register → onboarding → profile → resume
 * builder → reorder/exclude/design → version save & restore → PDF export.
 */
test.describe.configure({ mode: "serial" });

const email = `e2e-${Date.now()}@example.com`;
const password = "SturdyPass42x";

test("landing page shows the product and templates", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("resume");
  await expect(page.getByText("ATS Classic")).toBeVisible();
});

test("register, onboard and land in the builder", async ({ page }) => {
  await page.goto("/signup");
  await page.getByLabel("Full name").fill("Test User");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Create account" }).click();

  await page.waitForURL("**/onboarding");
  // Step 1: basics
  await page.getByLabel("Full name").fill("Test User");
  await page.getByLabel("Professional headline").fill("Software Engineer");
  await page.getByLabel("Email").fill("test.user@example.com");
  await page.getByLabel("Phone").fill("+1 555 0100");
  await page.getByRole("button", { name: "Continue" }).click();
  // Step 2: target
  await page.getByLabel("Target job title").fill("Senior Software Engineer");
  await page.getByRole("button", { name: "Continue" }).click();
  // Step 3: summary
  await page
    .getByLabel("Professional summary")
    .fill("Engineer with 6 years of experience building web platforms that serve 2M users.");
  await page.getByRole("button", { name: "Continue" }).click();
  // Step 4: experience
  await page.getByLabel("Job title").fill("Software Engineer");
  await page.getByLabel("Employer").fill("Acme Corp");
  await page.getByLabel("Start (YYYY-MM)").fill("2020-01");
  await page.getByLabel(/One achievement/).fill("Reduced checkout latency 40% by caching pricing rules");
  await page.getByRole("button", { name: "Continue" }).click();
  // Step 5: skills
  await page.getByLabel(/core skills/i).fill("TypeScript, React, Node.js, PostgreSQL");
  await page.getByRole("button", { name: "Continue" }).click();
  // Finish
  await page.getByRole("button", { name: "Create my first resume" }).click();
  await page.waitForURL("**/resumes/**");
  await expect(page.getByText("All changes saved").or(page.getByText("Saving…")).first()).toBeVisible();
});

test("builder: preview, edit content, change design, save and restore a version", async ({ page }) => {
  await page.goto("/signin");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.waitForURL("**/dashboard");

  await page.getByRole("link", { name: /resume/i }).first().click();
  await page.waitForURL("**/resumes/**");

  // Live preview shows the document with real page badges.
  await expect(page.locator(".resume-page").first()).toBeVisible();
  await expect(page.getByText(/1 page|2 pages/).first()).toBeVisible();

  // Reorder sections via accessible buttons.
  await page.getByRole("tab", { name: "Content" }).click();
  const moveDown = page.getByRole("button", { name: "Move section down" }).first();
  await moveDown.click();

  // Change template in Design.
  await page.getByRole("tab", { name: "Design" }).click();
  await page.getByRole("button", { name: /Executive/ }).click();
  await expect(page.locator('.resume-page[data-template="executive"]').first()).toBeVisible();

  // Save a version, change the name, restore.
  await page.getByRole("tab", { name: "Versions" }).click();
  await page.getByLabel("Version label").fill("Before rename");
  await page.getByRole("button", { name: "Save version" }).click();
  await expect(page.getByText("Before rename")).toBeVisible();

  await page.getByLabel("Resume name").fill("Renamed resume");
  await expect(page.getByText("All changes saved")).toBeVisible({ timeout: 10_000 });

  page.on("dialog", (d) => d.accept());
  await page.getByRole("button", { name: "Restore" }).first().click();
  await expect(page.getByLabel("Resume name")).not.toHaveValue("Renamed resume", { timeout: 10_000 });

  // Quality panel renders explainable scores.
  await page.getByRole("tab", { name: "Quality" }).click();
  await expect(page.getByText("ATS compatibility").first()).toBeVisible({ timeout: 20_000 });

  // Job match: paste a JD and analyse.
  await page.getByRole("tab", { name: "Job match" }).click();
  await page
    .getByLabel("Paste a target job description")
    .fill(
      "Senior Software Engineer\nRequirements:\n- 5+ years experience\n- Strong TypeScript and React skills required\n- PostgreSQL experience required\nNice to have:\n- Kafka",
    );
  await page.getByRole("button", { name: "Analyse" }).click();
  await expect(page.getByText(/keyword coverage/)).toBeVisible({ timeout: 15_000 });
});

test("export preflight and PDF download produce a real PDF", async ({ page }) => {
  await page.goto("/signin");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.waitForURL("**/dashboard");
  await page.getByRole("link", { name: /resume/i }).first().click();
  await page.waitForURL("**/resumes/**");

  await page.getByRole("button", { name: "Download PDF" }).first().click();
  await expect(page.getByText(/selectable text/)).toBeVisible({ timeout: 15_000 });

  const downloadPromise = page.waitForEvent("download", { timeout: 45_000 });
  await page.getByRole("dialog").getByRole("button", { name: "Download PDF" }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toMatch(/_Resume\.pdf$/);
  const stream = await download.createReadStream();
  const chunks: Buffer[] = [];
  for await (const chunk of stream) chunks.push(chunk as Buffer);
  const buffer = Buffer.concat(chunks);
  // Real PDF magic bytes, not an image/screenshot container.
  expect(buffer.subarray(0, 5).toString()).toBe("%PDF-");
  expect(buffer.length).toBeGreaterThan(5_000);
});
