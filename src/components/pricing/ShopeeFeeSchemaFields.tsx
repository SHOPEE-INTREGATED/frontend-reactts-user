import { formatRupiah } from '@/lib/format';
import { computeDraftTotals, type FeeSchemaDraft } from '@/lib/shopeeFeeSchema';

export function ShopeeFeeSchemaFields({
  draft,
  onChange,
  idPrefix = 'fee',
}: {
  draft: FeeSchemaDraft;
  onChange: (next: FeeSchemaDraft) => void;
  idPrefix?: string;
}) {
  const totals = computeDraftTotals(draft);

  const updateProgramRate = (key: string, rate: string) => {
    const numeric = Math.max(0, Number(rate || 0));
    onChange({
      ...draft,
      programFees: draft.programFees.map((item) =>
        item.key === key ? { ...item, enabled: numeric > 0, rate } : item,
      ),
    });
  };

  return (
    <div className="space-y-5">
      <section className="space-y-3" aria-labelledby={`${idPrefix}-sec-a`}>
        <h3 id={`${idPrefix}-sec-a`} className="text-xs font-semibold uppercase tracking-wide text-ink-muted">
          A. Biaya Dasar Penjual
        </h3>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor={`${idPrefix}-admin`} className="mb-1 block text-xs font-medium text-ink">
              1. Biaya Administrasi (%)
            </label>
            <input
              id={`${idPrefix}-admin`}
              type="text"
              inputMode="decimal"
              required
              value={draft.commissionRate}
              onChange={(e) => onChange({ ...draft, commissionRate: e.target.value })}
              className="min-h-10 w-full rounded-lg border border-line-input bg-input px-3 text-sm text-ink"
            />
          </div>
          <div>
            <label htmlFor={`${idPrefix}-process`} className="mb-1 block text-xs font-medium text-ink">
              2. Biaya Proses Pesanan (Rp)
            </label>
            <input
              id={`${idPrefix}-process`}
              type="text"
              inputMode="numeric"
              required
              value={draft.fixedFeePerOrder}
              onChange={(e) => onChange({ ...draft, fixedFeePerOrder: e.target.value })}
              className="min-h-10 w-full rounded-lg border border-line-input bg-input px-3 text-sm text-ink"
            />
          </div>
        </div>
      </section>

      <section className="space-y-2.5" aria-labelledby={`${idPrefix}-sec-b`}>
        <h3 id={`${idPrefix}-sec-b`} className="text-xs font-semibold uppercase tracking-wide text-ink-muted">
          B. Biaya Program &amp; Layanan Opsional
        </h3>
        <div className="space-y-2">
          {draft.programFees.map((item, idx) => {
            const inputId = `${idPrefix}-${item.key}`;
            return (
              <div
                key={item.key}
                className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-line bg-subtle px-3 py-2"
              >
                <label htmlFor={inputId} className="flex-1 text-sm text-ink">
                  {idx + 1}. {item.label}
                </label>
                <div className="flex items-center gap-1.5">
                  <input
                    id={inputId}
                    type="text"
                    inputMode="decimal"
                    value={item.rate}
                    onChange={(e) => updateProgramRate(item.key, e.target.value)}
                    className="min-h-9 w-24 rounded-md border border-line-input bg-input px-2.5 text-right text-sm text-ink"
                  />
                  <span className="text-xs font-medium text-ink-muted">%</span>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <div className="rounded-lg border border-emerald-500/30 bg-accent-soft px-3.5 py-2.5 text-xs text-accent-ink">
        <div className="flex flex-wrap items-center justify-between gap-2 font-semibold">
          <span>Total Skema Potongan Shopee Aktif</span>
          <span>
            {totals.percentTotal}% + {formatRupiah(totals.fixedTotal)} / order
          </span>
        </div>
      </div>
    </div>
  );
}
