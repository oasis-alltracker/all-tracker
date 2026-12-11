// Builds updateItem arguments from { attribute: value }. null removes the
// attribute. values is undefined when there are none, since DynamoDB rejects an
// empty object.
function buildUpdate(fields) {
  const names = {};
  const values = {};
  const sets = [];
  const removes = [];

  Object.entries(fields).forEach(([field, value]) => {
    names[`#${field}`] = field;
    if (value === null) {
      removes.push(`#${field}`);
    } else {
      sets.push(`#${field} = :${field}`);
      values[`:${field}`] = value;
    }
  });

  const expression = [
    sets.length && `SET ${sets.join(", ")}`,
    removes.length && `REMOVE ${removes.join(", ")}`,
  ]
    .filter(Boolean)
    .join(" ");

  return {
    expression,
    names,
    values: sets.length ? values : undefined,
  };
}

module.exports = { buildUpdate };
