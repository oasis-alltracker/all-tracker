const { DynamoDBDocument } = require("@aws-sdk/lib-dynamodb");
const { DynamoDB } = require("@aws-sdk/client-dynamodb");

const DbUtils = require("../../utils/databaseManager");

const tableName = process.env.ALL_TRACKER_TABLE_NAME;
const DB = DynamoDBDocument.from(new DynamoDB());
const dbService = new DbUtils(DB, tableName);

const { isDeviceID } = require("../../utils/deviceID");

// Whether this phone has a device password account, so the app knows to ask for
// the password rather than an email.  { exists: true | false }
module.exports.handler = async (event, context, callback) => {
  context.callbackWaitsForEmptyEventLoop = false;

  try {
    const deviceID = JSON.parse(event.body)?.deviceID;
    if (!isDeviceID(deviceID)) {
      callback(null, response(400, "Invalid device ID"));
      return;
    }

    const account = await dbService.getItem({ PK: deviceID, SK: deviceID });
    callback(
      null,
      response(200, { exists: Boolean(account?.Item?.hashedPassword) }),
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
