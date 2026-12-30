"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormField, FormSection } from "@/components/admin/FormField";
import { Input, Select, Textarea } from "@/components/admin/FormControls";
import { ImageUploadField } from "@/components/admin/ImageUploadField";
import { PageStatusBadge } from "@/components/admin/StatusBadge";
import { UnpublishButton } from "@/app/admin/pages/UnpublishButton";
import { checkSiteAction, savePageAction, type SiteCheckResult } from "@/app/admin/pages/actions";
import {
  removeCaseImageAction,
  removeMainImageAction,
  uploadCaseImageAction,
  uploadMainImageAction,
} from "@/app/admin/pages/[id]/edit/image-actions";
import { resolveSeo, runPublishChecks } from "@/lib/drain/checks";
import { DESCRIPTION_MAX, DESCRIPTION_MIN, descriptionStatus, textLength } from "@/lib/drain/seo";
import type { DrainCase, DrainFaq, DrainPage, DrainPageInput, RegionLevel, SiteBusiness } from "@/types/drain";
import type { LandingPageStatus } from "@/types/landing";

export interface RegionOption {
  id: string;
  name: string;
}

const EMPTY: DrainPageInput = {
  slug: "",
  regionLevel: "dong",
  regionName: "",
  parentId: null,
  neighborIds: [],
  arrivalNote: "",
  intro: "",
  seoTitle: null,
  seoDescription: null,
  mainImageUrl: "",
  mainImageAlt: "",
  cases: [],
  faqs: [],
};

/** 화면에서 줄을 구분하는 번호. 저장하지 않는다. */
type Keyed<T> = T & { key: string };
const keyed = <T extends { id?: string }>(item: T): Keyed<T> => ({ ...item, key: item.id ?? crypto.randomUUID() });
const unkeyed = <T extends object>({ key: _key, ...rest }: Keyed<T>) => {
  void _key;
  return rest;
};

const smallButton = "rounded border border-slate-400 px-4 py-2 text-sm font-medium text-slate-800 hover:bg-slate-50 disabled:text-slate-400";

export function DrainPageForm({
  page,
  business,
  districts,
  dongs,
  otherTitles,
  publicChildCount,
  siteUrl,
}: {
  page: DrainPage | null;
  business: SiteBusiness;
  districts: RegionOption[];
  dongs: RegionOption[];
  otherTitles: string[];
  publicChildCount: number;
  siteUrl: string;
}) {
  const router = useRouter();
  const [form, setForm] = useState<DrainPageInput>(page ?? { ...EMPTY, regionLevel: districts.length ? "dong" : "district" });
  const [cases, setCases] = useState<Keyed<DrainCase>[]>(() => (page?.cases ?? []).map(keyed));
  const [faqs, setFaqs] = useState<Keyed<DrainFaq>[]>(() => (page?.faqs ?? []).map(keyed));
  const [status, setStatus] = useState<LandingPageStatus>(page?.status ?? "private");
  const [dirty, setDirty] = useState(false);
  const [pending, setPending] = useState(false);
  const [result, setResult] = useState<{ ok: boolean; message: string } | null>(null);
  const [siteCheck, setSiteCheck] = useState<SiteCheckResult | null>(null);

  const id = page?.id ?? null;
  const isDong = form.regionLevel === "dong";
  const parentName = isDong ? (districts.find((d) => d.id === form.parentId)?.name ?? null) : null;

  const input: DrainPageInput = { ...form, cases: cases.map(unkeyed), faqs: faqs.map(unkeyed) };
  const seo = resolveSeo(input, business, parentName);
  const checks = runPublishChecks(input, { business, parentName, publicChildCount, otherTitles });
  const ready = checks.every((c) => c.ok);
  const lengthStatus = descriptionStatus(seo.description);

  function touch() {
    setDirty(true);
    setResult(null);
    setSiteCheck(null);
  }
  function set<K extends keyof DrainPageInput>(key: K, value: DrainPageInput[K]) {
    setForm((prev) => ({ ...prev, [key]: value }));
    touch();
  }
  function setCase(key: string, patch: Partial<DrainCase>) {
    setCases((prev) => prev.map((c) => (c.key === key ? { ...c, ...patch } : c)));
    touch();
  }
  function setFaq(key: string, patch: Partial<DrainFaq>) {
    setFaqs((prev) => prev.map((f) => (f.key === key ? { ...f, ...patch } : f)));
    touch();
  }

  async function save(publish: boolean) {
    setPending(true);
    setResult(null);
    setSiteCheck(null);
    try {
      const response = await savePageAction(id, input, publish);
      if (response.error || !response.page) {
        setResult({ ok: false, message: response.error ?? "저장하지 못했습니다." });
        return;
      }
      const saved = response.page;
      setDirty(false);
      if (!id) {
        router.push(`/admin/pages/${saved.id}/edit`);
        return;
      }
      setForm(saved);
      setCases(saved.cases.map(keyed));
      setFaqs(saved.faqs.map(keyed));
      setStatus(saved.status);
      setResult({
        ok: true,
        message: saved.status === "public" ? "저장했습니다. 공개 페이지에 바로 반영됩니다." : "저장했습니다. 아직 비공개입니다.",
      });
      router.refresh();
    } catch {
      setResult({ ok: false, message: "저장하지 못했습니다. 인터넷 연결을 확인하고 다시 눌러 주세요." });
    } finally {
      setPending(false);
    }
  }

  async function checkNow() {
    setPending(true);
    try {
      setSiteCheck(await checkSiteAction(form.slug));
    } catch {
      setSiteCheck({ error: "확인하지 못했습니다. 다시 눌러 주세요.", pageVisible: false, inSitemap: false });
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_22rem]">
      <div className="space-y-6">
        <FormSection title="1. 지역">
          {!id && (
            <FormField label="지역 종류">
              <Select value={form.regionLevel} onChange={(e) => set("regionLevel", e.target.value as RegionLevel)}>
                <option value="district">시·구 (예: 익산시)</option>
                <option value="dong">동 (예: 영등동)</option>
              </Select>
            </FormField>
          )}
          <FormField label="지역 이름" required hint="검색 제목과 큰 제목에 자동으로 들어갑니다.">
            <Input value={form.regionName} maxLength={30} onChange={(e) => set("regionName", e.target.value)} />
          </FormField>
          {isDong && (
            <FormField
              label="속한 시·구"
              required
              hint={districts.length === 0 ? "시·구가 없습니다. 지역 종류를 시·구로 바꿔 먼저 추가해 주세요." : undefined}
            >
              <Select value={form.parentId ?? ""} onChange={(e) => set("parentId", e.target.value || null)}>
                <option value="">골라 주세요</option>
                {districts.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </Select>
            </FormField>
          )}
          {id ? (
            <p className="text-sm text-slate-700">페이지 주소: /{form.slug} (만든 뒤에는 바꾸지 않습니다)</p>
          ) : (
            <FormField label="페이지 주소" required hint="영문 소문자, 숫자, 하이픈(-)만 씁니다. 예: yeongdeung-hasugu. 만든 뒤에는 바꿀 수 없습니다.">
              <Input value={form.slug} maxLength={100} onChange={(e) => set("slug", e.target.value)} />
            </FormField>
          )}
          <FormField label="출동 안내" hint="이 지역의 실제 출동 시간이나 방법을 적어 주세요. 확인되지 않은 시간은 적지 마세요.">
            <Textarea rows={2} maxLength={500} value={form.arrivalNote} onChange={(e) => set("arrivalNote", e.target.value)} />
          </FormField>
          <FormField label="지역 소개 글" hint="비워 두면 짧은 기본 안내가 나옵니다.">
            <Textarea rows={4} maxLength={1000} value={form.intro} onChange={(e) => set("intro", e.target.value)} />
          </FormField>
          {isDong && dongs.length > 0 && (
            <fieldset>
              <legend className="mb-2 text-sm font-medium text-slate-700">가까운 동 (고르지 않으면 같은 시·구의 동이 나옵니다)</legend>
              <div className="flex flex-wrap gap-x-5 gap-y-2">
                {dongs.map((d) => (
                  <label key={d.id} className="flex items-center gap-2 text-sm text-slate-800">
                    <input
                      type="checkbox"
                      checked={form.neighborIds.includes(d.id)}
                      onChange={(e) =>
                        set("neighborIds", e.target.checked ? [...form.neighborIds, d.id] : form.neighborIds.filter((n) => n !== d.id))
                      }
                    />
                    {d.name}
                  </label>
                ))}
              </div>
            </fieldset>
          )}
        </FormSection>

        <FormSection title="2. 작업 사례" description="실제로 한 작업만 적어 주세요. 손님 이름, 상세 주소, 전화번호는 적지 않습니다.">
          {cases.map((item, i) => (
            <div key={item.key} className="space-y-3 border-b border-slate-200 pb-6">
              <p className="text-sm font-semibold text-slate-900">
                사례 {i + 1}
                {!item.isActive && " (숨김)"}
              </p>
              <FormField label="제목" required>
                <Input value={item.title} maxLength={150} onChange={(e) => setCase(item.key, { title: e.target.value })} />
              </FormField>
              <FormField label="작업 내용" required hint="증상, 원인, 작업 방법, 결과 순서로 적으면 읽기 쉽습니다.">
                <Textarea
                  rows={4}
                  maxLength={3000}
                  value={item.description}
                  onChange={(e) => setCase(item.key, { description: e.target.value })}
                />
              </FormField>
              <FormField label="작업한 날">
                <Input type="date" value={item.caseDate} onChange={(e) => setCase(item.key, { caseDate: e.target.value })} />
              </FormField>
              {id && item.id ? (
                <ImageUploadField
                  label="사례 사진"
                  hint="올리면 바로 저장됩니다"
                  currentUrl={item.imageUrl}
                  altText={item.imageAlt || "사진 없음"}
                  uploadAction={uploadCaseImageAction.bind(null, id, item.id)}
                  removeAction={removeCaseImageAction.bind(null, id, item.id)}
                  onChange={(url) => setCase(item.key, { imageUrl: url ?? "", imageAlt: "" })}
                />
              ) : (
                <p className="text-sm text-slate-600">사진은 한 번 저장한 뒤에 올릴 수 있습니다.</p>
              )}
              {item.imageUrl && (
                <FormField label="사진 설명" required hint="사진에 실제로 보이는 내용을 짧게 적어 주세요.">
                  <Input value={item.imageAlt} maxLength={200} onChange={(e) => setCase(item.key, { imageAlt: e.target.value })} />
                </FormField>
              )}
              <button
                type="button"
                className="text-sm text-slate-700 underline"
                onClick={() => {
                  if (item.id) return setCase(item.key, { isActive: !item.isActive });
                  setCases((prev) => prev.filter((c) => c.key !== item.key));
                  touch();
                }}
              >
                {!item.id ? "이 사례 빼기" : item.isActive ? "이 사례 숨기기" : "다시 보이기"}
              </button>
            </div>
          ))}
          <button
            type="button"
            className={smallButton}
            onClick={() => {
              setCases((prev) => [
                ...prev,
                keyed<DrainCase>({ title: "", description: "", caseDate: "", imageUrl: "", imageAlt: "", isActive: true }),
              ]);
              touch();
            }}
          >
            사례 추가
          </button>
        </FormSection>

        <FormSection title="3. 자주 묻는 질문" description="손님이 실제로 묻는 질문과 짧은 답을 적어 주세요.">
          {faqs.map((item, i) => (
            <div key={item.key} className="space-y-3 border-b border-slate-200 pb-6">
              <FormField label={`질문 ${i + 1}${item.isActive ? "" : " (숨김)"}`}>
                <Input value={item.question} maxLength={300} onChange={(e) => setFaq(item.key, { question: e.target.value })} />
              </FormField>
              <FormField label="답">
                <Textarea rows={3} maxLength={3000} value={item.answer} onChange={(e) => setFaq(item.key, { answer: e.target.value })} />
              </FormField>
              <button
                type="button"
                className="text-sm text-slate-700 underline"
                onClick={() => {
                  if (item.id) return setFaq(item.key, { isActive: !item.isActive });
                  setFaqs((prev) => prev.filter((f) => f.key !== item.key));
                  touch();
                }}
              >
                {!item.id ? "이 질문 빼기" : item.isActive ? "이 질문 숨기기" : "다시 보이기"}
              </button>
            </div>
          ))}
          <button
            type="button"
            className={smallButton}
            onClick={() => {
              setFaqs((prev) => [...prev, keyed<DrainFaq>({ question: "", answer: "", isActive: true })]);
              touch();
            }}
          >
            질문 추가
          </button>
        </FormSection>

        <FormSection title="4. 대표 사진 (선택)">
          {id ? (
            <>
              <ImageUploadField
                label="페이지 위쪽 사진"
                hint="올리면 바로 저장됩니다"
                currentUrl={form.mainImageUrl}
                altText={form.mainImageAlt || "사진 없음"}
                uploadAction={uploadMainImageAction.bind(null, id)}
                removeAction={removeMainImageAction.bind(null, id)}
                onChange={(url) => {
                  setForm((prev) => ({ ...prev, mainImageUrl: url ?? "", mainImageAlt: "" }));
                  touch();
                }}
              />
              {form.mainImageUrl && (
                <FormField label="사진 설명" required hint="사진에 실제로 보이는 내용을 짧게 적어 주세요.">
                  <Input value={form.mainImageAlt} maxLength={200} onChange={(e) => set("mainImageAlt", e.target.value)} />
                </FormField>
              )}
            </>
          ) : (
            <p className="text-sm text-slate-600">사진은 한 번 저장한 뒤에 올릴 수 있습니다.</p>
          )}
        </FormSection>

        <FormSection title="5. 검색에 보이는 글" description="기본값이 자동으로 채워집니다. 필요할 때만 고치세요.">
          <FormField label="검색 제목(브라우저 탭에 보이는 글)" hint={`${textLength(seo.title)}자`}>
            <Input value={seo.title} maxLength={100} onChange={(e) => set("seoTitle", e.target.value)} />
          </FormField>
          {form.seoTitle !== null && (
            <button type="button" className="text-sm text-slate-700 underline" onClick={() => set("seoTitle", null)}>
              제목을 자동으로 되돌리기
            </button>
          )}
          <FormField
            label="검색 설명(검색 결과 아래 짧은 설명)"
            hint={`${textLength(seo.description.trim())}자, ${lengthStatus} (${DESCRIPTION_MIN}~${DESCRIPTION_MAX}자가 알맞습니다)`}
          >
            <Textarea rows={3} maxLength={300} value={seo.description} onChange={(e) => set("seoDescription", e.target.value)} />
          </FormField>
          {form.seoDescription !== null && (
            <button type="button" className="text-sm text-slate-700 underline" onClick={() => set("seoDescription", null)}>
              설명을 자동으로 되돌리기
            </button>
          )}
          <div className="rounded border border-slate-300 bg-white p-4">
            <p className="mb-2 text-xs text-slate-600">검색 결과에 이렇게 보일 수 있습니다. 실제 모양은 검색 사이트가 정합니다.</p>
            <p className="text-xs text-slate-600">
              {siteUrl}/{form.slug}
            </p>
            <p className="mt-1 text-lg text-blue-800">{seo.title}</p>
            <p className="mt-1 text-sm text-slate-700">{seo.description}</p>
          </div>
        </FormSection>
      </div>

      <aside className="h-fit space-y-5 rounded-lg border border-slate-300 bg-white p-5 xl:sticky xl:top-0">
        <p className="text-sm text-slate-700">
          지금 상태: <PageStatusBadge status={status} />
          {dirty && <span className="ml-2 text-slate-600">저장하지 않은 내용이 있습니다.</span>}
        </p>

        <div>
          <h2 className="text-base font-semibold text-slate-900">공개 전 체크</h2>
          <ul className="mt-3 space-y-3 text-sm">
            {checks.map((check) => (
              <li key={check.key}>
                <p className="text-slate-900">
                  <span className={check.ok ? "font-semibold text-slate-600" : "font-semibold text-red-700"}>
                    {check.ok ? "통과" : "빠짐"}
                  </span>{" "}
                  {check.label}
                </p>
                {!check.ok && <p className="mt-0.5 text-slate-600">{check.help}</p>}
              </li>
            ))}
          </ul>
          <Link href="/admin/settings" className="mt-3 inline-block text-sm text-blue-800 underline underline-offset-4">
            업체 정보 고치기
          </Link>
        </div>

        <div className="space-y-2">
          <button
            type="button"
            disabled={pending}
            onClick={() => save(false)}
            className="block w-full rounded border border-slate-500 px-4 py-2.5 font-semibold text-slate-900 disabled:text-slate-400"
          >
            {pending ? "처리 중..." : "저장"}
          </button>
          {status === "private" ? (
            <>
              <button
                type="button"
                disabled={pending || !ready}
                onClick={() => save(true)}
                className="block w-full rounded bg-blue-800 px-4 py-2.5 font-semibold text-white disabled:cursor-not-allowed disabled:bg-slate-400"
              >
                저장하고 공개
              </button>
              {!ready && <p className="text-sm text-slate-600">위 체크가 모두 통과하면 공개할 수 있습니다.</p>}
            </>
          ) : (
            id && (
              <UnpublishButton
                id={id}
                onDone={() => {
                  setStatus("private");
                  setSiteCheck(null);
                  setResult({ ok: true, message: "비공개로 바꿨습니다." });
                }}
              />
            )
          )}
        </div>

        {result && (
          <p role={result.ok ? "status" : "alert"} className={result.ok ? "text-sm text-slate-900" : "text-sm text-red-700"}>
            {result.message}
          </p>
        )}

        {id && (
          <div className="space-y-2 border-t border-slate-200 pt-4 text-sm">
            <a href={`/preview/${id}`} target="_blank" className="block text-blue-800 underline underline-offset-4">
              저장한 내용 미리보기
            </a>
            {status === "public" && (
              <>
                <a href={`/${form.slug}`} target="_blank" className="block text-blue-800 underline underline-offset-4">
                  공개 페이지 열기
                </a>
                <button type="button" disabled={pending} onClick={checkNow} className={smallButton}>
                  지금 확인하기
                </button>
              </>
            )}
            {siteCheck &&
              (siteCheck.error ? (
                <p role="alert" className="text-red-700">
                  {siteCheck.error}
                </p>
              ) : (
                <ul role="status" className="text-slate-800">
                  <li>손님에게 페이지가 {siteCheck.pageVisible ? "보입니다." : "보이지 않습니다."}</li>
                  <li>검색용 주소 목록(sitemap)에 {siteCheck.inSitemap ? "들어 있습니다." : "없습니다."}</li>
                </ul>
              ))}
          </div>
        )}
      </aside>
    </div>
  );
}
