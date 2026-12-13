import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  isEmail,
  messages,
  tidyCode,
  tidyEmail,
} from "../src/user/emailSignIn.js";

describe("emails", () => {
  it("accepts ordinary addresses, however they're typed", () => {
    for (const email of [
      "me@example.com",
      " Me@Example.com ",
      "first.last+oasis@mail.example.co.uk",
      "abc@privaterelay.appleid.com",
    ]) {
      assert.ok(isEmail(email), email);
    }
    assert.equal(tidyEmail(" Me@Example.COM "), "me@example.com");
  });

  it("refuses what the backend would", () => {
    for (const email of ["", " ", "me", "me@", "@example.com", "me@example", "me @example.com", "a@b@c.com"]) {
      assert.ok(!isEmail(email), email);
    }
  });
});

describe("codes", () => {
  it("keeps only digits, six at most", () => {
    assert.equal(tidyCode("123456"), "123456");
    assert.equal(tidyCode("123 456"), "123456");
    assert.equal(tidyCode("Your Oasis code is 227272"), "227272");
    assert.equal(tidyCode("1234567"), "123456");
    assert.equal(tidyCode("abc"), "");
    assert.equal(tidyCode("000042"), "000042");
  });
});

describe("messages", () => {
  it("has one for every reason the backend gives", () => {
    for (const reason of ["incorrectCode", "expired", "tooManyTries", "limit"]) {
      assert.ok(messages[reason]?.text1, reason);
    }
  });
});
