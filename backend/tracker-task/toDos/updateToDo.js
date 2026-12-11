const LET_GO = "letGo";

class UpdateToDo {
  constructor(db) {
    this.DB = db;
  }

  async updateToDo(user, toDoID, body) {
    try {
      var completionDate = "20240304";
      if (body.completionDate) {
        completionDate = body.completionDate;
      }
      await this.updateStatus(user.email, toDoID, body, completionDate);

      return {
        statusCode: 200,
        headers: {
          "Access-Control-Allow-Origin": "*",
          "Access-Control-Allow-Credentials": true,
        },
      };
    } catch (e) {
      console.log(e);
      return {
        statusCode: 500,
        body: JSON.stringify("Request failed"),
        headers: {
          "Access-Control-Allow-Origin": "*",
          "Access-Control-Allow-Credentials": true,
        },
      };
    }
  }

  async updateStatus(email, toDoID, toDo, completionDate) {
    const deleteKey = { PK: `${email}-toDo`, SK: `${toDoID}` };
    await this.DB.deleteItem(deleteKey);

    // "Let it go": a task the user decided not to do. Saved as complete so the
    // live app, which only knows done and not done, takes it off the list too.
    // Unticking it (a later update without the status) brings it back.
    const isLetGo = toDo.status === LET_GO;
    const isComplete = isLetGo ? true : toDo.isComplete;

    const data = {
      PK: `${email}-toDo`,
      SK: `${isComplete}-${toDo.dateStamp}-${toDo.toDoID}`,
      description: toDo.description,
      name: toDo.name,
      toDoID: toDo.toDoID,
      dateStamp: toDo.dateStamp,
      isComplete: isComplete,
      completionDate: completionDate,
    };
    if (isLetGo) {
      data.status = LET_GO;
    }

    await this.DB.putItem(data);
  }
}
module.exports = UpdateToDo;
module.exports.LET_GO = LET_GO;
