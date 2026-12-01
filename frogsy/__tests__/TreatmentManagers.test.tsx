import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import DiagnosisManager from "../app/components/DiagnosisManager";
import MedicationManager from "../app/components/MedicationManager";
import { createMockQuery, type MockResponses } from "../test-utils/mockSupabase";

const mockFrom = jest.fn();
const mockDbResponses: Record<string, MockResponses> = {};
const mockQueries: Record<string, ReturnType<typeof createMockQuery>> = {};

jest.mock("../app/supabaseClient", () => ({
  supabase: {
    from: (table: string) => mockFrom(table),
  },
}));

beforeEach(() => {
  jest.clearAllMocks();
  Object.keys(mockDbResponses).forEach((key) => delete mockDbResponses[key]);
  Object.keys(mockQueries).forEach((key) => delete mockQueries[key]);
  mockFrom.mockImplementation((table: string) => {
    const query = createMockQuery(mockDbResponses[table]);
    mockQueries[table] = query;
    return query;
  });
  jest.spyOn(window, "confirm").mockReturnValue(true);
});

afterEach(() => {
  jest.restoreAllMocks();
});

const medication = {
  id: "med-1",
  name: "Ibuprofen",
  dosage: "200 mg",
  frequency: "Daily",
};

const diagnosis = {
  id: "diagnosis-1",
  name: "Migraine",
  description: "Recurring headaches",
  diagnosed_at: "2024-06-10",
};

describe("medication manager UI", () => {
  it("adds a medication and displays its dose and schedule", async () => {
    const addedMedication = {
      ...medication,
      id: "med-2",
      name: "Naproxen",
      dosage: "250 mg",
      frequency: "Twice daily",
    };
    mockDbResponses.medications = {
      select: { data: [], error: null },
      insert: { data: [addedMedication], error: null },
    };
    render(<MedicationManager userId="test-user" />);

    fireEvent.change(screen.getByLabelText("Medication name"), {
      target: { value: "Naproxen" },
    });
    fireEvent.change(screen.getByLabelText(/Dosage/), {
      target: { value: "250 mg" },
    });
    fireEvent.change(screen.getByLabelText(/Frequency/), {
      target: { value: "Twice daily" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Add medication" }));

    expect(await screen.findByText("Naproxen")).toBeInTheDocument();
    expect(screen.getByText("250 mg")).toBeInTheDocument();
    expect(screen.getByText("Twice daily")).toBeInTheDocument();
    expect(mockQueries.medications.insert).toHaveBeenCalledWith([
      {
        user_id: "test-user",
        name: "Naproxen",
        dosage: "250 mg",
        frequency: "Twice daily",
      },
    ]);
  });

  it("does not submit a medication without a name", async () => {
    mockDbResponses.medications = { select: { data: [], error: null } };
    render(<MedicationManager userId="test-user" />);

    await screen.findByText("No active medications yet");

    expect(screen.getByRole("button", { name: "Add medication" })).toBeDisabled();
    expect(mockQueries.medications.insert).not.toHaveBeenCalled();
  });

  it("updates a medication and reflects the saved values", async () => {
    mockDbResponses.medications = {
      select: { data: [medication], error: null },
      update: { data: null, error: null },
    };
    render(<MedicationManager userId="test-user" />);

    const item = await screen.findByRole("listitem");
    fireEvent.click(within(item).getByRole("button", { name: "Edit" }));
    fireEvent.change(screen.getByPlaceholderText("Medication name"), {
      target: { value: "Ibuprofen XR" },
    });
    fireEvent.change(within(item).getByPlaceholderText("e.g. 200 mg"), {
      target: { value: "400 mg" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));

    expect(await screen.findByText("Ibuprofen XR")).toBeInTheDocument();
    expect(mockQueries.medications.update).toHaveBeenCalledWith({
      name: "Ibuprofen XR",
      dosage: "400 mg",
      frequency: "Daily",
    });
  });

  it("archives a medication only after confirmation", async () => {
    mockDbResponses.medications = {
      select: { data: [medication], error: null },
      update: { data: null, error: null },
    };
    render(<MedicationManager userId="test-user" />);

    const item = await screen.findByRole("listitem");
    fireEvent.click(within(item).getByRole("button", { name: "Delete Ibuprofen" }));

    await waitFor(() => expect(screen.queryByText("Ibuprofen")).not.toBeInTheDocument());
    expect(window.confirm).toHaveBeenCalledWith(
      "Are you sure you want to remove this medication? It will remain in past logs."
    );
    expect(mockQueries.medications.update).toHaveBeenCalledWith({
      archived_at: expect.any(String),
    });
    expect(mockQueries.medications.delete).not.toHaveBeenCalled();
  });

  it("does not archive a medication if deletion is cancelled", async () => {
    jest.spyOn(window, "confirm").mockReturnValue(false);
    mockDbResponses.medications = { select: { data: [medication], error: null } };
    render(<MedicationManager userId="test-user" />);

    const item = await screen.findByRole("listitem");
    fireEvent.click(within(item).getByRole("button", { name: "Delete Ibuprofen" }));

    expect(mockQueries.medications.update).not.toHaveBeenCalled();
    expect(screen.getByText("Ibuprofen")).toBeInTheDocument();
  });

  it("offers a permanent-delete fallback when archiving fails", async () => {
    mockDbResponses.medications = {
      select: { data: [medication], error: null },
      update: { data: null, error: { message: "missing archived_at" } },
      delete: { data: null, error: null },
    };
    jest.spyOn(console, "error").mockImplementation(() => {});
    render(<MedicationManager userId="test-user" />);

    const item = await screen.findByRole("listitem");
    fireEvent.click(within(item).getByRole("button", { name: "Delete Ibuprofen" }));

    await waitFor(() => expect(screen.queryByText("Ibuprofen")).not.toBeInTheDocument());
    expect(window.confirm).toHaveBeenNthCalledWith(
      2,
      "History preservation requires a database update (missing 'archived_at'). Delete permanently instead?"
    );
    expect(mockQueries.medications.delete).toHaveBeenCalled();
  });

  it("keeps a medication visible if the permanent-delete fallback fails", async () => {
    mockDbResponses.medications = {
      select: { data: [medication], error: null },
      update: { data: null, error: { message: "missing archived_at" } },
      delete: { data: null, error: { message: "delete failed" } },
    };
    jest.spyOn(console, "error").mockImplementation(() => {});
    render(<MedicationManager userId="test-user" />);

    const item = await screen.findByRole("listitem");
    fireEvent.click(within(item).getByRole("button", { name: "Delete Ibuprofen" }));

    expect(await screen.findByText("Failed to delete medication permanently.")).toBeInTheDocument();
    expect(screen.getByText("Ibuprofen")).toBeInTheDocument();
  });
});

describe("diagnosis manager UI", () => {
  it("adds a diagnosis with optional details", async () => {
    const addedDiagnosis = { ...diagnosis, id: "diagnosis-2", name: "Back pain" };
    mockDbResponses.diagnoses = {
      select: { data: [], error: null },
      insert: { data: [addedDiagnosis], error: null },
    };
    mockDbResponses.medications = { select: { data: [], error: null } };
    mockDbResponses.medication_diagnoses = { select: { data: [], error: null } };
    render(<DiagnosisManager userId="test-user" />);

    fireEvent.click(await screen.findByRole("button", { name: /Add diagnosis/i }));
    fireEvent.change(screen.getByLabelText(/Diagnosis Name/), {
      target: { value: "Back pain" },
    });
    fireEvent.change(screen.getByLabelText("Description (optional)"), {
      target: { value: "Recurring lower-back pain" },
    });
    fireEvent.change(screen.getByLabelText("Date Diagnosed (optional)"), {
      target: { value: "2024-06-10" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Add Diagnosis" }));

    expect(await screen.findByText("Back pain")).toBeInTheDocument();
    expect(mockQueries.diagnoses.insert).toHaveBeenCalledWith([
      {
        user_id: "test-user",
        name: "Back pain",
        description: "Recurring lower-back pain",
        diagnosed_at: "2024-06-10",
      },
    ]);
  });

  it("edits a diagnosis and displays the saved name", async () => {
    mockDbResponses.diagnoses = {
      select: { data: [diagnosis], error: null },
      update: { data: null, error: null },
    };
    mockDbResponses.medications = { select: { data: [], error: null } };
    mockDbResponses.medication_diagnoses = { select: { data: [], error: null } };
    render(<DiagnosisManager userId="test-user" />);

    const card = await screen.findByText("Migraine");
    const diagnosisCard = card.closest(".diagnosis-card");
    expect(diagnosisCard).not.toBeNull();
    fireEvent.click(within(diagnosisCard as HTMLElement).getByRole("button", { name: "Edit" }));
    fireEvent.change(screen.getByPlaceholderText("Diagnosis Name"), {
      target: { value: "Chronic migraine" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));

    expect(await screen.findByText("Chronic migraine")).toBeInTheDocument();
    expect(mockQueries.diagnoses.update).toHaveBeenCalledWith({
      name: "Chronic migraine",
      description: "Recurring headaches",
      diagnosed_at: "2024-06-10",
    });
  });

  it("deletes a diagnosis only after confirmation", async () => {
    mockDbResponses.diagnoses = {
      select: { data: [diagnosis], error: null },
      delete: { data: null, error: null },
    };
    mockDbResponses.medications = { select: { data: [], error: null } };
    mockDbResponses.medication_diagnoses = { select: { data: [], error: null } };
    render(<DiagnosisManager userId="test-user" />);

    const card = await screen.findByText("Migraine");
    fireEvent.click(within(card.closest(".diagnosis-card") as HTMLElement).getByRole("button", { name: "Delete" }));

    await waitFor(() => expect(screen.queryByText("Migraine")).not.toBeInTheDocument());
    expect(mockQueries.diagnoses.delete).toHaveBeenCalled();
  });

  it("links and unlinks medications from a diagnosis", async () => {
    mockDbResponses.diagnoses = { select: { data: [diagnosis], error: null } };
    mockDbResponses.medications = {
      select: { data: [{ id: "med-1", name: "Naproxen", dosage: "250 mg" }], error: null },
    };
    mockDbResponses.medication_diagnoses = {
      select: { data: [], error: null },
      insert: { data: null, error: null },
      delete: { data: null, error: null },
    };
    render(<DiagnosisManager userId="test-user" />);

    fireEvent.click(await screen.findByRole("button", { name: /Link Medications/ }));
    const medicationCheckbox = await screen.findByRole("checkbox", { name: /Naproxen/ });
    fireEvent.click(medicationCheckbox);

    expect(await screen.findByText(/Naproxen \(250 mg\)/)).toBeInTheDocument();
    expect(mockQueries.medication_diagnoses.insert).toHaveBeenCalledWith([
      {
        user_id: "test-user",
        medication_id: "med-1",
        diagnosis_id: "diagnosis-1",
      },
    ]);
  });

  it("unlinks a medication and removes its linked tag", async () => {
    mockDbResponses.diagnoses = { select: { data: [diagnosis], error: null } };
    mockDbResponses.medications = {
      select: { data: [{ id: "med-1", name: "Naproxen", dosage: "250 mg" }], error: null },
    };
    mockDbResponses.medication_diagnoses = {
      select: {
        data: [{ medication_id: "med-1", diagnosis_id: "diagnosis-1" }],
        error: null,
      },
      delete: { data: null, error: null },
    };
    render(<DiagnosisManager userId="test-user" />);

    expect(await screen.findByText(/Naproxen \(250 mg\)/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Link Medications/ }));
    const checkbox = await screen.findByRole("checkbox", { name: /Naproxen/ });
    expect(checkbox).toBeChecked();
    fireEvent.click(checkbox);

    await waitFor(() => expect(checkbox).not.toBeChecked());
    expect(screen.queryByText(/Naproxen \(250 mg\)/)).not.toBeInTheDocument();
    expect(mockQueries.medication_diagnoses.delete).toHaveBeenCalled();
  });

  it("reports a failed medication link and leaves it unchecked", async () => {
    mockDbResponses.diagnoses = { select: { data: [diagnosis], error: null } };
    mockDbResponses.medications = {
      select: { data: [{ id: "med-1", name: "Naproxen", dosage: "250 mg" }], error: null },
    };
    mockDbResponses.medication_diagnoses = {
      select: { data: [], error: null },
      insert: { data: null, error: { message: "link failed" } },
    };
    render(<DiagnosisManager userId="test-user" />);

    fireEvent.click(await screen.findByRole("button", { name: /Link Medications/ }));
    const checkbox = await screen.findByRole("checkbox", { name: /Naproxen/ });
    fireEvent.click(checkbox);

    expect(await screen.findByText("Failed to link medication.")).toBeInTheDocument();
    expect(checkbox).not.toBeChecked();
  });

  it("shows failed diagnosis saves instead of silently reporting success", async () => {
    const errorLog = jest.spyOn(console, "error").mockImplementation(() => {});
    mockDbResponses.diagnoses = {
      select: { data: [], error: null },
      insert: { data: null, error: { message: "write failed" } },
    };
    mockDbResponses.medications = { select: { data: [], error: null } };
    mockDbResponses.medication_diagnoses = { select: { data: [], error: null } };
    render(<DiagnosisManager userId="test-user" />);

    fireEvent.click(await screen.findByRole("button", { name: /Add diagnosis/i }));
    fireEvent.change(screen.getByLabelText(/Diagnosis Name/), {
      target: { value: "Back pain" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Add Diagnosis" }));

    expect(await screen.findByText("Failed to add diagnosis.")).toBeInTheDocument();
    expect(screen.queryByText("Back pain")).not.toBeInTheDocument();
    expect(errorLog).toHaveBeenCalledWith("Failed to add diagnosis:", { message: "write failed" });
  });
});
