import { fireEvent, render, screen } from "@testing-library/react";
import ProfileManager from "../app/components/ProfileManager";
import { createMockQuery, type MockResponses } from "../test-utils/mockSupabase";

const mockFrom = jest.fn();
const mockDbResponses: Record<string, MockResponses> = {};
const mockQueries: Record<string, ReturnType<typeof createMockQuery>> = {};

jest.mock("../app/supabaseClient", () => ({
  supabase: {
    from: (table: string) => mockFrom(table),
  },
}));

const savedProfile = {
  user_id: "test-user",
  date_of_birth: "2000-01-01",
  gender_identity: "female",
  allergies: "  peanuts  ",
};

beforeEach(() => {
  jest.clearAllMocks();
  Object.keys(mockDbResponses).forEach((key) => delete mockDbResponses[key]);
  Object.keys(mockQueries).forEach((key) => delete mockQueries[key]);
  mockDbResponses.profiles = {
    select: { data: savedProfile, error: null },
    update: { data: { user_id: "test-user" }, error: null },
  };
  mockFrom.mockImplementation((table: string) => {
    const query = createMockQuery(mockDbResponses[table]);
    mockQueries[table] = query;
    return query;
  });
});

describe("patient profile UI", () => {
  it("loads saved information and submits normalized profile values", async () => {
    render(<ProfileManager userId="test-user" />);

    expect(await screen.findByText(/Age:/)).toBeInTheDocument();
    expect(screen.getByLabelText("Known allergies (optional)")).toHaveValue("  peanuts  ");
    fireEvent.change(screen.getByLabelText("Known allergies (optional)"), {
      target: { value: "  peanuts, shellfish  " },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save profile" }));

    expect(await screen.findByRole("status")).toHaveTextContent("Profile updated.");
    expect(mockQueries.profiles.update).toHaveBeenCalledWith({
      date_of_birth: "2000-01-01",
      gender_identity: "female",
      allergies: "peanuts, shellfish",
    });
  });

  it("does not save a future date of birth", async () => {
    render(<ProfileManager userId="test-user" />);

    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    const futureDate = [
      tomorrow.getFullYear(),
      String(tomorrow.getMonth() + 1).padStart(2, "0"),
      String(tomorrow.getDate()).padStart(2, "0"),
    ].join("-");

    const dateInput = await screen.findByLabelText("Date of birth *");
    fireEvent.change(dateInput, {
      target: { value: futureDate },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save profile" }));

    expect(dateInput).toHaveAttribute("max");
    expect(dateInput).toHaveValue(futureDate);
    expect(mockQueries.profiles.update).not.toHaveBeenCalled();
  });

  it("saves self-described identities as entered", async () => {
    render(<ProfileManager userId="test-user" />);

    fireEvent.change(await screen.findByLabelText("Gender *"), {
      target: { value: "self_describe" },
    });
    fireEvent.change(screen.getByLabelText("Describe your gender identity"), {
      target: { value: "agender" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save profile" }));

    expect(await screen.findByRole("status")).toHaveTextContent("Profile updated.");
    expect(mockQueries.profiles.update).toHaveBeenCalledWith(
      expect.objectContaining({ gender_identity: "agender" })
    );
  });

  it("shows a database error when the profile cannot be saved", async () => {
    mockDbResponses.profiles = {
      select: { data: savedProfile, error: null },
      update: { data: null, error: { message: "write failed" } },
    };
    render(<ProfileManager userId="test-user" />);

    fireEvent.click(await screen.findByRole("button", { name: "Save profile" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Unable to save your profile.");
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });
});
