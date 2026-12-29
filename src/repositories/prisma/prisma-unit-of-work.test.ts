import { beforeEach, describe, expect, it, vi } from "vitest";
import type { PrismaClient } from "@/generated/prisma/client";
import type { Repositories } from "../unit-of-work";
import { PrismaAccountRepository } from "./prisma-account-repository";
import { PrismaTransferRepository } from "./prisma-transfer-repository";
import { PrismaUnitOfWork } from "./prisma-unit-of-work";

// The repositories are replaced so we can check which client each one receives.
vi.mock("./prisma-account-repository", () => ({
  PrismaAccountRepository: vi.fn(class {}),
}));
vi.mock("./prisma-transfer-repository", () => ({
  PrismaTransferRepository: vi.fn(class {}),
}));

describe("PrismaUnitOfWork", () => {
  const tx = { name: "transaction client" };
  const $transaction = vi.fn();
  const prisma = { $transaction } as unknown as PrismaClient;
  const unitOfWork = new PrismaUnitOfWork(prisma);

  beforeEach(() => {
    vi.clearAllMocks();
    $transaction.mockImplementation(
      (callback: (client: unknown) => Promise<unknown>) => callback(tx),
    );
  });

  it("runs the work in a single transaction and returns its result", async () => {
    const work = vi.fn().mockResolvedValue("result");

    await expect(unitOfWork.run(work)).resolves.toBe("result");

    expect($transaction).toHaveBeenCalledTimes(1);
    expect(work).toHaveBeenCalledTimes(1);
  });

  it("gives the work repositories bound to the transaction client", async () => {
    let repos: Repositories | undefined;

    await unitOfWork.run(async (received) => {
      repos = received;
    });

    expect(repos?.accounts).toBeInstanceOf(PrismaAccountRepository);
    expect(repos?.transfers).toBeInstanceOf(PrismaTransferRepository);
    // toBe checks identity: passing `prisma` here would escape the transaction.
    expect(vi.mocked(PrismaAccountRepository).mock.calls[0][0]).toBe(tx);
    expect(vi.mocked(PrismaTransferRepository).mock.calls[0][0]).toBe(tx);
  });

  it("sets the transaction time limits", async () => {
    await unitOfWork.run(async () => undefined);

    expect($transaction).toHaveBeenCalledWith(expect.any(Function), {
      maxWait: 5_000,
      timeout: 10_000,
    });
  });

  it("rejects the transaction callback when the work fails, so Prisma rolls back", async () => {
    const error = new Error("insufficient funds");
    let callbackResult: Promise<unknown> | undefined;
    $transaction.mockImplementation(
      (callback: (client: unknown) => Promise<unknown>) => {
        callbackResult = callback(tx);
        return callbackResult;
      },
    );

    await expect(unitOfWork.run(() => Promise.reject(error))).rejects.toBe(
      error,
    );
    await expect(callbackResult).rejects.toBe(error);
  });

  it("propagates an error when the transaction cannot start", async () => {
    const error = new Error("could not start transaction");
    $transaction.mockRejectedValue(error);
    const work = vi.fn();

    await expect(unitOfWork.run(work)).rejects.toBe(error);
    expect(work).not.toHaveBeenCalled();
  });
});
