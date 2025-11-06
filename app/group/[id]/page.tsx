'use client';
import React, { useEffect, useState } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Trash2 } from 'lucide-react';
import { useParams } from 'next/navigation';
import { useOrganizationList, useUser } from '@clerk/nextjs';
import {
  getGroupData,
  deleteExpense,
  applyPayment,
  getAuditLogs,
  generateGroupStatementCSV,
} from '@/app/actions';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { useToast } from '@/hooks/use-toast';
import PaymentModal from '@/components/PaymentModal';
import PieChart from '@/components/PieChart';
import { Input } from '@/components/ui/input';

// Define interfaces for Balance and Expense
interface Balance {
  name: string;
  amount: number;
  owes: boolean;
}

interface Expense {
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

interface AuditLog {
  id: string;
  action: string;
  actor_id: string | null;
  actor_name: string | null;
  details: string | null;
  created_at: string;
}

// Add this utility function at the top of the file, outside the component
const formatAmount = (amount: number | string) => {
  const numAmount = typeof amount === 'string' ? parseFloat(amount) : amount;
  return numAmount.toFixed(2);
};

function GroupPage() {
  const { id } = useParams();
  const { userMemberships, isLoaded: orgLoaded } = useOrganizationList({
    userMemberships: {
      infinite: true,
    },
  });
  const { user, isLoaded: userLoaded } = useUser();
  const router = useRouter();

  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [balances, setBalances] = useState<Balance[]>([]);
  const [loading, setLoading] = useState(true);
  const { toast } = useToast();
  const [paymentModal, setPaymentModal] = useState<{
    isOpen: boolean;
    expense: Expense | null;
    owedAmount: number;
  }>({
    isOpen: false,
    expense: null,
    owedAmount: 0,
  });
  const [showAudit, setShowAudit] = useState(false);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [loadingLogs, setLoadingLogs] = useState(false);
  const [csvLoading, setCsvLoading] = useState(false);
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');

  useEffect(() => {
    async function fetchData() {
      if (id && user) {
        const { expenses, balances } = await getGroupData(
          id as string,
          user.fullName || 'You'
        );
        setExpenses(expenses);
        setBalances(balances);
        setLoading(false);
      }
    }
    if (userLoaded) {
      fetchData();
    }
  }, [id, user, userLoaded]);

  useEffect(() => {
    if (!showAudit || !id) return;

    let active = true;

    (async () => {
      try {
        setLoadingLogs(true);
        const logs = await getAuditLogs(id as string);
        if (active) {
          setAuditLogs(logs);
        }
      } finally {
        if (active) {
          setLoadingLogs(false);
        }
      }
    })();

    return () => {
      active = false;
    };
  }, [showAudit, id]);

  if (!orgLoaded || !userLoaded || loading) {
    return (
      <div className="flex justify-center items-center h-screen">
        <p className="text-xl text-gray-600">Loading...</p>
      </div>
    );
  }

  const selectedOrganization = userMemberships.data?.find(
    (membership) => membership.organization.id === id
  );

  if (!selectedOrganization) {
    return <div>Organization not found</div>;
  }

  // Update the isAdmin check to match the groups page
  const isAdmin = selectedOrganization?.role === 'org:admin';

  console.log('Selected Organization:', selectedOrganization);
  console.log('Is Admin:', isAdmin);

  const groupDescription =
    "View and manage the details of your group. You can see the group's name, balances, and expenses. As an admin, you can also delete expenses.";

  const getInitials = (name: string): string => {
    return name
      .split(' ')
      .map((word) => word[0])
      .join('')
      .toUpperCase()
      .slice(0, 2);
  };

  const getRandomColor = (): string => {
    const colors = [
      'bg-blue-500',
      'bg-green-500',
      'bg-yellow-500',
      'bg-red-500',
      'bg-purple-500',
    ];
    return colors[Math.floor(Math.random() * colors.length)];
  };

  const handleDeleteExpense = async (expenseId: string) => {
    if (!isAdmin) {
      toast({
        title: 'Error 🚨',
        description: 'Only admins can delete expenses. 🚫',
        variant: 'destructive',
      });
      return;
    }

    const confirmed = window.confirm(
      'Are you sure you want to delete this expense?'
    );
    if (confirmed) {
      const result = await deleteExpense(
        expenseId,
        user?.id,
        user?.fullName ||
          user?.primaryEmailAddress?.emailAddress ||
          'Unknown user'
      );
      if (result.success) {
        // Refresh the page data
        const { expenses: updatedExpenses, balances: updatedBalances } =
          await getGroupData(id as string, user?.fullName || 'You');
        setExpenses(updatedExpenses);
        setBalances(updatedBalances);
        router.refresh(); // Refresh the page to update any server-side rendered content
      } else {
        toast({ title: 'Failed to delete expense. Please try again.' });
      }
    }
  };

  const handleExportCsv = async () => {
    if (!id) return;
    try {
      setCsvLoading(true);
      const csv = await generateGroupStatementCSV(id as string, {
        from: fromDate || undefined,
        to: toDate || undefined,
      });
      const blob = new Blob(["\uFEFF" + csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `group-${id}-statement.csv`;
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

  const openPaymentModal = (expense: Expense, owedAmount: number) => {
    setPaymentModal({
      isOpen: true,
      expense,
      owedAmount,
    });
  };

  const handlePaymentSuccess = async (amount: number) => {
    if (!paymentModal.expense || !user) return;

    try {
      const result = await applyPayment(
        paymentModal.expense.id,
        user.id,
        user.fullName ||
          user.primaryEmailAddress?.emailAddress ||
          'Unknown user',
        amount
      );

      if (result.success) {
        toast({
          title: 'Payment Successful! 🎉',
          description: `You paid ₹${amount.toFixed(2)} for "${paymentModal.expense.description}"`,
        });

        // Refresh the data
        const { expenses: updatedExpenses, balances: updatedBalances } =
          await getGroupData(id as string, user?.fullName || 'You');
        setExpenses(updatedExpenses);
        setBalances(updatedBalances);
      } else {
        toast({
          title: 'Payment Error',
          description: 'Failed to process payment. Please try again.',
          variant: 'destructive',
        });
      }
    } catch (error) {
      console.error('Error processing payment:', error);
      toast({
        title: 'Payment Error',
        description: 'Something went wrong. Please try again.',
        variant: 'destructive',
      });
    }
  };

  return (
    <div className="p-6 max-w-4xl mx-auto">
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-3xl font-bold mb-4">
          {selectedOrganization.organization.name}
        </h1>

        <div className="flex items-center gap-3">
          <Button
            variant="outline"
            type="button"
            onClick={() => setShowAudit(true)}
          >
            View history
          </Button>
          <Link href="/groups">
            <Button className="bg-purple-600 text-white px-4 py-2 rounded-md">
              All Groups
            </Button>
          </Link>
        </div>
      </div>

      <p className="text-gray-600 mb-8">{groupDescription}</p>

      <div className="mb-10 rounded-2xl border border-gray-200 p-4 sm:p-6 bg-white shadow-sm">
        <h3 className="text-lg font-semibold text-gray-900 mb-4">
          Export statement
        </h3>
        <div className="flex flex-col sm:flex-row gap-4 sm:items-end">
          <div className="flex-1">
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
          <div className="flex-1">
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
          <Button
            type="button"
            onClick={handleExportCsv}
            disabled={csvLoading}
            className="sm:self-stretch sm:px-6"
          >
            {csvLoading ? 'Exporting…' : 'Download CSV'}
          </Button>
          <Link
            href={`/groups/${id}/statement${fromDate || toDate ? `?from=${fromDate}&to=${toDate}` : ''}`}
          >
            <Button type="button" variant="outline" className="sm:self-stretch sm:px-6">
              View statement
            </Button>
          </Link>
        </div>
      </div>

      <h2 className="text-2xl font-semibold mb-4">Balances</h2>
      {balances.length > 0 ? (
        <>
          <div className="mb-8">
            <PieChart
              data={balances.map((balance) => ({
                label: balance.name,
                value: balance.amount,
              }))}
              currencySymbol="₹"
            />
          </div>
          {balances.map((balance, index) => (
            <Card key={index} className="mb-8">
              <CardContent className="flex items-center p-6">
                <div
                  className={`h-10 w-10 ${getRandomColor()} rounded-full mr-4 flex items-center justify-center text-white font-semibold`}
                >
                  {getInitials(balance.name)}
                </div>
                <div>
                  <h3 className="font-semibold">{balance.name}</h3>
                  <p className="text-sm text-gray-600">
                    Owes you ₹{formatAmount(balance.amount)}
                  </p>
                </div>
              </CardContent>
            </Card>
          ))}
        </>
      ) : (
        <p className="text-gray-600 mb-8">
          🌟 No outstanding balances. Everyone&apos;s all squared up! 🎉
        </p>
      )}

      <h2 className="text-2xl font-semibold mb-4">Expenses</h2>
      {expenses.length > 0 ? (
        expenses.map((expense) => (
          <Card key={expense.id} className="mb-4">
            <CardContent className="flex items-center justify-between p-6">
              <div className="flex items-center">
                <div
                  className={`h-10 w-10 ${getRandomColor()} rounded-full mr-4 flex items-center justify-center text-white font-semibold`}
                >
                  {getInitials(expense.description)}
                </div>
                <div>
                  <h3 className="font-semibold">{expense.description}</h3>
                  <p className="text-sm text-gray-600">
                    Total: ₹{formatAmount(expense.amount)}
                  </p>
                  <p className="text-xs text-gray-500 mt-1">
                    {expense.split_with
                      .map((member) => {
                        const percentage =
                          member.percentage !== undefined
                            ? member.percentage
                            : expense.amount > 0
                            ? (member.splitAmount / expense.amount) * 100
                            : 0;
                        return `${member.name}: ₹${formatAmount(member.splitAmount)} (${percentage.toFixed(
                          2
                        )}%)`;
                      })
                      .join(' • ')}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-4">
                {/** Determine what current user owes on this expense */}
                {user && (
                  () => {
                    const member = expense.split_with.find((m) => m.id === user.id);
                    const owed = member ? member.splitAmount : 0;
                    if (owed > 0) {
                      return (
                        <Button
                          onClick={() => openPaymentModal(expense, owed)}
                          variant="outline"
                          size="sm"
                        >
                          Pay ₹{owed.toFixed(2)}
                        </Button>
                      );
                    }
                    return null;
                  }
                )()}
                {isAdmin && (
                  <Trash2
                    className="text-red-500 cursor-pointer"
                    size={20}
                    onClick={() => handleDeleteExpense(expense.id)}
                  />
                )}
              </div>
            </CardContent>
          </Card>
        ))
      ) : (
        <p className="text-gray-600 mb-8">
          💸 No expenses yet. Time to split some bills! 🧾
        </p>
      )}
      
      <PaymentModal
        isOpen={paymentModal.isOpen}
        onClose={() => setPaymentModal({ isOpen: false, expense: null, owedAmount: 0 })}
        expenseDescription={paymentModal.expense?.description || ''}
        owedAmount={paymentModal.owedAmount}
        onPaymentSuccess={handlePaymentSuccess}
      />

      <div
        className={`fixed inset-0 z-40 transition-opacity ${
          showAudit ? 'pointer-events-auto opacity-100' : 'pointer-events-none opacity-0'
        }`}
      >
        <div
          className="absolute inset-0 bg-black/40"
          onClick={() => setShowAudit(false)}
        />
      </div>
      <aside
        className={`fixed top-0 right-0 z-50 h-full w-full max-w-md transform bg-white shadow-xl transition-transform duration-300 ${
          showAudit ? 'translate-x-0' : 'translate-x-full'
        }`}
      >
        <div className="flex items-center justify-between border-b border-gray-200 px-6 py-4">
          <h3 className="text-lg font-semibold text-gray-900">Activity history</h3>
          <Button variant="ghost" size="sm" onClick={() => setShowAudit(false)}>
            Close
          </Button>
        </div>
        <div className="h-full overflow-y-auto px-6 py-4 space-y-4">
          {loadingLogs ? (
            <p className="text-sm text-gray-500">Loading…</p>
          ) : auditLogs.length === 0 ? (
            <p className="text-sm text-gray-500">
              No activity recorded yet. Add expenses or payments to build history.
            </p>
          ) : (
            auditLogs.map((log) => (
              <div key={log.id} className="rounded-lg border border-gray-100 bg-gray-50 p-4">
                <p className="text-xs uppercase text-gray-500 tracking-wide">
                  {new Date(log.created_at).toLocaleString()}
                </p>
                <p className="mt-1 text-sm font-semibold text-gray-900">
                  {log.action.replace(/_/g, ' ')}
                </p>
                {log.details ? (
                  <p className="mt-1 text-sm text-gray-600">{log.details}</p>
                ) : null}
                <p className="mt-3 text-xs text-gray-500">
                  by {log.actor_name || log.actor_id || 'Unknown'}
                </p>
              </div>
            ))
          )}
        </div>
      </aside>
    </div>
  );
}

export default GroupPage;
