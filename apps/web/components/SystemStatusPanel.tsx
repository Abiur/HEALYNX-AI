"use client";
import { useCallback, useEffect, useState } from "react";
import { api } from "@/lib/api";

const ORIGIN = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000/api/v1").replace(/\/api\/v1\/?$/, "");
type Check = { ok: boolean | null; detail: string };

async function probe(path: string): Promise<Check> {
  try {
    const res = await fetch(ORIGIN + path, { cache: "no-store", signal: AbortSignal.timeout(8000) });
    return { ok: res.ok, detail: res.ok ? "responding" : `HTTP ${res.status}` };
  } catch {
    return { ok: false, detail: "unreachable" };
  }
}

export function SystemStatusPanel() {
  const [checks, setChecks] = useState<Record<string, Check> | null>(null);

  const load = useCallback(async () => {
    setChecks(null);
    const unknown: Check = { ok: null, detail: "unknown (status check failed)" };
    const [health, ready, sys] = await Promise.all([
      probe("/health"),
      probe("/health/ready"),
      api("/admin/system-status").catch(() => null),
    ]);
    setChecks({
      "API /health": health,
      "Database /health/ready": ready,
      "Tesseract OCR": sys?.tesseract ?? unknown,
      "AI provider": sys?.ai_provider ?? unknown,
      "ML artifact": sys?.ml_artifact ?? unknown,
    });
  }, []);

  useEffect(() => { load(); }, [load]);

  return (
    <div className="rounded-2xl border border-line bg-s1 p-4 text-xs space-y-2" aria-live="polite">
      <div className="flex items-center justify-between">
        <span className="font-bold text-ink">Live System Status</span>
        <button type="button" onClick={load} className="font-semibold text-ptext hover:underline">Re-check</button>
      </div>
      {!checks && <p className="text-muted">Checking…</p>}
      <ul className="grid gap-1 sm:grid-cols-2 lg:grid-cols-5">
        {checks && Object.entries(checks).map(([name, c]) => (
          <li key={name}>
            <span className={c.ok ? "text-ptext" : "text-warn"}>{c.ok === null ? "?" : c.ok ? "✓" : "✕"}</span>{" "}
            <span className="font-semibold text-ink">{name}</span>
            <span className="block text-muted">{c.detail}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
