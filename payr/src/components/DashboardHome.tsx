import type { DashboardMetrics } from "../domain/analytics";

interface DashboardHomeProps {
  metrics: DashboardMetrics;
  mode: "live" | "test";
  onModeChange: (mode: "live" | "test") => void;
}

export function DashboardHome({ metrics, mode, onModeChange }: DashboardHomeProps) {
  return (
    <main className="p-6">
      <header className="mb-6 flex items-center justify-between">
        <h1 className="text-xl font-semibold">Dashboard</h1>
        <div className="rounded border p-1">
          {(["test", "live"] as const).map((item) => (
            <button key={item} className={item === mode ? "rounded bg-black px-3 py-1 text-white" : "px-3 py-1"} onClick={() => onModeChange(item)}>
              {item}
            </button>
          ))}
        </div>
      </header>
      <section className="grid grid-cols-4 gap-4">
        <Metric label="Gross volume" value={formatMoney(metrics.grossVolume)} />
        <Metric label="Net volume" value={formatMoney(metrics.netVolume)} />
        <Metric label="Successful payments" value={String(metrics.successfulPayments)} />
        <Metric label="New customers" value={String(metrics.newCustomers)} />
      </section>
      <section className="mt-8 rounded border p-4">
        <h2 className="mb-4 text-sm font-semibold uppercase text-neutral-500">Volume</h2>
        <div className="flex h-56 items-end gap-2">
          {metrics.series.map((point) => (
            <div key={point.bucket} className="flex flex-1 flex-col items-center gap-2">
              <div className="w-full rounded-t bg-blue-600" style={{ height: `${Math.max(4, point.grossVolume / 500)}px` }} />
              <span className="text-[10px] text-neutral-500">{point.bucket.slice(5)}</span>
            </div>
          ))}
        </div>
      </section>
    </main>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded border p-4">
      <div className="text-xs uppercase text-neutral-500">{label}</div>
      <div className="mt-2 text-2xl font-semibold">{value}</div>
    </div>
  );
}

function formatMoney(cents: number): string {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(cents / 100);
}

