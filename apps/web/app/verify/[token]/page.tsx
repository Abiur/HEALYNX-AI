"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { api } from "@/lib/api";

export default function VerifyPrescription() {
  const { token } = useParams<{ token: string }>();
  const [rx, setRx] = useState<any>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api(`/prescriptions/verify/${token}`).then(setRx).catch((e) => setError(e.message));
  }, [token]);

  if (error) return <p className="max-w-md mx-auto p-6 text-sm">{error}</p>;
  if (!rx) return <p className="max-w-md mx-auto p-6 text-sm text-muted">Checking…</p>;

  return (
    <div className="max-w-md mx-auto p-6 space-y-3 text-sm">
      <h1 className="font-heading font-black text-lg">Prescription record</h1>
      <p className={rx.status === "issued" ? "font-bold text-emerald-400" : "font-bold text-red-400"}>
        Status: {rx.status.toUpperCase()} (version {rx.version})
      </p>
      <p>{rx.doctor_name} · {rx.doctor_bmdc ? `BMDC ${rx.doctor_bmdc}` : "BMDC not verified"}</p>
      <p>Issued: {rx.issued_at ? new Date(rx.issued_at).toLocaleDateString() : "not recorded"}</p>
      <ul className="list-disc pl-5">
        {rx.medications.map((m: any, i: number) => (
          <li key={i}>{[m.name, m.dosage, m.frequency, m.duration].filter(Boolean).join(", ")}</li>
        ))}
      </ul>
      <p className="text-muted text-xs">Compare this with the paper copy. This is not a digital signature.</p>
    </div>
  );
}
