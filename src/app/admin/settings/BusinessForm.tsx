"use client";

import { useState } from "react";
import { FormField, FormSection } from "@/components/admin/FormField";
import { Input, Textarea } from "@/components/admin/FormControls";
import { DEFAULT_PRICE_BASIS } from "@/lib/drain/seo";
import type { SiteBusiness } from "@/types/drain";
import { saveBusinessAction } from "./actions";
import { OpeningHoursField } from "./OpeningHoursField";

export function BusinessForm({ initial }: { initial: SiteBusiness }) {
  const [business, setBusiness] = useState(initial);
  const [pending, setPending] = useState(false);
  const [result, setResult] = useState<{ ok: boolean; message: string } | null>(null);

  function set<K extends keyof SiteBusiness>(key: K, value: SiteBusiness[K]) {
    setBusiness((prev) => ({ ...prev, [key]: value }));
    setResult(null);
  }
  const setService = (index: number, patch: Partial<SiteBusiness["services"][number]>) =>
    set(
      "services",
      business.services.map((s, i) => (i === index ? { ...s, ...patch } : s))
    );
  const setFaq = (index: number, patch: Partial<SiteBusiness["faqs"][number]>) =>
    set(
      "faqs",
      business.faqs.map((f, i) => (i === index ? { ...f, ...patch } : f))
    );

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setPending(true);
    setResult(null);
    try {
      const { error } = await saveBusinessAction(business);
      setResult(error ? { ok: false, message: error } : { ok: true, message: "저장했습니다. 모든 페이지에 바로 반영됩니다." });
    } catch {
      setResult({ ok: false, message: "저장하지 못했습니다. 인터넷 연결을 확인하고 다시 눌러 주세요." });
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="max-w-3xl space-y-6">
      <FormSection title="꼭 필요한 정보" description="여기에서 한 번만 고치면 모든 페이지에 같은 글자로 나옵니다.">
        <FormField label="상호" required>
          <Input value={business.name} maxLength={100} onChange={(e) => set("name", e.target.value)} />
        </FormField>
        <FormField label="전화" required>
          <Input value={business.phone} maxLength={30} inputMode="tel" onChange={(e) => set("phone", e.target.value)} />
        </FormField>
        <FormField label="주소" required>
          <Input value={business.address} maxLength={300} onChange={(e) => set("address", e.target.value)} />
        </FormField>
        <OpeningHoursField
          hours={business.openingHours}
          freeText={business.businessHours}
          onHoursChange={(value) => set("openingHours", value)}
          onFreeTextChange={(value) => set("businessHours", value)}
        />
      </FormSection>

      <FormSection title="하는 서비스" description="실제로 하는 일만 적어 주세요. 1개 이상 있어야 페이지를 공개할 수 있습니다.">
        {business.services.map((service, i) => (
          <div key={i} className="space-y-3 border-b border-slate-200 pb-5">
            <FormField label={`서비스 ${i + 1} 이름`}>
              <Input value={service.name} maxLength={60} onChange={(e) => setService(i, { name: e.target.value })} />
            </FormField>
            <FormField label="설명">
              <Textarea
                rows={2}
                maxLength={1000}
                value={service.description}
                onChange={(e) => setService(i, { description: e.target.value })}
              />
            </FormField>
            <button
              type="button"
              onClick={() => set("services", business.services.filter((_, n) => n !== i))}
              className="text-sm text-slate-600 underline"
            >
              이 서비스 빼기
            </button>
          </div>
        ))}
        <button
          type="button"
          onClick={() => set("services", [...business.services, { name: "", description: "" }])}
          className="rounded border border-slate-400 px-4 py-2 text-sm font-medium text-slate-800"
        >
          서비스 추가
        </button>
      </FormSection>

      <FormSection
        title="자주 묻는 질문 (모든 지역 공통)"
        description="여기 적은 질문이 모든 지역 페이지에 나옵니다. 기본 질문이 미리 들어 있으니, 실제와 다르면 고치거나 숨겨 주세요. 지역마다 다른 질문은 지역 화면에서 더 넣을 수 있습니다."
      >
        <p className="text-xs text-slate-500">
          답의 첫 문장에 바로 답을 적어 주세요. 답에 {"{영업시간}"}, {"{전화}"}를 쓰면 위에 입력한 값으로 바뀌어 나옵니다.
        </p>
        {business.faqs.map((faq, i) => (
          <div key={i} className="space-y-3 border-b border-slate-200 pb-5">
            <FormField label={`질문 ${i + 1}${faq.isActive ? "" : " (숨김)"}`}>
              <Input value={faq.question} maxLength={300} onChange={(e) => setFaq(i, { question: e.target.value })} />
            </FormField>
            <FormField label="답">
              <Textarea rows={2} maxLength={3000} value={faq.answer} onChange={(e) => setFaq(i, { answer: e.target.value })} />
            </FormField>
            <div className="flex gap-4">
              <button type="button" onClick={() => setFaq(i, { isActive: !faq.isActive })} className="text-sm text-slate-600 underline">
                {faq.isActive ? "이 질문 숨기기" : "다시 보이기"}
              </button>
              <button
                type="button"
                onClick={() => set("faqs", business.faqs.filter((_, n) => n !== i))}
                className="text-sm text-slate-600 underline"
              >
                이 질문 빼기
              </button>
            </div>
          </div>
        ))}
        <button
          type="button"
          onClick={() => set("faqs", [...business.faqs, { question: "", answer: "", isActive: true }])}
          className="rounded border border-slate-400 px-4 py-2 text-sm font-medium text-slate-800"
        >
          질문 추가
        </button>
      </FormSection>

      <FormSection title="가격 기준" description="실제 기준이 있을 때만 적어 주세요.">
        <FormField label="가격 안내 글" hint={`비워 두면 "${DEFAULT_PRICE_BASIS}"로 나옵니다.`}>
          <Textarea rows={3} maxLength={1000} value={business.priceBasis} onChange={(e) => set("priceBasis", e.target.value)} />
        </FormField>
      </FormSection>

      <FormSection title="있으면 적는 정보" description="비워 두면 화면에 나오지 않습니다.">
        <FormField label="대표 이름">
          <Input value={business.representativeName} maxLength={50} onChange={(e) => set("representativeName", e.target.value)} />
        </FormField>
        <FormField label="사업자등록번호">
          <Input value={business.businessNumber} maxLength={30} onChange={(e) => set("businessNumber", e.target.value)} />
        </FormField>
        <FormField label="카카오톡 채널 주소">
          <Input value={business.kakaoUrl} maxLength={500} placeholder="https://" onChange={(e) => set("kakaoUrl", e.target.value)} />
        </FormField>
      </FormSection>

      <div className="flex items-center gap-4">
        <button type="submit" disabled={pending} className="rounded bg-blue-800 px-6 py-2.5 font-semibold text-white disabled:bg-slate-400">
          {pending ? "저장 중..." : "저장"}
        </button>
        {result && (
          <p role={result.ok ? "status" : "alert"} className={result.ok ? "text-sm text-slate-900" : "text-sm text-red-700"}>
            {result.message}
          </p>
        )}
      </div>
    </form>
  );
}
