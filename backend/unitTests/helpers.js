// DynamoDB rejects an update whose placeholders don't match its expression
// exactly: one missing, one unused, or an empty values object. A plain mock
// wouldn't notice, so check each call the way DynamoDB would.
function assertValidUpdate(expression, key, names, values, condition) {
  const text = `${expression} ${condition ?? ""}`;
  const used = (prefix) =>
    [...new Set(text.match(new RegExp(`${prefix}\\w+`, "g")) ?? [])].sort();

  if (values !== undefined && Object.keys(values).length === 0) {
    throw new Error("ExpressionAttributeValues must not be empty");
  }
  expect(Object.keys(names).sort()).toEqual(used("#"));
  expect(Object.keys(values ?? {}).sort()).toEqual(used(":"));
  Object.values(values ?? {}).forEach((value) =>
    expect(value).not.toBeUndefined(),
  );
}

function assertValidUpdates(db) {
  db.updateItem.mock.calls.forEach((call) => assertValidUpdate(...call));
}

function conditionFailed() {
  const error = new Error("The conditional request failed");
  error.name = "ConditionalCheckFailedException";
  return error;
}

module.exports = { assertValidUpdates, conditionFailed };
