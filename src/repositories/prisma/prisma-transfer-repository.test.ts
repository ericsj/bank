// @vitest-environment node
import { beforeEach, expect, it, vi } from "vitest";
import type { Prisma } from "@/generated/prisma/client";
import { PrismaTransferRepository } from "./prisma-transfer-repository";

const db = { transfer: { create: vi.fn(), findMany: vi.fn() } };
const repository = new PrismaTransferRepository(
  db as unknown as Prisma.TransactionClient,
);

const data = { fromAccountId: "a", toAccountId: "b", amount: 100 };
const transfer = { ...data, id: "t1", createdAt: new Date(0) };

beforeEach(() => vi.resetAllMocks());

it("create persists and returns the transfer", async () => {
  db.transfer.create.mockResolvedValue(transfer);

  expect(await repository.create(data)).toEqual(transfer);
  expect(db.transfer.create).toHaveBeenCalledWith({ data });
});

it("listByAccount returns sent and received transfers with flat owners", async () => {
  db.transfer.findMany.mockResolvedValue([
    { ...transfer, fromAccount: { owner: "Ana" }, toAccount: { owner: "Bia" } },
  ]);

  expect(await repository.listByAccount("a", 10)).toEqual([
    { ...transfer, fromOwner: "Ana", toOwner: "Bia" },
  ]);
  expect(db.transfer.findMany).toHaveBeenCalledWith(
    expect.objectContaining({
      where: { OR: [{ fromAccountId: "a" }, { toAccountId: "a" }] },
      take: 10,
      orderBy: { createdAt: "asc" },
    }),
  );
});
