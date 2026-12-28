import { describe, expect, test } from "vitest";
import { InvalidCredentialsError } from "@/domain/errors";
import { InMemoryUserRepository } from "@/testing/in-memory";
import { AuthService, type Hasher } from "./auth-service";

const fakeHasher: Hasher = {
  verify: async (password, hash) => hash === `hashed:${password}`,
};

const authService = new AuthService(
  new InMemoryUserRepository([
    {
      id: "user-1",
      email: "foo@bar.com",
      passwordHash: "hashed:secret",
      accountId: "account-1",
    },
  ]),
  fakeHasher,
);

describe("AuthService.login", () => {
  test("returns the user session when credentials are valid", async () => {
    await expect(authService.login("foo@bar.com", "secret")).resolves.toEqual({
      userId: "user-1",
      accountId: "account-1",
    });
  });

  test("ignores email casing and surrounding spaces", async () => {
    await expect(
      authService.login("  Foo@BAR.com ", "secret"),
    ).resolves.toMatchObject({ userId: "user-1" });
  });

  test.each([
    ["email is not registered", "missing@bar.com", "secret"],
    ["password is wrong", "foo@bar.com", "wrong"],
  ])(
    "throws InvalidCredentialsError when %s",
    async (_condition, email, password) => {
      await expect(authService.login(email, password)).rejects.toThrow(
        InvalidCredentialsError,
      );
    },
  );
});
