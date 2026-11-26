"use strict";

const fs = require("node:fs");
const path = require("node:path");

function emptyUserBucket() {
  return {
    expenses: [],
    incomes: [],
    savingGoal: null,
  };
}

/**
 * Kho lưu trữ JSON nguyên tử (atomic write) cô lập dữ liệu theo từng userId.
 * Tự động chuyển đổi dữ liệu phẳng cũ (expenses/incomes/savingGoals ở root) sang schema theo user.
 */
class JsonStorage {
  constructor(dataFile) {
    this.dataFile = dataFile || process.env.DATA_FILE || path.join(__dirname, "..", "data", "finance_data.json");
  }

  _ensureDir() {
    fs.mkdirSync(path.dirname(this.dataFile), { recursive: true });
  }

  readAll() {
    if (!fs.existsSync(this.dataFile)) {
      return { version: 2, users: {} };
    }
    try {
      const raw = fs.readFileSync(this.dataFile, "utf8");
      const parsed = JSON.parse(raw);

      if (parsed && typeof parsed.users === "object" && !Array.isArray(parsed.users)) {
        return { version: 2, users: parsed.users };
      }

      // Migrate dữ liệu phiên bản cũ (một file phẳng chung) sang schema theo userId.
      const migrated = { version: 2, users: {} };
      const assignBucket = (uid) => {
        const key = String(uid || "legacy");
        if (!migrated.users[key]) {
          migrated.users[key] = emptyUserBucket();
        }
        return migrated.users[key];
      };

      for (const item of parsed.expenses || []) {
        assignBucket(item.user_id).expenses.push(item);
      }
      for (const item of parsed.incomes || []) {
        assignBucket(item.user_id).incomes.push(item);
      }
      if (Array.isArray(parsed.savingGoals) && parsed.savingGoals.length > 0) {
        const firstUser = Object.keys(migrated.users)[0] || "legacy";
        assignBucket(firstUser).savingGoal = { amount: Number(parsed.savingGoals[0].amount) || 0 };
      }
      return migrated;
    } catch {
      return { version: 2, users: {} };
    }
  }

  writeAll(payload) {
    this._ensureDir();
    const tmpPath = `${this.dataFile}.${process.pid}.${Date.now()}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(payload, null, 2), "utf8");
    fs.renameSync(tmpPath, this.dataFile);
  }

  getUserData(userId) {
    const db = this.readAll();
    const key = String(userId);
    const bucket = db.users[key] || emptyUserBucket();
    return {
      expenses: Array.isArray(bucket.expenses) ? bucket.expenses : [],
      incomes: Array.isArray(bucket.incomes) ? bucket.incomes : [],
      savingGoal: bucket.savingGoal || null,
    };
  }

  updateUserData(userId, updater) {
    const db = this.readAll();
    const key = String(userId);
    const current = db.users[key] ? { ...emptyUserBucket(), ...db.users[key] } : emptyUserBucket();
    const updated = updater(current) || current;
    db.users[key] = updated;
    this.writeAll(db);
    return updated;
  }

  resetUserData(userId) {
    const db = this.readAll();
    db.users[String(userId)] = emptyUserBucket();
    this.writeAll(db);
  }
}

module.exports = { JsonStorage, emptyUserBucket };
