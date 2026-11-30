import { expect, type Page } from "@playwright/test";
export const PW = "TinhTao@2026";
export async function login(page: Page, who: "user" | "ops" | "admin") {
  await page.goto("#/dang-nhap");
  await page.getByLabel("Email").fill(`giamkhao.${who}@example.com`);
  await page.getByLabel("Mật khẩu").fill(PW);
  await page.getByRole("button", { name: "Đăng nhập" }).click();
  await expect(page.getByRole("heading", { name: /Hỏi trước khi/ })).toBeVisible();
}
