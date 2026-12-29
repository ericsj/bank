import { beforeEach, describe, expect, it, vi } from "vitest";
import type { User } from "@/domain/types";
import type { PrismaClient } from "@/generated/prisma/client";
import { PrismaUserRepository } from "./prisma-user-repository";

describe("PrismaUserRepository", () => {
  const findUnique = vi.fn();
  const db = { user: { findUnique } } as unknown as PrismaClient;
  const repository = new PrismaUserRepository(db);

  beforeEach(() => {
    findUnique.mockReset();
  });

  describe("getUser", () => {
    it("looks the user up by email", async () => {
      findUnique.mockResolvedValue(null);

      await repository.getUser("ana@example.com");

      expect(findUnique).toHaveBeenCalledTimes(1);
      expect(findUnique).toHaveBeenCalledWith({
        where: { email: "ana@example.com" },
      });
    });

    it("returns the user that was found", async () => {
      // Only identity matters here, so the other User fields are left out.
      const user = { email: "ana@example.com" } as unknown as User;
      findUnique.mockResolvedValue(user);

      await expect(repository.getUser("ana@example.com")).resolves.toBe(user);
    });

    it("returns null when no user has the email", async () => {
      findUnique.mockResolvedValue(null);

      await expect(
        repository.getUser("nobody@example.com"),
      ).resolves.toBeNull();
    });

    it("propagates database errors instead of returning null", async () => {
      const error = new Error("connection lost");
      findUnique.mockRejectedValue(error);

      await expect(repository.getUser("ana@example.com")).rejects.toBe(error);
    });
  });
});
