import bcrypt from "bcryptjs";
import { expect, it } from "vitest";
import { BcryptHasher } from "./bcrypt-hasher";

it.each([
  ["correct-password", true],
  ["wrong-password", false],
])("verify(%s) resolves to %s", async (password, expected) => {
  const hash = await bcrypt.hash("correct-password", 4);

  expect(await new BcryptHasher().verify(password, hash)).toBe(expected);
});
