// Contact form — client-side validation + mailto draft (no backend).
// If you later want inbox delivery without the visitor's mail client,
// swap this for Formspree or Resend — the form markup stays the same.

// TODO: replace with Bloom's real contact email address
const CONTACT_EMAIL = "hello@bloom.io";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function initContactForm() {
	const form = document.getElementById("contact-form");
	if (!form) return;

	const status = form.querySelector(".form-status");
	const fields = {
		name: form.querySelector("#name"),
		message: form.querySelector("#message"),
		email: form.querySelector("#email"),
	};
	const errors = {
		name: form.querySelector("[data-error-for='name']"),
		message: form.querySelector("[data-error-for='message']"),
		email: form.querySelector("[data-error-for='email']"),
	};

	function setError(key, message) {
		const el = errors[key];
		const field = fields[key].closest(".field");
		if (!el || !field) return;
		if (message) {
			el.textContent = message;
			el.classList.remove("hidden");
			field.classList.add("field--error");
		} else {
			el.textContent = "";
			el.classList.add("hidden");
			field.classList.remove("field--error");
		}
	}

	function validate() {
		const found = {};
		if (!fields.name.value.trim()) found.name = "Please enter your name.";
		const email = fields.email.value.trim();
		if (!email) found.email = "Please enter your email address.";
		else if (!EMAIL_RE.test(email)) found.email = "Please enter a valid email address.";
		if (!fields.message.value.trim()) found.message = "Please enter a message.";
		return found;
	}

	// Clear a field's error as soon as the visitor edits it
	Object.keys(fields).forEach((key) => {
		fields[key].addEventListener("input", () => setError(key, ""));
	});

	form.addEventListener("submit", (e) => {
		e.preventDefault();
		if (status) status.classList.add("hidden");

		const found = validate();
		Object.keys(errors).forEach((key) => setError(key, found[key] || ""));
		if (Object.keys(found).length > 0) return;

		const name = fields.name.value.trim();
		const subject = `Bloom website enquiry — ${name}`;
		const body = `Name: ${name}\nEmail: ${fields.email.value.trim()}\n\n${fields.message.value.trim()}`;

		window.location.href = `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(
			subject
		)}&body=${encodeURIComponent(body)}`;

		form.reset();
		if (status) {
			const link = status.querySelector("#status-mailto");
			if (link) {
				link.href = `mailto:${CONTACT_EMAIL}`;
				link.textContent = CONTACT_EMAIL;
			}
			status.classList.remove("hidden");
		}
	});
}

initContactForm();
