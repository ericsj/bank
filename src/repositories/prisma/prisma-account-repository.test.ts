// @vitest-environment node
import { beforeEach, expect, it, vi } from "vitest";
import { Prisma } from "@/generated/prisma/client";
import { PrismaAccountRepository } from "./prisma-account-repository";

const db = {
  account: { findMany: vi.fn(), findUnique: vi.fn(), update: vi.fn() },
  $queryRaw: vi.fn(),
};
const repository = new PrismaAccountRepository(
  db as unknown as Prisma.TransactionClient,
);

const account = { id: "a", owner: "Ana", balance: 100 };
const select = { id: true, owner: true, balance: true };

beforeEach(() => vi.resetAllMocks());

it("findAll returns the accounts ordered by owner", async () => {
  db.account.findMany.mockResolvedValue([account]);

  expect(await repository.findAll()).toEqual([account]);
  expect(db.account.findMany).toHaveBeenCalledWith({
    select,
    orderBy: { owner: "asc" },
  });
});

it.each([account, null])("findById returns %o", async (result) => {
  db.account.findUnique.mockResolvedValue(result);

  expect(await repository.findById("a")).toEqual(result);
  expect(db.account.findUnique).toHaveBeenCalledWith({
    where: { id: "a" },
    select,
  });
});

it("updateBalance sets the new balance", async () => {
  await repository.updateBalance("a", 50);

  expect(db.account.update).toHaveBeenCalledWith({
    where: { id: "a" },
    data: { balance: 50 },
  });
});

it("lockForUpdate locks unique ids in a stable order", async () => {
  db.$queryRaw.mockResolvedValue([account]);

  expect(await repository.lockForUpdate(["b", "a", "b"])).toEqual([account]);

  const [strings, ...values] = db.$queryRaw.mock.calls[0];
  const query = Prisma.sql(strings, ...values);
  expect(query.values).toEqual(["a", "b"]);
  expect(query.sql).toMatch(/ORDER BY id\s+FOR UPDATE/);
});
