# Finance Manager Bot

[![CI](https://github.com/tanbaycu/finance-manager-bot/actions/workflows/ci.yml/badge.svg)](https://github.com/tanbaycu/finance-manager-bot/actions/workflows/ci.yml)
[![Node.js 20+](https://img.shields.io/badge/node-%3E%3D20.0.0-brightgreen.svg)](https://nodejs.org/)
[![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)](LICENSE)

> **Telegram bot for personal finance tracking with strict per-user isolation, net savings goal tracking, category tags, period statistics, and CSV export.**

---

## Features

- **Per-User Isolation**: Every Telegram `userId` has an isolated ledger inside atomic JSON storage (`data/finance_data.json`), with automatic migration from legacy v1 flat files.
- **Net Savings Goal Accuracy**: `/goalreport` computes true net savings (`max(0, totalIncome - totalExpense)`) rather than raw income alone.
- **Category Tags & CSV Export**: Tag entries with `#category` (e.g., `/expense 12.5 #food Lunch`) and export personal ledgers via `/export`.
- **Zero Heavy Date Dependencies**: Uses native Node.js `Intl`, `Date`, and built-in `node:test`.

---

## Quickstart

```bash
git clone https://github.com/tanbaycu/finance-manager-bot.git
cd finance-manager-bot
npm install
cp .env.example .env
# Add BOT_TOKEN to .env
npm start
```

---

## Commands

| Command | Description |
| --- | --- |
| `/expense <amount> [#tag] <desc>` | Record an expense |
| `/income <amount> [#tag] <desc>` | Record an income |
| `/report` | Summary of recent transactions & net balance |
| `/goal <amount>` | Set a net saving target |
| `/goalreport` | View real net savings progress |
| `/statistics <YYYY-MM-DD> <YYYY-MM-DD>` | Date-range summary + category breakdown |
| `/export` | Download transactions as CSV |
| `/reset` | Clear only your own data |

---

## Testing

```bash
npm run check
npm test
```

Licensed under the [MIT License](LICENSE). See [SECURITY.md](SECURITY.md) for security notes.
