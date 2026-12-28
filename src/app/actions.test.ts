import { revalidatePath } from "next/cache";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { transferService } from "@/container";
import { InsufficientFundsError, InvalidAmountError } from "@/domain/errors";
import { deleteSession, requireSession } from "@/lib/session";
import { logoutAction, transferAction } from "./actions";

vi.mock("@/container", () => ({ transferService: { transfer: vi.fn() } }));
vi.mock("@/lib/session", () => ({
  deleteSession: vi.fn(),
  requireSession: vi.fn(),
}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({
  // Like the real one, redirect interrupts the action by throwing.
  redirect: (path: string) => {
    throw new Error(`redirect to ${path}`);
  },
}));

function submit(fields: Record<string, string>) {
  const formData = new FormData();
  for (const [name, value] of Object.entries(fields)) {
    formData.set(name, value);
  }
  return transferAction({ status: "idle", message: "" }, formData);
}

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(requireSession).mockResolvedValue({
    userId: "user-1",
    accountId: "alice",
  });
});

describe("transferAction", () => {
  test("transfers the amount in cents from the session account and refreshes the page", async () => {
    await expect(
      submit({ fromAccountId: "mallory", toAccountId: "bob", amount: "10,50" }),
    ).resolves.toEqual({ status: "success", message: "Transfer completed" });

    expect(transferService.transfer).toHaveBeenCalledWith({
      fromAccountId: "alice",
      toAccountId: "bob",
      amount: 1050,
    });
    expect(revalidatePath).toHaveBeenCalledWith("/");
  });

  test("does not transfer when there is no session", async () => {
    const redirectToLogin = new Error("redirect to /login");
    vi.mocked(requireSession).mockRejectedValue(redirectToLogin);

    await expect(submit({ toAccountId: "bob", amount: "10" })).rejects.toBe(
      redirectToLogin,
    );

    expect(transferService.transfer).not.toHaveBeenCalled();
  });

  test.each([
    ["the form is empty", {}, "Fulfill all the fields"],
    ["recipient is missing", { amount: "10" }, "Fulfill all the fields"],
    ["amount is missing", { toAccountId: "bob" }, "Fulfill all the fields"],
    [
      "amount is not a number",
      { toAccountId: "bob", amount: "abc" },
      new InvalidAmountError().message,
    ],
  ])(
    "returns an error without transferring when %s",
    async (_condition, fields, message) => {
      await expect(submit(fields)).resolves.toEqual({
        status: "error",
        message,
      });

      expect(transferService.transfer).not.toHaveBeenCalled();
    },
  );

  test("returns the domain error message when the transfer is refused", async () => {
    const error = new InsufficientFundsError();
    vi.mocked(transferService.transfer).mockRejectedValue(error);

    await expect(submit({ toAccountId: "bob", amount: "10" })).resolves.toEqual(
      { status: "error", message: error.message },
    );

    expect(revalidatePath).not.toHaveBeenCalled();
  });

  test("rethrows unexpected errors", async () => {
    const error = new Error("database is down");
    vi.mocked(transferService.transfer).mockRejectedValue(error);

    await expect(submit({ toAccountId: "bob", amount: "10" })).rejects.toBe(
      error,
    );
  });
});

describe("logoutAction", () => {
  test("deletes the session and redirects to login", async () => {
    await expect(logoutAction()).rejects.toThrow(
      new Error("redirect to /login"),
    );

    expect(deleteSession).toHaveBeenCalledOnce();
  });
});
