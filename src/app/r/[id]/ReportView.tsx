"use client";
/**
 * Picks the screen for a report from its state. Wiring only (owner: pipeline).
 * The look of each screen lives in src/screens/.
 */
import { useState } from "react";
import { requestHelp, unlock, useReport } from "@/lib/client";
import ResearchScreen from "@/screens/ResearchScreen";
import ResultsScreen from "@/screens/ResultsScreen";
import { FailedScreen, LoadingScreen, NotFoundScreen, PaymentPendingScreen } from "@/screens/StatusScreens";
import TeaserScreen from "@/screens/TeaserScreen";

export default function ReportView({
  id,
  returnedFromPayment,
}: {
  id: string;
  returnedFromPayment: boolean;
}) {
  const { report, screen, refresh } = useReport(id, returnedFromPayment);
  const [unlocking, setUnlocking] = useState(false);
  const [unlockError, setUnlockError] = useState<string>();

  if (screen === "not-found") return <NotFoundScreen />;
  if (screen === "loading" || !report) return <LoadingScreen />;
  if (screen === "research") return <ResearchScreen report={report} />;
  if (screen === "failed") return <FailedScreen report={report} />;
  if (screen === "checking-payment") return <PaymentPendingScreen />;
  if (screen === "results") {
    return (
      <ResultsScreen
        report={report}
        onHelp={async (findingId, answers) => {
          // A refusal travels up to the help panel through the rejected promise.
          await requestHelp(report.id, findingId, answers);
          refresh();
        }}
      />
    );
  }

  return (
    <TeaserScreen
      report={report}
      busy={unlocking}
      error={unlockError}
      onUnlock={async () => {
        setUnlocking(true);
        setUnlockError(undefined);
        try {
          await unlock(report.id);
        } catch (problem) {
          setUnlockError(problem instanceof Error ? problem.message : "Something went wrong.");
          setUnlocking(false);
        }
      }}
    />
  );
}
