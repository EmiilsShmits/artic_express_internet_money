"use client";
/** Route "/". Wiring only (owner: pipeline). The look lives in src/screens/StartScreen.tsx. */
import { useRouter } from "next/navigation";
import { useState } from "react";
import { startReport } from "@/lib/client";
import StartScreen from "@/screens/StartScreen";

export default function StartPage() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();

  return (
    <StartScreen
      busy={busy}
      error={error}
      onStart={async (input) => {
        setBusy(true);
        setError(undefined);
        try {
          router.push(`/r/${await startReport(input)}`);
        } catch (problem) {
          setError(problem instanceof Error ? problem.message : "Something went wrong.");
          setBusy(false);
        }
      }}
    />
  );
}
