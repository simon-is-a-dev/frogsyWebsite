import { formatGenderIdentity, getAgeFromDateOfBirth } from "../app/utils/patientProfile";

describe("getAgeFromDateOfBirth", () => {
  it("increments age on the birthday", () => {
    expect(getAgeFromDateOfBirth("2000-06-15", new Date(2025, 5, 14))).toBe(24);
    expect(getAgeFromDateOfBirth("2000-06-15", new Date(2025, 5, 15))).toBe(25);
  });

  it("rejects invalid and future dates", () => {
    expect(getAgeFromDateOfBirth("2023-02-29", new Date(2025, 5, 15))).toBeNull();
    expect(getAgeFromDateOfBirth("2026-06-16", new Date(2025, 5, 15))).toBeNull();
  });
});

describe("formatGenderIdentity", () => {
  it("uses readable labels for stored options and preserves self-described values", () => {
    expect(formatGenderIdentity("non_binary")).toBe("Non-binary");
    expect(formatGenderIdentity("woman")).toBe("Female");
    expect(formatGenderIdentity("genderqueer")).toBe("genderqueer");
  });
});
