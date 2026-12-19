const JoinWaitlist = require("../../waitlist/joinWaitlist");
const DbUtils = require("../../utils/databaseManager");
const { assertValidUpdates, conditionFailed } = require("../helpers");

// A fake DynamoDB document client: update creates the row, and honours
// attribute_not_exists the way DynamoDB does.
function fakeDynamoDB() {
  const rows = new Map();
  const id = ({ PK, SK }) => `${PK}|${SK}`;
  return {
    rows,
    update: jest.fn((params, done) => {
      const before = rows.get(id(params.Key));
      const guard = params.ConditionExpression?.match(/^attribute_not_exists\((.*)\)$/);
      if (guard && before?.[params.ExpressionAttributeNames[guard[1]]] !== undefined) {
        return done(conditionFailed());
      }
      const row = { ...params.Key };
      for (const part of params.UpdateExpression.replace(/^SET /, "").split(", ")) {
        const [name, value] = part.split(" = ");
        row[params.ExpressionAttributeNames[name]] = params.ExpressionAttributeValues[value];
      }
      rows.set(id(params.Key), row);
      done(null, {});
    }),
  };
}

let client, db, waitlist;
beforeEach(() => {
  client = fakeDynamoDB();
  db = new DbUtils(client, "table");
  jest.spyOn(db, "updateItem");
  waitlist = new JoinWaitlist(db);
});
afterEach(() => {
  assertValidUpdates(db);
  jest.restoreAllMocks();
});

const join = (body) =>
  waitlist.joinWaitlist(typeof body === "string" ? body : JSON.stringify(body));
const reply = ({ statusCode, body }) => ({ status: statusCode, json: JSON.parse(body) });
const row = (email) => client.rows.get(`waitlist|${email}`);

describe("joinWaitlist", () => {
  it("adds the address to the waitlist", async () => {
    expect(reply(await join({ email: "me@example.com" }))).toEqual({
      status: 200,
      json: { joined: true },
    });
    expect(row("me@example.com")).toEqual({
      PK: "waitlist",
      SK: "me@example.com",
      email: "me@example.com",
      joinedAt: expect.stringMatching(/^\d{4}-\d\d-\d\dT/),
      source: "website",
    });
  });

  it("tidies the address", async () => {
    await join({ email: "  Me@Example.com " });
    expect(row("me@example.com")).toBeDefined();
    expect(client.rows.size).toBe(1);
  });

  it("answers the same when the address is already on the list, and keeps when it first joined", async () => {
    await join({ email: "me@example.com" });
    const first = row("me@example.com").joinedAt;
    jest.spyOn(Date.prototype, "toISOString").mockReturnValue("2030-01-01T00:00:00.000Z");
    expect(reply(await join({ email: "me@example.com" }))).toEqual({
      status: 200,
      json: { joined: true },
    });
    expect(row("me@example.com").joinedAt).toBe(first);
    expect(client.rows.size).toBe(1);
  });

  it("only ever writes to the waitlist partition", async () => {
    await join({ email: "me@example.com", PK: "me@example.com", SK: "me@example.com" });
    for (const key of client.rows.keys()) expect(key.startsWith("waitlist|")).toBe(true);
  });

  it("stores nothing but the address, when and where it joined", async () => {
    await join({ email: "me@example.com", name: "Me", admin: true });
    expect(Object.keys(row("me@example.com")).sort()).toEqual(
      ["PK", "SK", "email", "joinedAt", "source"].sort(),
    );
  });

  it("saves nothing when the hidden field is filled, but answers the same", async () => {
    expect(reply(await join({ email: "bot@example.com", website: "spam" }))).toEqual({
      status: 200,
      json: { joined: true },
    });
    expect(client.rows.size).toBe(0);
  });

  it.each(["", " ", "me", "me@", "@example.com", "me@example", "me @example.com", 42, null])(
    "turns away %p",
    async (email) => {
      expect(reply(await join({ email }))).toEqual({ status: 400, json: "Invalid email" });
      expect(client.rows.size).toBe(0);
    },
  );

  it("turns away an address longer than 254 characters", async () => {
    const email = `${"a".repeat(250)}@example.com`;
    expect((await join({ email })).statusCode).toBe(400);
  });

  it.each([undefined, null, "", "not json", "[]", '"me@example.com"'])(
    "turns away a body that isn't a JSON object: %p",
    async (body) => {
      expect(reply(await waitlist.joinWaitlist(body))).toEqual({
        status: 400,
        json: "Invalid request",
      });
    },
  );

  it("answers 500 when the database fails, without saying why", async () => {
    client.update.mockImplementationOnce((params, done) => done(new Error("throttled")));
    jest.spyOn(console, "log").mockImplementation(() => {});
    expect(reply(await join({ email: "me@example.com" }))).toEqual({
      status: 500,
      json: "Request failed",
    });
  });

  it("lets the website call it from the browser", async () => {
    const { headers } = await join({ email: "me@example.com" });
    expect(headers["Access-Control-Allow-Origin"]).toBe("*");
  });
});
