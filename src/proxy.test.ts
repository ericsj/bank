import {
  getRedirectUrl,
  unstable_doesMiddlewareMatch,
} from "next/experimental/testing/server";
import { NextRequest } from "next/server";
import { describe, expect, test, vi } from "vitest";
import { config, proxy } from "./proxy";

vi.mock("./lib/jwt", () => ({
  SESSION_COOKIE: "session",
  verifySessionToken: async (token?: string) =>
    token === "valid" ? { userId: "user-1", accountId: "account-1" } : null,
}));

const BASE_URL = "https://bank.test";

function request(path: string, token?: string) {
  return proxy(
    new NextRequest(BASE_URL + path, {
      headers: token ? { cookie: `session=${token}` } : {},
    }),
  );
}

describe("proxy", () => {
  test.each([
    ["there is no session cookie", undefined],
    ["the session token is invalid", "invalid"],
  ])("redirects to login when %s", async (_condition, token) => {
    expect(getRedirectUrl(await request("/", token))).toBe(`${BASE_URL}/login`);
  });

  test("redirects from login to home when the user is logged in", async () => {
    expect(getRedirectUrl(await request("/login", "valid"))).toBe(
      `${BASE_URL}/`,
    );
  });

  test.each([
    ["a logged in user open a protected page", "/", "valid"],
    ["a logged out user open the login page", "/login", undefined],
  ])("lets %s", async (_description, path, token) => {
    const response = await request(path, token);

    expect(getRedirectUrl(response)).toBeNull();
    expect(response.headers.get("x-middleware-next")).toBe("1");
  });
});

describe("proxy matcher", () => {
  const runsOn = (url: string) =>
    unstable_doesMiddlewareMatch({ config, nextConfig: {}, url });

  test.each(["/", "/login", "/any/other/page"])("runs on page %s", (url) => {
    expect(runsOn(url)).toBe(true);
  });

  test.each(["/_next/static/chunk.js", "/_next/image", "/favicon.ico"])(
    "does not run on static file %s",
    (url) => {
      expect(runsOn(url)).toBe(false);
    },
  );
});
