const UpdateToDo = require("../../tracker-task/toDos/updateToDo");
const GetTaskStats = require("../../tracker-task/taskStats/getTaskStats");

const user = { email: "test@example.com" };
const toDo = {
  name: "Call the bank",
  dateStamp: "20261209",
  description: "",
  isComplete: false,
  toDoID: "abc",
  completionDate: "20261210",
};

const mockDB = () => ({
  deleteItem: jest.fn().mockResolvedValue({}),
  putItem: jest.fn().mockResolvedValue({}),
});

const update = async (body, toDoID = "false-20261209-abc") => {
  const db = mockDB();
  const response = await new UpdateToDo(db).updateToDo(user, toDoID, body);
  return { db, response, row: db.putItem.mock.calls[0][0] };
};

describe("updateToDo", () => {
  it.each([true, false])(
    "keeps the live app's exact row (isComplete: %s)",
    async (isComplete) => {
      const { db, response, row } = await update({ ...toDo, isComplete });

      expect(response.statusCode).toBe(200);
      expect(db.deleteItem).toHaveBeenCalledWith({
        PK: "test@example.com-toDo",
        SK: "false-20261209-abc",
      });
      expect(row).toEqual({
        PK: "test@example.com-toDo",
        SK: `${isComplete}-20261209-abc`,
        name: "Call the bank",
        description: "",
        toDoID: "abc",
        dateStamp: "20261209",
        isComplete,
        completionDate: "20261210",
      });
    },
  );

  it.each([true, false])(
    "saves a let-go task as complete plus the status (sent isComplete: %s)",
    async (isComplete) => {
      const { row } = await update({ ...toDo, isComplete, status: "letGo" });

      expect(row.SK).toBe("true-20261209-abc");
      expect(row.isComplete).toBe(true);
      expect(row.status).toBe("letGo");
    },
  );

  it("brings it back when the live app unticks it", async () => {
    const { row } = await update(toDo, "true-20261209-abc");

    expect(row.SK).toBe("false-20261209-abc");
    expect(row).not.toHaveProperty("status");
  });

  it("ignores any other status", async () => {
    const { row } = await update({ ...toDo, status: "done" });
    expect(row).not.toHaveProperty("status");
    expect(row.isComplete).toBe(false);
  });
});

describe("getTaskStats", () => {
  // rows: to-do rows by SK prefix, e.g. "true-20261213".
  const stats = async (rows) => {
    const db = {
      queryItem: jest.fn().mockImplementation(async (e, n, values) => ({
        Items: rows[values[":sk"]] ?? [],
      })),
    };
    const response = await new GetTaskStats(db).getTaskStats(user, "20261213");
    expect(response.statusCode).toBe(200);
    return JSON.parse(response.body);
  };
  const letGo = { status: "letGo", completionDate: "20261213" };
  const done = { completionDate: "20261213" };

  it("counts ordinary tasks as before", async () => {
    const [sunday] = await stats({
      "true-20261213": [done],
      "false-20261213": [{}],
      "true-noDueDate": [done],
      "false-noDueDate": [{}],
    });
    expect(sunday).toEqual({ completionCount: 2, taskCount: 4 });
  });

  it("counts let-go tasks as neither done nor missed", async () => {
    const [sunday] = await stats({
      "true-20261213": [done, letGo],
      "true-noDueDate": [done, letGo],
    });
    expect(sunday).toEqual({ completionCount: 2, taskCount: 2 });
  });
});
