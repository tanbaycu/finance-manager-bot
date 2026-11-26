"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const { FinanceManager } = require("../src/finance");
const { JsonStorage } = require("../src/storage");

function makeTempFile(name) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "fmb-"));
  return path.join(dir, name);
}

test("isolates expenses, incomes, and reset per userId", () => {
  const file = makeTempFile("data.json");
  const manager = new FinanceManager(new JsonStorage(file));

  assert.equal(manager.addExpense(101, "50 #food Lunch").ok, true);
  assert.equal(manager.addIncome(101, "200 Salary").ok, true);
  assert.equal(manager.addExpense(202, "999 Laptop").ok, true);

  const report101 = manager.getReport(101);
  const report202 = manager.getReport(202);

  assert.equal(report101.totalExpenses, 50);
  assert.equal(report101.totalIncomes, 200);
  assert.equal(report101.balance, 150);
  assert.equal(report202.totalExpenses, 999);
  assert.equal(report202.totalIncomes, 0);

  manager.resetUserData(101);
  assert.equal(manager.getReport(101).totalExpenses, 0);
  assert.equal(manager.getReport(202).totalExpenses, 999);
});

test("calculates net savings (income minus expenses) for saving goal progress", () => {
  const file = makeTempFile("goal.json");
  const manager = new FinanceManager(new JsonStorage(file));

  manager.addIncome(1, "1000 Salary");
  manager.addExpense(1, "400 Rent");
  manager.setGoal(1, "1200");

  const goal = manager.getGoalReport(1);
  assert.equal(goal.netSavings, 600);
  assert.equal(goal.goalAmount, 1200);
  assert.equal(goal.progress, 50);
});

test("validates statistics date range and exports CSV", () => {
  const file = makeTempFile("stats.json");
  const manager = new FinanceManager(new JsonStorage(file));

  manager.addExpense(5, "25 #transport Taxi");
  const bad = manager.getStatistics(5, "2026/01/01", "2026-12-31");
  assert.equal(bad.ok, false);

  const today = new Date().toISOString().slice(0, 10);
  const good = manager.getStatistics(5, today, today);
  assert.equal(good.ok, true);
  assert.equal(good.totalExpenses, 25);
  assert.equal(good.categoryTotals.transport, 25);

  const csv = manager.exportCsv(5);
  assert.match(csv, /^type,amount,category,description,date/);
  assert.match(csv, /expense,25,"transport","Taxi"/);
});

test("migrates legacy flat finance_data.json into per-user buckets", () => {
  const file = makeTempFile("legacy.json");
  fs.writeFileSync(
    file,
    JSON.stringify({
      expenses: [{ user_id: 77, amount: 30, description: "Coffee", date: new Date().toISOString() }],
      incomes: [{ user_id: 77, amount: 100, description: "Bonus", date: new Date().toISOString() }],
      savingGoals: [{ amount: 500 }],
    }),
    "utf8"
  );

  const manager = new FinanceManager(new JsonStorage(file));
  const report = manager.getReport(77);
  assert.equal(report.totalExpenses, 30);
  assert.equal(report.totalIncomes, 100);
  assert.equal(manager.getGoalReport(77).goalAmount, 500);
});
