const { setup, appleToken } = require("./harness");
const { table, call, accountFor, google, googleSays } = setup();

const apple = (claims, sign) =>
  call("loginApple", { token: appleToken(claims, sign) });

describe("loginApple", () => {
  it("signs in with a genuine token for this app", async () => {
    const { status, json } = await apple();
    expect(status).toBe(200);
    expect(Object.keys(json).sort()).toEqual(["accessToken", "refreshToken"]);
    expect(accountFor(json.accessToken)).toBe("me@example.com");
    expect(accountFor(json.refreshToken)).toBe("me@example.com");
  });

  it("creates an account with no password", async () => {
    await apple();
    expect(table.row("me@example.com")).toMatchObject({ isSetupComplete: false });
    expect(table.row("me@example.com").hashedPassword).toBeUndefined();
  });

  it("works with Apple's hidden emails", async () => {
    const email = "abc@privaterelay.appleid.com";
    expect(accountFor((await apple({ email })).json.accessToken)).toBe(email);
  });

  it("ignores capitals in the email", async () => {
    const { json } = await apple({ email: "Me@Example.com" });
    expect(accountFor(json.accessToken)).toBe("me@example.com");
  });

  it("returns to an existing account without changing it", async () => {
    await apple();
    table.edit("me@example.com", "me@example.com", { isSetupComplete: true });
    const before = table.row("me@example.com");
    await apple();
    expect(table.row("me@example.com")).toEqual(before);
    expect(table.size()).toBe(1);
  });

  it.each([
    ["made for another app", { aud: "com.someone.else" }, "apple"],
    ["made for several apps, not this one", { aud: ["a.b", "c.d"] }, "apple"],
    ["with no app", { aud: undefined }, "apple"],
    ["not from Apple", { iss: "https://evil.example.com" }, "apple"],
    ["that has expired", { exp: 1 }, "apple"],
    ["with no email", { email: undefined }, "apple"],
    ["signed by someone else", {}, "stranger"],
    ["signed with Apple's public key", {}, "hmac"],
    ["not signed", {}, "none"],
  ])("refuses a token %s", async (label, claims, sign) => {
    const { status, json } = await apple(claims, sign);
    expect(status).toBeGreaterThanOrEqual(400);
    expect(json?.accessToken).toBeUndefined();
    expect(table.size()).toBe(0);
  });

  it.each([["not a token"], [""], [undefined]])(
    "refuses %j",
    async (token) => {
      const { status } = await call("loginApple", { token });
      expect(status).toBe(500);
      expect(table.size()).toBe(0);
    },
  );
});

describe("loginGoogle", () => {
  const login = () => call("loginGoogle", { token: "google-token" });

  it("signs in with a verified email", async () => {
    googleSays({ email: "Me@Example.com", email_verified: true });
    const { status, json } = await login();
    expect(status).toBe(200);
    expect(accountFor(json.accessToken)).toBe("me@example.com");
    expect(accountFor(json.refreshToken)).toBe("me@example.com");
  });

  it("only accepts tokens made for this app", async () => {
    googleSays({ email: "me@example.com", email_verified: true });
    await login();
    expect(google).toHaveBeenCalledWith({
      idToken: "google-token",
      audience:
        "43771055341-4cm2hvtpuo1sdjrbddoduopuqpvgm77i.apps.googleusercontent.com",
    });
  });

  it("returns to an existing account without changing it", async () => {
    googleSays({ email: "me@example.com", email_verified: true });
    await login();
    const before = table.row("me@example.com");
    await login();
    expect(table.row("me@example.com")).toEqual(before);
    expect(table.size()).toBe(1);
  });

  it("shares one account with Apple for the same email", async () => {
    googleSays({ email: "me@example.com", email_verified: true });
    await login();
    const { json } = await apple();
    expect(accountFor(json.accessToken)).toBe("me@example.com");
    expect(table.size()).toBe(1);
  });

  it.each([
    ["an unverified email", { email: "me@example.com", email_verified: false }],
    ["no email", { email_verified: true }],
    ["nothing", undefined],
  ])("refuses %s", async (label, payload) => {
    googleSays(payload);
    const { status, json } = await login();
    expect(status).toBeGreaterThanOrEqual(400);
    expect(json?.accessToken).toBeUndefined();
    expect(table.size()).toBe(0);
  });

  it("refuses a token Google rejects", async () => {
    google.mockRejectedValue(new Error("Wrong recipient"));
    expect((await login()).status).toBe(500);
    expect(table.size()).toBe(0);
  });
});
