"use client";

import { useMemo, useState } from "react";
import { DashboardHome } from "../components/DashboardHome";
import { buildDashboardMetrics } from "../domain/analytics";
import { samplePayments } from "../data/seedGenerator";

export default function PayrPage() {
  const [mode, setMode] = useState<"live" | "test">("test");
  const metrics = useMemo(
    () =>
      buildDashboardMetrics(
        samplePayments.filter((payment) => payment.mode === mode),
        { from: "2026-01-01T00:00:00.000Z", to: "2026-07-01T00:00:00.000Z", granularity: "week" }
      ),
    [mode]
  );

  return <DashboardHome metrics={metrics} mode={mode} onModeChange={setMode} />;
}

