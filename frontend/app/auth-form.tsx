"use client";
import { useState, type FormEvent } from "react";
import { supabase } from "./cart-store";

import { safeReturnPath } from "./account-navigation";

export function AuthForm({ returnTo, onSignedIn }: { returnTo: string; onSignedIn?: () => void }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [visible, setVisible] = useState(false);
  const [mode, setMode] = useState<"signIn" | "signUp">("signIn");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    if (!supabase) { setMessage("Sign-in is unavailable. Please try again later."); return; }
    setBusy(true); setMessage("");
    try {
      const redirect = new URL("/account", window.location.origin);
      redirect.searchParams.set("next", safeReturnPath(returnTo));
      const result = mode === "signIn"
        ? await supabase.auth.signInWithPassword({ email, password })
        : await supabase.auth.signUp({ email, password, options: { emailRedirectTo: redirect.toString() } });
      if (result.error) setMessage(result.error.message);
      else if (result.data.session) { setMessage("Signed in."); onSignedIn?.(); }
      else setMessage("Check your email for a confirmation link. After confirming, return here to sign in and continue.");
    } catch { setMessage("Unable to reach the authentication service. Please try again."); }
    finally { setBusy(false); }
  }
  return <form className="auth-form" onSubmit={submit} aria-busy={busy}>
    <h2>{mode === "signIn" ? "Sign in" : "Create your account"}</h2><p>{mode === "signIn" ? "Access your purchases and continue shopping." : "Keep your purchases and digital keys together."}</p>
    <label>Email<input type="email" autoComplete="email" required value={email} onChange={e => setEmail(e.target.value)} /></label>
    <label htmlFor="auth-password">Password</label><div className="password-field"><input id="auth-password" type={visible ? "text" : "password"} autoComplete={mode === "signIn" ? "current-password" : "new-password"} required value={password} onChange={e => setPassword(e.target.value)} /><button type="button" aria-pressed={visible} onClick={() => setVisible(!visible)}>{visible ? "Hide" : "Show"}</button></div>
    <div className="account-buttons"><button type="submit" disabled={busy}>{busy ? "Please wait…" : mode === "signIn" ? "Sign in" : "Register"}</button><button type="button" disabled={busy} onClick={() => { setMode(mode === "signIn" ? "signUp" : "signIn"); setMessage(""); }}>{mode === "signIn" ? "Create account" : "Already have an account? Sign in"}</button></div>
    <p role="status" aria-live="polite">{message}</p>
  </form>;
}
