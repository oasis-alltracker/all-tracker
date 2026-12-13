// The email with a sign-in code. Written here rather than as an SES template,
// so it goes out with each deploy and dev can't change production's.
//
// Styled like the app's terms screen: cream page, serif headline, white card.
// Apple Mail loads the app's fonts; Gmail falls back to Georgia and Helvetica.
// It stays light in dark mode, as the sign-in screens do (Gmail's apps may
// still darken it).
const COLORS = {
  background: "#faf8f4",
  surface: "#ffffff",
  border: "#ece7de",
  text: "#2a2825",
  muted: "#6b6660", // darker than the app's muted grey, for small text
};
const SERIF = "'Cormorant Garamond', Georgia, 'Times New Roman', serif";
const SANS = "'DM Sans', Helvetica, Arial, sans-serif";

function signInCodeEmail(code) {
  const intro = "Here's your code to sign in to Oasis:";
  const note =
    "It works for 10 minutes. If you didn't ask for it, you can ignore this email.";

  const text = `${intro} ${code}\n\n${note}`;

  const html = `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="color-scheme" content="light only">
    <meta name="supported-color-schemes" content="light only">
    <link href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,300;0,400;1,400&family=DM+Sans:wght@300;400;500&display=swap" rel="stylesheet">
    <style>
      :root { color-scheme: light only; }
      body { margin: 0; padding: 0; background: ${COLORS.background}; }
    </style>
  </head>
  <body style="margin:0;padding:0;background:${COLORS.background};">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${COLORS.background}" style="background:${COLORS.background};">
      <tr>
        <td align="center" style="padding:64px 24px 72px;">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:480px;">
            <tr>
              <td align="center" style="font-family:${SERIF};font-weight:300;font-size:40px;line-height:48px;letter-spacing:8px;color:${COLORS.text};">oasis</td>
            </tr>
            <tr>
              <td align="center" style="padding:48px 8px 0;font-family:${SERIF};font-style:italic;font-size:26px;line-height:34px;color:${COLORS.text};">${intro}</td>
            </tr>
            <tr>
              <td align="center" style="padding:28px 0 0;">
                <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${COLORS.surface}" style="background:${COLORS.surface};border:1px solid ${COLORS.border};border-radius:22px;">
                  <tr>
                    <td align="center" style="padding:32px 16px;font-family:${SANS};font-weight:500;font-size:40px;line-height:48px;letter-spacing:12px;color:${COLORS.text};">${code}</td>
                  </tr>
                </table>
              </td>
            </tr>
            <tr>
              <td align="center" style="padding:28px 16px 0;font-family:${SANS};font-weight:300;font-size:15px;line-height:24px;color:${COLORS.muted};">${note}</td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;

  return { subject: `Your Oasis code is ${code}`, text, html };
}

module.exports = { signInCodeEmail };
