const fs = require("fs");
const path = require("path");
const { setup, appleToken } = require("./harness");
const { table, emails, sent, call, accountFor, googleSays, jwt } = setup();

const EMAIL = "me@example.com";
const MINUTE = 60 * 1000;
const request = (email = EMAIL) => call("requestCode", { email });
const enter = (code, email = EMAIL) => call("loginCode", { email, code });
const row = () => table.row(EMAIL, "signInCode");
const lastCode = () => emails[emails.length - 1].signInCode;
// A code that is certainly wrong.
const wrong = () => (lastCode() === "111111" ? "222222" : "111111");

// Moves the clock to `ms` from when this test started.
let start;
beforeEach(() => {
  start = Date.now();
});
const at = (ms) => jest.spyOn(Date, "now").mockReturnValue(start + ms);

async function expectSignedIn({ status, json }, email = EMAIL) {
  expect(status).toBe(200);
  expect(Object.keys(json).sort()).toEqual(["accessToken", "refreshToken"]);
  expect(accountFor(json.accessToken)).toBe(email);
  expect(accountFor(json.refreshToken)).toBe(email);
}
const expectFailed = ({ status, json }, loginFailed) => {
  expect(status).toBe(200);
  expect(json).toEqual({ loginFailed });
};

describe("requestCode", () => {
  it("emails a 6-digit code", async () => {
    expect(await request()).toMatchObject({ status: 200, json: { sent: true } });
    expect(emails).toEqual([
      { email: EMAIL, signInCode: expect.stringMatching(/^\d{6}$/) },
    ]);
  });

  it("keeps leading zeros", async () => {
    jest.spyOn(require("crypto"), "randomInt").mockReturnValue(42);
    await request();
    expect(lastCode()).toBe("000042");
    await expectSignedIn(await enter("000042"));
  });

  it("never reveals or stores the code", async () => {
    const reply = await request();
    expect(JSON.stringify(reply)).not.toContain(lastCode());
    expect(row().hashedCode).toMatch(/^\$2/);
    expect(Object.values(row())).not.toContain(lastCode());
  });

  it("doesn't create an account", async () => {
    await request();
    expect(table.row(EMAIL)).toBeUndefined();
  });

  it("answers the same whether or not there's an account", async () => {
    const before = await request("new@example.com");
    googleSays({ email: "old@example.com", email_verified: true });
    await call("loginGoogle", { token: "t" });
    expect(await request("old@example.com")).toEqual(before);
  });

  it("tidies the email", async () => {
    await request("  Me@Example.com ");
    expect(emails[0].email).toBe(EMAIL);
    expect(row()).toBeDefined();
  });

  it.each([
    "",
    " ",
    "me",
    "me@",
    "@example.com",
    "me@example",
    "me @example.com",
    "a@b@c.com",
    "me@example.com\nbcc:you@example.com",
    `${"a".repeat(250)}@example.com`,
    undefined,
    null,
    5,
    {},
    ["me@example.com"],
  ])("refuses the email %j", async (email) => {
    const { status } = await call("requestCode", { email });
    expect(status).toBe(400);
    expect((await call("loginCode", { email, code: "123456" })).status).toBe(400);
    expect(emails).toEqual([]);
    expect(table.size()).toBe(0);
  });

  it("fails cleanly on a malformed request", async () => {
    expect((await call("requestCode", "nope")).status).toBe(500);
    expect((await call("requestCode", "null")).status).toBe(400);
    expect((await call("loginCode", "nope")).status).toBe(500);
  });

  it("makes people wait 30 seconds for another", async () => {
    await request();
    at(29 * 1000);
    expect((await request()).json).toEqual({ sent: false, reason: "wait" });
    at(31 * 1000);
    expect((await request()).json).toEqual({ sent: true });
    expect(emails).toHaveLength(2);
  });

  it("sends at most five an hour, then starts again", async () => {
    for (let i = 0; i < 5; i++) {
      at(i * MINUTE);
      expect((await request()).json).toEqual({ sent: true });
    }
    at(6 * MINUTE);
    expect((await request()).json).toEqual({ sent: false, reason: "limit" });
    at(59 * MINUTE);
    expect((await request()).json).toEqual({ sent: false, reason: "limit" });
    expect(emails).toHaveLength(5);

    at(61 * MINUTE);
    expect((await request()).json).toEqual({ sent: true });
  });

  it("limits each email separately", async () => {
    await request();
    expect((await request("you@example.com")).json).toEqual({ sent: true });
  });

  it("sends one for a burst of resends at once", async () => {
    await request();
    at(MINUTE);
    await Promise.all(Array.from({ length: 10 }, () => request()));
    expect(emails).toHaveLength(2);
  });

  it("sends one for a burst of requests at once", async () => {
    const replies = await Promise.all(Array.from({ length: 10 }, () => request()));
    expect(replies.filter(({ json }) => json.sent)).toHaveLength(1);
    expect(emails).toHaveLength(1);
    await expectSignedIn(await enter(lastCode()));
  });
});

describe("loginCode", () => {
  it("creates an account the first time", async () => {
    await request();
    await expectSignedIn(await enter(lastCode()));
    expect(table.row(EMAIL)).toMatchObject({ isSetupComplete: false });
    expect(table.row(EMAIL).hashedPassword).toBeUndefined();
  });

  it("returns to the same account, unchanged", async () => {
    await request();
    await enter(lastCode());
    table.edit(EMAIL, EMAIL, { isSetupComplete: true, season: "building" });
    const before = table.row(EMAIL);

    at(MINUTE);
    await request();
    await expectSignedIn(await enter(lastCode()));
    expect(table.row(EMAIL)).toEqual(before);
  });

  it("gives tokens lasting 48 hours and 100 days", async () => {
    await request();
    const { json } = await enter(lastCode());
    const hours = (token) => {
      const { iat, exp } = jwt.decode(token);
      return (exp - iat) / 3600;
    };
    expect(hours(json.accessToken)).toBe(48);
    expect(hours(json.refreshToken)).toBe(2400);
  });

  it.each([
    ["Apple", () => call("loginApple", { token: appleToken({ email: EMAIL }) })],
    [
      "Google",
      () => {
        googleSays({ email: EMAIL, email_verified: true });
        return call("loginGoogle", { token: "t" });
      },
    ],
  ])("opens the same account as %s, either way round", async (label, partner) => {
    await partner();
    await request();
    await expectSignedIn(await enter(lastCode()));
    expect(accountFor((await partner()).json.accessToken)).toBe(EMAIL);
  });

  it("works for an account locked by wrong passwords", async () => {
    await call("requestOTP", { email: EMAIL, password: "x" });
    table.edit(EMAIL, EMAIL, { failedAttempts: 5, infractionCount: 2 });
    await request();
    await expectSignedIn(await enter(lastCode()));
  });

  it("ignores capitals and spaces in the email", async () => {
    await request();
    await expectSignedIn(await enter(lastCode(), " ME@Example.com "));
  });

  it("refuses a wrong code, then accepts the right one", async () => {
    await request();
    expectFailed(await enter(wrong()), "incorrectCode");
    await expectSignedIn(await enter(lastCode()));
  });

  it("gives three tries, even for the right code after", async () => {
    await request();
    expectFailed(await enter(wrong()), "incorrectCode");
    expectFailed(await enter(wrong()), "incorrectCode");
    expectFailed(await enter(wrong()), "tooManyTries");
    expectFailed(await enter(lastCode()), "tooManyTries");
    expect(table.row(EMAIL)).toBeUndefined();
  });

  it("gives three tries in all for a burst of guesses at once", async () => {
    await request();
    const guess = wrong();
    const replies = await Promise.all(
      Array.from({ length: 20 }, () => enter(guess)),
    );
    expect(row().attempts).toBe(3);
    expect(replies.every(({ json }) => json.loginFailed)).toBe(true);
    expectFailed(await enter(lastCode()), "tooManyTries");
  });

  it("gives fifteen guesses an hour at most", async () => {
    let guesses = 0;
    for (let minute = 0; minute < 60; minute++) {
      at(minute * MINUTE);
      await request();
      for (let i = 0; i < 4; i++) {
        const before = row().attempts;
        await enter(wrong());
        guesses += row().attempts - before;
      }
    }
    expect(guesses).toBe(15);
  });

  it("gives fresh tries with a new code", async () => {
    await request();
    for (let i = 0; i < 3; i++) await enter(wrong());
    at(MINUTE);
    await request();
    await expectSignedIn(await enter(lastCode()));
  });

  it("doesn't count a code that can't be one as a try", async () => {
    await request();
    for (const code of ["", "12345", "1234567", "abcdef", "12 456", 123456, null, undefined, {}]) {
      expectFailed(await enter(code), "incorrectCode");
    }
    expect(row().attempts).toBe(0);
    await expectSignedIn(await enter(lastCode()));
  });

  it("works once", async () => {
    await request();
    await enter(lastCode());
    expectFailed(await enter(lastCode()), "expired");
  });

  it("works once when used twice at once", async () => {
    await request();
    const replies = await Promise.all([enter(lastCode()), enter(lastCode())]);
    expect(replies.filter(({ json }) => json.accessToken)).toHaveLength(1);
  });

  it("works for ten minutes", async () => {
    await request();
    at(10 * MINUTE + 1000);
    expectFailed(await enter(lastCode()), "expired");
    at(9.9 * MINUTE);
    await expectSignedIn(await enter(lastCode()));
  });

  it("refuses an older code once a new one is sent", async () => {
    await request();
    const first = lastCode();
    at(MINUTE);
    await request();
    if (lastCode() !== first) {
      expectFailed(await enter(first), "incorrectCode");
    }
  });

  it("refuses someone else's code", async () => {
    await request("you@example.com");
    const yours = lastCode();
    await request();
    if (lastCode() !== yours) {
      expectFailed(await enter(yours), "incorrectCode");
    }
  });

  it("refuses an email that never asked", async () => {
    expectFailed(await enter("123456"), "expired");
    expect(table.size()).toBe(0);
  });

  it("still limits codes after signing in", async () => {
    for (let i = 0; i < 5; i++) {
      at(i * MINUTE);
      await request();
      await enter(lastCode());
    }
    at(6 * MINUTE);
    expect((await request()).json.reason).toBe("limit");
  });

  it("isn't opened by the old 4-digit route's code", async () => {
    await call("requestOTP", { email: EMAIL, password: "x" });
    expectFailed(await enter(`00${emails[0].otp}`), "expired");
  });
});

describe("test@test.com, for App Store review", () => {
  const REVIEW = "test@test.com";

  it("signs in with 123456, emailing nothing", async () => {
    expect((await request(REVIEW)).json).toEqual({ sent: true });
    await expectSignedIn(await enter("123456", REVIEW), REVIEW);
    expect(emails).toEqual([]);
  });

  it("refuses anything else, and never locks or runs out", async () => {
    for (let i = 0; i < 10; i++) {
      expect((await request(REVIEW)).json).toEqual({ sent: true });
      expectFailed(await enter("000000", REVIEW), "incorrectCode");
      expectFailed(await enter(undefined, REVIEW), "incorrectCode");
    }
    await expectSignedIn(await enter("123456", REVIEW), REVIEW);
  });

  it("is the only email 123456 works for", async () => {
    jest.spyOn(require("crypto"), "randomInt").mockReturnValue(999999);
    await request();
    expectFailed(await enter("123456"), "incorrectCode");
  });
});

describe("deviceExists", () => {
  const ID = "5F8A1C2E-9B7D-4E3F-A6C5-0D1B2A3F4E5C";
  const exists = (deviceID) => call("deviceExists", { deviceID });

  it("says whether the phone has a device password", async () => {
    expect((await exists(ID)).json).toEqual({ exists: false });
    await call("loginDevice", { deviceID: ID, password: "x" });
    expect((await exists(ID)).json).toEqual({ exists: true });
  });

  it("creates nothing", async () => {
    await exists(ID);
    expect(table.size()).toBe(0);
  });

  it.each([EMAIL, "", " ", undefined, null, 5, {}])(
    "refuses %j, so it can't look up emails",
    async (id) => {
      googleSays({ email: EMAIL, email_verified: true });
      await call("loginGoogle", { token: "t" });
      const { status, json } = await exists(id);
      expect(status).toBe(400);
      expect(json).not.toHaveProperty("exists");
    },
  );
});

describe("the email itself", () => {
  // Hands whatever's queued to the real sending code, as Amazon would.
  const deliver = () => {
    const { handler } = require("../../authentication/sendOTPEmail/index.js");
    return handler({
      Records: emails.map((message) => ({ body: JSON.stringify(message) })),
    });
  };

  it("goes to that person alone, with the code", async () => {
    await request();
    await deliver();

    expect(sent).toHaveLength(1);
    const [{ Source, Destination, Message }] = sent;
    expect(Source).toBe("Oasis <no-reply@oasis-lifestyle.com>");
    expect(Destination).toEqual({ ToAddresses: [EMAIL] });
    expect(Message.Subject.Data).toBe(`Your Oasis code is ${lastCode()}`);
    expect(Message.Body.Text.Data).toContain(lastCode());
    expect(Message.Body.Html.Data).toContain(lastCode());
  });

  it("says the same in plain text and in HTML", async () => {
    await request();
    await deliver();
    const { Text, Html } = sent[0].Message.Body;
    for (const words of [
      "Here's your code to sign in to Oasis:",
      "It works for 10 minutes. If you didn't ask for it, you can ignore this email.",
    ]) {
      expect(Text.Data).toContain(words);
      expect(Html.Data).toContain(words);
    }
  });

  it("isn't sent to an address that's permanently bounced", async () => {
    table.set({ PK: EMAIL, SK: "emailStatus", failedReason: "bounce-Permanent" });
    await request();
    await deliver();
    expect(sent).toEqual([]);
  });

  it("leaves the old emails as they were", async () => {
    await call("requestOTP", { email: EMAIL, password: "x" });
    await deliver();
    expect(sent[0]).toMatchObject({
      Destination: { BccAddresses: [EMAIL] },
      TemplateData: JSON.stringify(emails[0]),
    });
  });
});

// Permissions can't be tested by running the code, and a missing one is what
// stopped sign-in emails in #216.
describe("permissions in serverless.yml", () => {
  const yml = fs.readFileSync(path.join(__dirname, "../../serverless.yml"), "utf8");
  const section = (name, indent) => {
    const from = yml.indexOf(`\n${indent}${name}:\n`);
    expect(from).toBeGreaterThan(-1);
    const rest = yml.slice(from + 1);
    const next = rest.slice(1).search(new RegExp(`\\n${indent}\\w+:\\n`));
    return next === -1 ? rest : rest.slice(0, next + 1);
  };

  it("lets the email sender read the bounce list and send", () => {
    const role = section("sendOTPEmailRole", "    ");
    for (const action of ["dynamodb:GetItem", "ses:SendEmail", "ses:SendTemplatedEmail"]) {
      expect(role).toContain(`- ${action}\n`);
    }
  });

  it("lets requestCode save and queue a code", () => {
    expect(section("requestCode", "  ")).toContain("- requestOTPRole\n");
    const role = section("requestOTPRole", "    ");
    for (const action of ["dynamodb:GetItem", "dynamodb:UpdateItem", "sqs:SendMessage"]) {
      expect(role).toContain(`- ${action}\n`);
    }
  });

  it.each(["requestCode", "loginCode", "deviceExists"])("has the %s route", (name) => {
    expect(section(name, "  ")).toContain(`path: v1/authentication/${name}\n`);
  });
});
