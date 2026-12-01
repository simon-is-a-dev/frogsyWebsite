import { getAgeFromDateOfBirth, getTodayDateString } from "../utils/patientProfile";

type PatientProfileFieldsProps = {
  dateOfBirth: string;
  onDateOfBirthChange: (value: string) => void;
  genderIdentity: string;
  onGenderIdentityChange: (value: string) => void;
  genderDescription: string;
  onGenderDescriptionChange: (value: string) => void;
  allergies: string;
  onAllergiesChange: (value: string) => void;
  disabled?: boolean;
};

export default function PatientProfileFields({
  dateOfBirth,
  onDateOfBirthChange,
  genderIdentity,
  onGenderIdentityChange,
  genderDescription,
  onGenderDescriptionChange,
  allergies,
  onAllergiesChange,
  disabled = false,
}: PatientProfileFieldsProps) {
  const age = getAgeFromDateOfBirth(dateOfBirth);

  return (
    <>
      <div className="form-group" style={{ marginTop: "1rem" }}>
        <label className="form-label" htmlFor="dateOfBirth" style={{ marginBottom: "0.5rem", display: "block" }}>
          Date of birth *
        </label>
        <input
          id="dateOfBirth"
          type="date"
          max={getTodayDateString()}
          value={dateOfBirth}
          onChange={(event) => onDateOfBirthChange(event.target.value)}
          required
          disabled={disabled}
        />
        {age !== null && (
          <p className="text-muted" style={{ marginTop: "0.5rem", fontSize: "var(--text-xs)" }}>
            Age: {age}
          </p>
        )}
      </div>

      <div className="form-group" style={{ marginTop: "1rem" }}>
        <label className="form-label" htmlFor="genderIdentity" style={{ marginBottom: "0.5rem", display: "block" }}>
          Gender *
        </label>
        <select
          id="genderIdentity"
          value={genderIdentity}
          onChange={(event) => onGenderIdentityChange(event.target.value)}
          required
          disabled={disabled}
          style={{
            width: "100%",
            padding: "10px",
            borderRadius: "var(--radius-sm)",
            border: "1px solid var(--color-border)",
            fontFamily: "inherit",
            fontSize: "var(--text-md)",
            background: "var(--color-bg)",
          }}
        >
          <option value="">Select an option</option>
          <option value="female">Female</option>
          <option value="male">Male</option>
          <option value="non_binary">Non-binary</option>
          <option value="self_describe">Another identity</option>
          <option value="prefer_not_to_say">Prefer not to say</option>
        </select>
        {genderIdentity === "self_describe" && (
          <input
            type="text"
            aria-label="Describe your gender identity"
            placeholder="Describe your gender identity"
            value={genderDescription}
            onChange={(event) => onGenderDescriptionChange(event.target.value)}
            maxLength={100}
            required
            disabled={disabled}
            style={{ marginTop: "0.5rem" }}
          />
        )}
      </div>

      <div className="form-group" style={{ marginTop: "1rem" }}>
        <label className="form-label" htmlFor="allergies" style={{ marginBottom: "0.5rem", display: "block" }}>
          Known allergies (optional)
        </label>
        <textarea
          id="allergies"
          value={allergies}
          onChange={(event) => onAllergiesChange(event.target.value)}
          maxLength={1000}
          disabled={disabled}
          rows={2}
          style={{
            width: "100%",
            padding: "10px",
            borderRadius: "var(--radius-sm)",
            border: "1px solid var(--color-border)",
            fontFamily: "inherit",
            fontSize: "var(--text-md)",
            background: "var(--color-bg)",
          }}
        />
      </div>
    </>
  );
}
