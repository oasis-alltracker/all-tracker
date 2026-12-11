const { setup, SECRET } = require("./harness");
const { call, accountFor, jwt } = setup();

const EMAIL = "me@example.com";
const sign = (options, secret = SECRET) =>
  jwt.sign({ email: EMAIL }, secret, options);
const refresh = (headers) => call("refreshToken", {}, headers);
const bearer = (token) => ({ Authorization: `Bearer ${token}` });

const BAD = [
  ["expired", () => sign({ expiresIn: -1 })],
  ["signed by someone else", () => sign({ expiresIn: "1h" }, "other")],
  [
    "tampered with",
    () => {
      const [head, , tail] = sign({ expiresIn: "1h" }).split(".");
      const body = Buffer.from('{"email":"victim@example.com"}');
      return [head, body.toString("base64url"), tail].join(".");
    },
  ],
  ["unsigned", () => jwt.sign({ email: EMAIL }, "", { algorithm: "none" })],
  ["nonsense", () => "abc"],
  ["empty", () => ""],
];

describe("authenticateToken (guards every other route)", () => {
  it("accepts a valid token", () => {
    expect(accountFor(sign({ expiresIn: "1h" }))).toBe(EMAIL);
  });

  it.each(BAD)("refuses one that's %s", (label, token) => {
    expect(accountFor(token())).toBeUndefined();
  });

  it("refuses a missing or malformed header", () => {
    const { authenticateToken } = require("../../utils/authenticateToken");
    expect(authenticateToken({})).toBeNull();
    expect(authenticateToken({ Authorization: "Bearer" })).toBeNull();
    expect(authenticateToken({ Authorization: sign({}) })).toBeNull();
  });
});

describe("refreshToken", () => {
  it("swaps a refresh token for a 48-hour access token", async () => {
    const { status, json } = await refresh(bearer(sign({ expiresIn: "100d" })));
    expect(status).toBe(200);
    expect(Object.keys(json)).toEqual(["accessToken"]);
    expect(accountFor(json.accessToken)).toBe(EMAIL);
    const { iat, exp } = jwt.decode(json.accessToken);
    expect((exp - iat) / 3600).toBe(48);
  });

  it.each(BAD)("refuses one that's %s", async (label, token) => {
    const { status, json, replies } = await refresh(bearer(token()));
    expect(status).toBe(401);
    expect(json).toBe("Unauthorized");
    expect(replies).toBe(1);
  });

  it("refuses a missing header", async () => {
    expect(await refresh({})).toEqual({
      status: 401,
      json: "Unauthorized",
      replies: 1,
    });
  });
});
