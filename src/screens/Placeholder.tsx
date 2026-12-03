/** Helpers for the placeholder screens only. Delete this file once every screen is designed. */

export function PlaceholderFrame({
  file,
  title,
  children,
}: {
  file: string;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <main className="mx-auto w-full max-w-2xl p-6">
      <p className="mb-4 rounded border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-900">
        Placeholder screen. UX replaces <code>src/screens/{file}</code>
      </p>
      <h1 className="mb-4 text-2xl font-semibold">{title}</h1>
      {children}
    </main>
  );
}

export function RawData({ data }: { data: unknown }) {
  return (
    <details className="mt-6 text-xs">
      <summary className="cursor-pointer text-neutral-500">Data this screen receives</summary>
      <pre className="mt-2 overflow-x-auto rounded bg-neutral-100 p-3 text-neutral-800">
        {JSON.stringify(data, null, 2)}
      </pre>
    </details>
  );
}
