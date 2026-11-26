import { expect, test, type Page } from "@playwright/test";

async function generate(page: Page, amount: string) {
  await page.goto("/generate");
  await page.getByLabel("Amount").fill(amount);
  await page.getByRole("button", { name: "Generate QR code" }).click();
  await expect(
    page.getByAltText("Scan this QR code to review the payment"),
  ).toBeVisible({ timeout: 30000 });
  const id = await page.locator(".reference code").innerText();
  return id;
}
async function pay(page: Page) {
  await page.getByRole("button", { name: "Confirm payment" }).click();
  await page.getByRole("button", { name: "Pay now" }).click();
}
test("generates the backend QR, uploads it, confirms, and refreshes balances and history", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Explore the workspace" }).click();
  await expect(page.getByText("$1,000.00", { exact: true })).toHaveCount(2);
  const id = await generate(page, "25.50");
  const source = await page
    .getByAltText("Scan this QR code to review the payment")
    .getAttribute("src");
  await page.goto("/scan");
  await page.locator('input[type="file"]').setInputFiles({
    name: "payment.png",
    mimeType: "image/png",
    buffer: Buffer.from(source!.split(",")[1], "base64"),
  });
  await expect(page).toHaveURL(new RegExp(id + "$"));
  await expect(
    page.getByRole("heading", { name: "Review payment" }),
  ).toBeVisible();
  await pay(page);
  await expect(
    page.getByRole("heading", { name: "Payment completed" }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Confirm payment" }),
  ).toHaveCount(0);
  const repeat = await page.request.post(`/api/demo/process/${id}`, {
    headers: { Origin: new URL(page.url()).origin },
  });
  expect(repeat.status()).toBe(409);
  await page.getByRole("link", { name: "Return to dashboard" }).click();
  await expect(page.getByText("$974.50", { exact: true })).toBeVisible();
  await expect(page.getByText("$1,025.50", { exact: true })).toBeVisible();
  await page.getByRole("link", { name: "Transactions", exact: true }).click();
  await expect(
    page.getByRole("row").filter({ hasText: id.slice(0, 8) }),
  ).toContainText("Completed");
});
test("handles invalid references and insufficient balances", async ({
  page,
}) => {
  await page.goto("/scan");
  await page.getByLabel("Transaction reference").fill("https://example.org");
  await page.getByRole("button", { name: "Review payment" }).click();
  await expect(page.getByRole("main").getByRole("alert")).toContainText(
    "does not contain",
  );
  const id = await generate(page, "10000");
  await page.goto("/scan");
  await page.getByLabel("Transaction reference").fill(id);
  await page.getByRole("button", { name: "Review payment" }).click();
  await pay(page);
  await expect(page.getByRole("main").getByRole("alert")).toContainText(
    "insufficient balance",
  );
});
test("requires reconciliation after a lost processing response", async ({
  page,
}) => {
  const id = await generate(page, "1");
  let attempts = 0;
  await page.route(`**/api/demo/process/${id}`, async (route) => {
    attempts++;
    await route.abort("connectionreset");
  });
  await page.getByRole("link", { name: "Review payment" }).click();
  await pay(page);
  await expect(page.getByRole("main").getByRole("alert")).toContainText(
    "outcome unknown",
  );
  await expect(
    page.getByRole("button", { name: "Confirm payment" }),
  ).toHaveCount(0);
  expect(attempts).toBe(1);
  await page.getByRole("button", { name: "Check status" }).click();
  await expect(
    page.getByRole("button", { name: "Confirm payment" }),
  ).toBeVisible();
});
test("uses mobile keyboard navigation and exposes safe failure states and headers", async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.route("**/api/demo/overview", (route) =>
    route.fulfill({ status: 503, json: { code: "UNAVAILABLE" } }),
  );
  const response = await page.goto("/dashboard");
  expect(response?.headers()["content-security-policy"]).toContain(
    "frame-ancestors 'none'",
  );
  expect(response?.headers()["permissions-policy"]).toContain("camera=(self)");
  await page.keyboard.press("Tab");
  await expect(
    page.getByRole("link", { name: "Skip to content" }),
  ).toBeFocused();
  await page.getByRole("button", { name: "Open menu" }).focus();
  await page.keyboard.press("Enter");
  await expect(
    page.getByRole("navigation", { name: "Workspace navigation" }),
  ).toBeVisible();
  await expect(page.getByRole("main").getByRole("alert")).toContainText(
    "unavailable",
  );
  const rejected = await page.request.post("/api/demo/generate", {
    headers: { Origin: "https://example.org" },
    data: {},
  });
  expect(rejected.status()).toBe(403);
});

test("explains camera permission denial and leaves manual entry available", async ({
  page,
}) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator.mediaDevices, "getUserMedia", {
      configurable: true,
      value: async () => {
        throw new DOMException("Permission denied", "NotAllowedError");
      },
    });
  });
  await page.goto("/scan");
  await page.getByRole("button", { name: "Start camera" }).click();
  await expect(page.getByRole("main").getByRole("alert")).toContainText(
    "Camera access was denied",
  );
  await expect(page.getByLabel("Transaction reference")).toBeEnabled();
  await expect(
    page.getByRole("button", { name: "Start camera" }),
  ).toBeEnabled();
});

test("replaces an unknown outcome when polling confirms the payment", async ({
  page,
}) => {
  const id = await generate(page, "2");
  await page.route(`**/api/demo/process/${id}`, (route) =>
    route.abort("connectionreset"),
  );
  await page.getByRole("link", { name: "Review payment" }).click();
  await pay(page);
  const alert = page.getByRole("main").getByRole("alert");
  await expect(alert).toContainText("outcome unknown");

  const result = await page.request.post(`/api/demo/process/${id}`, {
    headers: { Origin: new URL(page.url()).origin },
  });
  expect(result.ok()).toBe(true);
  await expect(
    page.getByRole("heading", { name: "Payment completed" }),
  ).toBeVisible();
  await expect(alert).toHaveCount(0);
});

test("recovers the same request after a lost QR response and cancels a shared link", async ({
  page,
  browser,
}) => {
  await page.goto("/generate");
  const origin = new URL(page.url()).origin;
  await page.context().grantPermissions(["clipboard-read", "clipboard-write"]);
  let firstId = "";
  let attempts = 0;
  await page.route("**/api/demo/generate", async (route) => {
    attempts++;
    if (attempts !== 1) {
      await route.continue();
      return;
    }
    const response = await route.fetch();
    firstId = (await response.json()).transactionId;
    await route.abort("connectionreset");
  });
  await page.getByLabel("Amount").fill("12.73");
  await page.getByRole("button", { name: "Generate QR code" }).click();
  await expect(page.getByRole("main").getByRole("alert")).toContainText(
    "may have been saved",
  );
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.locator(".reference code")).toHaveText(firstId);
  expect(attempts).toBe(2);

  await page.reload();
  await page.getByRole("button", { name: "Recover last request" }).click();
  await expect(page.locator(".reference code")).toHaveText(firstId);
  await page.getByRole("button", { name: "Copy payment link" }).click();
  const shared = await page.evaluate(() => navigator.clipboard.readText());
  expect(shared).toBe(`${origin}/payment/${firstId}`);

  const viewer = await browser.newPage();
  try {
    await viewer.goto(shared);
    await expect(
      viewer.getByRole("heading", { name: "Review payment" }),
    ).toBeVisible();
    await expect(
      viewer.getByRole("button", { name: "Confirm payment" }),
    ).toBeEnabled();
    const denied = await viewer.request.post(
      `${origin}/api/demo/cancel/${firstId}`,
      {
        headers: { Origin: origin, "Idempotency-Key": crypto.randomUUID() },
      },
    );
    expect(denied.status()).toBe(403);
    await page.getByRole("button", { name: "Cancel request" }).click();
    await page
      .getByRole("dialog")
      .getByRole("button", { name: "Cancel request" })
      .click();
    await expect(page.getByText("Cancelled", { exact: true })).toBeVisible();
    await viewer.reload();
    await expect(
      viewer.getByRole("heading", { name: "Payment request cancelled" }),
    ).toBeVisible();
    await expect(
      viewer.getByRole("button", { name: "Confirm payment" }),
    ).toHaveCount(0);
    const payment = await viewer.request.post(
      `${origin}/api/demo/process/${firstId}`,
      {
        headers: { Origin: origin },
      },
    );
    expect(payment.status()).toBe(409);
    const overview = await (
      await page.request.get("/api/demo/overview")
    ).json();
    expect(
      overview.transactions.filter(
        (row: { amount: string }) => row.amount === "12.73",
      ),
    ).toHaveLength(1);
  } finally {
    await viewer.close();
  }
});

test("an individual requests and receives a payment from another individual", async ({
  page,
}) => {
  await page.goto("/generate");
  await page.getByLabel("Request as").selectOption("1");
  await page.getByLabel("Amount").fill("12.50");
  await page.getByLabel("Note (optional)").fill("Lunch");
  await page.getByRole("button", { name: "Generate QR code" }).click();
  await expect(
    page.getByAltText("Scan this QR code to review the payment"),
  ).toBeVisible();
  const id = await page.locator(".reference code").innerText();
  await page.getByRole("link", { name: "Review payment" }).click();
  await expect(page.getByText("Lunch", { exact: true })).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Confirm payment" }),
  ).toBeDisabled();
  await page.getByLabel("Paying as").selectOption("2");
  await pay(page);
  await expect(
    page.getByRole("heading", { name: "Payment completed" }),
  ).toBeVisible();

  await page.goto("/customer");
  await expect(
    page.getByRole("row").filter({ hasText: id.slice(0, 8) }),
  ).toContainText("Completed");
  await page
    .getByRole("combobox", { name: "Demo individual", exact: true })
    .selectOption("2");
  await expect(
    page.getByRole("row").filter({ hasText: id.slice(0, 8) }),
  ).toContainText("Completed");
  await page.goto("/merchant");
  await expect(
    page.getByRole("heading", { name: "Merchant dashboard" }),
  ).toBeVisible();
  const merchant = await page.request.get("/api/demo/overview?account=12345");
  expect(merchant.ok()).toBe(true);
  expect(
    (await merchant.json()).transactions.some(
      (record: { id: string }) => record.id === id,
    ),
  ).toBe(false);
});
