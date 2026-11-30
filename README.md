# Tỉnh Táo — Trợ lý AI chống lừa đảo

**Dùng thử ngay:** https://bachnguyent.github.io/tinh-tao/ (không cần cài đặt; kiểm tra tin nhắn không cần đăng nhập)

Tài khoản dùng thử:

| Vai trò | Email | Mật khẩu |
|---|---|---|
| Người dùng | `giamkhao.user@example.com` | `TinhTao@2026` |
| Chuyên viên vận hành (fintech) | `giamkhao.ops@example.com` | `TinhTao@2026` |
| Quản trị viên | `giamkhao.admin@example.com` | `TinhTao@2026` |

**Chủ đề:** Chống lừa đảo (trọng tâm) · Trợ lý AI · An ninh mạng.

## Sản phẩm làm gì

**Cho người dùng** (người Việt dùng ví điện tử và ngân hàng số):
- Dán tin nhắn, tải ảnh chụp màn hình, nhập đường link, số điện thoại, số tài khoản, hoặc mô tả một yêu cầu chuyển tiền.
- Trong vài giây, AI trả về mức rủi ro kèm điểm số, các dấu hiệu lừa đảo (trích nguyên văn đoạn đáng ngờ), lời giải thích, việc cần làm ngay và kênh chính thức để xác minh.
- Trợ lý chat "Hỏi Tỉnh Táo" hướng dẫn trong tình huống đang diễn ra và hành động thay người dùng: tra cứu chỉ dấu, soạn báo cáo, viết tin cảnh báo gửi người thân.
- Các chức năng khác: báo cáo lừa đảo, theo dõi trạng thái báo cáo, cảnh báo cộng đồng, lịch sử kiểm tra, chia sẻ kết quả, hướng dẫn khẩn cấp, thư viện thủ đoạn, nhóm gia đình (người giám hộ nhận cảnh báo), luyện tập nhận diện.

**Cho đội vận hành fintech:**
- Hàng đợi báo cáo được AI tóm tắt, phân loại và chấm ưu tiên.
- Gợi ý gom báo cáo thành chiến dịch lừa đảo.
- AI soạn sẵn cảnh báo công khai để chuyên viên duyệt và xuất bản.
- Quản lý chỉ dấu và khiếu nại báo cáo nhầm, dashboard chỉ số, quản trị vai trò, API key, nhật ký hệ thống.

**API cho đối tác:** `POST /v1/partner/check` với header `x-api-key`.

## AI là lõi giá trị
1. **Google Gemini** (`gemini-3.5-flash-lite`, dự phòng `gemini-3.1-flash-lite`) đánh giá nội dung theo thang 5 mức với đầu ra JSON có cấu trúc. Gemini đọc được ảnh chụp màn hình (vision), chạy trợ lý có gọi công cụ (function calling), phân loại báo cáo và soạn cảnh báo.
2. **Embedding** `gemini-embedding-001` kết hợp pgvector để tìm thủ đoạn tương tự trong thư viện (RAG) và gom báo cáo.
3. **Bộ quy tắc tự động** và **dữ liệu cộng đồng đã xác minh** đặt "mức sàn" an toàn. Hệ thống có chế độ dự phòng khi AI quá tải.

Kết quả đánh giá trên bộ dữ liệu gán nhãn được lưu trong `eval/results.json`.

## Kiến trúc & công nghệ
- **Frontend:** React 18, TypeScript, Vite 6, Tailwind CSS 4, TanStack Query, React Router, openapi-fetch (client sinh từ OpenAPI), lucide-react. Hosting: GitHub Pages.
- **Backend:** Supabase Edge Functions (Deno + Hono + zod), PostgreSQL + pgvector + pg_cron, Supabase Auth. Toàn bộ truy cập dữ liệu đi qua một API duy nhất; RLS chặn truy cập trực tiếp.
- **Hợp đồng API:** `supabase/functions/api/openapi.yaml` (OpenAPI 3.1, 68 operation).
- **Kiểm thử:** Playwright + axe-core (giao diện, khả năng tiếp cận), Deno test (API, phân quyền, RLS), `eval/` (độ chính xác AI).
- **CI/CD:** GitHub Actions (build, kiểm tra hợp đồng, quét bí mật, deploy Pages, ping giữ project hoạt động).
- **Chi phí triển khai:** 0 đ (Supabase Free, GitHub Pages, Gemini API free tier).

## Chạy trên máy
Yêu cầu: Node 20+, Deno 2+, Supabase CLI.
```bash
# Frontend (mặc định dùng API đã triển khai; cấu hình trong frontend/.env)
cd frontend && npm ci && npm run dev        # http://localhost:5173/tinh-tao/

# Backend trên project Supabase của bạn
supabase link --project-ref <ref>
supabase db push                             # áp dụng migrations
supabase secrets set GEMINI_API_KEY=… DEVICE_PEPPER=… ALLOWED_ORIGINS=http://localhost:5173 SITE_URL=http://localhost:5173/tinh-tao
supabase functions deploy api --no-verify-jwt
SUPABASE_URL=… SUPABASE_SERVICE_ROLE_KEY=… GEMINI_API_KEY=… deno run -A scripts/seed.ts --demo   # dữ liệu mẫu + tài khoản dùng thử

# Kiểm thử
cd frontend && npx playwright test           # E2E + a11y
SUPABASE_URL=… SUPABASE_ANON_KEY=… SUPABASE_SERVICE_ROLE_KEY=… deno test -A tests/api.test.ts
SUPABASE_URL=… SUPABASE_ANON_KEY=… deno run -A eval/run.ts
```
Không có bí mật nào trong mã nguồn. `frontend/.env` chỉ chứa khoá công khai (anon key) theo thiết kế của Supabase.

## Tài sản có sẵn, thư viện mã nguồn mở, công cụ AI đã dùng
**Tài sản có sẵn:**
- Không dùng mã nguồn hay thiết kế có sẵn của bên thứ ba ngoài các thư viện liệt kê dưới đây.
- Font Be Vietnam Pro (Google Fonts, SIL OFL).
- Biểu tượng lucide-react (ISC).
- Nội dung thư viện thủ đoạn do nhóm tự tổng hợp từ cảnh báo công khai của cơ quan chức năng và báo chí (nguồn liệt kê trong tài liệu sản phẩm).

**Thư viện mã nguồn mở:**
- Frontend: react, react-dom, react-router-dom, @tanstack/react-query, openapi-fetch, openapi-typescript, @supabase/supabase-js, clsx, lucide-react, tailwindcss, vite, typescript, @playwright/test, @axe-core/playwright, vitest.
- Backend: hono, zod, @supabase/supabase-js, PostgreSQL, pgvector, pg_cron, Deno std/assert.

**Dịch vụ:** Supabase (Free plan), GitHub Pages / Actions, Google Gemini API.

**Công cụ AI đã dùng:**
- **Trong sản phẩm:** Google Gemini API (`gemini-3.5-flash-lite`, `gemini-3.1-flash-lite`, `gemini-embedding-001`).
- **Trong quá trình phát triển:** Claude Code (Anthropic) hỗ trợ nghiên cứu, viết đặc tả, lập trình và kiểm thử. Toàn bộ mã nguồn và tài liệu do nhóm rà soát.

## Giới hạn
- AI có thể sai; kết quả mang tính tham khảo.
- Sản phẩm không chặn giao dịch và không thay thế cơ quan chức năng.
- Dữ liệu cộng đồng không phải danh sách chính thức.
- Dữ liệu lưu tại Singapore (Supabase Free); kế hoạch chuyển về máy chủ tại Việt Nam trước khi thương mại hoá.
