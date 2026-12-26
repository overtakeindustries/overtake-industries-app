"use client";

import { useEffect, useState } from "react";

export function AdminSecurity() {
  const [enabled, setEnabled] = useState(false);
  const [secret, setSecret] = useState("");
  const [qr, setQr] = useState("");
  const [recovery, setRecovery] = useState<string[]>([]);
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    fetch("/api/admin/2fa")
      .then(async (response) => {
        const data = (await response.json()) as { enabled?: boolean };
        setEnabled(Boolean(data.enabled));
      })
      .catch(() => setError("Could not load 2FA status."));
  }, []);

  async function post(action: string) {
    setError("");
    setNotice("");
    const response = await fetch("/api/admin/2fa", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action, code }),
    });
    const data = (await response.json()) as {
      error?: string;
      secret?: string;
      qrSvg?: string;
      recoveryCodes?: string[];
      enabled?: boolean;
    };
    if (!response.ok) throw new Error(data.error || "Could not update 2FA.");
    return data;
  }

  return (
    <section className="mt-6 space-y-6">
      <div className="border border-white/10 bg-[#121212] p-4">
        <h2 className="text-2xl font-extrabold">Two-factor authentication</h2>
        <p className="mt-2 text-sm text-white/65">Optional TOTP 2FA for this admin login. Use an authenticator app. Recovery codes are shown once.</p>
        <p className="mt-3 text-sm font-bold">{enabled ? "2FA is enabled." : "2FA is off."}</p>
        {error ? <p className="mt-3 text-sm text-danger">{error}</p> : null}
        {notice ? <p className="mt-3 text-sm text-white/80">{notice}</p> : null}
        {!enabled ? (
          <button
            type="button"
            className="btn btn-primary mt-4"
            onClick={async () => {
              try {
                const data = await post("setup");
                setSecret(data.secret || "");
                setQr(data.qrSvg || "");
                setRecovery(data.recoveryCodes || []);
              } catch (setupError) {
                setError(setupError instanceof Error ? setupError.message : "Could not start 2FA setup.");
              }
            }}
          >
            Start 2FA setup
          </button>
        ) : null}
        {qr ? <div className="mt-4 w-48 bg-white p-2" dangerouslySetInnerHTML={{ __html: qr }} /> : null}
        {secret ? <p className="mt-3 break-all text-sm">Secret: {secret}</p> : null}
        {recovery.length > 0 ? (
          <ul className="mt-3 space-y-1 text-sm">
            {recovery.map((entry) => (
              <li key={entry}>{entry}</li>
            ))}
          </ul>
        ) : null}
        <label className="mt-4 block">
          <span className="field-label">Authenticator code</span>
          <input className="field" value={code} onChange={(event) => setCode(event.target.value)} />
        </label>
        <div className="mt-3 grid grid-cols-2 gap-2">
          <button
            type="button"
            className="btn btn-primary"
            onClick={async () => {
              try {
                await post("enable");
                setEnabled(true);
                setNotice("2FA is now enabled.");
              } catch (enableError) {
                setError(enableError instanceof Error ? enableError.message : "Could not enable 2FA.");
              }
            }}
          >
            Enable 2FA
          </button>
          <button
            type="button"
            className="btn btn-ghost"
            onClick={async () => {
              try {
                await post("disable");
                setEnabled(false);
                setNotice("2FA is off.");
              } catch (disableError) {
                setError(disableError instanceof Error ? disableError.message : "Could not disable 2FA.");
              }
            }}
          >
            Disable 2FA
          </button>
        </div>
      </div>
      <div className="border border-white/10 bg-[#121212] p-4">
        <h2 className="text-2xl font-extrabold">Backup export</h2>
        <p className="mt-2 text-sm text-white/65">Download a JSON snapshot of events, RSVPs, waitlists, subscribers, inquiries, vendor applications, sponsorship applications, and site settings. Password hashes and secrets are excluded.</p>
        <a className="btn btn-primary mt-4" href="/api/admin/backup">
          Download backup
        </a>
      </div>
    </section>
  );
}
