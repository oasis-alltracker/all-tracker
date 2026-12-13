const crypto = require("crypto");
const bcrypt = require("bcryptjs");

// Signing in with a 6-digit code sent by email. One row per email,
// { PK: email, SK: "signInCode" }:
//   hashedCode, createdAt   the latest code (only its hash) and when it was made
//   attempts                tries at it so far
//   windowStartedAt, sent   how many were sent in the current hour
//
// 3 tries at each code and 5 codes an hour is 15 guesses an hour, out of a
// million. The limits are on the codes, not the account: at worst someone can
// use up another person's codes for an hour, and Apple and Google still work.
const SIGN_IN_CODE_SK = "signInCode";
const MAX_ATTEMPTS = 3;
const MAX_PER_HOUR = 5;
const LIFETIME_MS = 10 * 60 * 1000;
const RESEND_MS = 30 * 1000;
const HOUR_MS = 60 * 60 * 1000;

// App Store review signs in with this, and no email is sent.
const REVIEW_EMAIL = "test@test.com";
const REVIEW_CODE = "123456";

// The email as accounts are keyed by it, or null if it isn't one.
function normalizeEmail(value) {
  if (typeof value !== "string") return null;
  const email = value.trim().toLowerCase();
  return email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
    ? email
    : null;
}

function isConditionFailure(error) {
  return error?.name === "ConditionalCheckFailedException";
}

class SignInCode {
  constructor(db) {
    this.DB = db;
  }

  async getRow(email) {
    const key = { PK: email, SK: SIGN_IN_CODE_SK };
    const response = await this.DB.getItem(key, true);
    return response?.Item;
  }

  // Makes a code, replacing any before it. Returns { code }, or why not:
  // { reason: "wait" } just after the last one, { reason: "limit" } after too
  // many this hour.
  async create(email) {
    const now = Date.now();
    const row = await this.getRow(email);

    if (row && now - row.createdAt < RESEND_MS) {
      return { reason: "wait" };
    }
    const inWindow = row && now - row.windowStartedAt < HOUR_MS;
    const sent = inWindow ? row.sent : 0;
    if (sent >= MAX_PER_HOUR) {
      return { reason: "limit" };
    }

    const code = `${crypto.randomInt(0, 1000000)}`.padStart(6, "0");
    const fields = {
      hashedCode: await bcrypt.hash(code, 10),
      createdAt: now,
      attempts: 0,
      windowStartedAt: inWindow ? row.windowStartedAt : now,
      sent: sent + 1,
    };
    const names = {};
    const values = {};
    Object.entries(fields).forEach(([field, value]) => {
      names[`#${field}`] = field;
      values[`:${field}`] = value;
    });
    // Only if nothing's changed since it was read, so a burst of requests at
    // once can't slip past the limits.
    if (row) values[":before"] = row.createdAt;
    const condition = row
      ? "#createdAt = :before"
      : "attribute_not_exists(#createdAt)";

    try {
      await this.DB.updateItem(
        "SET " + Object.keys(fields).map((f) => `#${f} = :${f}`).join(", "),
        { PK: email, SK: SIGN_IN_CODE_SK },
        names,
        values,
        condition,
      );
    } catch (e) {
      if (isConditionFailure(e)) return { reason: "wait" };
      throw e;
    }
    return { code };
  }

  // Checks a code. Returns null if it's right (and uses it up), or why not:
  // "incorrectCode", "expired" (or used, or never sent) or "tooManyTries".
  async check(email, code) {
    if (typeof code !== "string" || !/^\d{6}$/.test(code)) {
      return "incorrectCode";
    }

    const row = await this.getRow(email);
    if (!row?.hashedCode || Date.now() - row.createdAt > LIFETIME_MS) {
      return "expired";
    }
    if (row.attempts >= MAX_ATTEMPTS) {
      return "tooManyTries";
    }

    // Counts the try before checking it, so guessing many at once doesn't get
    // more than three.
    const key = { PK: email, SK: SIGN_IN_CODE_SK };
    const sameCode = "#hashedCode = :hashedCode";
    try {
      await this.DB.updateItem(
        "SET #attempts = #attempts + :one",
        key,
        { "#attempts": "attempts", "#hashedCode": "hashedCode" },
        { ":one": 1, ":max": MAX_ATTEMPTS, ":hashedCode": row.hashedCode },
        `${sameCode} AND #attempts < :max`,
      );
    } catch (e) {
      if (isConditionFailure(e)) return "tooManyTries";
      throw e;
    }

    if (!(await bcrypt.compare(code, row.hashedCode))) {
      return row.attempts + 1 >= MAX_ATTEMPTS ? "tooManyTries" : "incorrectCode";
    }

    // Uses it up. The rest of the row stays, so the hourly limit still holds.
    try {
      await this.DB.updateItem(
        "REMOVE #hashedCode",
        key,
        { "#hashedCode": "hashedCode" },
        { ":hashedCode": row.hashedCode },
        sameCode,
      );
    } catch (e) {
      if (isConditionFailure(e)) return "expired"; // used a moment ago
      throw e;
    }
    return null;
  }
}

module.exports = {
  SignInCode,
  normalizeEmail,
  REVIEW_EMAIL,
  REVIEW_CODE,
  SIGN_IN_CODE_SK,
};
