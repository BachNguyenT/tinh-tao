// SCR-17a,b Điều khoản / Quyền riêng tư, SCR-21 Giới thiệu, SCR-41 API cho đối tác (US-23, US-45, US-42)
import { API_URL } from "../../lib/env";
import { Card } from "../../components/ui";

export function Terms() {
  return (
    <article className="prose-tt mx-auto max-w-3xl"><h1 className="mb-4 text-2xl font-extrabold">Điều khoản sử dụng</h1><Card className="p-6">
      <p>Phiên bản 2026-11-30. Khi sử dụng Tỉnh Táo, bạn đồng ý với các điều khoản sau.</p>
      <h2>1. Dịch vụ</h2><p>Tỉnh Táo cung cấp đánh giá rủi ro lừa đảo do AI hỗ trợ, dữ liệu cảnh báo cộng đồng và công cụ cho đội vận hành chống lừa đảo. Kết quả chỉ mang tính tham khảo; bạn tự chịu trách nhiệm với quyết định giao dịch của mình. Tỉnh Táo không phải cơ quan nhà nước và dữ liệu cộng đồng không phải danh sách chính thức của cơ quan chức năng.</p>
      <h2>2. Báo cáo của người dùng</h2><p>Bạn cam kết báo cáo trung thực. Không dùng Tỉnh Táo để vu khống, quấy rối hay làm hại người khác. Chỉ dấu (số điện thoại, tài khoản, tên miền) chỉ được công khai sau khi đội vận hành xác nhận; chủ sở hữu có quyền khiếu nại.</p>
      <h2>3. Sử dụng hợp lý</h2><p>Không tấn công, dò quét, gửi tự động số lượng lớn hoặc cố tình điều khiển AI. Hệ thống áp dụng giới hạn tần suất.</p>
      <h2>4. Giới hạn trách nhiệm</h2><p>AI có thể sai. Hãy luôn xác minh qua kênh chính thức trước khi chuyển tiền hoặc cung cấp thông tin.</p>
      <h2>5. Liên hệ</h2><p>Phản hồi qua nút đánh giá trên mỗi kết quả hoặc trang Khiếu nại.</p>
    </Card></article>
  );
}
export function Privacy() {
  return (
    <article className="prose-tt mx-auto max-w-3xl"><h1 className="mb-4 text-2xl font-extrabold">Chính sách quyền riêng tư</h1><Card className="p-6">
      <p>Phiên bản 2026-11-30, theo Luật Bảo vệ dữ liệu cá nhân số 91/2025/QH15 và Nghị định 356/2025/NĐ-CP.</p>
      <h2>Dữ liệu chúng tôi xử lý</h2><ul>
        <li>Tài khoản: email, tên hiển thị, thời điểm đồng ý điều khoản.</li>
        <li>Nội dung bạn gửi để kiểm tra (tin nhắn, đường link, số điện thoại/tài khoản, câu chuyện chuyển tiền) và kết quả đánh giá. Ảnh chụp màn hình <b>không được lưu</b>, chỉ phần chữ đọc được.</li>
        <li>Báo cáo lừa đảo, khiếu nại (kèm email liên hệ), cuộc trò chuyện với trợ lý, thông báo.</li>
        <li>Mã thiết bị ngẫu nhiên và địa chỉ IP ở dạng đã băm (không thể đảo ngược) để chống lạm dụng và đo lường ẩn danh.</li></ul>
      <h2>Mục đích</h2><p>Cung cấp đánh giá rủi ro, cảnh báo cộng đồng, phòng chống lừa đảo, cải thiện chất lượng AI và vận hành dịch vụ an toàn.</p>
      <h2>Bên xử lý và nơi lưu trữ</h2><p>Dữ liệu được lưu trên Supabase (máy chủ tại Singapore). Nội dung cần đánh giá được gửi tới Google Gemini API để phân tích. Đây là chuyển dữ liệu ra nước ngoài; chúng tôi giảm thiểu dữ liệu và không thu thập CCCD hay số điện thoại của chính bạn.</p>
      <h2>Thời gian lưu</h2><ul><li>Kết quả kiểm tra của khách (không đăng nhập): 90 ngày.</li><li>Dữ liệu tài khoản: đến khi bạn xoá tài khoản.</li><li>Báo cáo lừa đảo: 3 năm, được ẩn danh khi bạn xoá tài khoản.</li><li>Khiếu nại đã xử lý: 1 năm.</li></ul>
      <h2>Quyền của bạn</h2><p>Bạn có thể xem, sửa tên hiển thị, <b>tải về</b> và <b>xoá</b> toàn bộ dữ liệu trong trang Tài khoản; rút lại sự đồng ý bằng cách xoá tài khoản.</p>
    </Card></article>
  );
}
export function About() {
  return (
    <article className="prose-tt mx-auto max-w-3xl"><h1 className="mb-4 text-2xl font-extrabold">Giới thiệu Tỉnh Táo</h1><Card className="p-6">
      <p><b>Tỉnh Táo</b> là trợ lý AI giúp người Việt nhận diện lừa đảo <b>trước khi</b> mất tiền hoặc thông tin, đồng thời là không gian làm việc AI cho đội vận hành chống gian lận của các công ty fintech.</p>
      <h2>AI hoạt động thế nào</h2><ul>
        <li>Mô hình ngôn ngữ Google Gemini đọc nội dung (cả ảnh chụp màn hình) và đánh giá theo thang 5 mức.</li>
        <li>Thư viện thủ đoạn lừa đảo được tìm kiếm ngữ nghĩa (embedding) để AI đối chiếu với các chiêu đã biết.</li>
        <li>Bộ quy tắc tự động và dữ liệu cảnh báo cộng đồng đặt "mức sàn" an toàn: ví dụ, chỉ dấu đã xác nhận luôn được cảnh báo.</li>
        <li>Với đội vận hành: AI tóm tắt, ưu tiên, gom báo cáo thành chiến dịch và soạn sẵn cảnh báo để chuyên viên duyệt.</li></ul>
      <h2>Giới hạn</h2><p>AI có thể sai. Tỉnh Táo không chặn giao dịch, không thay thế cơ quan chức năng và không phát hiện deepfake âm thanh/video.</p>
      <h2>Liên hệ</h2><p>Góp ý qua nút "Đúng/Sai" trên mỗi kết quả. Doanh nghiệp quan tâm tích hợp: xem trang API cho đối tác.</p>
    </Card></article>
  );
}
export function ApiDocs() {
  const ex = `curl -X POST ${API_URL}/v1/partner/check \\
  -H "x-api-key: tt_live_…" -H "content-type: application/json" \\
  -d '{"kind":"text","content":"[VCB] Tai khoan bi tam khoa, xac thuc tai vcb-xacthuc.example"}'`;
  return (
    <article className="prose-tt mx-auto max-w-3xl"><h1 className="mb-4 text-2xl font-extrabold">API cho đối tác</h1><Card className="p-6">
      <p>Ví điện tử, ngân hàng và sàn TMĐT có thể nhúng bộ máy đánh giá của Tỉnh Táo vào luồng chuyển tiền hoặc chat của mình.</p>
      <h2>Xác thực</h2><p>Gửi header <code>x-api-key</code>. Quản trị viên tạo khoá trong Khu vực vận hành → API keys. Giới hạn 60 yêu cầu/phút/khoá.</p>
      <h2>POST /v1/partner/check</h2><p>Body giống <code>createCheck</code>: <code>kind</code> = text | image | url | phone | account | transfer.</p>
      <pre className="overflow-x-auto rounded-xl bg-slate-900 p-4 text-xs text-slate-100">{ex}</pre>
      <p>Phản hồi: <code>level</code> (safe|caution|danger|scam|unknown), <code>score</code> 0–100 và <code>verdict</code> gồm dấu hiệu, giải thích, hành động khuyến nghị, chỉ dấu cộng đồng. Lỗi theo chuẩn problem+json (401 khoá không hợp lệ, 422 dữ liệu sai, 429 vượt giới hạn).</p>
      <p>Đặc tả đầy đủ OpenAPI 3.1: có trong mã nguồn (<code>openapi.yaml</code>).</p>
    </Card></article>
  );
}
