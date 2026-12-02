import { Op } from 'sequelize';
import { Project, ProjectBudget } from '../../database/models/project.model';
import { Expense, ExpenseAttachment } from '../../database/models/expense.model';
import { AppError } from '../../common/app-error';
import { EXPENSE_CATEGORIES, OVERALL_BUDGET_KEY } from '../../common/constants';

export const CATEGORY_COLORS: Record<string, string> = {
  'Material Purchase': '#007AFF',
  Labour: '#34C759',
  Equipment: '#FF9500',
  Transport: '#AF52DE',
  Contractor: '#FF3B30',
  'Permits & Fees': '#5AC8FA',
  Utilities: '#5856D6',
  'Food & Accommodation': '#FF2D55',
  'Repairs & Maintenance': '#30B0C7',
  Other: '#8E8E93'
};

function round2(n: number): number {
  return Math.round((Number(n) || 0) * 100) / 100;
}

function currentYearMonth(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

export class AnalyticsService {
  private static async findProjectOrThrow(projectUuid: string): Promise<Project> {
    const project = await Project.findOne({
      where: { uuid: projectUuid },
      include: [{ model: ProjectBudget, as: 'budgets' }]
    });
    if (!project) throw new AppError(404, 'PROJECT_NOT_FOUND', 'Project not found');
    return project;
  }

  static async getDashboard(projectUuid: string, monthsParam = 6) {
    const project = await this.findProjectOrThrow(projectUuid);
    const monthsCount = monthsParam === 12 ? 12 : 6;
    const nowYm = currentYearMonth();

    const expenses = await Expense.findAll({
      where: { projectId: project.id },
      include: [{ model: ExpenseAttachment, as: 'attachments' }],
      order: [
        ['expenseDate', 'DESC'],
        ['id', 'DESC']
      ]
    });

    let allTimeTotal = 0;
    let thisMonthTotal = 0;
    let paidTotal = 0;
    let pendingTotal = 0;
    let pendingCount = 0;

    const categoryTotalsAllTime = new Map<string, number>();
    const categoryTotalsThisMonth = new Map<string, number>();
    const monthTotalsMap = new Map<string, number>();

    for (const e of expenses) {
      const amt = Number(e.amount || 0);
      const ym = e.expenseDate.slice(0, 7);

      allTimeTotal += amt;
      if (e.paymentStatus === 'Paid') {
        paidTotal += amt;
      } else {
        pendingTotal += amt;
        pendingCount += 1;
      }

      categoryTotalsAllTime.set(e.category, (categoryTotalsAllTime.get(e.category) || 0) + amt);
      monthTotalsMap.set(ym, (monthTotalsMap.get(ym) || 0) + amt);

      if (ym === nowYm) {
        thisMonthTotal += amt;
        categoryTotalsThisMonth.set(e.category, (categoryTotalsThisMonth.get(e.category) || 0) + amt);
      }
    }

    // Build contiguous N-month trend series
    const base = new Date();
    base.setDate(1);
    const monthlyTrend: Array<{ month: string; label: string; total: number }> = [];
    for (let i = monthsCount - 1; i >= 0; i--) {
      const d = new Date(base.getFullYear(), base.getMonth() - i, 1);
      const ym = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const label = d.toLocaleDateString('en-IN', { month: 'short' });
      monthlyTrend.push({
        month: ym,
        label,
        total: round2(monthTotalsMap.get(ym) || 0)
      });
    }

    // Category distribution sorted descending
    const categoryBreakdown = EXPENSE_CATEGORIES.map((cat) => {
      const total = round2(categoryTotalsAllTime.get(cat) || 0);
      return {
        category: cat,
        total,
        color: CATEGORY_COLORS[cat] || '#8E8E93',
        sharePercent: allTimeTotal > 0 ? round2((total / allTimeTotal) * 100) : 0
      };
    })
      .filter((x) => x.total > 0)
      .sort((a, b) => b.total - a.total);

    // Budget health
    let monthlyBudget = 0;
    const catBudgetMap = new Map<string, number>();
    for (const b of project.budgets ?? []) {
      const limit = Number(b.monthlyLimit || 0);
      if (b.category === OVERALL_BUDGET_KEY) monthlyBudget = limit;
      else if (limit > 0) catBudgetMap.set(b.category, limit);
    }

    const remainingBudget = round2(monthlyBudget - thisMonthTotal);
    const utilizationPercent = monthlyBudget > 0 ? Math.round((thisMonthTotal / monthlyBudget) * 100) : 0;

    const categoryBudgetsHealth = EXPENSE_CATEGORIES.filter((cat) => (catBudgetMap.get(cat) || 0) > 0).map((cat) => {
      const limit = round2(catBudgetMap.get(cat) || 0);
      const spent = round2(categoryTotalsThisMonth.get(cat) || 0);
      return {
        category: cat,
        limit,
        spent,
        percent: limit > 0 ? Math.min(100, Math.round((spent / limit) * 100)) : 0,
        isOver: spent > limit
      };
    });

    const recentExpenses = expenses.slice(0, 7).map((e) => ({
      uuid: e.uuid,
      expenseDate: e.expenseDate,
      category: e.category,
      purpose: e.purpose,
      vendorName: e.vendorName,
      amount: round2(Number(e.amount)),
      paymentMode: e.paymentMode,
      paymentStatus: e.paymentStatus,
      attachments: (e.attachments ?? []).map((a) => ({
        uuid: a.uuid,
        originalName: a.originalName
      }))
    }));

    return {
      kpis: {
        allTimeTotal: round2(allTimeTotal),
        thisMonthTotal: round2(thisMonthTotal),
        currentMonth: nowYm,
        paidTotal: round2(paidTotal),
        pendingTotal: round2(pendingTotal),
        pendingCount,
        transactionCount: expenses.length,
        monthlyBudget: round2(monthlyBudget),
        remainingBudget,
        utilizationPercent
      },
      monthlyTrend,
      categoryBreakdown,
      categoryBudgetsHealth,
      recentExpenses
    };
  }

  static async getReports(
    projectUuid: string,
    filters: { month?: string; category?: string; fromDate?: string; toDate?: string }
  ) {
    const project = await this.findProjectOrThrow(projectUuid);
    const allProjectExpenses = await Expense.findAll({
      where: { projectId: project.id },
      order: [
        ['expenseDate', 'ASC'],
        ['id', 'ASC']
      ]
    });

    const monthsSet = new Set(allProjectExpenses.map((e) => e.expenseDate.slice(0, 7)));
    const nowYm = currentYearMonth();
    monthsSet.add(nowYm);
    const availableMonths = Array.from(monthsSet).sort().reverse();

    const useDateRange = Boolean(filters.fromDate || filters.toDate);
    const selectedMonth = filters.month && /^\d{4}-\d{2}$/.test(filters.month) ? filters.month : availableMonths[0];

    // Period expenses before category filter (for Monthly Category Comparison bar chart)
    const periodExpensesAllCats = allProjectExpenses.filter((e) => {
      if (useDateRange) {
        if (filters.fromDate && e.expenseDate < filters.fromDate) return false;
        if (filters.toDate && e.expenseDate > filters.toDate) return false;
        return true;
      }
      return e.expenseDate.startsWith(selectedMonth);
    });

    // Filtered transactions (with optional category filter)
    const filteredTransactions = periodExpensesAllCats.filter(
      (e) => !filters.category || e.category === filters.category
    );

    const totalExpenses = round2(filteredTransactions.reduce((acc, e) => acc + Number(e.amount || 0), 0));
    const entriesCount = filteredTransactions.length;
    const averageTransaction = entriesCount > 0 ? round2(totalExpenses / entriesCount) : 0;

    // Category-wise summary table
    const categorySummary = EXPENSE_CATEGORIES.map((cat) => {
      const items = filteredTransactions.filter((e) => e.category === cat);
      const total = round2(items.reduce((acc, e) => acc + Number(e.amount || 0), 0));
      return {
        category: cat,
        color: CATEGORY_COLORS[cat] || '#8E8E93',
        entries: items.length,
        total,
        sharePercent: totalExpenses > 0 ? round2((total / totalExpenses) * 100) : 0
      };
    }).filter((x) => x.entries > 0);

    // Monthly category comparison (all categories in selected period, top 7)
    const categoryComparison = EXPENSE_CATEGORIES.map((cat) => {
      const total = round2(
        periodExpensesAllCats
          .filter((e) => e.category === cat)
          .reduce((acc, e) => acc + Number(e.amount || 0), 0)
      );
      return {
        category: cat,
        color: CATEGORY_COLORS[cat] || '#8E8E93',
        total
      };
    })
      .filter((x) => x.total > 0)
      .sort((a, b) => b.total - a.total)
      .slice(0, 7);

    return {
      selectedMonth,
      availableMonths,
      stats: {
        totalExpenses,
        entriesCount,
        categoriesUsed: categorySummary.length,
        averageTransaction
      },
      categorySummary,
      categoryComparison,
      transactions: filteredTransactions.map((e) => ({
        uuid: e.uuid,
        expenseDate: e.expenseDate,
        category: e.category,
        purpose: e.purpose,
        amount: round2(Number(e.amount)),
        paymentMode: e.paymentMode,
        paymentStatus: e.paymentStatus,
        vendorName: e.vendorName,
        remarks: e.remarks
      }))
    };
  }

  static async getProjectComparison() {
    const nowYm = currentYearMonth();
    const [projects, expenses] = await Promise.all([
      Project.findAll({
        include: [{ model: ProjectBudget, as: 'budgets' }],
        order: [['id', 'ASC']]
      }),
      Expense.findAll({ attributes: ['projectId', 'expenseDate', 'amount', 'paymentStatus'] })
    ]);

    return projects.map((p) => {
      const pExps = expenses.filter((e) => e.projectId === p.id);
      const totalSpend = round2(pExps.reduce((a, e) => a + Number(e.amount || 0), 0));
      const currentMonthSpend = round2(
        pExps.filter((e) => e.expenseDate.startsWith(nowYm)).reduce((a, e) => a + Number(e.amount || 0), 0)
      );
      const pendingAmount = round2(
        pExps.filter((e) => e.paymentStatus === 'Pending').reduce((a, e) => a + Number(e.amount || 0), 0)
      );
      const overallBudget = Number(
        (p.budgets ?? []).find((b) => b.category === OVERALL_BUDGET_KEY)?.monthlyLimit || 0
      );

      return {
        uuid: p.uuid,
        code: p.code,
        name: p.name,
        status: p.status,
        totalSpend,
        currentMonthSpend,
        pendingAmount,
        monthlyBudget: round2(overallBudget),
        entriesCount: pExps.length
      };
    });
  }

  static async buildMonthlyReportCsv(
    projectUuid: string,
    filters: { month?: string; category?: string; fromDate?: string; toDate?: string }
  ): Promise<{ filename: string; csvContent: string }> {
    const project = await this.findProjectOrThrow(projectUuid);
    const report = await this.getReports(projectUuid, filters);
    const headers = ['Sno', 'Project', 'Date', 'Category', 'Purpose', 'Amount INR', 'Mode of payment', 'Status', 'Vendor', 'Remarks'];
    const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;

    const rows = report.transactions.map((t, i) =>
      [
        i + 1,
        project.name,
        t.expenseDate,
        t.category,
        t.purpose,
        t.amount.toFixed(2),
        t.paymentMode,
        t.paymentStatus,
        t.vendorName ?? '',
        t.remarks ?? ''
      ]
        .map(esc)
        .join(',')
    );

    const slug = project.name.replace(/\W+/g, '-');
    const periodLabel = filters.fromDate || filters.toDate ? `${filters.fromDate || 'start'}_to_${filters.toDate || 'now'}` : report.selectedMonth;
    return {
      filename: `AR-Developers-${slug}-${periodLabel}-report.csv`,
      csvContent: '\ufeff' + [headers.map(esc).join(','), ...rows].join('\r\n')
    };
  }

  static async buildCategorySummaryCsv(projectUuid: string): Promise<{ filename: string; csvContent: string }> {
    const project = await this.findProjectOrThrow(projectUuid);
    const dashboard = await this.getDashboard(projectUuid, 6);
    const allExpenses = await Expense.findAll({ where: { projectId: project.id }, attributes: ['category'] });

    const headers = ['Category', 'Entries', 'Total INR', 'Share of project expenses'];
    const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;

    const rows = dashboard.categoryBreakdown.map((c) => {
      const count = allExpenses.filter((e) => e.category === c.category).length;
      return [c.category, count, c.total.toFixed(2), `${c.sharePercent.toFixed(2)}%`].map(esc).join(',');
    });

    const slug = project.name.replace(/\W+/g, '-');
    return {
      filename: `AR-Developers-${slug}-category-summary.csv`,
      csvContent: '\ufeff' + [headers.map(esc).join(','), ...rows].join('\r\n')
    };
  }
}