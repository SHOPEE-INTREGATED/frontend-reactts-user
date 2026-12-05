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

  const toggleProgram = (key: string, checked: boolean) => {
    onChange({
      ...draft,
      programFees: draft.programFees.map((item) =>
        item.key === key
          ? { ...item, enabled: checked, rate: checked ? item.rate : '0' }
          : item,
      ),
    });
  };

  const updateProgramRate = (key: string, rate: string) => {
    onChange({
      ...draft,
      programFees: draft.programFees.map((item) =>
        item.key === key ? { ...item, enabled: true, rate } : item,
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
          {draft.programFees.map((item, idx) => (
            <div
              key={item.key}
              className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-line bg-subtle px-3 py-2"
            >
              <label className="flex flex-1 cursor-pointer items-center gap-2.5 text-sm text-ink">
                <input
                  type="checkbox"
                  checked={item.enabled}
                  onChange={(e) => toggleProgram(item.key, e.target.checked)}
                  className="h-4 w-4 rounded border-line-input accent-emerald-600"
                />
                <span>
                  {idx + 1}. {item.label}
                </span>
              </label>
              <div className="flex items-center gap-1.5">
                <input
                  type="text"
                  inputMode="decimal"
                  aria-label={`Persentase ${item.label}`}
                  disabled={!item.enabled}
                  value={item.rate}
                  onChange={(e) => updateProgramRate(item.key, e.target.value)}
                  className="min-h-9 w-20 rounded-md border border-line-input bg-input px-2.5 text-right text-sm text-ink disabled:bg-app disabled:text-ink-muted"
                />
                <span className="text-xs font-medium text-ink-muted">%</span>
              </div>
            </div>
          ))}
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
