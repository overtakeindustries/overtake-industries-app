const DEFAULT_ADMIN_EMAIL = "overtakeindustry@gmail.com";

export function adminEmails() {
  const raw = process.env.ADMIN_EMAILS?.trim() || DEFAULT_ADMIN_EMAIL;
  return raw
    .split(",")
    .map((email) => email.trim().toLowerCase())
    .filter(Boolean);
}

export function isAdminEmail(email: string | null | undefined) {
  if (!email) return false;
  return adminEmails().includes(email.trim().toLowerCase());
}
