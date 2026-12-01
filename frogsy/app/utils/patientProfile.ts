export function getGenderIdentityValue(identity: string, description: string) {
  return identity === "self_describe" ? description.trim() : identity;
}

export function formatGenderIdentity(identity: string) {
  const labels: Record<string, string> = {
    female: "Female",
    woman: "Female",
    male: "Male",
    man: "Male",
    non_binary: "Non-binary",
    prefer_not_to_say: "Prefer not to say",
  };

  return labels[identity] ?? identity;
}

export function getTodayDateString() {
  const today = new Date();
  const year = today.getFullYear();
  const month = String(today.getMonth() + 1).padStart(2, "0");
  const day = String(today.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function getAgeFromDateOfBirth(dateOfBirth: string, today = new Date()) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateOfBirth);
  if (!match) return null;

  const [, yearText, monthText, dayText] = match;
  const year = Number(yearText);
  const month = Number(monthText);
  const day = Number(dayText);
  const birthDate = new Date(0);
  birthDate.setFullYear(year, month - 1, day);
  birthDate.setHours(0, 0, 0, 0);

  if (
    birthDate.getFullYear() !== year ||
    birthDate.getMonth() !== month - 1 ||
    birthDate.getDate() !== day
  ) {
    return null;
  }

  const todayDate = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  if (birthDate > todayDate) return null;

  let age = today.getFullYear() - year;
  if (
    today.getMonth() < month - 1 ||
    (today.getMonth() === month - 1 && today.getDate() < day)
  ) {
    age -= 1;
  }

  return age;
}
