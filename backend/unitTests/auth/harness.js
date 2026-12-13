// Runs the real sign-in handlers, password hashing and tokens against an
// in-memory table. Only the outside world is replaced: DynamoDB, the email
// queue, Apple's public keys and Google's verifier.
const crypto = require("crypto");

const SECRET = "test-secret";

// Conditions joined by AND: exists, doesn't exist, equals, or is less than.
function conditionHolds(params, row) {
  const names = params.ExpressionAttributeNames;
  const values = params.ExpressionAttributeValues;
  return (params.ConditionExpression ?? "")
    .split(" AND ")
    .filter(Boolean)
    .every((test) => {
      const exists = test.match(/^attribute_(not_)?exists\((.*)\)$/);
      if (exists) {
        const there = row?.[names[exists[2]] ?? exists[2]] !== undefined;
        return exists[1] ? !there : there;
      }
      const [, name, operator, value] = test.match(/^(#\w+) (=|<) (:\w+)$/);
      const now = row?.[names[name]];
      if (now === undefined) return false;
      return operator === "=" ? now === values[value] : now < values[value];
    });
}

// The slice of the DynamoDB client the sign-in code uses, callback style.
function fakeTable() {
  const rows = new Map();
  const id = ({ PK, SK }) => `${PK}|${SK}`;
  const copy = (row) => (row ? structuredClone(row) : undefined);
  const client = {
    get: ({ Key }, done) => done(null, { Item: copy(rows.get(id(Key))) }),
    put: ({ Item }, done) => {
      rows.set(id(Item), copy(Item));
      done(null, {});
    },
    delete: ({ Key }, done) => {
      rows.delete(id(Key));
      done(null, {});
    },
    // Creates the row if it's missing, as DynamoDB does.
    update: (params, done) => {
      const before = rows.get(id(params.Key));
      if (!conditionHolds(params, before)) {
        const error = new Error("The conditional request failed");
        error.name = "ConditionalCheckFailedException";
        return done(error);
      }
      const row = copy(before) ?? { ...params.Key };
      const names = params.ExpressionAttributeNames;
      const value = (term) =>
        term.startsWith(":")
          ? params.ExpressionAttributeValues[term]
          : row[names[term]];
      const [, action, list] = params.UpdateExpression.match(/^(SET|REMOVE) (.*)$/);
      for (const part of list.split(", ")) {
        if (action === "REMOVE") {
          delete row[names[part]];
          continue;
        }
        const [target, terms] = part.split(" = ");
        row[names[target]] = terms
          .split(" + ")
          .map(value)
          .reduce((a, b) => a + b);
      }
      rows.set(id(params.Key), row);
      done(null, {});
    },
  };
  return {
    client,
    row: (PK, SK = PK) => copy(rows.get(id({ PK, SK }))),
    set: (row) => rows.set(id(row), copy(row)),
    edit: (PK, SK, changes) =>
      rows.set(id({ PK, SK }), { ...rows.get(id({ PK, SK })), ...changes }),
    size: () => rows.size,
    clear: () => rows.clear(),
  };
}

const apple = crypto.generateKeyPairSync("rsa", { modulusLength: 2048 });
const stranger = crypto.generateKeyPairSync("rsa", { modulusLength: 2048 });

// An Apple identity token. `sign` picks how: genuinely, or one of the forgeries.
function appleToken(claims, sign = "apple") {
  const encode = (value) => Buffer.from(JSON.stringify(value)).toString("base64url");
  const alg = { none: "none", hmac: "HS256" }[sign] ?? "RS256";
  const body = `${encode({ alg, kid: "key" })}.${encode({
    iss: "https://appleid.apple.com",
    aud: "com.oasistracker",
    email: "me@example.com",
    exp: Math.floor(Date.now() / 1000) + 600,
    ...claims,
  })}`;
  const pem = apple.publicKey.export({ type: "spki", format: "pem" });
  const signature = {
    none: () => "",
    hmac: () => crypto.createHmac("sha256", pem).update(body).digest("base64url"),
    stranger: () =>
      crypto.sign("sha256", Buffer.from(body), stranger.privateKey).toString("base64url"),
    apple: () =>
      crypto.sign("sha256", Buffer.from(body), apple.privateKey).toString("base64url"),
  }[sign]();
  return `${body}.${signature}`;
}

function setup() {
  process.env.ACCESS_TOKEN_SECRET = SECRET;
  process.env.ALL_TRACKER_TABLE_NAME = "table";
  process.env.SEND_OTP_URL = "queue";

  const table = fakeTable();
  const emails = []; // queued: { email } and an otp, tempPassword or signInCode
  const google = jest.fn();
  const sent = []; // what SES was asked to send

  jest.doMock(
    "@aws-sdk/lib-dynamodb",
    () => ({ DynamoDBDocument: { from: () => table.client } }),
    { virtual: true },
  );
  jest.doMock("@aws-sdk/client-dynamodb", () => ({ DynamoDB: class {} }), {
    virtual: true,
  });
  jest.doMock(
    "@aws-sdk/client-sqs",
    () => ({
      SQS: class {
        async sendMessage({ MessageBody }) {
          emails.push(JSON.parse(MessageBody));
        }
      },
    }),
    { virtual: true },
  );
  jest.doMock(
    "@aws-sdk/client-ses",
    () => ({
      SES: class {
        async sendEmail(params) {
          sent.push(params);
        }
        async sendTemplatedEmail(params) {
          sent.push(params);
        }
      },
    }),
    { virtual: true },
  );
  // Real bcrypt, with fewer rounds so the tests are quick.
  jest.doMock("bcryptjs", () => {
    const bcrypt = jest.requireActual("bcryptjs");
    return { ...bcrypt, hash: (value) => bcrypt.hash(value, 4) };
  });
  jest.doMock("jwks-rsa", () => () => ({
    getSigningKey: (kid, done) =>
      done(null, {
        getPublicKey: () => apple.publicKey.export({ type: "spki", format: "pem" }),
      }),
  }));
  jest.doMock("google-auth-library", () => ({
    OAuth2Client: class {
      verifyIdToken(params) {
        return google(params);
      }
    },
  }));

  const jwt = require("jsonwebtoken");
  const handlers = {};

  // Calls a route as API Gateway would. `json` is the parsed response body.
  async function call(route, body, headers = {}) {
    handlers[route] ??= require(`../../authentication/${route}/index.js`).handler;
    const replies = [];
    const event = {
      headers,
      body: typeof body === "string" ? body : JSON.stringify(body),
    };
    const returned = await handlers[route](event, {}, (error, reply) =>
      replies.push(reply),
    );
    const reply = replies[0] ?? returned;
    return {
      status: reply.statusCode,
      json: reply.body ? JSON.parse(reply.body) : undefined,
      replies: replies.length,
    };
  }

  // Whose account a token opens, checked by the code every other route uses.
  const { authenticateToken } = require("../../utils/authenticateToken");
  const accountFor = (token) =>
    authenticateToken({ Authorization: `Bearer ${token}` })?.email;

  beforeEach(() => {
    table.clear();
    emails.length = 0;
    sent.length = 0;
    google.mockReset();
    jest.spyOn(console, "log").mockImplementation(() => {});
  });
  afterEach(() => jest.restoreAllMocks());

  return {
    table,
    emails,
    sent,
    google,
    call,
    accountFor,
    jwt,
    googleSays: (payload) =>
      google.mockResolvedValue({ getPayload: () => payload }),
  };
}

module.exports = { setup, appleToken, SECRET };
