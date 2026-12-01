import Home from "../app/page";

const mockRedirect = jest.fn();

jest.mock("next/navigation", () => ({
  redirect: (path: string) => mockRedirect(path),
}));

describe("home route", () => {
  it("redirects visitors to login", () => {
    Home();

    expect(mockRedirect).toHaveBeenCalledWith("/login");
  });
});
