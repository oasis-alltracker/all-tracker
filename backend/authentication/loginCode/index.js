const jwt = require("jsonwebtoken");

const { DynamoDBDocument } = require("@aws-sdk/lib-dynamodb");
const { DynamoDB } = require("@aws-sdk/client-dynamodb");

const DbUtils = require("../../utils/databaseManager");

const tableName = process.env.ALL_TRACKER_TABLE_NAME;
const DB = DynamoDBDocument.from(new DynamoDB());
const dbService = new DbUtils(DB, tableName);

const UserDB = require("../../utils/userDB");
const userDB = new UserDB(dbService);

const {
  SignInCode,
  normalizeEmail,
  REVIEW_EMAIL,
  REVIEW_CODE,
} = require("../../utils/signInCode");
const signInCode = new SignInCode(dbService);

const ACCESS_TOKEN_SECRET = process.env.ACCESS_TOKEN_SECRET;

// Signs in with an emailed code, creating the account the first time. Having
// the code proves they own the email, as with Apple and Google, so it opens the
// same account and isn't affected by password locks.
//   { accessToken, refreshToken } or
//   { loginFailed: "incorrectCode" | "expired" | "tooManyTries" }
module.exports.handler = async (event, context, callback) => {
  context.callbackWaitsForEmptyEventLoop = false;

  try {
    const body = JSON.parse(event.body);
    const email = normalizeEmail(body?.email);
    if (!email) {
      callback(null, response(400, "Invalid email"));
      return;
    }

    const loginFailed =
      email === REVIEW_EMAIL
        ? body.code === REVIEW_CODE
          ? null
          : "incorrectCode"
        : await signInCode.check(email, body.code);
    if (loginFailed) {
      callback(null, response(200, { loginFailed }));
      return;
    }

    await userDB.userExistsOrCreateUser(email);
    const token = (expiresIn) =>
      jwt.sign({ email: email }, ACCESS_TOKEN_SECRET, { expiresIn });
    callback(
      null,
      response(200, {
        accessToken: token("48h"),
        refreshToken: token("100d"),
      }),
    );
  } catch (e) {
    console.log(e);
    callback(null, response(500, "Request failed"));
  }
};

function response(statusCode, body) {
  return {
    statusCode,
    body: JSON.stringify(body),
    headers: {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Credentials": true,
    },
  };
}
