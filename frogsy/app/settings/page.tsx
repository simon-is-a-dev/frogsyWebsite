"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { supabase } from "../supabaseClient";
import NotificationManager from "../components/NotificationManager";
import ProfileManager from "../components/ProfileManager";
import ModalDialog from "../components/ModalDialog";
import { formatGenderIdentity, getAgeFromDateOfBirth } from "../utils/patientProfile";

const DEVELOPER_EMAIL = "simonswart91@gmail.com";
const GMAIL_COMPOSE_URL = `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(DEVELOPER_EMAIL)}&su=${encodeURIComponent("Frogsy feedback")}`;

function downloadCsv(content: string, fileName: string) {
  const blob = new Blob([content], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);

  try {
    link.click();
  } finally {
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}

function SettingsPageContent() {
  const [userId, setUserId] = useState<string | null>(null);
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [exportingProfile, setExportingProfile] = useState(false);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [deletePassword, setDeletePassword] = useState("");
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const router = useRouter();

  useEffect(() => {
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js");
    }
  }, []);

  useEffect(() => {
    let active = true;
    const getUser = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!active) return;
      if (user) {
        setUserId(user.id);
        setUserEmail(user.email ?? null);
        setCheckingAuth(false);
      } else {
        router.push("/login");
      }
    };
    void getUser();
    return () => {
      active = false;
    };
  }, [router]);

  const handleExportCSV = async () => {
    if (!userId) return;
    setExporting(true);
    try {
      const { data, error } = await supabase
        .from("pain_entries")
        .select("pain_date, pain_level, notes, created_at")
        .eq("user_id", userId)
        .order("pain_date", { ascending: false });

      if (error) throw error;
      if (!data || data.length === 0) {
        alert("No data to export yet!");
        setExporting(false);
        return;
      }

      const headers = ["Date", "Pain Level", "Notes", "Created At"];
      const csvRows = [headers.join(",")];
      data.forEach((row) => {
        const values = [
          row.pain_date,
          row.pain_level,
          `"${(row.notes || "").replace(/"/g, '""')}"`,
          row.created_at,
        ];
        csvRows.push(values.join(","));
      });

      const csvContent = csvRows.join("\n");
      downloadCsv(
        csvContent,
        `frogsy_data_export_${new Date().toISOString().split("T")[0]}.csv`
      );
    } catch (err) {
      console.error("Export failed:", err);
      alert("Failed to export data. Please try again.");
    } finally {
      setExporting(false);
    }
  };

  const handleExportProfileCSV = async () => {
    if (!userId) return;
    setExportingProfile(true);
    try {
      const { data, error } = await supabase
        .from("profiles")
        .select("date_of_birth, gender_identity, allergies")
        .eq("user_id", userId)
        .maybeSingle();

      if (error) throw error;
      if (!data) throw new Error("Patient profile was not found.");

      const dateOfBirth = data.date_of_birth ? String(data.date_of_birth) : "";
      const age = dateOfBirth ? getAgeFromDateOfBirth(dateOfBirth) : null;
      const values = [
        dateOfBirth,
        age === null ? "" : String(age),
        data.gender_identity ? formatGenderIdentity(data.gender_identity) : "",
        data.allergies ?? "",
      ];
      const escapeCsvValue = (value: string) => `"${value.replace(/"/g, '""')}"`;
      const csvContent = [
        ["Date of Birth", "Age", "Gender", "Allergies"].map(escapeCsvValue).join(","),
        values.map(escapeCsvValue).join(","),
      ].join("\n");
      downloadCsv(
        csvContent,
        `frogsy_profile_export_${new Date().toISOString().split("T")[0]}.csv`
      );
    } catch (err) {
      console.error("Profile export failed:", err);
      alert("Failed to export profile data. Please try again.");
    } finally {
      setExportingProfile(false);
    }
  };

  const handleDeleteAccount = async () => {
    if (!userId || !userEmail) return;
    if (!deletePassword) {
      setDeleteError("Please enter your password.");
      return;
    }
    setIsDeleting(true);
    setDeleteError(null);
    try {
      const { error: authError } = await supabase.auth.signInWithPassword({
        email: userEmail,
        password: deletePassword,
      });
      if (authError) {
        setDeleteError("Incorrect password. Please try again.");
        setIsDeleting(false);
        return;
      }
      const deleteResults = await Promise.all([
        supabase.from("pain_entries").delete().eq("user_id", userId),
        supabase.from("user_notification_preferences").delete().eq("user_id", userId),
        supabase.from("push_subscriptions").delete().eq("user_id", userId),
      ]);
      if (deleteResults.some(({ error }) => error)) {
        setDeleteError("Some account data could not be deleted. Please try again.");
        setIsDeleting(false);
        return;
      }
      const { error: signOutError } = await supabase.auth.signOut();
      if (signOutError) throw signOutError;
      router.push("/login");
    } catch (err) {
      console.error("Deletion failed:", err);
      setDeleteError("An unexpected error occurred. Please try again.");
      setIsDeleting(false);
    }
  };

  if (checkingAuth) {
    return (
      <div className="container">
        <div className="text-center">Loading settings...</div>
      </div>
    );
  }

  return (
    <div className="container settings-page">
      <div className="card settings-shell">
        <header className="settings-header settings-dashboard-header">
          <div>
            <div className="settings-eyebrow">FROGSY CONTROL ROOM</div>
            <h1>Settings</h1>
            <p className="settings-intro">Manage your care routine, reminders, account, and data.</p>
          </div>
          <div className="settings-header-actions">
            <button type="button" onClick={() => router.push("/main")} className="btn-secondary">
              Back to log
            </button>
          </div>
        </header>

        <div className="settings-dashboard">
          <section className="settings-panel settings-panel--profile" aria-labelledby="account-heading">
            <div className="settings-section-heading">
              <span className="settings-section-number">01</span>
              <div>
                <h2 id="account-heading">Patient profile</h2>
                <p>Keep your personal health details current.</p>
              </div>
            </div>
            {userId && <ProfileManager userId={userId} key={userId} />}
            <div className="settings-info-row">
              <span className="settings-info-label">Signed in as</span>
              <strong>{userEmail}</strong>
            </div>
            <div className="settings-account-actions">
              <button
                type="button"
                className="btn-secondary"
                onClick={() => window.open(GMAIL_COMPOSE_URL, "_blank", "noopener,noreferrer")}
              >
                Contact the developer
              </button>
              <button
                type="button"
                onClick={async () => {
                  await supabase.auth.signOut();
                  router.push("/login");
                }}
                className="btn-secondary settings-sign-out"
              >
                Sign Out
              </button>
            </div>
          </section>

          <section className="settings-panel" aria-labelledby="reminders-heading">
            <div className="settings-section-heading">
              <span className="settings-section-number">02</span>
              <div>
                <h2 id="reminders-heading">Daily reminders</h2>
                <p>Choose whether Frogsy reminds you to check in.</p>
              </div>
            </div>
            <NotificationManager userId={userId} key={userId || "anonymous"} />
          </section>

          <Link href="/treatment" className="settings-panel settings-treatment-card" aria-labelledby="treatment-heading">
            <div className="settings-section-heading">
              <span className="settings-section-number">03</span>
              <div>
                <h2 id="treatment-heading">Care &amp; treatment</h2>
                <p>Manage medications, diagnoses, and the links between them.</p>
              </div>
            </div>
            <div className="settings-treatment-content">
              <span className="settings-treatment-icon" aria-hidden="true">💊</span>
              <span>Open your treatment dashboard</span>
              <span className="settings-treatment-arrow" aria-hidden="true">→</span>
            </div>
          </Link>

          <section className="settings-panel" aria-labelledby="privacy-heading">
            <div className="settings-section-heading">
              <span className="settings-section-number">04</span>
              <div>
                <h2 id="privacy-heading">Privacy &amp; data</h2>
                <p>Export your records or permanently remove your account.</p>
              </div>
            </div>
            <div className="settings-data-actions">
              <button
                type="button"
                onClick={handleExportCSV}
                disabled={exporting}
                className="btn-secondary"
              >
                {exporting ? "Exporting..." : "Export pain logs"}
              </button>
              <button
                type="button"
                onClick={handleExportProfileCSV}
                disabled={exportingProfile}
                className="btn-secondary"
              >
                {exportingProfile ? "Exporting..." : "Export profile"}
              </button>
              <button
                type="button"
                onClick={() => setIsDeleteModalOpen(true)}
                className="btn-danger"
              >
                Delete account
              </button>
            </div>
          </section>
        </div>
      </div>

      {/* Delete Account Modal */}
      {isDeleteModalOpen && (
        <ModalDialog
          className="modal-backdrop"
          labelledBy="delete-account-heading"
          onClose={() => {
            if (!isDeleting) setIsDeleteModalOpen(false);
          }}
        >
          <div className="modal">
            <h3 id="delete-account-heading" style={{ color: "var(--color-error)" }}>Delete Account?</h3>
            <p style={{ marginBottom: "1rem" }}>
              This will <strong>permanently delete</strong> all your pain logs, settings, and
              reminders. This action cannot be undone.
            </p>
            <div style={{ marginBottom: "1rem" }}>
              <label
                htmlFor="delete-account-password"
                style={{
                  display: "block",
                  marginBottom: "0.5rem",
                  fontSize: "var(--text-xs)",
                  fontWeight: "bold",
                }}
              >
                Confirm your password to continue:
              </label>
              <input
                id="delete-account-password"
                type="password"
                value={deletePassword}
                onChange={(e) => setDeletePassword(e.target.value)}
                placeholder="Password"
                disabled={isDeleting}
                style={{
                  width: "100%",
                  padding: "10px",
                  borderRadius: "var(--radius-sm)",
                  border: "1px solid var(--color-border)",
                  marginBottom: "0.5rem",
                }}
              />
              {deleteError && (
                <div role="alert" style={{ color: "var(--color-error)", fontSize: "var(--text-xs)" }}>
                  {deleteError}
                </div>
              )}
            </div>
            <div className="calendar-log-actions">
              <button
                className="btn-secondary"
                onClick={() => setIsDeleteModalOpen(false)}
                disabled={isDeleting}
              >
                Cancel
              </button>
              <button
                className="btn-primary"
                onClick={handleDeleteAccount}
                disabled={isDeleting}
                style={{
                  background: "var(--color-error)",
                  borderColor: "var(--color-error)",
                  color: "white",
                }}
              >
                {isDeleting ? "Deleting..." : "Permanently Delete"}
              </button>
            </div>
          </div>
        </ModalDialog>
      )}
    </div>
  );
}

export default function SettingsPage() {
  return (
    <Suspense
      fallback={
        <div className="container">
          <div className="card">Loading...</div>
        </div>
      }
    >
      <SettingsPageContent />
    </Suspense>
  );
}
