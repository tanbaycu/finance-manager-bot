"use strict";

function formatCurrency(amount, currency = "USD") {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency,
  }).format(Number(amount) || 0);
}

function formatTimestamp(isoString) {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) {
    return "unknown";
  }
  return new Intl.DateTimeFormat("en-US", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: "UTC",
  }).format(date);
}

function parseEntryInput(rawArgs) {
  const tokens = String(rawArgs || "").trim().split(/\s+/).filter(Boolean);
  if (tokens.length < 2) {
    return { error: "Missing amount or description." };
  }

  const amount = Number.parseFloat(tokens[0]);
  if (!Number.isFinite(amount) || amount <= 0) {
    return { error: "Invalid amount. Please enter a positive number." };
  }

  let category = "general";
  const descParts = [];
  for (const tok of tokens.slice(1)) {
    if (tok.startsWith("#") && tok.length > 1) {
      category = tok.slice(1).toLowerCase();
    } else {
      descParts.push(tok);
    }
  }

  const description = descParts.join(" ").trim();
  if (!description) {
    return { error: "Please provide a description alongside the amount." };
  }

  return { amount, category, description };
}

function parseIsoDateRange(startDateStr, endDateStr) {
  const isoPattern = /^\d{4}-\d{2}-\d{2}$/;
  if (!isoPattern.test(startDateStr || "") || !isoPattern.test(endDateStr || "")) {
    return null;
  }
  const start = new Date(`${startDateStr}T00:00:00.000Z`);
  const end = new Date(`${endDateStr}T23:59:59.999Z`);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || start > end) {
    return null;
  }
  return { start, end };
}

class FinanceManager {
  constructor(storage, currency = "USD") {
    this.storage = storage;
    this.currency = currency;
  }

  addExpense(userId, rawArgs) {
    const parsed = parseEntryInput(rawArgs);
    if (parsed.error) {
      return { ok: false, message: `❌ ${parsed.error}` };
    }

    const entry = {
      amount: parsed.amount,
      category: parsed.category,
      description: parsed.description,
      date: new Date().toISOString(),
    };

    this.storage.updateUserData(userId, (bucket) => {
      bucket.expenses.push(entry);
      return bucket;
    });

    return {
      ok: true,
      entry,
      message: `✅ Expense added: ${formatCurrency(entry.amount, this.currency)} [${entry.category}] — ${entry.description}`,
    };
  }

  addIncome(userId, rawArgs) {
    const parsed = parseEntryInput(rawArgs);
    if (parsed.error) {
      return { ok: false, message: `❌ ${parsed.error}` };
    }

    const entry = {
      amount: parsed.amount,
      category: parsed.category,
      description: parsed.description,
      date: new Date().toISOString(),
    };

    this.storage.updateUserData(userId, (bucket) => {
      bucket.incomes.push(entry);
      return bucket;
    });

    return {
      ok: true,
      entry,
      message: `✅ Income added: ${formatCurrency(entry.amount, this.currency)} [${entry.category}] — ${entry.description}`,
    };
  }

  getReport(userId) {
    const user = this.storage.getUserData(userId);
    const totalExpenses = user.expenses.reduce((sum, item) => sum + Number(item.amount || 0), 0);
    const totalIncomes = user.incomes.reduce((sum, item) => sum + Number(item.amount || 0), 0);
    const balance = totalIncomes - totalExpenses;

    const lines = ["📊 Financial Report:", "", "📉 Recent Expenses:"];
    if (user.expenses.length === 0) {
      lines.push("  (none)");
    } else {
      for (const item of user.expenses.slice(-15)) {
        const tag = item.category ? ` #${item.category}` : "";
        lines.push(`- ${formatCurrency(item.amount, this.currency)}: ${item.description}${tag} (${formatTimestamp(item.date)} UTC)`);
      }
    }

    lines.push("", "📈 Recent Incomes:");
    if (user.incomes.length === 0) {
      lines.push("  (none)");
    } else {
      for (const item of user.incomes.slice(-15)) {
        const tag = item.category ? ` #${item.category}` : "";
        lines.push(`+ ${formatCurrency(item.amount, this.currency)}: ${item.description}${tag} (${formatTimestamp(item.date)} UTC)`);
      }
    }

    lines.push(
      "",
      `💰 Total Expenses: ${formatCurrency(totalExpenses, this.currency)}`,
      `💸 Total Income: ${formatCurrency(totalIncomes, this.currency)}`,
      `💵 Net Balance: ${formatCurrency(balance, this.currency)}`
    );

    return {
      totalExpenses,
      totalIncomes,
      balance,
      text: lines.join("\n"),
    };
  }

  setGoal(userId, rawAmount) {
    const amount = Number.parseFloat(String(rawAmount || "").trim());
    if (!Number.isFinite(amount) || amount <= 0) {
      return { ok: false, message: "❌ Invalid amount. Please enter a positive number." };
    }

    this.storage.updateUserData(userId, (bucket) => {
      bucket.savingGoal = { amount, updatedAt: new Date().toISOString() };
      return bucket;
    });

    return {
      ok: true,
      amount,
      message: `🎯 Saving goal set to ${formatCurrency(amount, this.currency)}`,
    };
  }

  getGoalReport(userId) {
    const user = this.storage.getUserData(userId);
    const totalExpenses = user.expenses.reduce((sum, item) => sum + Number(item.amount || 0), 0);
    const totalIncomes = user.incomes.reduce((sum, item) => sum + Number(item.amount || 0), 0);
    // Tiết kiệm ròng thực tế = thu nhập trừ chi tiêu (không bao giờ âm khi tính tiến độ mục tiêu).
    const netSavings = Math.max(0, totalIncomes - totalExpenses);
    const goalAmount = user.savingGoal ? Number(user.savingGoal.amount || 0) : 0;
    const progress = goalAmount > 0 ? Math.min(100, (netSavings / goalAmount) * 100) : 0;

    const text = [
      "🎯 Saving Goal Report:",
      "",
      `Net Saved (Income - Expenses): ${formatCurrency(netSavings, this.currency)}`,
      `Saving Goal: ${formatCurrency(goalAmount, this.currency)}`,
      `Progress: ${progress.toFixed(2)}%`,
    ].join("\n");

    return { netSavings, goalAmount, progress, text };
  }

  getStatistics(userId, startDateStr, endDateStr) {
    const range = parseIsoDateRange(startDateStr, endDateStr);
    if (!range) {
      return {
        ok: false,
        message: "❌ Please enter valid dates in YYYY-MM-DD format (start <= end).",
      };
    }

    const user = this.storage.getUserData(userId);
    const inRange = (item) => {
      const dt = new Date(item.date);
      return dt >= range.start && dt <= range.end;
    };

    const filteredExpenses = user.expenses.filter(inRange);
    const filteredIncomes = user.incomes.filter(inRange);

    const totalExpenses = filteredExpenses.reduce((sum, item) => sum + Number(item.amount || 0), 0);
    const totalIncomes = filteredIncomes.reduce((sum, item) => sum + Number(item.amount || 0), 0);

    const categoryTotals = {};
    for (const item of filteredExpenses) {
      const cat = item.category || "general";
      categoryTotals[cat] = (categoryTotals[cat] || 0) + Number(item.amount || 0);
    }

    const lines = [
      `📊 Statistics (${startDateStr} to ${endDateStr}):`,
      "",
      `📉 Expenses (${filteredExpenses.length}): ${formatCurrency(totalExpenses, this.currency)}`,
      `📈 Income (${filteredIncomes.length}): ${formatCurrency(totalIncomes, this.currency)}`,
      `💵 Net Flow: ${formatCurrency(totalIncomes - totalExpenses, this.currency)}`,
    ];

    const cats = Object.entries(categoryTotals).sort((a, b) => b[1] - a[1]);
    if (cats.length > 0) {
      lines.push("", "🏷️ Expense Breakdown:");
      for (const [cat, val] of cats) {
        lines.push(`- #${cat}: ${formatCurrency(val, this.currency)}`);
      }
    }

    return {
      ok: true,
      totalExpenses,
      totalIncomes,
      categoryTotals,
      text: lines.join("\n"),
    };
  }

  exportCsv(userId) {
    const user = this.storage.getUserData(userId);
    const escapeCsv = (val) => `"${String(val ?? "").replace(/"/g, '""')}"`;
    const rows = ["type,amount,category,description,date"];

    for (const exp of user.expenses) {
      rows.push(["expense", exp.amount, escapeCsv(exp.category || "general"), escapeCsv(exp.description), exp.date].join(","));
    }
    for (const inc of user.incomes) {
      rows.push(["income", inc.amount, escapeCsv(inc.category || "general"), escapeCsv(inc.description), inc.date].join(","));
    }
    return rows.join("\n");
  }

  resetUserData(userId) {
    this.storage.resetUserData(userId);
    return "✅ Your personal expenses, incomes, and saving goal have been cleared!";
  }
}

module.exports = {
  FinanceManager,
  formatCurrency,
  parseEntryInput,
  parseIsoDateRange,
};
