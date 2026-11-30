// Seed: reference scam types (+ embeddings) and judging accounts/data per docs/05-deliver/build-pack/seed-data-spec.md
// Usage: SUPABASE_URL=… SUPABASE_SERVICE_ROLE_KEY=… GEMINI_API_KEY=… deno run -A scripts/seed.ts [--demo]
import { createClient } from "npm:@supabase/supabase-js@2.47.10";
const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const KEY = Deno.env.get("GEMINI_API_KEY")!;

async function embed(text: string): Promise<string | null> {
  const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-embedding-001:embedContent?key=${KEY}`, {
    method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ content: { parts: [{ text }] }, taskType: "RETRIEVAL_DOCUMENT", outputDimensionality: 768 }),
  });
  if (!r.ok) { console.error("embed failed", r.status); return null; }
  const v: number[] = (await r.json()).embedding.values;
  const n = Math.sqrt(v.reduce((a, x) => a + x * x, 0));
  return `[${v.map((x) => x / n).join(",")}]`;
}

const TYPES = [
  { slug: "mao-danh-cong-an", name: "Mạo danh công an, cơ quan nhà nước", icon: "shield-alert", default_severity: "critical",
    summary: "Gọi điện tự xưng công an, viện kiểm sát, cơ quan thuế… báo bạn liên quan vụ án hoặc vi phạm, rồi yêu cầu chuyển tiền, cung cấp OTP hoặc cài ứng dụng.",
    how_it_works: "Kẻ gian gọi từ số lạ, đọc đúng họ tên và số CCCD (do dữ liệu bị lộ), đe doạ bạn liên quan đường dây rửa tiền hoặc vi phạm giao thông. Chúng yêu cầu giữ bí mật, kết bạn Zalo để \"làm việc online\", rồi buộc chuyển tiền vào \"tài khoản tạm giữ\" hoặc cài ứng dụng giả để chiếm quyền điện thoại.",
    signs: ["Cơ quan chức năng làm việc qua điện thoại, Zalo, video call", "Yêu cầu chuyển tiền vào \"tài khoản an toàn/tạm giữ\"", "Đe doạ bắt giữ, yêu cầu giữ bí mật với gia đình", "Yêu cầu cài ứng dụng hoặc cung cấp mã OTP"],
    example: "Tôi là cán bộ Công an quận, chị có liên quan đường dây rửa tiền. Chị cần chuyển toàn bộ số dư vào tài khoản tạm giữ của cơ quan điều tra để xác minh, không được nói với ai.",
    actions: ["Cúp máy; công an không làm việc hay thu tiền qua điện thoại", "Tự liên hệ công an phường/xã nơi cư trú để xác minh", "Không cài ứng dụng theo hướng dẫn qua điện thoại"] },
  { slug: "gia-mao-ngan-hang", name: "Giả mạo ngân hàng, ví điện tử", icon: "landmark", default_severity: "critical",
    summary: "Tin nhắn/cuộc gọi giả ngân hàng hoặc ví điện tử báo khoá tài khoản, nâng hạn mức, cập nhật sinh trắc học… kèm link giả để đánh cắp thông tin đăng nhập và OTP.",
    how_it_works: "Kẻ gian gửi SMS (đôi khi bằng trạm phát sóng giả nên hiện tên thương hiệu) hoặc gọi điện, dẫn tới trang web giả giống hệt ngân hàng. Khi bạn nhập tài khoản, mật khẩu, OTP, chúng đăng nhập và rút tiền ngay.",
    signs: ["Link tên miền lạ chứa tên ngân hàng (vd. vcb-xacthuc…)", "Đe doạ khoá tài khoản trong vài giờ", "Yêu cầu nhập OTP, mật khẩu trên trang web", "Yêu cầu cập nhật sinh trắc học qua link"],
    example: "[VCB] Tai khoan cua Quy khach se bi tam khoa do chua cap nhat sinh trac hoc. Vui long xac thuc tai https://vcb-xacthuc.example trong 24h.",
    actions: ["Không bấm link; chỉ dùng ứng dụng chính thức", "Gọi tổng đài in trên thẻ để xác minh", "Nếu đã nhập thông tin: đổi mật khẩu, khoá tài khoản ngay"] },
  { slug: "trung-thuong", name: "Trúng thưởng, quà tặng, tri ân", icon: "gift", default_severity: "high",
    summary: "Thông báo bạn trúng thưởng hoặc nhận quà tri ân, nhưng phải nộp phí, thuế hoặc cung cấp thông tin thẻ để nhận.",
    how_it_works: "Kẻ gian giả danh nhãn hàng, nhà mạng, sàn TMĐT, thông báo trúng xe máy, điện thoại hoặc tiền mặt. Để nhận thưởng phải chuyển \"phí vận chuyển\", \"thuế thu nhập\" hoặc nhập thông tin thẻ trên link.",
    signs: ["Trúng thưởng chương trình mình không tham gia", "Phải nộp phí/thuế trước khi nhận", "Link nhận quà tên miền lạ"],
    example: "Chuc mung ban da trung thuong 1 xe SH tu chuong trinh tri an khach hang. Vui long chuyen phi thu tuc 1.500.000d de nhan giai.",
    actions: ["Không nộp bất kỳ khoản phí nào để nhận thưởng", "Kiểm tra trên trang chính thức của nhãn hàng", "Báo cáo tin nhắn"] },
  { slug: "gia-shipper", name: "Giả shipper thu phí", icon: "truck", default_severity: "medium",
    summary: "Giả shipper gọi báo có đơn hàng, yêu cầu chuyển khoản phí ship hoặc phí đơn hàng nhỏ, kèm link mã độc.",
    how_it_works: "Dùng dữ liệu mua hàng bị lộ, kẻ gian gọi báo đơn đang giao, yêu cầu chuyển khoản trước \"phí ship\" hoặc bấm link để \"xác nhận nhận hàng\". Link có thể chứa ứng dụng độc hại.",
    signs: ["Đòi chuyển khoản phí nhỏ cho đơn bạn không nhớ đã đặt", "Gửi link xác nhận đơn hàng lạ", "Hối thúc vì shipper \"đang đứng trước nhà\""],
    example: "Em là shipper giao hàng, đơn của chị có phí 32.000đ, chị chuyển khoản trước giúp em qua link này để em để hàng ở bảo vệ nhé: giaohang-phi.example/xacnhan",
    actions: ["Kiểm tra đơn trong ứng dụng mua sắm chính thức", "Chỉ thanh toán khi nhận hàng", "Không bấm link lạ"] },
  { slug: "viec-lam-online", name: "Việc nhẹ lương cao, làm nhiệm vụ", icon: "briefcase", default_severity: "high",
    summary: "Mời làm cộng tác viên online, like video, chốt đơn ảo nhận hoa hồng; ban đầu trả thưởng nhỏ rồi yêu cầu nạp tiền lớn.",
    how_it_works: "Bạn được trả vài chục nghìn cho nhiệm vụ đầu để tạo niềm tin, sau đó phải \"nạp vốn\" để làm nhiệm vụ lớn hơn. Khi muốn rút, kẻ gian báo lỗi thao tác và đòi nạp thêm.",
    signs: ["Việc đơn giản nhưng thu nhập cao bất thường", "Phải nạp tiền để nhận nhiệm vụ", "Không rút được tiền, bị yêu cầu nạp thêm"],
    example: "Tuyen CTV lam viec tai nha, chi can like video TikTok, thu nhap 500k-2tr/ngay. Lien he Zalo de nhan nhiem vu.",
    actions: ["Không nạp tiền để nhận việc", "Dừng ngay khi bị yêu cầu nạp thêm", "Báo cáo tài khoản tuyển dụng"] },
  { slug: "dau-tu-tai-chinh", name: "Đầu tư tài chính, tiền ảo lợi nhuận cao", icon: "trending-up", default_severity: "critical",
    summary: "Rủ tham gia sàn đầu tư, tiền ảo, forex cam kết lợi nhuận cao; cho rút lãi nhỏ ban đầu rồi chiếm đoạt toàn bộ.",
    how_it_works: "Kẻ gian làm quen qua mạng, khoe lợi nhuận, kéo vào nhóm \"chuyên gia\". Sàn giả hiển thị lãi ảo; khi nạp số tiền lớn, sàn khoá tài khoản hoặc đòi phí rút tiền.",
    signs: ["Cam kết lợi nhuận cao, chắc chắn", "Sàn không rõ giấy phép", "Đòi phí/thuế để rút tiền"],
    example: "Anh tham gia nhóm đầu tư của chuyên gia, cam kết lợi nhuận 30%/tháng, nạp tối thiểu 10 triệu, rút về trong 24h.",
    actions: ["Không đầu tư qua người lạ trên mạng", "Kiểm tra giấy phép của sàn", "Không nộp phí để rút tiền"] },
  { slug: "cai-app-gia-mao", name: "Cài ứng dụng giả mạo, chiếm quyền điện thoại", icon: "smartphone", default_severity: "critical",
    summary: "Dụ cài ứng dụng giả (dịch vụ công, thuế, điện lực, ngân hàng) hoặc cấp quyền trợ năng để chiếm quyền điều khiển và rút tiền.",
    how_it_works: "Kẻ gian gửi link tải ứng dụng ngoài kho chính thức (.apk), hướng dẫn bật quyền trợ năng/cài đặt không rõ nguồn gốc. Ứng dụng đọc OTP, điều khiển màn hình, chuyển tiền.",
    signs: ["Link tải ứng dụng ngoài App Store/Google Play", "Yêu cầu bật quyền trợ năng, quyền \"cho phép\"", "Yêu cầu quét khuôn mặt trên ứng dụng lạ"],
    example: "Cục Thuế thông báo: Ông/bà cần cập nhật thông tin thuế trên ứng dụng eTax mới tại link dichvucong-thue.example/etax.apk để tránh bị phạt.",
    actions: ["Chỉ cài ứng dụng từ kho chính thức", "Không cấp quyền trợ năng cho ứng dụng lạ", "Nếu đã cài: ngắt mạng, gọi ngân hàng khoá tài khoản"] },
  { slug: "lay-lai-tien", name: "Lừa \"lấy lại tiền đã bị lừa\"", icon: "rotate-ccw", default_severity: "high",
    summary: "Nhắm vào người vừa bị lừa: giả luật sư, công an, hacker hứa lấy lại tiền nhưng thu phí trước.",
    how_it_works: "Sau khi bạn đăng bài kể bị lừa, kẻ gian liên hệ hoặc lập fanpage \"hỗ trợ thu hồi tiền\", yêu cầu phí hồ sơ, phí giải ngân… rồi biến mất.",
    signs: ["Hứa lấy lại tiền nhanh", "Đòi phí trước", "Fanpage/nhóm tự xưng hỗ trợ nạn nhân"],
    example: "Văn phòng luật sư hỗ trợ thu hồi 100% tiền bị lừa đảo online, chỉ cần đóng phí hồ sơ 2 triệu.",
    actions: ["Chỉ trình báo cơ quan công an", "Không trả phí để lấy lại tiền", "Báo cáo trang mạo danh"] },
  { slug: "vay-tien-online", name: "Cho vay online, giải ngân nhanh", icon: "hand-coins", default_severity: "high",
    summary: "Quảng cáo cho vay không thế chấp, duyệt nhanh, nhưng yêu cầu đóng phí bảo hiểm/giải ngân hoặc báo \"sai số tài khoản\" để thu thêm tiền.",
    how_it_works: "Ứng dụng/trang vay giả yêu cầu thông tin CCCD, sau đó báo khoản vay bị \"đóng băng\" do sai thông tin, buộc nộp phí để mở khoá.",
    signs: ["Phí trước khi giải ngân", "Báo sai thông tin để đòi thêm tiền", "Ứng dụng không rõ giấy phép"],
    example: "Hồ sơ vay 50 triệu của bạn đã được duyệt. Do bạn nhập sai số tài khoản, vui lòng chuyển 3 triệu phí xác minh để giải ngân.",
    actions: ["Không nộp phí trước khi nhận tiền vay", "Chỉ vay ở tổ chức được cấp phép", "Không gửi ảnh CCCD cho bên lạ"] },
  { slug: "mua-ban-online", name: "Lừa đảo mua bán online, đặt cọc", icon: "shopping-bag", default_severity: "medium",
    summary: "Shop giả, người bán giả yêu cầu chuyển khoản/đặt cọc trước rồi chặn liên lạc; hoặc người mua giả gửi biên lai chuyển tiền giả.",
    how_it_works: "Bán hàng giá rẻ bất thường, vé, phòng nghỉ, hàng hot; yêu cầu cọc. Với người bán: gửi ảnh chuyển khoản giả, link \"nhận tiền\" giả.",
    signs: ["Giá rẻ bất thường, hối thúc cọc", "Tài khoản nhận tiền khác tên shop", "Link nhận tiền lạ"],
    example: "Bên mình còn 2 phòng homestay Đà Lạt giá 400k/đêm, anh cọc 50% qua STK cá nhân để giữ phòng nhé, hết nhanh lắm.",
    actions: ["Mua qua sàn có bảo vệ người mua", "Tra cứu số tài khoản/số điện thoại trước khi cọc", "Kiểm tra tiền đã vào tài khoản trong app ngân hàng"] },
  { slug: "gia-nguoi-quen", name: "Giả người quen, hack tài khoản, deepfake", icon: "users", default_severity: "high",
    summary: "Chiếm tài khoản Zalo/Facebook hoặc dùng deepfake giọng nói/video giả người thân, nhờ chuyển tiền gấp.",
    how_it_works: "Kẻ gian nhắn bằng tài khoản người quen bị hack, có thể gọi video ngắn mờ bằng deepfake, nhờ chuyển tiền gấp vào tài khoản lạ.",
    signs: ["Nhờ chuyển tiền gấp vào tài khoản người khác", "Cuộc gọi video ngắn, chất lượng kém", "Không gọi điện thường được"],
    example: "Em đang kẹt chút việc, anh chuyển giúp em 15 triệu vào STK này, tối em gửi lại nhé. Gấp lắm anh ơi.",
    actions: ["Gọi điện trực tiếp số đã lưu để xác minh", "Hỏi câu hỏi riêng chỉ người thật biết", "Không chuyển tiền vào tài khoản lạ"] },
  { slug: "tinh-cam-online", name: "Lừa tình cảm, kết bạn nước ngoài", icon: "heart", default_severity: "high",
    summary: "Làm quen qua mạng, xây dựng tình cảm rồi nhờ nhận quà gửi từ nước ngoài phải đóng thuế, hoặc rủ đầu tư.",
    how_it_works: "Kẻ gian giả người nước ngoài thành đạt, sau thời gian trò chuyện gửi \"quà\" và giả nhân viên hải quan đòi phí thông quan.",
    signs: ["Mới quen đã hứa hẹn, gửi quà giá trị", "Hải quan/nhân viên sân bay gọi đòi phí", "Rủ đầu tư"],
    example: "Em đã gửi cho anh một hộp quà có trang sức và 50.000 USD. Hải quan sẽ liên hệ anh để đóng phí thông quan nhé.",
    actions: ["Không đóng phí nhận quà từ người quen qua mạng", "Kiểm tra với hải quan qua kênh chính thức"] },
  { slug: "hoan-tien-ve-may-bay", name: "Hoàn tiền vé máy bay, đặt phòng giả", icon: "plane", default_severity: "medium",
    summary: "Giả đại lý, hãng bay hoặc khách sạn trên mạng xã hội để bán vé/phòng giá rẻ, hoặc dụ \"hoàn tiền\" bằng cách cung cấp OTP.",
    how_it_works: "Fanpage giả hãng bay, đại lý vé; khi bạn cần hoàn vé, chúng yêu cầu thông tin thẻ, OTP để \"hoàn tiền\" nhưng thực chất trừ tiền.",
    signs: ["Fanpage mới, tên gần giống hãng", "Yêu cầu OTP để hoàn tiền", "Chuyển khoản vào tài khoản cá nhân"],
    example: "Chuyến bay của quý khách bị huỷ, vui lòng cung cấp số thẻ và mã OTP để chúng tôi hoàn tiền trong 5 phút.",
    actions: ["Chỉ giao dịch qua website/ứng dụng chính thức", "Hoàn tiền không bao giờ cần OTP"] },
  { slug: "dien-nuoc-thue", name: "Giả điện lực, nước, thuế, BHXH đòi nợ", icon: "receipt", default_severity: "high",
    summary: "Giả nhân viên điện lực, cấp nước, thuế, BHXH báo nợ cước/phạt và đe doạ cắt dịch vụ, yêu cầu thanh toán qua link hoặc cài app.",
    how_it_works: "Kẻ gian gọi báo bạn nợ tiền điện, sắp bị cắt; hoặc báo cần cập nhật hồ sơ BHXH, thuế qua ứng dụng mới, dẫn tới cài app giả.",
    signs: ["Đe doạ cắt điện/nước trong ngày", "Thanh toán qua link lạ", "Cài ứng dụng để cập nhật hồ sơ"],
    example: "Điện lực thông báo: hộ gia đình nợ tiền điện 2 tháng, sẽ cắt điện trong 2 giờ. Thanh toán ngay tại evn-thanhtoan.example.",
    actions: ["Kiểm tra hoá đơn trên ứng dụng chính thức", "Gọi tổng đài điện lực/BHXH chính thức"] },
];

const PW = "TinhTao@2026";
async function ensureUser(email: string, password: string, name: string, role: string) {
  const { data: list } = await db.auth.admin.listUsers({ page: 1, perPage: 1000 });
  let u = list.users.find((x) => x.email === email);
  if (!u) {
    const { data, error } = await db.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { display_name: name, consent_version: "2026-11-30" } });
    if (error) throw error;
    u = data.user!;
  }
  await db.from("profiles").update({ role, display_name: name }).eq("id", u.id);
  return u.id;
}

console.log("Seeding scam types…");
for (const t of TYPES) {
  const emb = await embed(`${t.name}. ${t.summary} ${t.how_it_works} Dấu hiệu: ${t.signs.join("; ")}. Ví dụ: ${t.example}`);
  const { error } = await db.from("scam_types").upsert({ ...t, published: true, embedding: emb }, { onConflict: "slug" });
  if (error) throw error;
}

if (Deno.args.includes("--demo")) {
  console.log("Seeding judging accounts + demo data…");
  await ensureUser("giamkhao.user@example.com", PW, "Giám khảo (Người dùng)", "user");
  await ensureUser("giamkhao.ops@example.com", PW, "Giám khảo (Vận hành)", "analyst");
  const adminId = await ensureUser("giamkhao.admin@example.com", PW, "Giám khảo (Quản trị)", "admin");
  const rep = await ensureUser("seed.reporter@example.com", crypto.randomUUID() + "Aa1!", "Minh Anh", "user");
  const { count } = await db.from("reports").select("id", { count: "exact", head: true }).eq("reporter_id", rep);
  if (!count) {
    const R = [
      { st: "gia-mao-ngan-hang", ch: "sms", d: "Nhận SMS mạo danh Vietcombank báo tài khoản bị tạm khoá vì chưa cập nhật sinh trắc học, yêu cầu vào link vcb-xacthuc.example để xác thực trong 24h. Trang web giống hệt ngân hàng, đòi nhập mật khẩu và OTP.", ind: [["domain", "vcb-xacthuc.example"]], status: "confirmed", amt: null },
      { st: "gia-mao-ngan-hang", ch: "sms", d: "Tin nhắn hiện tên VCB, nói tài khoản sẽ bị phong toả nếu không xác thực tại vcb-xacthuc.example. Mẹ tôi đã nhập OTP và bị trừ 18 triệu.", ind: [["domain", "vcb-xacthuc.example"]], status: "confirmed", amt: 18000000 },
      { st: "gia-mao-ngan-hang", ch: "sms", d: "SMS: Quy khach duoc hoan tien 2.000.000d tu vi dien tu, nhan tai momo-hoantien.example truoc 23h hom nay. Link yeu cau dang nhap va nhap OTP.", ind: [["domain", "momo-hoantien.example"]], status: "received", amt: null },
      { st: "gia-mao-ngan-hang", ch: "zalo", d: "Người tự xưng nhân viên ngân hàng gọi Zalo, nói thẻ bị lộ thông tin, gửi link momo-hoantien.example để khoá thẻ, hỏi mã OTP vừa gửi về máy.", ind: [["domain", "momo-hoantien.example"]], status: "received", amt: null },
      { st: "gia-shipper", ch: "phone_call", d: "Shipper gọi nói có đơn hàng thu phí ship 35.000đ, gửi link giaohang-phi.example để thanh toán trước, tôi không đặt đơn nào.", ind: [["domain", "giaohang-phi.example"]], status: "received", amt: null },
      { st: "gia-shipper", ch: "sms", d: "Tin nhắn: Don hang cua ban dang cho giao, vui long thanh toan phi giao hang tai giaohang-phi.example/xacnhan de nhan hang hom nay.", ind: [["domain", "giaohang-phi.example"]], status: "received", amt: null },
      { st: "gia-shipper", ch: "phone_call", d: "Giả shipper gọi báo hàng đã đến, yêu cầu chuyển khoản phí 28k qua link xác nhận, link dẫn tải tệp .apk lạ.", ind: [["domain", "giaohang-phi.example"]], status: "received", amt: 28000 },
      { st: "mao-danh-cong-an", ch: "phone_call", d: "Người tự xưng công an phường gọi nói tôi vi phạm giao thông chưa nộp phạt, gửi link dichvucong-phatnguoi.example yêu cầu cài ứng dụng để nộp phạt online.", ind: [["domain", "dichvucong-phatnguoi.example"]], status: "in_review", amt: null },
      { st: "mao-danh-cong-an", ch: "zalo", d: "Có người gọi video Zalo mặc đồ công an, nói tôi liên quan đường dây rửa tiền, yêu cầu chuyển tiền vào tài khoản tạm giữ và không được nói với gia đình.", ind: [], status: "in_review", amt: null },
      { st: "viec-lam-online", ch: "facebook", d: "Trang tuyển CTV like video TikTok, trả 50k nhiệm vụ đầu rồi yêu cầu nạp 2 triệu để nhận nhiệm vụ VIP qua vieclam-nhanh.example.", ind: [["domain", "vieclam-nhanh.example"]], status: "rejected", amt: 2000000 },
    ];
    const ids: string[] = [];
    for (const r of R) {
      const { data: id, error } = await db.rpc("create_report", { p_reporter: rep, p_check: null, p_scam_type: r.st, p_channel: r.ch, p_description: r.d, p_amount: r.amt, p_occurred: null, p_indicators: r.ind.map(([k, v]) => ({ kind: k, value: v, display: v })) });
      if (error) throw error;
      ids.push(id as string);
      await db.from("reports").update({ status: r.status, status_reason: r.status === "rejected" ? "Không đủ bằng chứng liên quan tài chính" : null, triaged_at: ["confirmed", "rejected"].includes(r.status) ? new Date().toISOString() : null, triaged_by: ["confirmed", "rejected"].includes(r.status) ? adminId : null }).eq("id", id);
    }
    // triage via deployed API is not needed; run AI triage inline
    const fnUrl = Deno.env.get("SUPABASE_URL")!.replace(".supabase.co", ".supabase.co/functions/v1/api");
    void fnUrl;
    const now = new Date().toISOString();
    const { data: c1 } = await db.from("campaigns").insert({
      title: "Giả mạo tin nhắn ngân hàng yêu cầu xác thực sinh trắc học", scam_type_slug: "gia-mao-ngan-hang", severity: "critical", status: "published", published_at: now, first_seen_at: now, last_seen_at: now, created_by: adminId,
      warning: "Nhiều người nhận SMS hiển thị tên ngân hàng, báo tài khoản sắp bị khoá vì chưa cập nhật sinh trắc học và dẫn tới trang web giả. Khi nhập mật khẩu và mã OTP, kẻ gian lập tức chiếm quyền tài khoản và chuyển tiền đi. Ngân hàng không bao giờ gửi link yêu cầu xác thực qua tin nhắn.",
      signs: ["Tin nhắn có link tên miền lạ chứa tên ngân hàng", "Đe doạ khoá tài khoản trong 24 giờ", "Trang web yêu cầu nhập mật khẩu và mã OTP"],
      actions: ["Không bấm link trong tin nhắn", "Chỉ cập nhật sinh trắc học trong ứng dụng ngân hàng chính thức", "Nếu đã nhập OTP: gọi ngay tổng đài ngân hàng để khoá tài khoản"],
    }).select("id").single();
    await db.from("reports").update({ campaign_id: c1!.id }).in("id", ids.slice(0, 2));
    const { data: c2 } = await db.from("campaigns").insert({ title: "Giả shipper thu phí giao hàng qua link", scam_type_slug: "gia-shipper", severity: "medium", status: "draft", created_by: adminId }).select("id").single();
    void c2;
    await db.from("indicators").update({ status: "confirmed", status_reason: "Seed: đã xác nhận" }).in("value_normalized", ["vcb-xacthuc.example", "momo-hoantien.example"]);
    await db.from("indicators").upsert({ kind: "domain", value_normalized: "shopee-tri-an.example", display_value: "shopee-tri-an.example", status: "cleared", status_reason: "Seed: khiếu nại được chấp nhận", report_count: 1 }, { onConflict: "kind,value_normalized" });
    const { data: gi } = await db.from("indicators").select("id").eq("value_normalized", "giaohang-phi.example").single();
    await db.from("appeals").insert({ indicator_id: gi!.id, relation: "owner", explanation: "Tên miền này là của cửa hàng chúng tôi, đã bị kẻ gian giả mạo đường dẫn tương tự. Xin xem xét gỡ cảnh báo.", contact_email: "cskh@example.com" });
    console.log("Reports to triage:", ids.join(","));
    await Deno.writeTextFile("/tmp/tinhtao-seed-report-ids.txt", ids.join("\n"));
  }
}
console.log("Done.");
