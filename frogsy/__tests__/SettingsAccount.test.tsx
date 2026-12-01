import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import SettingsPage from "../app/settings/page";
import { createMockQuery, type MockResponses } from "../test-utils/mockSupabase";

const mockFrom = jest.fn();
const mockGetUser = jest.fn();
const mockSignIn = jest.fn();
const mockSignOut = jest.fn();
const mockRouterPush = jest.fn();
const mockRouter = { push: mockRouterPush };
const mockDbResponses: Record<string, MockResponses> = {};
const mockQueries: Record<string, ReturnType<typeof createMockQuery>> = {};

jest.mock("../app/supabaseClient", () => ({
  supabase: {
    from: (table: string) => mockFrom(table),
    auth: {
      getUser: () => mockGetUser(),
      signInWithPassword: (credentials: unknown) => mockSignIn(credentials),
      signOut: () => mockSignOut(),
    },
  },
}));

jest.mock("next/navigation", () => ({
  useRouter: () => mockRouter,
}));

jest.mock("next/link", () => {
  const React = require("react");
  return ({ href, children, ...props }: { href: string; children: ReactNode }) =>
    React.createElement("a", { href, ...props }, children);
});

jest.mock("../app/components/NotificationManager", () => () => null);
jest.mock("../app/components/ProfileManager", () => () => null);

const account = {
  id: "test-user",
  email: "patient@example.test",
  user_metadata: {},
};

const accountDataTables = [
  "pain_entries",
  "user_notification_preferences",
  "push_subscriptions",
];

beforeEach(() => {
  jest.clearAllMocks();
  Object.keys(mockDbResponses).forEach((key) => delete mockDbResponses[key]);
  Object.keys(mockQueries).forEach((key) => delete mockQueries[key]);
  mockGetUser.mockResolvedValue({ data: { user: account } });
  mockSignIn.mockResolvedValue({ error: null });
  mockSignOut.mockResolvedValue({ error: null });
  mockFrom.mockImplementation((table: string) => {
    const query = createMockQuery(mockDbResponses[table]);
    mockQueries[table] = query;
    return query;
  });
  jest.spyOn(window, "alert").mockImplementation(() => {});
});

afterEach(() => {
  jest.restoreAllMocks();
});

async function openDeleteDialog() {
  fireEvent.click(await screen.findByRole("button", { name: "Delete account" }));
  return screen.findByRole("dialog");
}

describe("settings account deletion UI", () => {
  it("requires a password before attempting account cleanup", async () => {
    render(<SettingsPage />);
    await openDeleteDialog();

    fireEvent.click(screen.getByRole("button", { name: "Permanently Delete" }));

    expect(await screen.findByText("Please enter your password.")).toBeInTheDocument();
    expect(mockSignIn).not.toHaveBeenCalled();
    expect(mockFrom).not.toHaveBeenCalled();
  });

  it("does not delete data when password verification fails", async () => {
    mockSignIn.mockResolvedValue({ error: { message: "invalid credentials" } });
    render(<SettingsPage />);
    await openDeleteDialog();

    fireEvent.change(screen.getByPlaceholderText("Password"), {
      target: { value: "wrong-password" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Permanently Delete" }));

    expect(await screen.findByText("Incorrect password. Please try again.")).toBeInTheDocument();
    expect(mockSignIn).toHaveBeenCalledWith({
      email: "patient@example.test",
      password: "wrong-password",
    });
    expect(mockFrom).not.toHaveBeenCalled();
    expect(mockSignOut).not.toHaveBeenCalled();
  });

  it("cleans up account data and signs out after password verification", async () => {
    for (const table of accountDataTables) {
      mockDbResponses[table] = { delete: { data: null, error: null } };
    }
    render(<SettingsPage />);
    await openDeleteDialog();

    fireEvent.change(screen.getByPlaceholderText("Password"), {
      target: { value: "correct-password" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Permanently Delete" }));

    await waitFor(() => expect(mockRouterPush).toHaveBeenCalledWith("/login"));
    expect(mockSignIn).toHaveBeenCalledWith({
      email: "patient@example.test",
      password: "correct-password",
    });
    for (const table of accountDataTables) {
      expect(mockQueries[table].delete).toHaveBeenCalled();
      expect(mockQueries[table].eq).toHaveBeenCalledWith("user_id", "test-user");
    }
    expect(mockSignOut).toHaveBeenCalled();
  });

  it("keeps the session active and reports partial data-cleanup failure", async () => {
    mockDbResponses.pain_entries = {
      delete: { data: null, error: { message: "database unavailable" } },
    };
    for (const table of accountDataTables.slice(1)) {
      mockDbResponses[table] = { delete: { data: null, error: null } };
    }
    render(<SettingsPage />);
    await openDeleteDialog();

    fireEvent.change(screen.getByPlaceholderText("Password"), {
      target: { value: "correct-password" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Permanently Delete" }));

    expect(
      await screen.findByText("Some account data could not be deleted. Please try again.")
    ).toBeInTheDocument();
    expect(mockSignOut).not.toHaveBeenCalled();
    expect(mockRouterPush).not.toHaveBeenCalledWith("/login");
  });

  it("closes the confirmation dialog without deleting anything", async () => {
    render(<SettingsPage />);
    await openDeleteDialog();

    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));

    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(mockSignIn).not.toHaveBeenCalled();
    expect(mockFrom).not.toHaveBeenCalled();
  });
});
