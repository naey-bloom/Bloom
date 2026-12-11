import type { APIRoute } from "astro";
import { Resend } from "resend";

export const prerender = false;

// Env — test-key fallback exists ONLY for local development (see .env)
const RESEND_API_KEY = import.meta.env.RESEND_API_KEY as string | undefined;
const CONTACT_EMAIL = import.meta.env.CONTACT_EMAIL as string | undefined;
// Sender shown on the email — hardcoded for now (test mode uses onboarding@resend.dev,
// which Resend requires without a verified domain). At go-live, swap to the client's
// verified sender, e.g. "Bloom Consulting <form@getbloom.com>"
const FROM_EMAIL = "Bloom Website <onboarding@resend.dev>";
const TURNSTILE_SECRET =
	(import.meta.env.TURNSTILE_SECRET_KEY as string | undefined) ??
	"1x0000000000000000000000000000000AA";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function json(data: Record<string, unknown>, status = 200) {
	return new Response(JSON.stringify(data), {
		status,
		headers: { "Content-Type": "application/json" },
	});
}

export const POST: APIRoute = async ({ request }) => {
	let body: Record<string, unknown>;
	try {
		body = (await request.json()) as Record<string, unknown>;
	} catch {
		return json({ ok: false, error: "Invalid request." }, 400);
	}

	const str = (v: unknown) => (typeof v === "string" ? v : "");
	const name = str(body.name).trim();
	const email = str(body.email).trim();
	const message = str(body.message).trim();
	const honeypot = str(body._honeypot);
	const token = str(body.token);

	// Honeypot: real users never see or fill this field. If it is filled,
	// the submitter is a bot — pretend success so it learns nothing.
	if (honeypot !== "") return json({ ok: true });

	// Time-trap: humans take at least a few seconds to fill in the form.
	const ts = Number(body._ts);
	if (!Number.isFinite(ts) || Date.now() - ts < 2500) return json({ ok: true });

	// Validate
	if (
		!name ||
		name.length > 100 ||
		!email ||
		!EMAIL_RE.test(email) ||
		email.length > 200 ||
		!message ||
		message.length > 5000
	) {
		return json({ ok: false, error: "Please check your details and try again." }, 400);
	}

	// Cloudflare Turnstile human check
	if (!token) {
		return json({ ok: false, error: "Spam check missing. Please refresh and try again." }, 400);
	}
	const verifyRes = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
		method: "POST",
		headers: { "Content-Type": "application/x-www-form-urlencoded" },
		body: new URLSearchParams({ secret: TURNSTILE_SECRET, response: token }),
	});
	const verify = (await verifyRes.json()) as { success?: boolean };
	if (!verify.success) {
		return json({ ok: false, error: "Spam check failed. Please refresh and try again." }, 400);
	}

	// Deliver via Resend
	if (!RESEND_API_KEY || !CONTACT_EMAIL) {
		console.error("Email service not configured: set RESEND_API_KEY and CONTACT_EMAIL in .env");
		return json(
			{ ok: false, error: "Email service is not configured yet. Please try again later." },
			500
		);
	}

	const resend = new Resend(RESEND_API_KEY);
	const { error } = await resend.emails.send({
		from: FROM_EMAIL,
		to: CONTACT_EMAIL,
		replyTo: email,
		subject: `Bloom website enquiry — ${name}`,
		text: `Name: ${name}\nEmail: ${email}\n\n${message}`,
	});

	if (error) {
		console.error("Resend delivery failed:", error);
		return json({ ok: false, error: "Message could not be sent. Please try again." }, 500);
	}

	return json({ ok: true });
};
