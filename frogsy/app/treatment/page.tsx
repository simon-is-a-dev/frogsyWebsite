"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { supabase } from "../supabaseClient";
import DiagnosisManager from "../components/DiagnosisManager";
import MedicationManager from "../components/MedicationManager";

export default function TreatmentPage() {
  const [userId, setUserId] = useState<string | null>(null);
  const [checkingAuth, setCheckingAuth] = useState(true);
  const router = useRouter();

  useEffect(() => {
    let active = true;
    const getUser = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!active) return;
      if (user) {
        setUserId(user.id);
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

  if (checkingAuth) {
    return (
      <div className="container">
        <div className="text-center">Loading care &amp; treatment...</div>
      </div>
    );
  }

  return (
    <main className="container treatment-page">
      <div className="card treatment-shell">
        <header className="treatment-header">
          <div>
            <div className="settings-eyebrow">FROGSY CARE DASHBOARD</div>
            <h1>Care &amp; Treatment</h1>
            <p>Keep your medications and diagnoses organized in one place.</p>
          </div>
          <div className="treatment-header-actions">
            <Link href="/settings" className="btn-secondary">Settings</Link>
            <button type="button" className="btn-primary" onClick={() => router.push("/main")}>
              Back to log
            </button>
          </div>
        </header>

        <div className="treatment-grid">
          <section className="treatment-panel" aria-label="Manage medications">
            <MedicationManager userId={userId} />
          </section>
          <section className="treatment-panel" aria-label="Manage diagnoses">
            <DiagnosisManager userId={userId} />
          </section>
        </div>
      </div>
    </main>
  );
}
