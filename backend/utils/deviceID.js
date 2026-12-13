// Accounts are keyed by device ID for device sign-in and by email everywhere
// else, in the same table. So an email must never pass as a device ID: it would
// open (or create) that person's account with only a password, no proof they own
// the email. Real device IDs are UUIDs on iOS and hex on Android, with no "@".
function isDeviceID(value) {
  return (
    typeof value === "string" && value.trim() !== "" && !value.includes("@")
  );
}

module.exports = { isDeviceID };
