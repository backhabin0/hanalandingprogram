"use client";

import { useState } from "react";
import { createConsultationRequestAction } from "@/app/[slug]/actions";

/**
 * 상담 접수 폼. `<form action>` 대신 직접 호출한다.
 * `<form action>`은 끝난 뒤 브라우저가 입력칸을 초기화해서 체크박스 표시가 어긋날 수 있다.
 */

const fieldClass =
  "block w-full rounded border border-slate-400 bg-white px-3 py-2.5 text-base text-slate-900 outline-none focus:border-blue-800 focus:ring-2 focus:ring-blue-800/20";

export function ConsultationForm({ slug, disabled = false }: { slug: string; disabled?: boolean }) {
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [message, setMessage] = useState("");
  const [privacyConsent, setPrivacyConsent] = useState(false);
  const [honeypot, setHoneypot] = useState("");
  const [submissionId, setSubmissionId] = useState(() => crypto.randomUUID());
  const [pending, setPending] = useState(false);
  const [result, setResult] = useState<{ ok: boolean; message: string } | null>(null);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (pending || disabled) return;
    setPending(true);
    setResult(null);

    const fallback = "상담 신청 중 문제가 발생했습니다. 잠시 후 다시 시도해 주세요.";
    try {
      const response = await createConsultationRequestAction({
        slug,
        productId: null,
        inquiryType: "consultation",
        name,
        phone,
        email: "",
        companyName: "",
        message,
        preferredContact: null,
        privacyConsent,
        submissionId,
        honeypot,
      });
      if (!response.ok) {
        setResult({ ok: false, message: response.error ?? fallback });
        return;
      }
      setResult({ ok: true, message: "상담 신청이 접수되었습니다. 확인 후 연락드리겠습니다." });
      setName("");
      setPhone("");
      setMessage("");
      setPrivacyConsent(false);
      // 다음 신청이 중복으로 처리되지 않게 새 번호를 쓴다.
      setSubmissionId(crypto.randomUUID());
    } catch {
      setResult({ ok: false, message: fallback });
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="max-w-lg space-y-4">
      {/* 사람에게는 보이지 않는 칸. 여기에 값이 있으면 자동 프로그램으로 본다. */}
      <div aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden">
        <label htmlFor="contact-website">웹사이트</label>
        <input id="contact-website" type="text" tabIndex={-1} autoComplete="off" value={honeypot} onChange={(e) => setHoneypot(e.target.value)} />
      </div>

      <div>
        <label htmlFor="contact-name" className="mb-1 block font-medium">
          이름
        </label>
        <input id="contact-name" type="text" required maxLength={50} autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} className={fieldClass} />
      </div>
      <div>
        <label htmlFor="contact-phone" className="mb-1 block font-medium">
          연락처
        </label>
        <input id="contact-phone" type="tel" required autoComplete="tel" value={phone} onChange={(e) => setPhone(e.target.value)} className={fieldClass} />
      </div>
      <div>
        <label htmlFor="contact-message" className="mb-1 block font-medium">
          막힌 위치와 증상 (선택)
        </label>
        <textarea id="contact-message" rows={4} maxLength={2000} value={message} onChange={(e) => setMessage(e.target.value)} className={fieldClass} />
      </div>
      <label className="flex items-start gap-2 text-sm">
        <input type="checkbox" required checked={privacyConsent} onChange={(e) => setPrivacyConsent(e.target.checked)} className="mt-1" />
        <span>상담 접수를 위해 이름, 연락처, 문의 내용을 수집·이용하는 것에 동의합니다. (필수)</span>
      </label>
      <button
        type="submit"
        disabled={pending || disabled}
        className="rounded bg-blue-800 px-6 py-3 font-semibold text-white hover:bg-blue-900 disabled:cursor-not-allowed disabled:bg-slate-400"
      >
        {disabled ? "미리보기에서는 보낼 수 없습니다" : pending ? "접수 중..." : "상담 신청하기"}
      </button>
      {result && (
        <p role={result.ok ? "status" : "alert"} className={result.ok ? "text-slate-900" : "text-red-700"}>
          {result.message}
        </p>
      )}
    </form>
  );
}
