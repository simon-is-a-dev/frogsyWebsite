import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import WeightTrackerPage from "../app/weight/page";
import { createMockQuery, type MockResponses } from "../test-utils/mockSupabase";

const mockFrom = jest.fn();
const mockRouterPush = jest.fn();
const mockRouter = { push: mockRouterPush };
const mockAuthSession: { current: { user: { id: string } } | null } = { current: null };
const mockAuthStateChange = jest.fn((callback: (event: string, session: typeof mockAuthSession.current) => void) => {
  callback("INITIAL_SESSION", mockAuthSession.current);
  return { data: { subscription: { unsubscribe: jest.fn() } } };
});
const mockDbResponses: Record<string, MockResponses> = {};
const mockQueries: Record<string, ReturnType<typeof createMockQuery>> = {};
const mockQueryHistory: Record<string, ReturnType<typeof createMockQuery>[]> = {};

jest.mock("../app/supabaseClient", () => ({
  supabase: {
    from: (table: string) => mockFrom(table),
    auth: { onAuthStateChange: (...args: Parameters<typeof mockAuthStateChange>) => mockAuthStateChange(...args) },
  },
}));

jest.mock("next/navigation", () => ({
  useRouter: () => mockRouter,
}));

jest.mock("next/dynamic", () => {
  const React = require("react");
  return () => () => React.createElement("div", null, "Mock weight chart");
});

beforeEach(() => {
  jest.clearAllMocks();
  mockAuthSession.current = { user: { id: "test-user" } };
  Object.keys(mockDbResponses).forEach((key) => delete mockDbResponses[key]);
  Object.keys(mockQueries).forEach((key) => delete mockQueries[key]);
  Object.keys(mockQueryHistory).forEach((key) => delete mockQueryHistory[key]);
  mockFrom.mockImplementation((table: string) => {
    const query = createMockQuery(mockDbResponses[table]);
    mockQueries[table] = query;
    (mockQueryHistory[table] ??= []).push(query);
    return query;
  });
  jest.spyOn(window, "confirm").mockReturnValue(true);
  jest.spyOn(window, "alert").mockImplementation(() => {});
});

afterEach(() => {
  jest.restoreAllMocks();
});

const entry = {
  id: "weight-1",
  target_date: "2024-07-14",
  weight: 70.5,
  notes: "Feeling good",
};

describe("weight tracker UI", () => {
  it("logs weight in kilograms with trimmed notes", async () => {
    mockDbResponses.weight_entries = {
      select: { data: [entry], error: null },
      upsert: { data: null, error: null },
    };
    render(<WeightTrackerPage />);

    fireEvent.change(await screen.findByLabelText("Date"), {
      target: { value: "2024-07-14" },
    });
    fireEvent.change(screen.getByLabelText("Weight (kg)"), {
      target: { value: "70.5" },
    });
    fireEvent.change(screen.getByLabelText("Notes (optional)"), {
      target: { value: "  Feeling good  " },
    });
    fireEvent.click(screen.getByRole("button", { name: "Log Weight" }));

    expect(await screen.findByText("Weight logged successfully!")).toBeInTheDocument();
    const writeQuery = mockQueryHistory.weight_entries.find((query) => query.upsert.mock.calls.length > 0);
    expect(writeQuery?.upsert).toHaveBeenCalledWith(
      [
        {
          user_id: "test-user",
          target_date: "2024-07-14",
          weight: 70.5,
          notes: "Feeling good",
        },
      ],
      { onConflict: "user_id,target_date" }
    );
    expect(await screen.findByText("70.5 kg")).toBeInTheDocument();
  });

  it("converts pounds to kilograms before saving", async () => {
    mockDbResponses.weight_entries = {
      select: { data: [], error: null },
      upsert: { data: null, error: null },
    };
    render(<WeightTrackerPage />);

    fireEvent.click(await screen.findByRole("button", { name: "lbs" }));
    fireEvent.change(screen.getByLabelText("Weight (lbs)"), {
      target: { value: "165" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Log Weight" }));

    await screen.findByText("Weight logged successfully!");
    const writeQuery = mockQueryHistory.weight_entries.find((query) => query.upsert.mock.calls.length > 0);
    const payload = writeQuery?.upsert.mock.calls[0][0];
    expect(payload).toBeDefined();
    expect(payload[0].weight).toBeCloseTo(165 / 2.20462, 5);
  });

  it("rejects zero weight without writing an entry", async () => {
    mockDbResponses.weight_entries = { select: { data: [], error: null } };
    render(<WeightTrackerPage />);

    fireEvent.change(await screen.findByLabelText("Weight (kg)"), {
      target: { value: "0" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Log Weight" }));

    expect(await screen.findByText("Please enter a valid weight.")).toBeInTheDocument();
    expect(mockQueries.weight_entries.upsert).not.toHaveBeenCalled();
  });

  it("deletes an entry only after confirmation", async () => {
    mockDbResponses.weight_entries = {
      select: { data: [entry], error: null },
      delete: { data: null, error: null },
    };
    render(<WeightTrackerPage />);

    const weightText = await screen.findByText("70.5 kg");
    const row = weightText.closest("li");
    expect(row).not.toBeNull();
    fireEvent.click(within(row as HTMLElement).getByRole("button", { name: "Delete" }));

    await waitFor(() => expect(screen.queryByText("70.5 kg")).not.toBeInTheDocument());
    expect(mockQueries.weight_entries.delete).toHaveBeenCalled();
  });

  it("does not delete an entry when confirmation is cancelled", async () => {
    jest.spyOn(window, "confirm").mockReturnValue(false);
    mockDbResponses.weight_entries = { select: { data: [entry], error: null } };
    render(<WeightTrackerPage />);

    const weightText = await screen.findByText("70.5 kg");
    const row = weightText.closest("li");
    fireEvent.click(within(row as HTMLElement).getByRole("button", { name: "Delete" }));

    expect(mockQueries.weight_entries.delete).not.toHaveBeenCalled();
    expect(screen.getByText("70.5 kg")).toBeInTheDocument();
  });

  it("keeps the entry visible and alerts when deletion fails", async () => {
    mockDbResponses.weight_entries = {
      select: { data: [entry], error: null },
      delete: { data: null, error: { message: "delete failed" } },
    };
    render(<WeightTrackerPage />);

    const weightText = await screen.findByText("70.5 kg");
    const row = weightText.closest("li");
    fireEvent.click(within(row as HTMLElement).getByRole("button", { name: "Delete" }));

    await waitFor(() => expect(window.alert).toHaveBeenCalledWith("Failed to delete entry."));
    expect(screen.getByText("70.5 kg")).toBeInTheDocument();
  });

  it("redirects unauthenticated users to login", async () => {
    mockAuthSession.current = null;
    render(<WeightTrackerPage />);

    await waitFor(() => expect(mockRouterPush).toHaveBeenCalledWith("/login"));
  });
});
