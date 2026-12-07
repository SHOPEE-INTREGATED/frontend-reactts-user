import { useId } from 'react';
import { resolvePresetDates, type PeriodFilterState, type PeriodPreset } from '@/lib/period';

export function PeriodRangeFilter({
  value,
  onChange,
  label = 'Periode',
}: {
  value: PeriodFilterState;
  onChange: (next: PeriodFilterState) => void;
  label?: string;
}) {
  const selectId = useId();
  const fromId = useId();
  const toId = useId();

  const handlePresetChange = (preset: PeriodPreset) => {
    if (preset === 'custom') {
      onChange({ ...value, preset: 'custom' });
      return;
    }

    const { from, to } = resolvePresetDates(preset);
    onChange({
      preset,
      from,
      to,
    });
  };

  const handleFromChange = (newFrom: string) => {
    if (!newFrom) return;
    onChange({
      preset: 'custom',
      from: newFrom,
      to: value.to && newFrom > value.to ? newFrom : value.to,
    });
  };

  const handleToChange = (newTo: string) => {
    if (!newTo) return;
    onChange({
      preset: 'custom',
      from: value.from && newTo < value.from ? newTo : value.from,
      to: newTo,
    });
  };

  return (
    <div className="flex flex-wrap items-end gap-2.5">
      <div>
        <label htmlFor={selectId} className="mb-1 block text-xs font-medium text-ink-muted">
          {label}
        </label>
        <select
          id={selectId}
          value={value.preset}
          onChange={(e) => handlePresetChange(e.target.value as PeriodPreset)}
          className="min-h-10 rounded-lg border border-line-input bg-input px-3 text-sm text-ink"
        >
          <option value="today">Hari Ini</option>
          <option value="yesterday">Kemarin</option>
          <option value="7">7 Hari Terakhir</option>
          <option value="30">30 Hari Terakhir</option>
          <option value="90">90 Hari Terakhir</option>
          <option value="custom">Custom Tanggal</option>
        </select>
      </div>

      {value.preset === 'custom' && (
        <>
          <div>
            <label htmlFor={fromId} className="mb-1 block text-xs font-medium text-ink-muted">
              Dari Tanggal
            </label>
            <input
              id={fromId}
              type="date"
              value={value.from}
              max={value.to || undefined}
              onChange={(e) => handleFromChange(e.target.value)}
              className="min-h-10 rounded-lg border border-line-input bg-input px-3 text-sm text-ink"
            />
          </div>
          <div>
            <label htmlFor={toId} className="mb-1 block text-xs font-medium text-ink-muted">
              Sampai Tanggal
            </label>
            <input
              id={toId}
              type="date"
              value={value.to}
              min={value.from || undefined}
              onChange={(e) => handleToChange(e.target.value)}
              className="min-h-10 rounded-lg border border-line-input bg-input px-3 text-sm text-ink"
            />
          </div>
        </>
      )}
    </div>
  );
}
