
'use server';

import { randomUUID } from 'crypto';
import { neon } from '@neondatabase/serverless';

const sql = neon(process.env.DATABASE_URL!);

interface SplitInput {
  id: string;
  name: string;
  percentage: number;
}

interface ExpenseData {
  amount: number;
  description: string;
  groupId: string;
  splitWith: SplitInput[];
  createdBy: string;
  createdByName: string;
}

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
  group_id: string;
}

interface AuditLogEntry {
  id: string;
  group_id: string;
  action: string;
  actor_id: string | null;
  actor_name: string | null;
  details: string | null;
  created_at: string;
}

async function ensureAuditLogTable() {
  try {
    await sql`
      CREATE TABLE IF NOT EXISTS audit_logs (
        id TEXT PRIMARY KEY,
        group_id TEXT NOT NULL,
        action TEXT NOT NULL,
        actor_id TEXT,
        actor_name TEXT,
        details TEXT,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      )
    `;
  } catch (error) {
    console.error('Error ensuring audit log table:', error);
  }
}

async function logAudit(params: {
  groupId: string;
  action: string;
  actorId?: string;
  actorName?: string;
  details?: string;
}) {
  const { groupId, action, actorId, actorName, details } = params;
  try {
    await ensureAuditLogTable();
    await sql`
      INSERT INTO audit_logs (id, group_id, action, actor_id, actor_name, details)
      VALUES (${randomUUID()}, ${groupId}, ${action}, ${actorId ?? null}, ${
      actorName ?? null
    }, ${details ?? null})
    `;
  } catch (error) {
    console.error('Error logging audit entry:', error);
  }
}

export async function getAuditLogs(groupId: string) {
  try {
    await ensureAuditLogTable();
    const logs = (await sql`
      SELECT id, group_id, action, actor_id, actor_name, details, created_at
      FROM audit_logs
      WHERE group_id = ${groupId}
      ORDER BY created_at DESC
      LIMIT 100
    `) as AuditLogEntry[];
    return logs;
  } catch (error) {
    console.error('Error fetching audit logs:', error);
    return [];
  }
}

export async function addExpense(expenseData: ExpenseData) {
  const { amount, description, groupId, splitWith, createdBy, createdByName } =
    expenseData;

  try {
    if (!splitWith.length) {
      throw new Error('No participants provided for split');
    }

    const totalPercentage = splitWith.reduce(
      (sum, participant) => sum + participant.percentage,
      0
    );

    const totalCents = Math.round(amount * 100);
    let allocatedCents = 0;

    const splitWithInfo = splitWith.map((participant, index) => {
      let cents: number;
      if (index === splitWith.length - 1) {
        cents = Math.max(0, totalCents - allocatedCents);
      } else {
        cents = Math.max(
          0,
          Math.round((totalCents * participant.percentage) / 100)
        );
        allocatedCents += cents;
      }

      return {
        id: participant.id,
        name: participant.name,
        splitAmount: cents / 100,
        percentage: participant.percentage,
      };
    });

    await sql`
      INSERT INTO expenses (
        amount, description, group_id, split_percentage, created_by, split_with
      )
      VALUES (
        ${amount}, ${description}, ${groupId}, ${totalPercentage}, ${createdBy}, ${JSON.stringify(
      splitWithInfo
    )}
      )
    `;

    await logAudit({
      groupId,
      action: 'EXPENSE_ADDED',
      actorId: createdBy,
      actorName: createdByName,
      details: `Added expense "${description}" for ₹${amount.toFixed(2)}`,
    });

    return { success: true };
  } catch (error) {
    console.error('Error adding expense:', error);
    return { success: false };
  }
}

export async function getGroupExpenses(
  groupId: string,
  options?: { from?: string; to?: string }
) {
  try {
    const normalizeIsoDate = (input?: string) => {
      if (!input) return undefined;
      // Accept both yyyy-mm-dd and dd-mm-yyyy
      const ymd = /^\d{4}-\d{2}-\d{2}$/;
      const dmy = /^\d{2}-\d{2}-\d{4}$/;
      let iso = input;
      if (dmy.test(input)) {
        const [dd, mm, yyyy] = input.split('-');
        iso = `${yyyy}-${mm}-${dd}`;
      }
      return iso;
    };

    const fromIso = normalizeIsoDate(options?.from);
    const toIso = normalizeIsoDate(options?.to);

    if (!options?.from && !options?.to) {
      const expenses = (await sql`
        SELECT id, amount, description, created_by, split_with, created_at, group_id
        FROM expenses
        WHERE group_id = ${groupId}
        ORDER BY created_at DESC
      `) as Expense[];
      return expenses;
    }

    if (fromIso && toIso) {
      const fromTs = new Date(`${fromIso}T00:00:00.000Z`).toISOString();
      const toTs = new Date(`${toIso}T23:59:59.999Z`).toISOString();
      const expenses = (await sql`
        SELECT id, amount, description, created_by, split_with, created_at, group_id
        FROM expenses
        WHERE group_id = ${groupId}
          AND created_at >= ${fromTs}
          AND created_at <= ${toTs}
        ORDER BY created_at DESC
      `) as Expense[];
      return expenses;
    }

    if (fromIso) {
      const fromTs = new Date(`${fromIso}T00:00:00.000Z`).toISOString();
      const expenses = (await sql`
        SELECT id, amount, description, created_by, split_with, created_at, group_id
        FROM expenses
        WHERE group_id = ${groupId}
          AND created_at >= ${fromTs}
        ORDER BY created_at DESC
      `) as Expense[];
      return expenses;
    }

    if (toIso) {
      const toTs = new Date(`${toIso}T23:59:59.999Z`).toISOString();
      const expenses = (await sql`
        SELECT id, amount, description, created_by, split_with, created_at, group_id
        FROM expenses
        WHERE group_id = ${groupId}
          AND created_at <= ${toTs}
        ORDER BY created_at DESC
      `) as Expense[];
      return expenses;
    }

    return [];
  } catch (error) {
    console.error('Error fetching group expenses:', error);
    return [];
  }
}

export async function getGroupData(groupId: string, userName: string) {
  try {
    const expenses = await getGroupExpenses(groupId);

    const balances: Balance[] = [];
    const balanceMap = new Map<string, { amount: number; name: string }>();

    expenses.forEach((expense) => {
      const creatorSplit =
        expense.amount -
        expense.split_with.reduce(
          (sum: number, member: { splitAmount: number }) =>
            sum + member.splitAmount,
          0
        );

      // Get creator's name from split_with
      const creatorName =
        expense.split_with.find(
          (m: { name: string }) => m.name === expense.created_by
        )?.name || 'Unknown';

      // Update creator's balance
      const creatorBalance = balanceMap.get(expense.created_by) || {
        amount: 0,
        name: creatorName,
      };
      creatorBalance.amount += creatorSplit;
      balanceMap.set(expense.created_by, creatorBalance);
      // Update split members' balances
      expense.split_with.forEach(
        (member: { name: string; splitAmount: number }) => {
          const memberBalance = balanceMap.get(member.name) || {
            amount: 0,
            name: member.name,
          };
          memberBalance.amount -= member.splitAmount;
          balanceMap.set(member.name, memberBalance);
        }
      );
    });

    balanceMap.forEach(({ amount, name }) => {
      if (name !== userName && amount < 0) {
        balances.push({
          name,
          amount: Math.abs(amount),
          owes: true,
        });
      }
    });

    return { expenses, balances };
  } catch (error) {
    console.error('Error fetching group data:', error);
    return { expenses: [], balances: [] };
  }
}

export async function generateGroupStatementCSV(
  groupId: string,
  options?: { from?: string; to?: string }
) {
  const expenses = await getGroupExpenses(groupId, options);

  if (!expenses.length) {
    return 'Date,Description,Amount,Created By,Split Details\n';
  }

  const rows = expenses.map((expense) => {
    const date = new Date(expense.created_at).toISOString();
    const expenseAmount = Number(expense.amount) || 0;
    const creatorDisplay =
      expense.split_with.find((m) => (m as any).id === expense.created_by)?.name ||
      expense.created_by;
    const splitDetails = expense.split_with
      .map((member) => {
        const splitAmount = Number(member.splitAmount) || 0;
        const percentage =
          member.percentage ??
          (expenseAmount > 0
            ? Math.round((splitAmount / expenseAmount) * 10000) / 100
            : 0);
        return `${member.name}: ₹${splitAmount.toFixed(2)} (${percentage.toFixed(
          2
        )}%)`;
      })
      .join(' | ');

    const safeFields = [
      date,
      expense.description,
      expenseAmount.toFixed(2),
      creatorDisplay,
      splitDetails,
    ].map((value) =>
      `"${String(value).replace(/"/g, '""')}"`
    );

    return safeFields.join(',');
  });

  const header = 'Date,Description,Amount,Created By,Split Details';
  return [header, ...rows].join('\n');
}

export async function deleteExpense(
  expenseId: string,
  actorId?: string,
  actorName?: string
) {
  try {
    const deletedExpense = (await sql`
      DELETE FROM expenses
      WHERE id = ${expenseId}
      RETURNING amount, description, group_id
    `) as Array<{ amount: number; description: string; group_id: string }>;

    const expenseInfo = deletedExpense[0];

    if (expenseInfo) {
      await logAudit({
        groupId: expenseInfo.group_id,
        action: 'EXPENSE_DELETED',
        actorId,
        actorName,
        details: `Removed expense "${expenseInfo.description}" worth ₹${expenseInfo.amount.toFixed(
          2
        )}`,
      });
    }
    return { success: true };
  } catch (error) {
    console.error('Error deleting expense:', error);
    return { success: false };
  }
}

export async function applyPayment(
  expenseId: string,
  payerUserId: string,
  payerName: string,
  amountPaid: number
) {
  try {
    const expenses = (await sql`
      SELECT id, split_with, group_id
      FROM expenses
      WHERE id = ${expenseId}
      LIMIT 1
    `) as unknown as Array<{
      id: string;
      split_with: string | unknown;
      group_id: string;
    }>;

    if (!expenses || expenses.length === 0) {
      return { success: false, error: 'Expense not found' };
    }

    const expense = expenses[0];
    const splitWithArray: Array<{
      id: string;
      name: string;
      splitAmount: number;
      percentage?: number;
    }> = Array.isArray(expense.split_with)
      ? (expense.split_with as Array<any>)
      : JSON.parse((expense.split_with as string) ?? '[]');

    let updated = false;
    const updatedSplitWith = splitWithArray.map((member) => {
      if (member.id === payerUserId) {
        const remaining = Math.max(0, Number(member.splitAmount) - amountPaid);
        updated = true;
        return {
          ...member,
          splitAmount: remaining,
        };
      }
      return member;
    });

    if (!updated) {
      // No matching payer found; do not update
      return { success: false, error: 'Payer not part of this expense' };
    }

    await sql`
      UPDATE expenses
      SET split_with = ${JSON.stringify(updatedSplitWith)}
      WHERE id = ${expenseId}
    `;

    if (expense.group_id) {
      await logAudit({
        groupId: expense.group_id,
        action: 'PAYMENT_RECORDED',
        actorId: payerUserId,
        actorName: payerName,
        details: `Payment of ₹${amountPaid.toFixed(2)} recorded for expense ${expenseId}`,
      });
    }

    return { success: true };
  } catch (error) {
    console.error('Error applying payment:', error);
    return { success: false };
  }
}