// @vitest-environment node
import { PrismaPg } from "@prisma/adapter-pg";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { PrismaClient } from "@/generated/prisma/client";

vi.mock("@prisma/adapter-pg", () => ({ PrismaPg: vi.fn() }));
vi.mock("@/generated/prisma/client", () => ({ PrismaClient: vi.fn() }));

const globalForPrisma = globalThis as { prisma?: unknown };

const load = async () => {
  vi.resetModules();
  return (await import("./prisma")).prisma;
};

beforeEach(() => {
  vi.clearAllMocks();
  delete globalForPrisma.prisma;
});

afterEach(() => vi.unstubAllEnvs());

it("creates the client with an adapter for DATABASE_URL", async () => {
  vi.stubEnv("DATABASE_URL", "postgres://test");

  await load();

  expect(PrismaPg).toHaveBeenCalledWith({
    connectionString: "postgres://test",
  });
  expect(PrismaClient).toHaveBeenCalledWith({
    adapter: vi.mocked(PrismaPg).mock.instances[0],
  });
});

it("reuses the client across reloads outside production", async () => {
  const first = await load();

  expect(await load()).toBe(first);
  expect(PrismaClient).toHaveBeenCalledOnce();
});

it("does not store the client globally in production", async () => {
  vi.stubEnv("NODE_ENV", "production");

  await load();

  expect(globalForPrisma.prisma).toBeUndefined();
});
