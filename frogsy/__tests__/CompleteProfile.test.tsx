import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import CompleteProfilePage from "../app/complete-profile/page";
import { createMockQuery, type MockResponses } from "../test-utils/mockSupabase";

const mockFrom = jest.fn();
const mockGetUser = jest.fn();
const mockRouterReplace = jest.fn();
const mockRouterRefresh = jest.fn();
const mockRouter = { replace: mockRouterReplace, refresh: mockRouterRefresh };
const mockDbResponses: Record<string, MockResponses> = {};
const mockQueries: Record<string, ReturnType<typeof createMockQuery>> = {};

jest.mock("../app/supabaseClient", () => ({
  supabase: {
    from: (table: string) => mockFrom(table),
    auth: { getUser: () => mockGetUser() },
  },
}));

jest.mock("next/navigation", () => ({
  useRouter: () => mockRouter,
}));

beforeEach(() => {
  jest.clearAllMocks();
  Object.keys(mockDbResponses).forEach((key) => delete mockDbResponses[key]);
  Object.keys(mockQueries).forEach((key) => delete mockQueries[key]);
  mockGetUser.mockResolvedValue({
    data: { user: { id: "test-user" }, error: null },
    error: null,
  });
  mockDbResponses.profiles = {
    select: { data: null, error: null },
    upsert: { data: null, error: null },
  };
  mockFrom.mockImplementation((table: string) => {
    const query = createMockQuery(mockDbResponses[table]);
    mockQueries[table] = query;
    return query;
  });
});

describe("complete-profile UI", () => {
  it("saves required profile fields and routes to the main log", async () => {
    render(<CompleteProfilePage />);

    fireEvent.change(await screen.findByLabelText("Date of birth *"), {
      target: { value: "2000-01-01" },
    });
    fireEvent.change(screen.getByLabelText("Gender *"), {
      target: { value: "prefer_not_to_say" },
    });
    fireEvent.change(screen.getByLabelText("Known allergies (optional)"), {
      target: { value: "  peanuts  " },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save and continue" }));

    await waitFor(() => {
      expect(mockRouterReplace).toHaveBeenCalledWith("/main");
      expect(mockRouterRefresh).toHaveBeenCalled();
    });
    expect(mockQueries.profiles.upsert).toHaveBeenCalledWith(
      {
        user_id: "test-user",
        date_of_birth: "2000-01-01",
        gender_identity: "prefer_not_to_say",
        allergies: "peanuts",
      },
      { onConflict: "user_id" }
    );
  });

  it("requires a non-empty self-described identity before saving", async () => {
    render(<CompleteProfilePage />);

    fireEvent.change(await screen.findByLabelText("Date of birth *"), {
      target: { value: "2000-01-01" },
    });
    fireEvent.change(screen.getByLabelText("Gender *"), {
      target: { value: "self_describe" },
    });
    expect(screen.getByLabelText("Describe your gender identity")).toBeRequired();
    fireEvent.click(screen.getByRole("button", { name: "Save and continue" }));

    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(mockQueries.profiles.upsert).not.toHaveBeenCalled();
  });

  it("redirects users who are not signed in", async () => {
    mockGetUser.mockResolvedValue({ data: { user: null, error: null }, error: null });
    render(<CompleteProfilePage />);

    await waitFor(() => expect(mockRouterReplace).toHaveBeenCalledWith("/login"));
    expect(mockFrom).not.toHaveBeenCalled();
  });

  it("keeps the form open and reports profile-save failures", async () => {
    mockDbResponses.profiles.upsert = {
      data: null,
      error: { message: "profile write failed" },
    };
    render(<CompleteProfilePage />);

    fireEvent.change(await screen.findByLabelText("Date of birth *"), {
      target: { value: "2000-01-01" },
    });
    fireEvent.change(screen.getByLabelText("Gender *"), {
      target: { value: "female" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save and continue" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Unable to save your profile.");
    expect(mockRouterReplace).not.toHaveBeenCalledWith("/main");
  });
});
