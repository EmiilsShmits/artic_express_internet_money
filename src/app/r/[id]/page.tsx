/** Route "/r/<id>": one address for the research, teaser and results screens. */
import ReportView from "./ReportView";

export default async function ReportPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { id } = await params;
  const query = await searchParams;
  // The stub checkout returns with ?paid=1; CREEM returns with its own ?checkout_id=...
  const returnedFromPayment = query.paid === "1" || typeof query.checkout_id === "string";
  return <ReportView id={id} returnedFromPayment={returnedFromPayment} />;
}
