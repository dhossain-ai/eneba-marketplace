"use client";

import { useState } from "react";

export function Newsletter() {
  const [message, setMessage] = useState("");
  return <form className="footer-newsletter" onSubmit={event => {
    event.preventDefault();
    // Browser email validation runs before submit. No storage or network request.
    event.currentTarget.reset();
    setMessage("Demo complete! You have not been subscribed. No email was stored or sent.");
  }}>
    <label htmlFor="newsletter-email">A little more play in your inbox</label>
    <p id="newsletter-hint">Try our newsletter demo. No subscription, no emails sent.</p>
    <div className="newsletter-controls">
      <input id="newsletter-email" name="email" type="email" required maxLength={254}
        autoComplete="email" placeholder="Your email address" aria-describedby="newsletter-hint"
        onChange={() => setMessage("")} />
      <button type="submit">Subscribe</button>
    </div>
    <p className="newsletter-status" role="status">{message}</p>
  </form>;
}
