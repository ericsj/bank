// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SESSION_COOKIE, SESSION_DURATION_SECONDS } from "./jwt";
import {
  createSession,
  deleteSession,
  getSession,
  requireSession,
} from "./session";

const { jar, cookieStore } = vi.hoisted(() => {
  const jar = new Map<string, string>();
  return {
    jar,
    cookieStore: {
      get: (name: string) =>
        jar.has(name) ? { name, value: jar.get(name) } : undefined,
      set: vi.fn((name: string, value: string, _options: object) => {
        jar.set(name, value);
      }),
      delete: (name: string) => jar.delete(name),
    },
  };
});

vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({ cookies: async () => cookieStore }));
vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Error(`REDIRECT ${url}`);
  },
}));

const session = { userId: "user-1", accountId: "account-1" };

beforeEach(() => {
  jar.clear();
  vi.clearAllMocks();
  vi.stubEnv("JWT_SECRET", "a".repeat(32));
});

afterEach(() => vi.unstubAllEnvs());

describe("createSession", () => {
  it.each([
    ["production", true],
    ["development", false],
  ])("sets the cookie in %s with secure=%s", async (env, secure) => {
    vi.stubEnv("NODE_ENV", env);

    await createSession(session);

    expect(cookieStore.set).toHaveBeenCalledExactlyOnceWith(
      SESSION_COOKIE,
      expect.any(String),
      {
        httpOnly: true,
        secure,
        sameSite: "lax",
        path: "/",
        maxAge: SESSION_DURATION_SECONDS,
      },
    );
  });
});

describe("with a session", () => {
  beforeEach(() => createSession(session));

  it("is returned by getSession and requireSession", async () => {
    expect(await getSession()).toEqual(session);
    expect(await requireSession()).toEqual(session);
  });

  it("is removed by deleteSession", async () => {
    await deleteSession();

    expect(await getSession()).toBeNull();
  });
});

describe("without a session", () => {
  it("getSession returns null", async () => {
    expect(await getSession()).toBeNull();
  });

  it("requireSession redirects to /login", async () => {
    await expect(requireSession()).rejects.toThrow("REDIRECT /login");
  });
});
