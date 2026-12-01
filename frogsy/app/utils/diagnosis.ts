export function getInitialDiagnosisName(value: unknown): string | null {
  if (typeof value !== "string") return null;

  const name = value.trim();
  if (!name || name.toLowerCase() === "not sure") return null;

  return name;
}
