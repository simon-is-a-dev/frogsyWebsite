"use client";

import { type FormEvent, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import PatientProfileFields from "../components/PatientProfileFields";
import { getAgeFromDateOfBirth, getGenderIdentityValue } from "../utils/patientProfile";
import { supabase } from "../supabaseClient";

const STANDARD_GENDER_IDENTITIES = new Set([
  "female",
  "male",
  "non_binary",
  "prefer_not_to_say",
]);

export default function CompleteProfilePage() {
  const [userId, setUserId] = useState<string | null>(null);
  const [dateOfBirth, setDateOfBirth] = useState("");
  const [genderIdentity, setGenderIdentity] = useState("");
  const [genderDescription, setGenderDescription] = useState("");
  const [allergies, setAllergies] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const router = useRouter();

  useEffect(() => {
    let active = true;

    const loadProfile = async () => {
      try {
        const { data: { user }, error: userError } = await supabase.auth.getUser();
        if (userError) throw userError;
        if (!user) {
          router.replace("/login");
          return;
        }

        const { data: profile, error: profileError } = await supabase
          .from("profiles")
          .select("date_of_birth, gender_identity, allergies")
          .eq("user_id", user.id)
          .maybeSingle();
        if (profileError) throw profileError;

        if (!active) return;

        setUserId(user.id);
        setDateOfBirth(profile?.date_of_birth ? String(profile.date_of_birth) : "");
        setAllergies(profile?.allergies ?? "");

        const existingGender = profile?.gender_identity ?? "";
        if (STANDARD_GENDER_IDENTITIES.has(existingGender)) {
          setGenderIdentity(existingGender);
        } else if (existingGender) {
          setGenderIdentity("self_describe");
          setGenderDescription(existingGender);
        }
      } catch (loadError) {
        if (active) {
          setError(loadError instanceof Error ? loadError.message : "Unable to load your profile.");
        }
      } finally {
        if (active) setIsLoading(false);
      }
    };

    loadProfile();
    return () => {
      active = false;
    };
  }, [router]);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);

    if (getAgeFromDateOfBirth(dateOfBirth) === null) {
      setError("Please enter a valid date of birth that is not in the future.");
      return;
    }

    const submittedGender = getGenderIdentityValue(genderIdentity, genderDescription);
    if (!submittedGender || submittedGender.length > 100) {
      setError("Please select or describe your gender.");
      return;
    }

    if (allergies.length > 1000) {
      setError("Allergy details must be 1000 characters or fewer.");
      return;
    }

    if (!userId) {
      setError("Your account could not be verified. Please sign in again.");
      return;
    }

    setIsSaving(true);
    try {
      const { error: saveError } = await supabase
        .from("profiles")
        .upsert({
          user_id: userId,
          date_of_birth: dateOfBirth,
          gender_identity: submittedGender,
          allergies: allergies.trim() || null,
        }, { onConflict: "user_id" });
      if (saveError) throw saveError;

      router.replace("/main");
      router.refresh();
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Unable to save your profile.");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="page-wrapper">
      <div className="login-container">
        <div className="card">
          <h2 className="text-center mb-lg">Complete your profile</h2>
          <p className="text-center" style={{ marginBottom: "1.5rem" }}>
            Please add your date of birth and gender to continue. You can choose “Prefer not to say”.
          </p>

          {error && (
            <div className="error-message mb-md" role="alert">
              {error}
            </div>
          )}

          {isLoading ? (
            <p className="text-center">Loading profile...</p>
          ) : (
            <form onSubmit={handleSubmit}>
              <PatientProfileFields
                dateOfBirth={dateOfBirth}
                onDateOfBirthChange={setDateOfBirth}
                genderIdentity={genderIdentity}
                onGenderIdentityChange={setGenderIdentity}
                genderDescription={genderDescription}
                onGenderDescriptionChange={setGenderDescription}
                allergies={allergies}
                onAllergiesChange={setAllergies}
                disabled={isSaving}
              />
              <button
                type="submit"
                className="btn-primary"
                disabled={isSaving || !userId}
                style={{ width: "100%", marginTop: "1.5rem", padding: "1rem" }}
              >
                {isSaving ? "Saving..." : "Save and continue"}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
