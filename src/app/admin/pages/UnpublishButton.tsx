"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { unpublishPageAction } from "./actions";

export function UnpublishButton({ id, onDone }: { id: string; onDone?: () => void }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleClick() {
    setPending(true);
    setError(null);
    try {
      const result = await unpublishPageAction(id);
      if (result.error) return setError(result.error);
      onDone?.();
      router.refresh();
    } catch {
      setError("바꾸지 못했습니다. 다시 눌러 주세요.");
    } finally {
      setPending(false);
    }
  }

  return (
    <span>
      <button
        type="button"
        onClick={handleClick}
        disabled={pending}
        className="rounded border border-slate-400 px-3 py-1.5 text-sm font-medium text-slate-800 hover:bg-slate-50 disabled:text-slate-400"
      >
        {pending ? "바꾸는 중..." : "비공개로 바꾸기"}
      </button>
      {error && (
        <span role="alert" className="ml-2 text-sm text-red-700">
          {error}
        </span>
      )}
    </span>
  );
}
