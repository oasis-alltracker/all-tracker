// The ID (SK) of the season the user is in, or undefined before their first.
//
// The user row has it. Accounts from before it was stored there fall back to
// the most recently created season row. Don't use SK order for this: two seasons
// started on the same day sort by their random IDs.
//
// Reads are consistent because the app starts a season and then updates it right
// away; a stale read would miss the new one.
async function getCurrentSeasonID(db, email) {
  const response = await db.getItem({ PK: `${email}`, SK: `${email}` }, true);
  if (response?.Item?.seasonID) {
    return response.Item.seasonID;
  }

  const seasons = await db.queryAllItems(
    "#pk = :pk",
    { "#pk": "PK" },
    { ":pk": `${email}-season` },
    null,
    true,
  );
  const latest = seasons.reduce(
    (newest, season) =>
      !newest || season.createdAt > newest.createdAt ? season : newest,
    undefined,
  );
  return latest?.SK;
}

module.exports = { getCurrentSeasonID };
