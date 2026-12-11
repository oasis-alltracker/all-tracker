const { setup, appleToken } = require("./harness");
const { table, call, accountFor, jwt, googleSays, emails } = setup();

const IPHONE = "5F8A1C2E-9B7D-4E3F-A6C5-0D1B2A3F4E5C";
const ANDROID = "a1b2c3d4e5f60718";
const login = (deviceID, password = "hunter2") =>
  call("loginDevice", { deviceID, password });

describe("loginDevice: the live app's exact contract", () => {
  it.each([["iPhone", IPHONE], ["Android", ANDROID]])(
    "creates an account on a new %s",
    async (label, id) => {
      const { status, json } = await login(id);

      expect(status).toBe(200);
      expect(json).toEqual({
        isCorrectPassword: true,
        isAccountLocked: false,
        accessToken: expect.any(String),
        refreshToken: expect.any(String),
      });
      expect(accountFor(json.accessToken)).toBe(id);
      expect(accountFor(json.refreshToken)).toBe(id);
      expect(table.row(id)).toMatchObject({ isSetupComplete: false });
    },
  );

  it("never stores the password itself", async () => {
    await login(IPHONE, "hunter2");
    expect(JSON.stringify(table.row(IPHONE))).not.toContain("hunter2");
    expect(table.row(IPHONE).hashedPassword).toMatch(/^\$2/);
  });

  it("gives tokens lasting 48 hours and 100 days", async () => {
    const { json } = await login(IPHONE);
    const life = (token) => {
      const { iat, exp } = jwt.decode(token);
      return (exp - iat) / 3600;
    };
    expect(life(json.accessToken)).toBe(48);
    expect(life(json.refreshToken)).toBe(2400);
  });

  it("lets someone back in with the right password", async () => {
    await login(IPHONE);
    const { json } = await login(IPHONE);
    expect(json.isCorrectPassword).toBe(true);
    expect(accountFor(json.accessToken)).toBe(IPHONE);
  });

  it("turns away the wrong password, with no tokens", async () => {
    await login(IPHONE);
    const { status, json } = await login(IPHONE, "wrong");
    expect(status).toBe(200);
    expect(json).toEqual({ isCorrectPassword: false, isAccountLocked: false });
    expect(table.row(IPHONE).failedAttempts).toBe(1);
  });

  it("treats passwords as case-sensitive", async () => {
    await login(IPHONE, "Secret");
    expect((await login(IPHONE, "secret")).json.isCorrectPassword).toBe(false);
  });

  it("forgets wrong tries after a right one", async () => {
    await login(IPHONE);
    await login(IPHONE, "wrong");
    await login(IPHONE, "wrong");
    await login(IPHONE);
    expect(table.row(IPHONE).failedAttempts).toBe(0);
  });

  it("locks on the fourth wrong try, even for the right password", async () => {
    await login(IPHONE);
    const locked = [];
    for (let i = 0; i < 4; i++) {
      locked.push((await login(IPHONE, "wrong")).json.isAccountLocked);
    }
    expect(locked).toEqual([false, false, false, true]);

    const { json } = await login(IPHONE);
    expect(json).toEqual({ isCorrectPassword: false, isAccountLocked: true });
  });

  it("suspends an account locked twice", async () => {
    await login(IPHONE);
    table.edit(IPHONE, IPHONE, { infractionCount: 2 });
    expect((await login(IPHONE)).json).toEqual({
      isCorrectPassword: false,
      isAccountLocked: true,
      isAccountSuspended: true,
    });
  });

  it("still lets in old accounts with no infraction count", async () => {
    await login(IPHONE);
    table.edit(IPHONE, IPHONE, { infractionCount: undefined });
    expect((await login(IPHONE)).json.isCorrectPassword).toBe(true);
    expect(table.row(IPHONE).infractionCount).toBe(0);
  });

  it("keeps two devices apart", async () => {
    await login(IPHONE, "one");
    await login(ANDROID, "two");
    expect((await login(IPHONE, "two")).json.isCorrectPassword).toBe(false);
  });

  it("touches only that device's row", async () => {
    await login(IPHONE);
    await login(IPHONE);
    await login(IPHONE, "wrong");
    expect(table.size()).toBe(1);
  });

  it("fails cleanly on a malformed request", async () => {
    expect((await call("loginDevice", "not json")).status).toBe(500);
    expect((await call("loginDevice", { deviceID: IPHONE })).status).toBe(500);
    expect(table.size()).toBe(0);
  });
});

describe("loginDevice: an email address is never a device", () => {
  const VICTIM = "victim@example.com";

  it.each([
    VICTIM,
    "Victim@Example.com",
    " victim@example.com ",
    "abc123@privaterelay.appleid.com",
    "test@test.com",
    "victim@example.com-habit",
    "@",
  ])("refuses %j and creates nothing", async (id) => {
    const { status, json } = await login(id);
    expect(status).toBe(400);
    expect(JSON.stringify(json)).not.toContain("oken");
    expect(table.size()).toBe(0);
  });

  it.each([[undefined], [null], [""], ["  "], [5], [{}], [["x"]]])(
    "refuses the non-ID %j",
    async (id) => {
      expect((await login(id)).status).toBe(400);
      expect(table.size()).toBe(0);
    },
  );

  // The attack: claim someone's email before they sign up, then wait.
  it.each([
    [
      "Google",
      () => {
        googleSays({ email: VICTIM, email_verified: true });
        return call("loginGoogle", { token: "t" });
      },
    ],
    ["Apple", () => call("loginApple", { token: appleToken({ email: VICTIM }) })],
  ])("can't plant a password on a future %s account", async (label, signUp) => {
    await login(VICTIM, "attacker");
    const { json } = await signUp();
    expect(accountFor(json.accessToken)).toBe(VICTIM);

    expect(table.row(VICTIM).hashedPassword).toBeUndefined();
    expect((await login(VICTIM, "attacker")).status).toBe(400);
  });

  it("can't skip the emailed code on an email account", async () => {
    await call("requestOTP", { email: VICTIM, password: "theirs" });
    expect(emails).toHaveLength(1);
    expect((await login(VICTIM, "theirs")).status).toBe(400);
  });
});
