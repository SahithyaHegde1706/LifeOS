import { useEffect, useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { ApiError, apiRequest } from "../api/client";
import { useAuth, type AuthUser } from "../auth/AuthContext";
import AppIcon from "./AppIcon";

type NotificationPreferences = { habits: boolean; goals: boolean; planner: boolean };
type SettingsUser = AuthUser & { preferences: { timezone: string; notifications: NotificationPreferences } };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function parseSettingsUser(value: unknown): SettingsUser {
  if (!isRecord(value) || typeof value.id !== "string" || typeof value.name !== "string" || typeof value.email !== "string" ||
    typeof value.createdAt !== "string" || !isRecord(value.preferences) || typeof value.preferences.timezone !== "string" ||
    !isRecord(value.preferences.notifications) || typeof value.preferences.notifications.habits !== "boolean" ||
    typeof value.preferences.notifications.goals !== "boolean" || typeof value.preferences.notifications.planner !== "boolean") {
    throw new Error("The server returned invalid settings data.");
  }
  return value as SettingsUser;
}

function message(error: unknown): string {
  return error instanceof Error ? error.message : "The request could not be completed. Please retry.";
}

export default function SettingsPage() {
  const { user, updateUser, expireSession, logout } = useAuth();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [retry, setRetry] = useState(0);
  const [profile, setProfile] = useState({ name: user?.name ?? "", email: user?.email ?? "" });
  const [preferences, setPreferences] = useState({
    timezone: user?.preferences?.timezone ?? Intl.DateTimeFormat().resolvedOptions().timeZone ?? "UTC",
    notifications: user?.preferences?.notifications ?? { habits: true, goals: true, planner: true },
  });
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [saving, setSaving] = useState("");
  const [success, setSuccess] = useState("");
  const [actionError, setActionError] = useState("");

  useEffect(() => {
    let active = true;
    setLoading(true);
    setLoadError("");
    apiRequest("/settings").then((response) => {
      if (!isRecord(response) || response.success !== true) throw new Error("Settings could not be loaded.");
      const saved = parseSettingsUser(response.user);
      if (!active) return;
      updateUser(saved);
      setProfile({ name: saved.name, email: saved.email });
      setPreferences(saved.preferences);
    }).catch((error: unknown) => {
      if (!active) return;
      setLoadError(message(error));
      if (error instanceof ApiError && error.status === 401) expireSession();
    }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [expireSession, retry, updateUser]);

  const saveProfile = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSaving("profile"); setSuccess(""); setActionError("");
    try {
      const response = await apiRequest("/settings/profile", { method: "PATCH", body: { name: profile.name.trim(), email: profile.email.trim() } });
      if (!isRecord(response) || response.success !== true) throw new Error("Profile could not be saved.");
      const saved = parseSettingsUser(response.user);
      updateUser(saved); setProfile({ name: saved.name, email: saved.email }); setSuccess("Profile updated.");
    } catch (error) { setActionError(message(error)); if (error instanceof ApiError && error.status === 401) expireSession(); }
    finally { setSaving(""); }
  };

  const savePreferences = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSaving("preferences"); setSuccess(""); setActionError("");
    try {
      const response = await apiRequest("/settings/preferences", { method: "PATCH", body: preferences });
      if (!isRecord(response) || response.success !== true) throw new Error("Preferences could not be saved.");
      const saved = parseSettingsUser(response.user);
      updateUser(saved); setPreferences(saved.preferences); setSuccess("Preferences saved.");
    } catch (error) { setActionError(message(error)); if (error instanceof ApiError && error.status === 401) expireSession(); }
    finally { setSaving(""); }
  };

  const changePassword = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault(); setSuccess(""); setActionError("");
    if (newPassword !== confirmPassword) { setActionError("The new passwords do not match."); return; }
    if (new TextEncoder().encode(newPassword).length > 72) { setActionError("The new password must be 72 UTF-8 bytes or fewer."); return; }
    setSaving("password");
    try {
      await apiRequest("/settings/password", { method: "PATCH", body: { currentPassword, newPassword } });
      setCurrentPassword(""); setNewPassword(""); setConfirmPassword(""); setSuccess("Password updated.");
    } catch (error) { setActionError(message(error)); if (error instanceof ApiError && error.status === 401) expireSession(); }
    finally { setSaving(""); }
  };

  const signOut = async () => {
    setActionError("");
    try { await logout(); navigate("/login", { replace: true }); }
    catch (error) { setActionError(message(error)); }
  };

  if (loading) return <div className="settings-feedback" role="status">Loading your settings…</div>;
  if (loadError) return <div className="settings-feedback" role="alert"><p>{loadError}</p><button className="button button-quiet button-small" type="button" onClick={() => setRetry((value) => value + 1)}>Retry</button></div>;

  return (
    <section className="settings-page" aria-labelledby="settings-title">
      <header className="settings-heading"><div><span className="app-kicker">YOUR ACCOUNT, YOUR RHYTHM</span><h2 id="settings-title">Settings</h2><p>Manage your profile, time zone, and reminder preferences.</p></div></header>
      {success && <p className="settings-success" role="status">{success}</p>}
      {actionError && <p className="settings-error" role="alert">{actionError}</p>}

      <div className="settings-grid">
        <section className="settings-card">
          <div className="settings-card-heading"><span className="settings-icon"><AppIcon name="overview" size={17} /></span><div><h3>Profile</h3><p>Your LifeOS account details.</p></div></div>
          <form className="settings-form" onSubmit={saveProfile}>
            <label>Name<input required maxLength={80} autoComplete="name" value={profile.name} onChange={(event) => setProfile({ ...profile, name: event.target.value })} /></label>
            <label>Email<input required type="email" maxLength={254} autoComplete="email" value={profile.email} onChange={(event) => setProfile({ ...profile, email: event.target.value })} /></label>
            <button className="button button-primary button-small" type="submit" disabled={Boolean(saving)}>{saving === "profile" ? "Saving…" : "Save profile"}</button>
          </form>
        </section>

        <section className="settings-card">
          <div className="settings-card-heading"><span className="settings-icon"><AppIcon name="calendar" size={17} /></span><div><h3>Preferences</h3><p>These choices are saved to your account and used across LifeOS.</p></div></div>
          <form className="settings-form" onSubmit={savePreferences}>
            <label>Time zone<input required maxLength={100} value={preferences.timezone} onChange={(event) => setPreferences({ ...preferences, timezone: event.target.value })} placeholder="e.g. Asia/Calcutta" aria-describedby="settings-timezone-hint" /></label>
            <small id="settings-timezone-hint" className="settings-hint">Use an IANA time zone name. Your current browser zone is {Intl.DateTimeFormat().resolvedOptions().timeZone || "unknown"}.</small>
            <fieldset className="settings-checks"><legend>Reminder categories</legend>
              {([ ["habits", "Habit reminders"], ["goals", "Goal deadlines"], ["planner", "Planner tasks"] ] as const).map(([key, label]) => <label key={key}><input type="checkbox" checked={preferences.notifications[key]} onChange={(event) => setPreferences({ ...preferences, notifications: { ...preferences.notifications, [key]: event.target.checked } })} />{label}</label>)}
            </fieldset>
            <button className="button button-primary button-small" type="submit" disabled={Boolean(saving)}>{saving === "preferences" ? "Saving…" : "Save preferences"}</button>
          </form>
        </section>

        <section className="settings-card">
          <div className="settings-card-heading"><span className="settings-icon"><AppIcon name="settings" size={17} /></span><div><h3>Security</h3><p>Change the password for this account.</p></div></div>
          <form className="settings-form" onSubmit={changePassword}>
            <label>Current password<input required type="password" autoComplete="current-password" value={currentPassword} onChange={(event) => setCurrentPassword(event.target.value)} /></label>
            <label>New password<input required type="password" minLength={8} maxLength={72} autoComplete="new-password" value={newPassword} onChange={(event) => setNewPassword(event.target.value)} /></label>
            <label>Confirm new password<input required type="password" minLength={8} maxLength={72} autoComplete="new-password" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} /></label>
            <button className="button button-quiet button-small" type="submit" disabled={Boolean(saving)}>{saving === "password" ? "Updating…" : "Update password"}</button>
          </form>
        </section>

        <section className="settings-card settings-account-card">
          <div className="settings-card-heading"><span className="settings-icon"><AppIcon name="spark" size={17} /></span><div><h3>Account</h3><p>Signed in as {user?.email}.</p></div></div>
          <div className="settings-static-row"><span>Appearance</span><strong>Dark theme</strong><small>Dark is the current supported LifeOS theme.</small></div>
          <button className="button button-quiet button-small" type="button" onClick={() => void signOut()}>Sign out</button>
        </section>
      </div>
    </section>
  );
}
