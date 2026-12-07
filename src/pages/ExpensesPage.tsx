import { useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Trash2 } from 'lucide-react';
import { AppLayout } from '@/components/layout/AppLayout';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card, CardContent, CardHeader } from '@/components/ui/Card';
import { InlineFetchingBadge, LoadingState } from '@/components/ui/LoadingSpinner';
import { QueryErrorBanner } from '@/components/ui/QueryErrorBanner';
import { api } from '@/lib/api';
import { formatDate, formatRupiah } from '@/lib/format';
import type { OperationalExpense } from '@/types/api';

const CATEGORY_LABELS: Record<OperationalExpense['category'], string> = {
  ads: 'Iklan Shopee',
  salary: 'Gaji & Insentif Admin',
  rent: 'Sewa & Listrik / Cold Storage',
  packaging_bulk: 'Pembelian Packing Grosir',
  other: 'Operasional Lainnya',
};

export function ExpensesPage() {
  const queryClient = useQueryClient();
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [category, setCategory] = useState<OperationalExpense['category']>('ads');
  const [amount, setAmount] = useState('');
  const [description, setDescription] = useState('');

  const { data, isLoading, isFetching, error, refetch } = useQuery({
    queryKey: ['expenses'],
    queryFn: async () =>
      (
        await api.get<{
          expenses: OperationalExpense[];
          totals_by_category: Record<string, number>;
          grand_total: number;
        }>('/api/expenses')
      ).data,
  });

  const addExpense = useMutation({
    mutationFn: async () =>
      (
        await api.post('/api/expenses', {
          expense_date: date,
          category,
          amount: Number(amount),
          description,
        })
      ).data,
    onSuccess: () => {
      setAmount('');
      setDescription('');
      void queryClient.invalidateQueries({ queryKey: ['expenses'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
  });

  const deleteExpense = useMutation({
    mutationFn: async (id: number) => (await api.delete(`/api/expenses/${id}`)).data,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['expenses'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
  });

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    addExpense.mutate();
  };

  return (
    <AppLayout
      title="Biaya Iklan & Operasional"
      subtitle="Catat pengeluaran di luar rincian order (iklan Shopee, gaji, packing grosir, listrik) untuk menghitung Laba Bersih"
    >
      {error && (
        <QueryErrorBanner
          message="Gagal memuat catatan biaya operasional. Pastikan backend Laravel (`localhost:8000`) dan sesi login aktif."
          onRetry={() => void refetch()}
        />
      )}
      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-4">
          <CardHeader title="Catat Pengeluaran Baru" />
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label htmlFor="exp-date" className="mb-1 block text-sm font-medium text-ink">
                  Tanggal
                </label>
                <input
                  id="exp-date"
                  type="date"
                  required
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="min-h-10 w-full rounded-lg border border-line-input bg-input px-3 text-sm text-ink"
                />
              </div>

              <div>
                <label htmlFor="exp-cat" className="mb-1 block text-sm font-medium text-ink">
                  Kategori
                </label>
                <select
                  id="exp-cat"
                  value={category}
                  onChange={(e) => setCategory(e.target.value as OperationalExpense['category'])}
                  className="min-h-10 w-full rounded-lg border border-line-input bg-input px-3 text-sm text-ink"
                >
                  {Object.entries(CATEGORY_LABELS).map(([k, label]) => (
                    <option key={k} value={k}>
                      {label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="exp-amount" className="mb-1 block text-sm font-medium text-ink">
                  Nominal (Rp)
                </label>
                <input
                  id="exp-amount"
                  type="text"
                  inputMode="numeric"
                  required
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder="Contoh: 250000"
                  className="min-h-10 w-full rounded-lg border border-line-input bg-input px-3 text-sm text-ink"
                />
              </div>

              <div>
                <label htmlFor="exp-desc" className="mb-1 block text-sm font-medium text-ink">
                  Keterangan
                </label>
                <input
                  id="exp-desc"
                  type="text"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Top-up saldo iklan Shopee"
                  className="min-h-10 w-full rounded-lg border border-line-input bg-input px-3 text-sm text-ink"
                />
              </div>

              <Button type="submit" loading={addExpense.isPending} className="w-full">
                {addExpense.isPending ? 'Menyimpan...' : 'Simpan Pengeluaran'}
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card className="lg:col-span-8">
          <CardHeader
            title="Riwayat Biaya Iklan & Operasional"
            subtitle={`Total tercatat: ${formatRupiah(data?.grand_total ?? 0)}`}
            action={isFetching && !isLoading ? <InlineFetchingBadge label="Memperbarui..." /> : undefined}
          />
          <div tabIndex={0} role="region" aria-labelledby="expenses-table-caption" className="table-scroll-region">
            {isLoading ? (
              <LoadingState label="Memuat catatan biaya operasional..." />
            ) : (
              <table className="w-full border-collapse text-left text-sm">
                <caption id="expenses-table-caption" className="visually-hidden">
                  Daftar catatan biaya operasional dan iklan toko
                </caption>
                <thead className="border-b border-line bg-subtle text-xs uppercase text-ink-muted">
                  <tr>
                    <th scope="col" className="px-4 py-3">Tanggal</th>
                    <th scope="col" className="px-4 py-3">Kategori</th>
                    <th scope="col" className="px-4 py-3">Keterangan</th>
                    <th scope="col" className="px-4 py-3 text-right">Nominal</th>
                    <th scope="col" className="px-4 py-3 text-right">Hapus</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {(data?.expenses ?? []).map((exp) => (
                    <tr key={exp.id} className="hover:bg-hover">
                      <td className="px-4 py-3 whitespace-nowrap">{formatDate(exp.expense_date)}</td>
                      <td className="px-4 py-3">
                        <Badge tone={exp.category === 'ads' ? 'info' : 'neutral'}>
                          {CATEGORY_LABELS[exp.category]}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-ink-muted">{exp.description || '-'}</td>
                      <td className="px-4 py-3 text-right font-semibold text-tone-danger-ink">
                        -{formatRupiah(exp.amount)}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          aria-label={`Hapus biaya ${exp.description || exp.id}`}
                          onClick={() => deleteExpense.mutate(exp.id)}
                          className="inline-flex min-h-8 min-w-8 items-center justify-center rounded-md text-ink-muted hover:bg-tone-danger-bg hover:text-tone-danger-ink"
                        >
                          <Trash2 className="h-4 w-4" aria-hidden="true" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </Card>
      </div>
    </AppLayout>
  );
}
