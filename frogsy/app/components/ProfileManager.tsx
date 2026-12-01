"use client";

import { type FormEvent, useEffect, useState } from "react";
import PatientProfileFields from "./PatientProfileFields";
import { getAgeFromDateOfBirth, getGenderIdentityValue } from "../utils/patientProfile";
import { supabase } from "../supabaseClient";

const STANDARD_GENDER_IDENTITIES = new Set([
  "female",
  "male",
  "non_binary",
  "prefer_not_to_say",
]);

export default function ProfileManager({ userId }: { userId: string }) {
  const [dateOfBirth, setDateOfBirth] = useState("");
  const [genderIdentity, setGenderIdentity] = useState("");
  const [genderDescription, setGenderDescription] = useState("");
  const [allergies, setAllergies] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    let active = true;

    const loadProfile = async () => {
      try {
        const { data: profile, error: profileError } = await supabase
          .from("profiles")
          .select("date_of_birth, gender_identity, allergies")
          .eq("user_id", userId)
          .maybeSingle();
        if (profileError) throw profileError;
        if (!profile) throw new Error("Your profile could not be found.");
        if (!active) return;

        setDateOfBirth(profile.date_of_birth ? String(profile.date_of_birth) : "");
        setAllergies(profile.allergies ?? "");

        const existingGender = profile.gender_identity ?? "";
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
  }, [userId]);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setSuccess(null);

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

    setIsSaving(true);
    try {
      const { data, error: saveError } = await supabase
        .from("profiles")
        .update({
          date_of_birth: dateOfBirth,
          gender_identity: submittedGender,
          allergies: allergies.trim() || null,
        })
        .eq("user_id", userId)
        .select("user_id")
        .maybeSingle();
      if (saveError) throw saveError;
      if (!data) throw new Error("Your profile was not updated.");

      setGenderIdentity(
        STANDARD_GENDER_IDENTITIES.has(submittedGender) ? submittedGender : "self_describe"
      );
      if (!STANDARD_GENDER_IDENTITIES.has(submittedGender)) {
        setGenderDescription(submittedGender);
      }
      setSuccess("Profile updated.");
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Unable to save your profile.");
    } finally {
      setIsSaving(false);
    }
  };

  if (isLoading) {
    return <p>Loading profile...</p>;
  }

  return (
    <form onSubmit={handleSubmit}>
      {error && <div className="error-message mb-md" role="alert">{error}</div>}
      {success && <div className="success-message mb-md" role="status">{success}</div>}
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
      <button type="submit" className="btn-primary" disabled={isSaving} style={{ marginTop: "1rem" }}>
        {isSaving ? "Saving..." : "Save profile"}
      </button>
    </form>
  );
}
