"use strict";

require("dotenv").config({ quiet: true });

const { Telegraf } = require("telegraf");
const { FinanceManager } = require("./src/finance");
const { JsonStorage } = require("./src/storage");

function getCommandArgs(text) {
  const raw = String(text || "").trim();
  const spaceIdx = raw.indexOf(" ");
  return spaceIdx === -1 ? "" : raw.slice(spaceIdx + 1).trim();
}

function createBot(token, manager) {
  const bot = new Telegraf(token);

  bot.start((ctx) =>
    ctx.reply("👋 Welcome to Finance Manager Bot! Use /help to see all available commands.")
  );

  bot.help((ctx) =>
    ctx.reply(
      [
        "📝 /expense <amount> [#category] <description> - Add an expense",
        "💵 /income <amount> [#category] <description> - Add an income",
        "📊 /report - View your personal financial report",
        "🎯 /goal <amount> - Set a net saving goal",
        "🔍 /goalreport - View net saving goal progress",
        "📈 /statistics <YYYY-MM-DD> <YYYY-MM-DD> - View period breakdown",
        "📤 /export - Export your transactions as CSV",
        "🗑️ /reset - Clear only your stored financial data",
      ].join("\n")
    )
  );

  bot.command("expense", (ctx) => {
    const res = manager.addExpense(ctx.from.id, getCommandArgs(ctx.message.text));
    return ctx.reply(res.message);
  });

  bot.command("income", (ctx) => {
    const res = manager.addIncome(ctx.from.id, getCommandArgs(ctx.message.text));
    return ctx.reply(res.message);
  });

  bot.command("report", (ctx) => {
    const res = manager.getReport(ctx.from.id);
    return ctx.reply(res.text);
  });

  bot.command("goal", (ctx) => {
    const res = manager.setGoal(ctx.from.id, getCommandArgs(ctx.message.text));
    return ctx.reply(res.message);
  });

  bot.command("goalreport", (ctx) => {
    const res = manager.getGoalReport(ctx.from.id);
    return ctx.reply(res.text);
  });

  bot.command("statistics", (ctx) => {
    const parts = getCommandArgs(ctx.message.text).split(/\s+/).filter(Boolean);
    const res = manager.getStatistics(ctx.from.id, parts[0], parts[1]);
    return ctx.reply(res.message || res.text);
  });

  bot.command("export", (ctx) => {
    const csv = manager.exportCsv(ctx.from.id);
    return ctx.replyWithDocument({
      source: Buffer.from(csv, "utf8"),
      filename: `finance_${ctx.from.id}.csv`,
    });
  });

  bot.command("reset", (ctx) => {
    return ctx.reply(manager.resetUserData(ctx.from.id));
  });

  return bot;
}

function main() {
  const token = process.env.BOT_TOKEN;
  if (!token || token === "your_telegram_bot_token_here") {
    console.error("❌ Missing BOT_TOKEN environment variable. Check .env.example.");
    process.exit(1);
  }

  const currency = process.env.DEFAULT_CURRENCY || "USD";
  const storage = new JsonStorage(process.env.DATA_FILE);
  const manager = new FinanceManager(storage, currency);
  const bot = createBot(token, manager);

  bot.launch().then(() => {
    console.log("🚀 Finance Manager Bot v2.0 is running...");
  });

  process.once("SIGINT", () => bot.stop("SIGINT"));
  process.once("SIGTERM", () => bot.stop("SIGTERM"));
}

if (require.main === module) {
  main();
}

module.exports = { createBot, getCommandArgs };
