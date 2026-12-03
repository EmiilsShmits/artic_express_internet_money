/** Route "/dev/checkout": stand-in for the CREEM checkout page while no CREEM key is set. */
import StubCheckout from "./StubCheckout";

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { report } = await searchParams;
  return <StubCheckout reportId={typeof report === "string" ? report : ""} />;
}
