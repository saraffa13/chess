import { useState, type FormEvent } from "react";
import { db } from "../db";
import { url, key } from "../supabase-config";

export function Account({ name }: { name?: string }) {
  const [create, setCreate] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  if (!db || !url || !key)
    return (
      <p>
        Account access requires the Supabase project URL and publishable key.
      </p>
    );
  if (name)
    return (
      <>
        <p>
          Signed in as <strong>{name}</strong>. Completed reviews save to your
          private library.
        </p>
        <button
          className="primary"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            const result = await db!.auth.signOut({ scope: "local" });
            if (result.error) setError(result.error.message);
            setBusy(false);
          }}
        >
          Sign out
        </button>
        {error && <p role="alert">{error}</p>}
      </>
    );
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    const fields = new FormData(e.currentTarget);
    const username = String(fields.get("username")).trim().toLowerCase();
    const password = String(fields.get("password"));
    if (!/^[a-z0-9_]{3,24}$/.test(username)) {
      setError("Use 3–24 letters, numbers or underscores.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const credentials = {
        email: username + "@players.knightline.invalid",
        password,
      };
      if (create) {
        const settings = await fetch(url + "auth/v1/settings", {
          headers: { apikey: key! },
          cache: "no-store",
        });
        if (!settings.ok)
          throw Error("Unable to check account settings. Try again.");
        if (!(await settings.json()).mailer_autoconfirm)
          throw Error(
            "Registration is unavailable while Supabase email confirmation is enabled.",
          );
      }
      const result = create
        ? await db!.auth.signUp(credentials)
        : await db!.auth.signInWithPassword(credentials);
      if (result.error) {
        if (result.error.status === 429)
          throw Error("Too many attempts. Please wait and try again.");
        if (!create) throw Error("Incorrect username or password.");
        if (
          result.error.code === "user_already_exists" ||
          result.error.code === "email_exists"
        )
          throw Error("That username is taken. Try another or sign in.");
        throw Error(result.error.message);
      }
      if (!result.data.session)
        throw Error("Unable to start a session. Please try signing in.");
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Unable to connect. Please try again.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <div className="tabs">
        {["Sign in", "Create account"].map((text, i) => (
          <button
            key={text}
            className={create === !!i ? "on" : ""}
            disabled={busy}
            onClick={() => {
              setCreate(!!i);
              setError("");
            }}
          >
            {text}
          </button>
        ))}
      </div>
      <p>
        {create
          ? "Choose a username and password. No email is collected, so there’s no email password reset."
          : "Sign in to save your reviews and open them on other devices."}
      </p>
      <form key={String(create)} className="auth" onSubmit={submit}>
        <label>
          Username
          <input
            name="username"
            autoComplete="username"
            autoCapitalize="none"
            spellCheck={false}
            required
            minLength={3}
            maxLength={24}
            placeholder="Your username"
          />
        </label>
        {create && (
          <small>3–24 letters, numbers or underscores. Case insensitive.</small>
        )}
        <label>
          Password
          <input
            name="password"
            type="password"
            autoComplete={create ? "new-password" : "current-password"}
            required
            minLength={create ? 8 : 1}
            placeholder={create ? "At least 8 characters" : "Your password"}
          />
        </label>
        {error && <p role="alert">{error}</p>}
        <button className="primary wide" disabled={busy}>
          {busy ? "Please wait…" : create ? "Create account" : "Sign in"}
        </button>
      </form>
    </>
  );
}
