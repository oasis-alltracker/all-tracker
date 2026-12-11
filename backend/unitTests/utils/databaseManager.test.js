const DbUtils = require("../../utils/databaseManager");

// The DynamoDB client, answering each query with the next page.
function mockClient(pages = [{ Items: [] }]) {
  const queue = [...pages];
  return {
    get: jest.fn((params, callback) => callback(null, { Item: {} })),
    query: jest.fn((params, callback) => callback(null, queue.shift())),
  };
}

const key = { PK: "a", SK: "b" };
const query = ["#pk = :pk", { "#pk": "PK" }, { ":pk": "a" }];

describe("getItem", () => {
  it("doesn't ask for a consistent read by default", async () => {
    const client = mockClient();
    await new DbUtils(client, "table").getItem(key);

    expect(client.get.mock.calls[0][0]).toEqual({
      Key: key,
      TableName: "table",
    });
  });

  it("asks for one when told to", async () => {
    const client = mockClient();
    await new DbUtils(client, "table").getItem(key, true);

    expect(client.get.mock.calls[0][0]).toEqual({
      Key: key,
      TableName: "table",
      ConsistentRead: true,
    });
  });
});

describe("queryAllItems", () => {
  const pages = [{ Items: [1], LastEvaluatedKey: key }, { Items: [2] }];

  it("doesn't ask for a consistent read by default", async () => {
    const client = mockClient(pages);
    const items = await new DbUtils(client, "table").queryAllItems(...query);

    expect(items).toEqual([1, 2]);
    expect(client.query).toHaveBeenCalledTimes(2);
    client.query.mock.calls.forEach(([params]) =>
      expect(params).not.toHaveProperty("ConsistentRead"),
    );
  });

  it("asks for one on every page when told to, without adding a filter", async () => {
    const client = mockClient(pages);
    await new DbUtils(client, "table").queryAllItems(...query, null, true);

    expect(client.query).toHaveBeenCalledTimes(2);
    client.query.mock.calls.forEach(([params]) => {
      expect(params.ConsistentRead).toBe(true);
      expect(params).not.toHaveProperty("FilterExpression");
    });
  });
});
