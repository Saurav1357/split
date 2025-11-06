'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent } from '@/components/ui/card';
import {
  getGroupExpenses,
  generateGroupStatementCSV,
} from '@/app/actions';
import { useToast } from '@/hooks/use-toast';

interface StatementExpense {
  id: string;
  amount: number;
  description: string;
  created_by: string;
  split_with: {
    id: string;
    name: string;
    splitAmount: number;
    percentage?: number;
  }[];
  created_at: string;
}

export default function GroupStatementPage() {
  const params = useParams<{ id: string }>();
  const groupId = params?.id;
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [expenses, setExpenses] = useState<StatementExpense[]>([]);
  const [loading, setLoading] = useState(true);
  const [csvLoading, setCsvLoading] = useState(false);
  const { toast } = useToast();

  const fetchExpenses = async (filters?: { from?: string; to?: string }) => {
    if (!groupId) return;
    try {
      setLoading(true);
      const data = await getGroupExpenses(groupId, filters);
      setExpenses(data as StatementExpense[]);
    } catch (error) {
      console.error('Error loading statement:', error);
      toast({
        title: 'Unable to load statement',
        description: 'Please try again in a moment.',
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchExpenses();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [groupId]);

  const handleApplyFilters = () => {
    fetchExpenses({ from: fromDate || undefined, to: toDate || undefined });
  };

  const handleResetFilters = () => {
    setFromDate('');
    setToDate('');
    fetchExpenses();
  };

  const handleDownloadCsv = async () => {
    if (!groupId) return;
    try {
      setCsvLoading(true);
      const csv = await generateGroupStatementCSV(groupId, {
        from: fromDate || undefined,
        to: toDate || undefined,
      });
      const blob = new Blob(["\uFEFF" + csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `group-${groupId}-statement.csv`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      toast({
        title: 'Statement exported',
        description: 'CSV downloaded successfully.',
      });
    } catch (error) {
      console.error('CSV export error:', error);
      toast({
        title: 'Export failed',
        description: 'Could not generate the CSV statement.',
        variant: 'destructive',
      });
    } finally {
      setCsvLoading(false);
    }
  };

  const formatCurrency = (value: number | string) => {
    const num = typeof value === 'string' ? parseFloat(value) : value;
    const safe = Number.isFinite(num) ? (num as number) : 0;
    return `₹${safe.toFixed(2)}`;
  };

  return (
    <div className="min-h-screen bg-gray-50 py-12">
      <div className="container mx-auto px-4 sm:px-6 lg:px-8 max-w-5xl">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-10">
          <div>
            <h1 className="text-3xl font-bold text-gray-900">Group statement</h1>
            <p className="text-gray-600">
              Review every expense, filter by date, and export for your records.
            </p>
          </div>
          <div className="flex gap-2">
            <Button asChild variant="outline">
              <Link href="/groups">Back to groups</Link>
            </Button>
            {groupId ? (
              <Button asChild>
                <Link href={`/group/${groupId}`}>Back to group</Link>
              </Button>
            ) : null}
          </div>
        </div>

        <Card className="mb-8">
          <CardContent className="pt-6">
            <div className="grid gap-4 md:grid-cols-4">
              <div className="md:col-span-1">
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  From
                </label>
                <Input
                  type="date"
                  value={fromDate}
                  max={toDate || undefined}
                  onChange={(e) => setFromDate(e.target.value)}
                />
              </div>
              <div className="md:col-span-1">
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  To
                </label>
                <Input
                  type="date"
                  value={toDate}
                  min={fromDate || undefined}
                  onChange={(e) => setToDate(e.target.value)}
                />
              </div>
              <div className="flex items-end gap-2 md:col-span-2">
                <Button type="button" onClick={handleApplyFilters}>
                  Apply filters
                </Button>
                <Button type="button" variant="ghost" onClick={handleResetFilters}>
                  Reset
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={handleDownloadCsv}
                  disabled={csvLoading}
                >
                  {csvLoading ? 'Exporting…' : 'Download CSV'}
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            {loading ? (
              <p className="text-gray-500 text-sm">Loading statement…</p>
            ) : expenses.length === 0 ? (
              <p className="text-gray-500 text-sm">
                No expenses found for the selected date range.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="min-w-full text-left text-sm">
                  <thead>
                    <tr className="text-gray-500 uppercase tracking-wide text-xs">
                      <th className="px-4 py-3">Date</th>
                      <th className="px-4 py-3">Description</th>
                      <th className="px-4 py-3">Amount</th>
                      <th className="px-4 py-3">Split details</th>
                    </tr>
                  </thead>
                  <tbody>
                    {expenses.map((expense) => (
                      <tr key={expense.id} className="border-t border-gray-100">
                        <td className="px-4 py-3 text-gray-600">
                          {new Date(expense.created_at).toLocaleDateString()}
                        </td>
                        <td className="px-4 py-3 text-gray-800 font-medium">
                          {expense.description}
                        </td>
                        <td className="px-4 py-3 text-gray-800">
                          {formatCurrency(expense.amount)}
                        </td>
                        <td className="px-4 py-3 text-gray-600">
                          <div className="space-y-1">
                            {expense.split_with.map((member) => {
                              const percentage = member.percentage ??
                                (expense.amount > 0
                                  ? Math.round((member.splitAmount / expense.amount) * 10000) /
                                    100
                                  : 0);
                              return (
                                <div key={member.id} className="flex justify-between">
                                  <span>{member.name}</span>
                                  <span>
                                    {formatCurrency(member.splitAmount)} ({percentage.toFixed(2)}%)
                                  </span>
                                </div>
                              );
                            })}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

