import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import NotificationManager from "../app/components/NotificationManager";
import { createMockQuery, type MockResponses } from "../test-utils/mockSupabase";

const mockFrom = jest.fn();
const mockDbResponses: Record<string, MockResponses> = {};
const mockQueries: Record<string, ReturnType<typeof createMockQuery>> = {};
const originalNotification = Object.getOwnPropertyDescriptor(window, "Notification");
const originalServiceWorker = Object.getOwnPropertyDescriptor(navigator, "serviceWorker");

jest.mock("../app/supabaseClient", () => ({
  supabase: {
    from: (table: string) => mockFrom(table),
  },
}));

let mockSubscription: {
  endpoint: string;
  toJSON: () => { endpoint: string; keys: { p256dh: string; auth: string } };
  unsubscribe: jest.Mock;
};
let mockRegistration: {
  scope: string;
  pushManager: { getSubscription: jest.Mock };
  showNotification: jest.Mock;
};
let mockServiceWorker: { register: jest.Mock; ready: Promise<typeof mockRegistration> };
let mockRequestPermission: jest.Mock;

beforeEach(() => {
  jest.clearAllMocks();
  Object.keys(mockDbResponses).forEach((key) => delete mockDbResponses[key]);
  Object.keys(mockQueries).forEach((key) => delete mockQueries[key]);

  mockSubscription = {
    endpoint: "https://push.example.test/subscription",
    toJSON: () => ({
      endpoint: "https://push.example.test/subscription",
      keys: { p256dh: "public-key", auth: "auth-key" },
    }),
    unsubscribe: jest.fn().mockResolvedValue(true),
  };
  mockRegistration = {
    scope: "/",
    pushManager: {
      getSubscription: jest.fn().mockResolvedValue(mockSubscription),
    },
    showNotification: jest.fn().mockResolvedValue(undefined),
  };
  mockServiceWorker = {
    register: jest.fn().mockResolvedValue({ scope: "/" }),
    ready: Promise.resolve(mockRegistration),
  };
  mockRequestPermission = jest.fn().mockResolvedValue("granted");
  Object.defineProperty(window, "Notification", {
    configurable: true,
    value: { permission: "granted", requestPermission: mockRequestPermission },
  });
  Object.defineProperty(navigator, "serviceWorker", {
    configurable: true,
    value: mockServiceWorker,
  });

  mockDbResponses.push_subscriptions = {
    select: { data: { user_id: "test-user" }, error: null },
    delete: { data: null, error: null },
  };
  mockDbResponses.user_notification_preferences = {
    select: {
      data: {
        morning_time: "06:30:00",
        afternoon_time: "18:45:00",
        morning_enabled: true,
        afternoon_enabled: false,
      },
      error: null,
    },
    upsert: { data: null, error: null },
  };
  mockFrom.mockImplementation((table: string) => {
    const query = createMockQuery(mockDbResponses[table]);
    mockQueries[table] = query;
    return query;
  });
  jest.spyOn(console, "log").mockImplementation(() => {});
  jest.spyOn(console, "error").mockImplementation(() => {});
  jest.spyOn(window, "alert").mockImplementation(() => {});
});

afterEach(() => {
  if (originalNotification) {
    Object.defineProperty(window, "Notification", originalNotification);
  } else {
    Reflect.deleteProperty(window, "Notification");
  }
  if (originalServiceWorker) {
    Object.defineProperty(navigator, "serviceWorker", originalServiceWorker);
  } else {
    Reflect.deleteProperty(navigator, "serviceWorker");
  }
  jest.restoreAllMocks();
});

describe("notification preferences UI", () => {
  it("loads saved reminder times and persists edits", async () => {
    const { container } = render(<NotificationManager userId="test-user" />);

    expect(await screen.findByText(/● ACTIVE/)).toBeInTheDocument();
    const timeInputs = container.querySelectorAll('input[type="time"]');
    expect(timeInputs).toHaveLength(2);
    expect(timeInputs[0]).toHaveValue("06:30");
    expect(timeInputs[1]).toHaveValue("18:45");

    fireEvent.change(timeInputs[0], { target: { value: "07:15" } });
    fireEvent.click(screen.getByRole("button", { name: /Save Times/ }));

    await screen.findByText(/✅ Saved!/);
    expect(mockQueries.user_notification_preferences.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        user_id: "test-user",
        morning_time: "07:15:00",
        afternoon_time: "18:45:00",
        morning_enabled: true,
        afternoon_enabled: false,
      }),
      { onConflict: "user_id" }
    );
  });

  it("reports preference-save errors instead of showing success", async () => {
    mockDbResponses.user_notification_preferences.upsert = {
      data: null,
      error: { message: "write failed" },
    };
    render(<NotificationManager userId="test-user" />);

    fireEvent.click(await screen.findByRole("button", { name: /Save Times/ }));

    expect(await screen.findByText(/❌ Failed to save/)).toBeInTheDocument();
    expect(screen.queryByText(/✅ Saved!/)).not.toBeInTheDocument();
  });

  it("deletes the push subscription before disabling reminders", async () => {
    render(<NotificationManager userId="test-user" />);

    fireEvent.click(await screen.findByRole("button", { name: /Disable/ }));

    await waitFor(() => expect(screen.getByText(/○ INACTIVE/)).toBeInTheDocument());
    expect(mockQueries.push_subscriptions.delete).toHaveBeenCalled();
    expect(mockQueries.push_subscriptions.eq).toHaveBeenNthCalledWith(
      1,
      "endpoint",
      mockSubscription.endpoint
    );
    expect(mockQueries.push_subscriptions.eq).toHaveBeenNthCalledWith(2, "user_id", "test-user");
    expect(mockSubscription.unsubscribe).toHaveBeenCalled();
  });

  it("keeps reminders enabled if deleting the subscription fails", async () => {
    mockDbResponses.push_subscriptions.delete = {
      data: null,
      error: { message: "delete failed" },
    };
    render(<NotificationManager userId="test-user" />);

    fireEvent.click(await screen.findByRole("button", { name: /Disable/ }));

    await waitFor(() =>
      expect(window.alert).toHaveBeenCalledWith("Failed to disable notifications. Please try again.")
    );
    expect(screen.getByText(/● ACTIVE/)).toBeInTheDocument();
    expect(mockSubscription.unsubscribe).not.toHaveBeenCalled();
  });
});
