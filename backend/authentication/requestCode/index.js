const { DynamoDBDocument } = require("@aws-sdk/lib-dynamodb");
const { DynamoDB } = require("@aws-sdk/client-dynamodb");
const { SQS } = require("@aws-sdk/client-sqs");

const DbUtils = require("../../utils/databaseManager");

const tableName = process.env.ALL_TRACKER_TABLE_NAME;
const DB = DynamoDBDocument.from(new DynamoDB());
const dbService = new DbUtils(DB, tableName);

const {
  SignInCode,
  normalizeEmail,
  REVIEW_EMAIL,
} = require("../../utils/signInCode");
const signInCode = new SignInCode(dbService);

const sqs = new SQS();
const queueUrl = process.env.SEND_OTP_URL;

// Emails a 6-digit code to sign in (or up) with. The answer is the same whether
// or not the email has an account.
//   { sent: true } or { sent: false, reason: "wait" | "limit" }
module.exports.handler = async (event, context, callback) => {
  context.callbackWaitsForEmptyEventLoop = false;

  try {
    const email = normalizeEmail(JSON.parse(event.body)?.email);
    if (!email) {
      callback(null, response(400, "Invalid email"));
      return;
    }

    if (email === REVIEW_EMAIL) {
      callback(null, response(200, { sent: true }));
      return;
    }

    const { code, reason } = await signInCode.create(email);
    if (!code) {
      callback(null, response(200, { sent: false, reason }));
      return;
    }

    await sqs.sendMessage({
      MessageBody: JSON.stringify({ email: email, signInCode: code }),
      QueueUrl: queueUrl,
    });
    callback(null, response(200, { sent: true }));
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
