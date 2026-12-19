const { DynamoDBDocument } = require("@aws-sdk/lib-dynamodb");
const { DynamoDB } = require("@aws-sdk/client-dynamodb");

const DbUtils = require("../utils/databaseManager");

const tableName = process.env.ALL_TRACKER_TABLE_NAME;
const DB = DynamoDBDocument.from(new DynamoDB());
const dbService = new DbUtils(DB, tableName);

const JoinWaitlist = require("./joinWaitlist");
const joinWaitlist = new JoinWaitlist(dbService);

// The website's "Join the list" form. Public: no sign-in, and it never
// touches accounts. Its role can only write items in the waitlist partition.
module.exports.handler = async (event, context, callback) => {
  context.callbackWaitsForEmptyEventLoop = false;
  var response;

  if (event.httpMethod == "POST") {
    response = await joinWaitlist.joinWaitlist(event.body);
  }

  callback(null, response);
};
