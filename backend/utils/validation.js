// A "YYYYMMDD" day. The app sends these already worked out from its own app day
// (4 am rollover, local time), so never derive one from the server's clock.
function isDateStamp(value) {
  return typeof value === "string" && /^\d{8}$/.test(value);
}

// One line of text, up to maxLength once trimmed. May be blank.
function isShortLine(value, maxLength) {
  return (
    typeof value === "string" &&
    value.trim().length <= maxLength &&
    !/[\r\n]/.test(value.trim())
  );
}

function isBlank(value) {
  return typeof value !== "string" || value.trim() === "";
}

module.exports = { isDateStamp, isShortLine, isBlank };
