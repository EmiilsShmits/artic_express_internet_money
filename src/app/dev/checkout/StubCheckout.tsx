"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";

export default function StubCheckout({ reportId }: { reportId: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();

  const pay = async () => {
    setBusy(true);
    const response = await fetch("/api/dev/pay", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reportId }),
    });
    if (response.ok) {
      router.push(`/r/${reportId}?paid=1`);
    } else {
      setError("Stub payment is off (a CREEM key is set) or the report was not found.");
      setBusy(false);
    }
  };

  return (
    <main className="mx-auto w-full max-w-md p-6">
      <p className="mb-4 rounded border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-900">
        TEST PAYMENT (stub). No money moves. Shown because no CREEM key is set.
      </p>
      <h1 className="mb-4 text-2xl font-semibold">Checkout</h1>
      <div className="flex gap-3">
        <button className="rounded bg-black px-4 py-2 text-white disabled:opacity-50" onClick={pay} disabled={busy}>
          Pay (test)
        </button>
        <a className="rounded border px-4 py-2" href={`/r/${reportId}`}>
          Cancel
        </a>
      </div>
      {error ? <p className="mt-3 text-sm text-red-700">{error}</p> : null}
    </main>
  );
}
