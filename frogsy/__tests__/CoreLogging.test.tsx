import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import MainPage from "../app/main/page";
import MedicationLogger from "../app/components/MedicationLogger";
import { createMockQuery, type MockResponses } from "../test-utils/mockSupabase";

const mockFrom = jest.fn();
const mockGetUser = jest.fn();
const mockUpdateUser = jest.fn();
const mockRouterPush = jest.fn();
const mockSearchDate = jest.fn();
const mockRouter = { push: mockRouterPush };
const mockSearchParams = { get: mockSearchDate };
const mockDbResponses: Record<string, MockResponses> = {};
const mockQueries: Record<string, ReturnType<typeof createMockQuery>> = {};

jest.mock("../app/supabaseClient", () => ({
  supabase: {
    from: (table: string) => mockFrom(table),
    auth: {
      getUser: () => mockGetUser(),
      updateUser: (updates: unknown) => mockUpdateUser(updates),
      signOut: jest.fn(),
    },
  },
}));

jest.mock("next/navigation", () => ({
  useRouter: () => mockRouter,
  useSearchParams: () => mockSearchParams,
}));

const user = {
  id: "test-user",
  user_metadata: { diagnosis_initialized: true },
};

beforeEach(() => {
  jest.clearAllMocks();
  Object.keys(mockDbResponses).forEach((key) => delete mockDbResponses[key]);
  Object.keys(mockQueries).forEach((key) => delete mockQueries[key]);
  mockGetUser.mockResolvedValue({ data: { user } });
  mockUpdateUser.mockResolvedValue({ error: null });
  mockSearchDate.mockReturnValue(null);
  mockFrom.mockImplementation((table: string) => {
    const query = createMockQuery(mockDbResponses[table]);
    mockQueries[table] = query;
    return query;
  });
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe("pain logging UI", () => {
  it("keeps submission disabled until a pain level is selected", async () => {
    render(<MainPage />);

    expect(await screen.findByText("Log Your Pain Level")).toBeInTheDocument();
    expect(screen.getByTitle("Submit")).toBeDisabled();
    expect(mockFrom).not.toHaveBeenCalledWith("pain_entries");
  });

  it("saves the selected date, level, and trimmed notes", async () => {
    mockSearchDate.mockReturnValue("2024-06-10");
    mockDbResponses.pain_entries = {
      upsert: { data: null, error: null },
    };
    render(<MainPage />);

    fireEvent.click(await screen.findByRole("button", { name: "4" }));
    fireEvent.change(screen.getByLabelText("Notes (optional)"), {
      target: { value: "  sharp pain after lunch  " },
    });
    fireEvent.click(screen.getByTitle("Submit"));

    expect(await screen.findByText("Pain level 4 logged successfully!")).toBeInTheDocument();
    expect(mockQueries.pain_entries.upsert).toHaveBeenCalledWith(
      [
        {
          user_id: "test-user",
          pain_date: "2024-06-10",
          pain_level: 4,
          notes: "sharp pain after lunch",
        },
      ],
      { onConflict: "user_id,pain_date" }
    );
    expect(screen.getByLabelText("Notes (optional)")).toHaveValue("");
  });

  it("reports a failed pain-entry save and keeps the entered notes", async () => {
    mockDbResponses.pain_entries = {
      upsert: { data: null, error: { message: "write failed" } },
    };
    jest.spyOn(console, "error").mockImplementation(() => {});
    render(<MainPage />);

    fireEvent.click(await screen.findByRole("button", { name: "6" }));
    fireEvent.change(screen.getByLabelText("Notes (optional)"), {
      target: { value: "still hurts" },
    });
    fireEvent.click(screen.getByTitle("Submit"));

    expect(await screen.findByText("Failed to log pain level. Please try again.")).toBeInTheDocument();
    expect(screen.getByLabelText("Notes (optional)")).toHaveValue("still hurts");
  });

  it("sends unauthenticated users to login", async () => {
    mockGetUser.mockResolvedValue({ data: { user: null } });
    render(<MainPage />);

    await waitFor(() => expect(mockRouterPush).toHaveBeenCalledWith("/login"));
  });

  it("initializes a new user's selected diagnosis once", async () => {
    mockGetUser.mockResolvedValue({
      data: {
        user: {
          id: "test-user",
          user_metadata: {
            diagnosis_initialized: false,
            main_diagnosis: "Fibromyalgia",
          },
        },
      },
    });
    mockDbResponses.diagnoses = {
      select: { data: null, error: null },
      insert: { data: null, error: null },
    };
    render(<MainPage />);

    expect(await screen.findByText("Log Your Pain Level")).toBeInTheDocument();
    await waitFor(() =>
      expect(mockUpdateUser).toHaveBeenCalledWith({
        data: { diagnosis_initialized: true },
      })
    );
    expect(mockQueries.diagnoses.insert).toHaveBeenCalledWith([
      { user_id: "test-user", name: "Fibromyalgia" },
    ]);
  });
});

describe("quick medication logging UI", () => {
  it("renders the empty state when no active medications are returned", async () => {
    mockDbResponses.medications = {
      select: { data: [], error: null },
    };
    render(<MedicationLogger userId="test-user" />);

    expect(await screen.findByText(/No medications set up/)).toBeInTheDocument();
  });

  it("writes a medication log and shows confirmation", async () => {
    mockDbResponses.medications = {
      select: {
        data: [{ id: "med-1", name: "Ibuprofen", dosage: "200 mg" }],
        error: null,
      },
    };
    mockDbResponses.medication_logs = {
      insert: { data: null, error: null },
    };
    render(<MedicationLogger userId="test-user" />);

    fireEvent.click(await screen.findByRole("button", { name: /Ibuprofen/ }));

    expect(await screen.findByText("Logged Ibuprofen")).toBeInTheDocument();
    expect(mockQueries.medication_logs.insert).toHaveBeenCalledWith([
      expect.objectContaining({
        user_id: "test-user",
        medication_id: "med-1",
      }),
    ]);
  });

  it("reports medication-log failures without showing success", async () => {
    mockDbResponses.medications = {
      select: {
        data: [{ id: "med-1", name: "Ibuprofen", dosage: "200 mg" }],
        error: null,
      },
    };
    mockDbResponses.medication_logs = {
      insert: { data: null, error: { message: "write failed" } },
    };
    jest.spyOn(window, "alert").mockImplementation(() => {});
    jest.spyOn(console, "error").mockImplementation(() => {});
    render(<MedicationLogger userId="test-user" />);

    fireEvent.click(await screen.findByRole("button", { name: /Ibuprofen/ }));

    await waitFor(() =>
      expect(window.alert).toHaveBeenCalledWith("Failed to log medication. Please try again.")
    );
    expect(screen.queryByText("Logged Ibuprofen")).not.toBeInTheDocument();
  });
});
