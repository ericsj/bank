import { describe, expect, test } from "vitest";
import {
  AccountNotFoundError,
  InsufficientFundsError,
  InvalidAmountError,
  SameAccountError,
} from "@/domain/errors";
import {
  InMemoryAccountRepository,
  InMemoryTransferRepository,
  InMemoryUnitOfWord,
} from "@/testing/in-memory";
import { TransferService } from "./transfer-services";

function setup() {
  const initialAccounts = [
    { id: "alice", owner: "Alice", balance: 1000 },
    { id: "bob", owner: "Bob", balance: 500 },
  ];
  const accounts = new InMemoryAccountRepository(initialAccounts);
  const transfers = new InMemoryTransferRepository([], initialAccounts);
  const service = new TransferService(
    new InMemoryUnitOfWord({ accounts, transfers }),
  );
  const getBalances = async () =>
    (await accounts.findAll()).map(({ balance }) => balance);
  return { service, transfers, getBalances };
}

describe("TransferService.transfer", () => {
  test.each([
    ["part of the balance", 300, [700, 800]],
    ["the entire balance", 1000, [0, 1500]],
  ])(
    "moves %s between accounts and records the transfer",
    async (_description, amount, expectedBalances) => {
      const { service, transfers, getBalances } = setup();
      const input = { fromAccountId: "alice", toAccountId: "bob", amount };

      const transfer = await service.transfer(input);

      expect(transfer).toMatchObject(input);
      expect([...transfers.transfers]).toEqual([transfer]);
      expect(await getBalances()).toEqual(expectedBalances);
    },
  );

  test.each([
    [
      "InvalidAmountError when amount is zero",
      "alice",
      "bob",
      0,
      new InvalidAmountError(),
    ],
    [
      "InvalidAmountError when amount is negative",
      "alice",
      "bob",
      -1,
      new InvalidAmountError(),
    ],
    [
      "SameAccountError when accounts are the same",
      "alice",
      "alice",
      100,
      new SameAccountError(),
    ],
    [
      "AccountNotFoundError when sender does not exist",
      "missing",
      "bob",
      100,
      new AccountNotFoundError("missing"),
    ],
    [
      "AccountNotFoundError when recipient does not exist",
      "alice",
      "missing",
      100,
      new AccountNotFoundError("missing"),
    ],
    [
      "InsufficientFundsError when amount exceeds the balance",
      "alice",
      "bob",
      1001,
      new InsufficientFundsError(),
    ],
  ])(
    "throws %s and changes nothing",
    async (_description, fromAccountId, toAccountId, amount, expectedError) => {
      const { service, transfers, getBalances } = setup();

      await expect(
        service.transfer({ fromAccountId, toAccountId, amount }),
      ).rejects.toThrow(expectedError);

      expect(transfers.transfers.size).toBe(0);
      expect(await getBalances()).toEqual([1000, 500]);
    },
  );
});
