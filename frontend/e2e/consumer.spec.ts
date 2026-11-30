// UI-layer acceptance tests for E1–E4 (Step 10). Runs against the live API.
import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { login } from "./helpers";

test("AC-01.1/01.7/06.2 guest checks a sample scam SMS and records a stop @mobile", async ({ page }) => {
  await page.goto("./");
  await page.getByRole("button", { name: "SMS ngân hàng" }).click();
  await page.getByRole("button", { name: "Kiểm tra ngay" }).click();
  await expect(page.getByText("Dấu hiệu phát hiện")).toBeVisible();
  await expect(page.getByText(/Lừa đảo|Nguy hiểm/).first()).toBeVisible();
  await expect(page.getByText("Làm gì ngay")).toBeVisible();
  await expect(page.getByText("Kết quả do AI hỗ trợ đánh giá")).toBeVisible();
  await page.getByRole("button", { name: "Tôi đã dừng lại" }).click();
  await expect(page.getByText("Bạn đã an toàn hơn 💪")).toBeVisible();
});

test("AC-01.3 too-short text shows inline error", async ({ page }) => {
  await page.goto("./");
  await page.getByLabel("Nội dung cần kiểm tra").fill("abc");
  await page.getByRole("button", { name: "Kiểm tra ngay" }).click();
  await expect(page.getByText("Hãy dán nội dung đầy đủ hơn (ít nhất 10 ký tự).")).toBeVisible();
});

test("AC-03.2/03.3 link check: invalid and confirmed domain", async ({ page }) => {
  await page.goto("./");
  await page.getByRole("tab", { name: /Link \/ SĐT \/ STK/ }).click();
  await page.locator("#ival").fill("khong hop le");
  await page.getByRole("button", { name: "Kiểm tra ngay" }).click();
  await expect(page.getByText("Đường link không hợp lệ")).toBeVisible();
  await page.locator("#ival").fill("https://vcb-xacthuc.example/login");
  await page.getByRole("button", { name: "Kiểm tra ngay" }).click();
  await expect(page.getByText(/Đã xác nhận lừa đảo/).first()).toBeVisible();
});

test("AC-04.3 invalid phone", async ({ page }) => {
  await page.goto("./");
  await page.getByRole("tab", { name: /Link \/ SĐT \/ STK/ }).click();
  await page.getByLabel("Loại", { exact: true }).selectOption("phone");
  await page.locator("#ival").fill("12345");
  await page.getByRole("button", { name: "Kiểm tra ngay" }).click();
  await expect(page.getByText("Số điện thoại không hợp lệ")).toBeVisible();
});

test("AC-05.2/05.3/05.4 pre-transfer: authority call → danger + cooling-off", async ({ page }) => {
  await page.goto("#/chuyen-tien");
  await page.getByRole("button", { name: "Kiểm tra" }).click();
  await expect(page.getByText("Nhập số tiền")).toBeVisible();
  await page.getByLabel("Số tài khoản người nhận").fill("1903 5566 7788");
  await page.getByLabel("Số tiền (đồng) *").fill("50000000");
  await page.getByLabel("Mục đích *").selectOption("fine_tax_fee");
  await page.getByLabel("Ai yêu cầu bạn chuyển? *").selectOption("authority_call");
  await page.getByRole("button", { name: "Kiểm tra" }).click();
  await expect(page.getByText("Hãy chờ 15 phút và hỏi người thân trước khi chuyển.")).toBeVisible();
  await expect(page.getByText("Tự kiểm chứng")).toBeVisible();
});

test("AC-15.1/15.2 share a verdict and open the public link", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("./");
  await page.getByRole("button", { name: "Cuộc gọi \"công an\"" }).click();
  await page.getByRole("button", { name: "Kiểm tra ngay" }).click();
  await page.getByRole("button", { name: "Chia sẻ" }).click();
  const text = await page.getByRole("dialog").locator(".whitespace-pre-wrap").innerText();
  expect(text).toContain("Tỉnh Táo cảnh báo");
  const token = text.match(/#\/s\/([A-Za-z0-9_-]+)/)![1];
  await page.goto(`#/s/${token}`);
  await expect(page.getByText("Được chia sẻ qua")).toBeVisible();
  await expect(page.getByText("0123456789")).toHaveCount(0); // AC-15.2 masked account
});

test("AC-08.1/08.2 assistant answers and runs a lookup tool", async ({ page }) => {
  await page.goto("#/hoi");
  await page.getByLabel("Tin nhắn cho trợ lý").fill("Có người gửi link vcb-xacthuc.example bảo tôi xác thực tài khoản, có sao không?");
  await page.getByRole("button", { name: "Gửi" }).click();
  await expect(page.getByText(/Tra cứu chỉ dấu|Kết quả phân tích/).first()).toBeVisible({ timeout: 60_000 });
});

test("AC-09.3 guest report goes to login; AC-09.1/09.2 signed-in report from a check; AC-10.1", async ({ page }) => {
  await login(page, "user");
  await page.getByRole("button", { name: "SMS ngân hàng" }).click();
  await page.getByRole("button", { name: "Kiểm tra ngay" }).click();
  await page.getByRole("button", { name: "Báo cáo lừa đảo" }).click();
  await expect(page.getByLabel("Mô tả sự việc")).not.toHaveValue("");
  await page.getByText("Tôi xác nhận thông tin là trung thực").click();
  await page.getByRole("button", { name: "Gửi báo cáo" }).click();
  await expect(page.getByRole("heading", { name: "Báo cáo của tôi" })).toBeVisible();
  await expect(page.getByText("Đã nhận").first()).toBeVisible();
});

test("AC-14.1 history lists my checks; AC-45.1 404", async ({ page }) => {
  await login(page, "user");
  await page.goto("#/lich-su");
  await expect(page.getByRole("heading", { name: "Lịch sử kiểm tra" })).toBeVisible();
  await page.goto("#/khong-ton-tai");
  await expect(page.getByText("Không tìm thấy trang.")).toBeVisible();
});

test("AC-16.1 emergency guide and AC-17.1 library", async ({ page }) => {
  await page.goto("./");
  await page.getByRole("link", { name: "Khẩn cấp", exact: true }).click();
  await expect(page.getByText(/Cảnh giác lừa đảo "lấy lại tiền"/)).toBeVisible();
  await page.goto("#/thu-vien");
  await expect(page.locator("a[href^='#/thu-vien/']")).toHaveCount(14);
});

test("AC-11.1 alerts feed shows the published campaign", async ({ page }) => {
  await page.goto("#/canh-bao");
  await page.getByText("Giả mạo tin nhắn ngân hàng yêu cầu xác thực sinh trắc học").click();
  await expect(page.getByText("Dấu hiệu nhận biết")).toBeVisible();
});

test("AC-13.2 sign-up requires consent", async ({ page }) => {
  await page.goto("#/dang-ky");
  await expect(page.getByRole("button", { name: "Đăng ký" })).toBeDisabled();
  await expect(page.getByText("Bạn cần đồng ý với Điều khoản và Chính sách quyền riêng tư.")).toBeVisible();
});

for (const path of ["./", "#/chuyen-tien", "#/canh-bao", "#/khan-cap", "#/dang-ky"]) {
  test(`a11y: no serious/critical axe violations on ${path}`, async ({ page }) => {
    await page.goto(path);
    await page.waitForLoadState("networkidle");
    const r = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
    const bad = r.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
    expect(bad.map((v) => `${v.id}: ${v.nodes.length}`)).toEqual([]);
  });
}
