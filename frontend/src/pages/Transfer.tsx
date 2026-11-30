// SCR-04 Kiểm tra trước khi chuyển tiền (US-05)
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useMutation } from "@tanstack/react-query";
import { Wallet } from "lucide-react";
import { api, call, type S } from "../api/client";
import { Button, Card, ErrorBox, Field, Input, Select, Textarea } from "../components/ui";

export default function Transfer() {
  const nav = useNavigate();
  const [f, setF] = useState({ account: "", bank: "", phone: "", amount: "", purpose: "shopping", requester: "stranger_online", story: "" });
  const [errs, setErrs] = useState<Record<string, string>>({});
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setF({ ...f, [k]: e.target.value });
  const amount = Number(f.amount.replace(/\D/g, ""));
  const m = useMutation({
    mutationFn: () => call(api.POST("/v1/checks", { body: { kind: "transfer", transfer: {
      account: f.account.trim() || undefined, bank: f.bank.trim() || undefined, phone: f.phone.trim() || undefined, amount,
      purpose: f.purpose as S["TransferInput"]["purpose"], requester: f.requester as S["TransferInput"]["requester"], story: f.story.trim() || undefined } } })),
    onSuccess: (d) => nav(`/r/${d.id}`, { state: d }),
  });
  function submit(e: React.FormEvent) {
    e.preventDefault();
    const x: Record<string, string> = {};
    if (!f.account.trim() && !f.phone.trim()) x.account = "Nhập số tài khoản hoặc số điện thoại người nhận";
    if (f.account.trim() && !/^\d{6,19}$/.test(f.account.replace(/[\s.-]/g, ""))) x.account = "Số tài khoản chỉ gồm 6–19 chữ số";
    if (f.phone.trim() && !/^(\+?84|0)\d{9,10}$/.test(f.phone.replace(/[\s.-]/g, ""))) x.phone = "Số điện thoại không hợp lệ";
    if (!f.amount.trim()) x.amount = "Nhập số tiền";
    else if (!amount || amount < 1000 || amount > 10_000_000_000) x.amount = "Số tiền không hợp lệ";
    setErrs(x);
    if (!Object.keys(x).length) m.mutate();
  }
  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <div><h1 className="flex items-center gap-2 text-2xl font-extrabold"><Wallet className="h-7 w-7 text-brand-700" aria-hidden />Kiểm tra trước khi chuyển tiền</h1>
        <p className="mt-1 text-slate-600">Kể cho Tỉnh Táo ai đang yêu cầu bạn chuyển tiền và vì sao. AI đánh giá dựa trên câu chuyện, không chỉ danh sách số tài khoản đã bị báo cáo.</p></div>
      <Card className="p-5">
        <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2" noValidate>
          <Field label="Số tài khoản người nhận" htmlFor="account" error={errs.account}><Input id="account" inputMode="numeric" value={f.account} onChange={set("account")} placeholder="vd. 0123456789" /></Field>
          <Field label="Ngân hàng" htmlFor="bank"><Input id="bank" value={f.bank} onChange={set("bank")} placeholder="vd. Vietcombank (không bắt buộc)" /></Field>
          <Field label="Số điện thoại người nhận" htmlFor="phone" error={errs.phone}><Input id="phone" inputMode="tel" value={f.phone} onChange={set("phone")} placeholder="không bắt buộc nếu đã có STK" /></Field>
          <Field label="Số tiền (đồng) *" htmlFor="amount" error={errs.amount} hint={amount ? amount.toLocaleString("vi-VN") + " đ" : undefined}><Input id="amount" inputMode="numeric" value={f.amount} onChange={set("amount")} placeholder="vd. 5000000" /></Field>
          <Field label="Mục đích *" htmlFor="purpose">
            <Select id="purpose" value={f.purpose} onChange={set("purpose")}>
              <option value="shopping">Mua hàng</option><option value="deposit_rent">Đặt cọc / thuê</option><option value="investment">Đầu tư</option>
              <option value="fine_tax_fee">Nộp phạt / thuế / phí</option><option value="loan_or_help">Cho vay / nhờ chuyển hộ</option><option value="other">Khác</option>
            </Select>
          </Field>
          <Field label="Ai yêu cầu bạn chuyển? *" htmlFor="requester">
            <Select id="requester" value={f.requester} onChange={set("requester")}>
              <option value="stranger_online">Người lạ / quen qua mạng</option><option value="acquaintance_message">Người quen nhắn tin</option>
              <option value="authority_call">Cơ quan / công an / ngân hàng gọi điện</option><option value="shop_platform">Shop / sàn thương mại điện tử</option><option value="other">Khác</option>
            </Select>
          </Field>
          <div className="sm:col-span-2"><Field label="Kể thêm tình huống (không bắt buộc)" htmlFor="story"><Textarea id="story" rows={4} maxLength={2000} value={f.story} onChange={set("story")} placeholder="vd. Người bán trên Facebook yêu cầu cọc 50% trước, nói hàng sắp hết…" /></Field></div>
          {m.error && <div className="sm:col-span-2"><ErrorBox message={m.error.message} /></div>}
          <div className="sm:col-span-2"><Button type="submit" size="lg" className="w-full" loading={m.isPending}>{m.isPending ? "Đang đánh giá giao dịch…" : "Kiểm tra"}</Button></div>
        </form>
      </Card>
    </div>
  );
}
