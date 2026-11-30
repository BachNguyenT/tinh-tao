// UI-layer tests for E6/E7 (ops workspace, admin)
import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { login } from "./helpers";

test("AC-31.5 a normal user cannot open ops", async ({ page }) => {
  await login(page, "user");
  await page.goto("#/ops");
  await expect(page.getByText("Bạn không có quyền truy cập khu vực vận hành.")).toBeVisible();
});

test("AC-34.1 dashboard + AC-31.1 queue + AC-31.6 drawer with AI triage", async ({ page }) => {
  await login(page, "ops");
  await page.goto("#/ops");
  await expect(page.getByText("Weekly Scam Stops (North Star)")).toBeVisible();
  await page.getByRole("link", { name: "Hàng đợi báo cáo" }).click();
  await page.getByLabel("Trạng thái").selectOption("");
  await page.locator("main button").filter({ hasText: "ưu tiên" }).first().click();
  await expect(page.getByText(/AI phân tích/)).toBeVisible();
  await expect(page.getByText("Báo cáo tương tự")).toBeVisible();
});

test("AC-32.1/32.3 campaigns: cluster suggestions and AI draft", async ({ page }) => {
  await login(page, "ops");
  await page.goto("#/ops/chien-dich");
  await expect(page.getByText("Gợi ý cụm mới (AI)")).toBeVisible();
  await page.getByRole("button", { name: "Tạo chiến dịch từ cụm" }).first().click();
  await expect(page.getByRole("heading", { name: "Soạn chiến dịch" })).toBeVisible();
  await page.getByRole("button", { name: /Tạo bản nháp bằng AI/ }).click();
  await expect(page.getByLabel("Nội dung cảnh báo")).not.toHaveValue("", { timeout: 60_000 });
});

test("AC-40.3 analyst cannot see admin pages; AC-43.2 admin audit log", async ({ page }) => {
  await login(page, "ops");
  await page.goto("#/ops/admin/nhat-ky");
  await expect(page.getByText("Chỉ quản trị viên mới truy cập được.")).toBeVisible();
});

test("admin sees users, keys, audit + a11y on ops dashboard", async ({ page }) => {
  await login(page, "admin");
  await page.goto("#/ops/admin/nguoi-dung");
  await expect(page.getByText("giamkhao.ops@example.com")).toBeVisible();
  await page.goto("#/ops/admin/nhat-ky");
  await expect(page.getByRole("heading", { name: "Nhật ký hệ thống" })).toBeVisible();
  await page.goto("#/ops");
  await page.waitForLoadState("networkidle");
  const r = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
  expect(r.violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => v.id)).toEqual([]);
});
