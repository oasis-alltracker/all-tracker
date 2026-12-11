const { setup, appleToken } = require("./harness");
const { table, emails, call, accountFor } = setup();

const EMAIL = "me@example.com";
const request = (password = "hunter2", email = EMAIL) =>
  call("requestOTP", { email, password });
const enter = (otp, email = EMAIL) => call("loginOTP", { email, otp });
const exists = (email = EMAIL) => call("userExists", { email });
const forgot = (email = EMAIL) => call("requestNewPassword", { email });
const verify = (tempPassword) =>
  call("verifyTempPassword", { email: EMAIL, tempPassword });
const reset = (tempPassword, password = "new one") =>
  call("createNewPassword", { email: EMAIL, tempPassword, password });

const lastEmail = () => emails[emails.length - 1];
const account = () => table.row(EMAIL);
const longAgo = () => new Date(Date.now() - 5 * 60 * 1000 - 1000).toJSON();
// A code that is certainly wrong.
const wrong = () => (lastEmail().otp === "1111" ? "2222" : "1111");
async function signUp() {
  await request();
  await enter(lastEmail().otp);
  emails.length = 0;
}

describe("userExists", () => {
  it("says no for a new email", async () => {
    expect((await exists()).json).toEqual({ exists: false });
    expect(table.size()).toBe(0);
  });

  it("says yes for an account, ignoring capitals", async () => {
    await signUp();
    const answer = { exists: true, accountIsLocked: false };
    expect((await exists()).json).toEqual(answer);
    expect((await exists("ME@Example.com")).json).toEqual(answer);
  });

  it("says when it's locked or suspended", async () => {
    await signUp();
    table.edit(EMAIL, EMAIL, { failedAttempts: 3 });
    expect((await exists()).json).toEqual({ exists: true, accountIsLocked: true });
    table.edit(EMAIL, EMAIL, { infractionCount: 2 });
    expect((await exists()).json).toEqual({ exists: true, accountIsSuspended: true });
  });

  it("fails cleanly on a malformed request", async () => {
    expect((await call("userExists", "nope")).status).toBe(500);
  });
});

describe("requestOTP", () => {
  it("creates the account and emails a 4-digit code", async () => {
    const { status, json } = await request();
    expect(status).toBe(200);
    expect(json).toEqual({ isCorrectPassword: true, isAccountLocked: false });
    expect(emails).toEqual([{ email: EMAIL, otp: expect.stringMatching(/^\d{4}$/) }]);
    expect(account()).toMatchObject({ isSetupComplete: false });
  });

  it("never reveals or stores the code or password", async () => {
    const reply = await request();
    const { otp } = lastEmail();
    expect(JSON.stringify(reply)).not.toContain(otp);
    expect(table.row(EMAIL, "otp").hashedOTP).toMatch(/^\$2/);
    expect(table.row(EMAIL, "otp")).not.toHaveProperty("otp");
    expect(JSON.stringify(account())).not.toContain("hunter2");
  });

  it("ignores capitals in the email", async () => {
    await request("hunter2", "Me@Example.com");
    expect(account()).toBeDefined();
    expect(lastEmail().email).toBe(EMAIL);
  });

  it("emails nothing for a wrong password", async () => {
    await signUp();
    const { json } = await request("wrong");
    expect(json).toEqual({ isCorrectPassword: false, isAccountLocked: false });
    expect(emails).toEqual([]);
  });

  it("locks on the third wrong password, even for the right one", async () => {
    await signUp();
    const locked = [];
    for (let i = 0; i < 3; i++) {
      locked.push((await request("wrong")).json.isAccountLocked);
    }
    expect(locked).toEqual([false, false, true]);
    expect((await request()).json).toEqual({
      isCorrectPassword: false,
      isAccountLocked: true,
    });
    expect(emails).toEqual([]);
  });

  it("says when the account is suspended", async () => {
    await signUp();
    table.edit(EMAIL, EMAIL, { infractionCount: 2 });
    expect((await request()).json).toMatchObject({ isAccountSuspended: true });
    expect(emails).toEqual([]);
  });

  it("can't add a password to an Apple account", async () => {
    await call("loginApple", { token: appleToken({ email: EMAIL }) });
    const { json } = await request("attacker");
    expect(json.isCorrectPassword).toBe(false);
    expect(emails).toEqual([]);
    expect(account().hashedPassword).toBeUndefined();
  });

  it("fails cleanly on a malformed request", async () => {
    expect((await call("requestOTP", "nope")).status).toBe(500);
    expect((await call("requestOTP", { email: EMAIL })).status).toBe(500);
    expect(emails).toEqual([]);
  });
});

describe("loginOTP", () => {
  it("signs in with the code", async () => {
    await request();
    const { status, json } = await enter(lastEmail().otp);
    expect(status).toBe(200);
    expect(Object.keys(json).sort()).toEqual(["accessToken", "refreshToken"]);
    expect(accountFor(json.accessToken)).toBe(EMAIL);
    expect(accountFor(json.refreshToken)).toBe(EMAIL);
  });

  it("ignores capitals in the email", async () => {
    await request();
    const { json } = await enter(lastEmail().otp, "ME@example.com");
    expect(accountFor(json.accessToken)).toBe(EMAIL);
  });

  it("refuses a wrong code", async () => {
    await request();
    expect((await enter(wrong())).json).toEqual({ loginFailed: "incorrectOTP" });
  });

  it("refuses a code that's been used", async () => {
    await request();
    const { otp } = lastEmail();
    await enter(otp);
    expect((await enter(otp)).json?.accessToken).toBeUndefined();
  });

  it("refuses a code after five minutes, but not just before", async () => {
    await request();
    const { otp } = lastEmail();
    table.edit(EMAIL, "otp", { createdAt: longAgo() });
    expect((await enter(otp)).json).toEqual({ loginFailed: "expired" });

    table.edit(EMAIL, "otp", {
      createdAt: new Date(Date.now() - 4.9 * 60 * 1000).toJSON(),
    });
    expect((await enter(otp)).json.accessToken).toBeDefined();
  });

  it("refuses an older code once a new one is sent", async () => {
    await request();
    const first = lastEmail().otp;
    do await request();
    while (lastEmail().otp === first); // in case they happen to match
    expect((await enter(first)).json).toEqual({ loginFailed: "incorrectOTP" });
  });

  it("refuses someone else's code", async () => {
    await request();
    await request("theirs", "you@example.com");
    const yours = lastEmail().otp;
    if (emails[0].otp !== yours) {
      expect((await enter(yours)).json.accessToken).toBeUndefined();
    }
  });

  it("locks on the third wrong code, even for the right one", async () => {
    await request();
    const { otp } = lastEmail();
    const bad = wrong();
    const results = [];
    for (let i = 0; i < 3; i++) {
      results.push((await enter(bad)).json.loginFailed);
    }
    expect(results).toEqual(["incorrectOTP", "incorrectOTP", "locked"]);
    expect((await enter(otp)).json).toEqual({ loginFailed: "locked" });
  });

  // Otherwise: two guesses, new code, two guesses, new code… until one lands.
  it("doesn't give more guesses for asking for a new code", async () => {
    await request();
    await enter(wrong());
    await request();
    await enter(wrong());
    await request();
    expect((await enter(wrong())).json).toEqual({ loginFailed: "locked" });

    emails.length = 0;
    expect((await request()).json.isAccountLocked).toBe(true);
    expect(emails).toEqual([]);
  });

  it("forgets wrong tries after signing in", async () => {
    await request();
    await enter(wrong());
    await enter(lastEmail().otp);
    expect(account()).toMatchObject({ failedAttempts: 0, infractionCount: 0 });
  });

  it("says when the account is suspended", async () => {
    await request();
    const { otp } = lastEmail();
    table.edit(EMAIL, EMAIL, { infractionCount: 2 });
    expect((await enter(otp)).json).toEqual({ loginFailed: "suspended" });
  });

  it("refuses an email with no account, or no code", async () => {
    expect((await enter("1234")).status).toBe(401);
    await call("loginApple", { token: appleToken({ email: EMAIL }) });
    expect((await enter("1234")).status).toBe(401);
  });

  it.each([[undefined], [null], [""], [1234], [{}]])(
    "refuses the code %j",
    async (otp) => {
      await request();
      const { json } = await enter(otp);
      expect(json?.accessToken).toBeUndefined();
    },
  );
});

describe("forgot password", () => {
  beforeEach(signUp);

  it("emails a temporary password that sets a new one", async () => {
    expect((await forgot()).status).toBe(200);
    const { tempPassword } = lastEmail();
    expect(tempPassword).toHaveLength(10);

    expect((await verify(tempPassword)).json).toEqual({
      requestNewTempPassword: false,
      passwordMatch: true,
    });
    const { status, json } = await reset(tempPassword);
    expect(status).toBe(200);
    expect(accountFor(json.accessToken)).toBe(EMAIL);

    expect((await request("hunter2")).json.isCorrectPassword).toBe(false);
    expect((await request("new one")).json.isCorrectPassword).toBe(true);
  });

  it("keeps the old password until a new one is set", async () => {
    await forgot();
    expect((await request("hunter2")).json.isCorrectPassword).toBe(true);
  });

  it("never stores the temporary password", async () => {
    await forgot();
    expect(JSON.stringify(table.row(EMAIL, "tempPassword"))).not.toContain(
      lastEmail().tempPassword,
    );
  });

  it("doesn't reveal whether an email has an account", async () => {
    const known = await forgot();
    emails.length = 0;
    const unknown = await forgot("nobody@example.com");
    expect(unknown).toEqual(known);
    expect(emails).toEqual([]);
    expect(table.row("nobody@example.com", "tempPassword")).toBeUndefined();
  });

  it("unlocks a locked account", async () => {
    for (let i = 0; i < 3; i++) await request("wrong");
    await forgot();
    await reset(lastEmail().tempPassword);
    expect(account()).toMatchObject({ failedAttempts: 0, infractionCount: 0 });
    expect((await request("new one")).json.isCorrectPassword).toBe(true);
  });

  it("lets an Apple account add a password, since it proves the email", async () => {
    table.clear();
    await call("loginApple", { token: appleToken({ email: EMAIL }) });
    await forgot();
    await reset(lastEmail().tempPassword);
    expect((await request("new one")).json.isCorrectPassword).toBe(true);
  });

  it("works once", async () => {
    await forgot();
    const { tempPassword } = lastEmail();
    await reset(tempPassword);
    const { status, json } = await reset(tempPassword, "again");
    expect(status).toBe(401);
    expect(json.accessToken).toBeUndefined();
  });

  it("expires after five minutes", async () => {
    await forgot();
    const { tempPassword } = lastEmail();
    table.edit(EMAIL, "tempPassword", { createdAt: longAgo() });
    expect((await verify(tempPassword)).json).toEqual({
      requestNewTempPassword: "expired",
    });
    expect((await reset(tempPassword)).json).toEqual({ loginFailed: "expired" });
    expect((await request("hunter2")).json.isCorrectPassword).toBe(true);
  });

  it("refuses the wrong one, and uses it up when setting a password", async () => {
    await forgot();
    const { tempPassword } = lastEmail();
    expect((await verify("wrong")).json).toEqual({
      requestNewTempPassword: false,
      passwordMatch: false,
    });
    expect((await reset("wrong")).json).toEqual({ loginFailed: "incorrect" });
    expect((await reset(tempPassword)).status).toBe(401);
    expect((await request("hunter2")).json.isCorrectPassword).toBe(true);
  });

  it("locks after three wrong tries", async () => {
    await forgot();
    const { tempPassword } = lastEmail();
    for (let i = 0; i < 3; i++) await verify("wrong");
    expect((await verify(tempPassword)).json.requestNewTempPassword).toBe("locked");
    expect((await reset(tempPassword)).json).toEqual({ loginFailed: "locked" });
  });

  it("is refused for a suspended account", async () => {
    await forgot();
    const { tempPassword } = lastEmail();
    table.edit(EMAIL, EMAIL, { infractionCount: 2 });
    expect((await verify(tempPassword)).json.requestNewTempPassword).toBe("suspended");
    expect((await reset(tempPassword)).status).toBe(401);
  });

  it("is refused if nobody asked for it", async () => {
    expect((await verify("guess")).json).toEqual({
      requestNewTempPassword: "empty",
      passwordMatch: false,
    });
    expect((await reset("guess")).status).toBe(401);
  });
});

describe("test@test.com, for App Store review", () => {
  const REVIEW = "test@test.com";

  it("goes all the way through with 1234, emailing nothing", async () => {
    expect((await exists(REVIEW)).json).toEqual({
      exists: true,
      accountIsLocked: false,
    });
    expect((await request("1234", REVIEW)).json).toEqual({
      isCorrectPassword: true,
      isAccountLocked: false,
    });
    const { json } = await enter("1234", REVIEW);
    expect(accountFor(json.accessToken)).toBe(REVIEW);
    expect(accountFor(json.refreshToken)).toBe(REVIEW);
    expect(emails).toEqual([]);
  });

  it("refuses anything else", async () => {
    await exists(REVIEW);
    expect((await request("1235", REVIEW)).json.isCorrectPassword).toBe(false);
    expect((await enter("1235", REVIEW)).json).toEqual({
      loginFailed: "incorrectOTP",
    });
  });

  it("never locks, so a reviewer can't be shut out", async () => {
    await exists(REVIEW);
    for (let i = 0; i < 6; i++) {
      await request("wrong", REVIEW);
      await enter("0000", REVIEW);
    }
    expect((await request("1234", REVIEW)).json.isCorrectPassword).toBe(true);
    expect((await enter("1234", REVIEW)).json.accessToken).toBeDefined();
  });
});
