import { beforeEach, describe, expect, test, vi } from "vitest";
import { authservice } from "@/container";
import { InvalidCredentialsError } from "@/domain/errors";
import { createSession } from "@/lib/session";
import { loginAction } from "./actions";

vi.mock("@/container", () => ({ authservice: { login: vi.fn() } }));
vi.mock("@/lib/session", () => ({ createSession: vi.fn() }));
vi.mock("next/navigation", () => ({
  // Like the real one, redirect interrupts the action by throwing.
  redirect: (path: string) => {
    throw new Error(`redirect to ${path}`);
  },
}));

const session = { userId: "user-1", accountId: "account-1" };

function submit(fields: Record<string, string>) {
  const formData = new FormData();
  for (const [name, value] of Object.entries(fields)) {
    formData.set(name, value);
  }
  return loginAction({}, formData);
}

beforeEach(() => {
  vi.resetAllMocks();
});

describe("loginAction", () => {
  test("creates the session and redirects to home when credentials are valid", async () => {
    vi.mocked(authservice.login).mockResolvedValue(session);

    await expect(
      submit({ email: "foo@bar.com", password: "secret" }),
    ).rejects.toThrow(new Error("redirect to /"));

    expect(authservice.login).toHaveBeenCalledWith("foo@bar.com", "secret");
    expect(createSession).toHaveBeenCalledWith(session);
  });

  test.each([
    ["the form is empty", {}, ""],
    ["email is malformed", { email: "foo", password: "secret" }, "foo"],
    [
      "password is empty",
      { email: "foo@bar.com", password: "" },
      "foo@bar.com",
    ],
  ])(
    "returns an error and the typed email without logging in when %s",
    async (_condition, fields, email) => {
      await expect(submit(fields)).resolves.toEqual({
        error: "Inform email and password",
        email,
      });

      expect(authservice.login).not.toHaveBeenCalled();
    },
  );

  test("returns an error and the typed email when credentials are invalid", async () => {
    const error = new InvalidCredentialsError();
    vi.mocked(authservice.login).mockRejectedValue(error);

    await expect(
      submit({ email: "foo@bar.com", password: "wrong" }),
    ).resolves.toEqual({ error: error.message, email: "foo@bar.com" });

    expect(createSession).not.toHaveBeenCalled();
  });

  test("rethrows unexpected errors", async () => {
    const error = new Error("database is down");
    vi.mocked(authservice.login).mockRejectedValue(error);

    await expect(
      submit({ email: "foo@bar.com", password: "secret" }),
    ).rejects.toBe(error);
  });
});
