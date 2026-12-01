import { getInitialDiagnosisName } from "../app/utils/diagnosis";

describe("getInitialDiagnosisName", () => {
  it("ignores missing and placeholder values", () => {
    expect(getInitialDiagnosisName(undefined)).toBeNull();
    expect(getInitialDiagnosisName("")).toBeNull();
    expect(getInitialDiagnosisName("Not sure")).toBeNull();
  });

  it("trims a selected diagnosis", () => {
    expect(getInitialDiagnosisName("  Fibromyalgia  ")).toBe("Fibromyalgia");
  });
});
