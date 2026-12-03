"use client";
/**
 * SCREEN 1: Start. Owner: UX.
 * Props are the whole interface: call onStart with what the owner typed.
 * Change anything inside; keep the props.
 */
import { useState } from "react";
import type { ResearchInput } from "@/lib/contract";
import { PlaceholderFrame } from "./Placeholder";

export type StartScreenProps = {
  onStart: (input: ResearchInput) => void;
  /** true while the request is being sent. */
  busy: boolean;
  /** Message to show if starting failed. */
  error?: string;
};

export default function StartScreen({ onStart, busy, error }: StartScreenProps) {
  const [url, setUrl] = useState("");
  const [instagram, setInstagram] = useState("");

  return (
    <PlaceholderFrame file="StartScreen.tsx" title="Start">
      <form
        className="flex flex-col gap-3"
        onSubmit={(event) => {
          event.preventDefault();
          onStart({ url, ...(instagram ? { instagram } : {}) });
        }}
      >
        <label className="flex flex-col gap-1 text-sm">
          Website
          <input
            className="rounded border px-3 py-2"
            name="url"
            placeholder="yourbusiness.com"
            value={url}
            onChange={(event) => setUrl(event.target.value)}
            required
          />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          Instagram (optional)
          <input
            className="rounded border px-3 py-2"
            name="instagram"
            placeholder="@yourbusiness"
            value={instagram}
            onChange={(event) => setInstagram(event.target.value)}
          />
        </label>
        <button
          className="rounded bg-black px-4 py-2 text-white disabled:opacity-50"
          type="submit"
          disabled={busy}
        >
          {busy ? "Starting…" : "Start"}
        </button>
        {error ? <p className="text-sm text-red-700">{error}</p> : null}
      </form>
    </PlaceholderFrame>
  );
}
