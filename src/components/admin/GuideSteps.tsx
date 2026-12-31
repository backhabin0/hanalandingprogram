export function GuideSteps() {
  return (
    <ol className="mb-6 space-y-1 rounded-lg border border-slate-300 bg-white px-5 py-4 text-sm text-slate-800">
      <li>1. 업체 정보를 먼저 채웁니다.</li>
      <li>2. 지역을 추가하고, 지역마다 실제 사례를 넣습니다.</li>
      <li>3. 저장하면 바로 손님 화면에 반영됩니다. 사례가 없는 동은 페이지가 생기지 않습니다.</li>
    </ol>
  );
}

export function SetupNotice() {
  return (
    <p role="alert" className="rounded-lg border border-slate-300 bg-white px-5 py-4 text-sm text-slate-800">
      저장 공간이 아직 없습니다. Supabase의 SQL Editor에서 setup_drain_landing.sql을 먼저 실행한 뒤 새로고침해 주세요.
    </p>
  );
}
