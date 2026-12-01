import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import SettingsPage from "../app/settings/page";
import { createMockQuery, type MockResponses } from "../test-utils/mockSupabase";

const mockFrom = jest.fn();
const mockGetUser = jest.fn();
const mockRouterPush = jest.fn();
const mockRouter = { push: mockRouterPush };
const mockDbResponses: Record<string, MockResponses> = {};
const mockCreateObjectURL = jest.fn();
const mockAnchorClick = jest.fn();
const originalCreateObjectURL = Object.getOwnPropertyDescriptor(URL, "createObjectURL");

function readBlob(blob: Blob) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsText(blob);
  });
}

jest.mock("../app/supabaseClient", () => ({
  supabase: {
    from: (table: string) => mockFrom(table),
    auth: { getUser: () => mockGetUser() },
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

beforeEach(() => {
  jest.clearAllMocks();
  Object.keys(mockDbResponses).forEach((key) => delete mockDbResponses[key]);
  mockGetUser.mockResolvedValue({
    data: { user: { id: "test-user", email: "patient@example.test" } },
  });
  mockCreateObjectURL.mockReturnValue("blob:test-export");
  Object.defineProperty(URL, "createObjectURL", {
    configurable: true,
    value: mockCreateObjectURL,
  });
  jest.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(mockAnchorClick);
  jest.spyOn(window, "alert").mockImplementation(() => {});
  mockFrom.mockImplementation((table: string) => createMockQuery(mockDbResponses[table]));
});

afterEach(() => {
  if (originalCreateObjectURL) {
    Object.defineProperty(URL, "createObjectURL", originalCreateObjectURL);
  } else {
    Reflect.deleteProperty(URL, "createObjectURL");
  }
  jest.restoreAllMocks();
});

describe("settings data export UI", () => {
  it("exports pain logs as correctly escaped CSV", async () => {
    mockDbResponses.pain_entries = {
      select: {
        data: [
          {
            pain_date: "2024-02-01",
            pain_level: 7,
            notes: 'felt "awful"',
            created_at: "2024-02-01T10:00:00Z",
          },
        ],
        error: null,
      },
    };
    render(<SettingsPage />);

    fireEvent.click(await screen.findByRole("button", { name: "Export pain logs" }));

    await waitFor(() => expect(mockCreateObjectURL).toHaveBeenCalled());
    const blob = mockCreateObjectURL.mock.calls[0][0] as Blob;
    const csv = await readBlob(blob);
    expect(csv).toContain("Date,Pain Level,Notes,Created At");
    expect(csv).toContain('"felt ""awful"""');
    expect(mockAnchorClick).toHaveBeenCalled();
  });

  it("does not start a download when there are no pain logs", async () => {
    mockDbResponses.pain_entries = { select: { data: [], error: null } };
    render(<SettingsPage />);

    fireEvent.click(await screen.findByRole("button", { name: "Export pain logs" }));

    await waitFor(() => expect(window.alert).toHaveBeenCalledWith("No data to export yet!"));
    expect(mockCreateObjectURL).not.toHaveBeenCalled();
    expect(mockAnchorClick).not.toHaveBeenCalled();
  });

  it("exports profile fields as a CSV download", async () => {
    mockDbResponses.profiles = {
      select: {
        data: {
          date_of_birth: "2000-01-01",
          gender_identity: "female",
          allergies: "peanuts",
        },
        error: null,
      },
    };
    render(<SettingsPage />);

    fireEvent.click(await screen.findByRole("button", { name: "Export profile" }));

    await waitFor(() => expect(mockCreateObjectURL).toHaveBeenCalled());
    const blob = mockCreateObjectURL.mock.calls[0][0] as Blob;
    const csv = await readBlob(blob);
    expect(csv).toContain('"Date of Birth","Age","Gender","Allergies"');
    expect(csv).toContain('"2000-01-01"');
    expect(csv).toContain('"Female"');
    expect(csv).toContain('"peanuts"');
  });
});
