// Optional email alert for new enquiries, via the Resend HTTP API (no npm packages).
// Enabled when RESEND_API_KEY and NOTIFY_EMAIL are set; otherwise does nothing.
export function makeNotifier(env = process.env) {
  const key = env.RESEND_API_KEY;
  const to = env.NOTIFY_EMAIL;
  if (!key || !to) return null;
  const from = env.MAIL_FROM || 'Mizan Store <onboarding@resend.dev>';
  return async function notifyEnquiry(e) {
    try {
      const r = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          from,
          to: to.split(',').map((s) => s.trim()),
          reply_to: e.email || undefined,
          subject: `New Mizan enquiry from ${e.name}`,
          text: `Name: ${e.name}\nPhone: ${e.phone || '-'}\nEmail: ${e.email || '-'}\n\n${e.message}\n\nManage: https://mizanmovement.com/admin`,
        }),
        signal: AbortSignal.timeout(10_000),
      });
      if (!r.ok) console.error('enquiry email failed:', r.status, await r.text());
    } catch (err) {
      console.error('enquiry email error:', err.message);
    }
  };
}
