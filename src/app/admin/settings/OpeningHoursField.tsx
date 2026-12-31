"use client";

import { Input } from "@/components/admin/FormControls";
import {
  DAY_CODES,
  DAY_LABELS,
  blankOpeningHours,
  checkOpeningHours,
  formatOpeningHours,
  type DayCode,
  type DayHours,
  type OpeningHours,
} from "@/lib/drain/hours";

const WEEKDAYS: DayCode[] = ["Tu", "We", "Th", "Fr"];

/**
 * 영업시간 입력. "요일별로 입력"을 켜면 요일마다 시작·끝 시간과 휴무를 고른다.
 * 끄면 예전처럼 자유 글 한 줄을 쓴다(요일별 입력이 비어 있을 때만 화면에 나옴).
 */
export function OpeningHoursField({
  hours,
  freeText,
  onHoursChange,
  onFreeTextChange,
}: {
  hours: OpeningHours | null;
  freeText: string;
  onHoursChange: (value: OpeningHours | null) => void;
  onFreeTextChange: (value: string) => void;
}) {
  const setDay = (code: DayCode, patch: Partial<DayHours>) => {
    if (!hours) return;
    onHoursChange({ ...hours, days: { ...hours.days, [code]: { ...hours.days[code], ...patch } } });
  };

  const copyMonday = () => {
    if (!hours) return;
    const days = { ...hours.days };
    for (const code of WEEKDAYS) days[code] = { ...hours.days.Mo };
    onHoursChange({ ...hours, days });
  };

  const checked = hours ? checkOpeningHours(hours) : null;

  return (
    <fieldset className="space-y-3">
      <legend className="mb-1.5 flex items-center gap-1 text-sm font-medium text-slate-700">
        영업시간 <span className="text-rose-500">*</span>
      </legend>

      <label className="flex items-center gap-2 text-sm text-slate-800">
        <input
          type="checkbox"
          checked={hours !== null}
          onChange={(e) => onHoursChange(e.target.checked ? blankOpeningHours() : null)}
        />
        요일별로 입력하기 (추천: 검색엔진이 영업시간을 읽을 수 있습니다)
      </label>

      {hours ? (
        <div className="space-y-3 rounded-lg border border-slate-200 p-4">
          <div className="space-y-2">
            {DAY_CODES.map((code) => {
              const day = hours.days[code];
              const label = `${DAY_LABELS[code]}요일`;
              return (
                <div key={code} className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <span className="w-12 text-sm font-medium text-slate-800">{label}</span>
                  <label className="flex items-center gap-1 text-sm text-slate-700">
                    <input
                      type="checkbox"
                      checked={day.closed}
                      onChange={(e) => setDay(code, { closed: e.target.checked })}
                    />
                    휴무
                  </label>
                  <Input
                    type="time"
                    aria-label={`${label} 시작 시간`}
                    className="w-32"
                    value={day.open}
                    disabled={day.closed}
                    onChange={(e) => setDay(code, { open: e.target.value })}
                  />
                  <span className="text-sm text-slate-500">~</span>
                  <Input
                    type="time"
                    aria-label={`${label} 끝 시간`}
                    className="w-32"
                    value={day.close}
                    disabled={day.closed}
                    onChange={(e) => setDay(code, { close: e.target.value })}
                  />
                </div>
              );
            })}
          </div>

          <button type="button" onClick={copyMonday} className="text-sm text-blue-800 underline underline-offset-4">
            월요일 시간을 화~금에 똑같이 넣기
          </button>

          <label className="flex items-center gap-2 text-sm text-slate-800">
            <input
              type="checkbox"
              checked={hours.holidaysClosed}
              onChange={(e) => onHoursChange({ ...hours, holidaysClosed: e.target.checked })}
            />
            공휴일 휴무
          </label>

          <p className="text-sm" role="status">
            {checked?.value ? (
              <>
                <span className="text-slate-600">화면에 이렇게 나옵니다: </span>
                <span className="font-medium text-slate-900">{formatOpeningHours(checked.value)}</span>
              </>
            ) : (
              <span className="text-amber-700">{checked?.error}</span>
            )}
          </p>
          {freeText && (
            <p className="text-xs text-slate-500">
              예전에 적은 자유 글은 지우지 않고 남겨 둡니다. 요일별 입력이 있으면 화면에는 나오지 않습니다.
            </p>
          )}
        </div>
      ) : (
        <div>
          <Input
            aria-label="영업시간 자유 글"
            value={freeText}
            maxLength={100}
            onChange={(e) => onFreeTextChange(e.target.value)}
          />
          <span className="mt-1.5 block text-xs text-slate-400">
            적은 글이 화면에 그대로 나옵니다. 검색엔진용 영업시간 정보는 만들어지지 않습니다.
          </span>
        </div>
      )}
    </fieldset>
  );
}
