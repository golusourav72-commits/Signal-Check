// Sends the review code through a Google Apps Script web app over HTTPS,
// because Render's free plan blocks the SMTP ports that Gmail needs.
function createMailer({ mailScriptUrl, mailScriptSecret }) {
  if (!mailScriptUrl || !mailScriptSecret) {
    console.warn("MAIL_SCRIPT_URL / MAIL_SCRIPT_SECRET not set — email OTP verification is disabled.");
    return null;
  }
  return async function sendOtpEmail(to, code) {
    const res = await fetch(mailScriptUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ secret: mailScriptSecret, to, code }),
      signal: AbortSignal.timeout(20000),
    });
    const data = await res.json().catch(() => null);
    if (!data?.ok) throw new Error(data?.error || `Mail script failed (HTTP ${res.status})`);
  };
}

module.exports = { createMailer };
