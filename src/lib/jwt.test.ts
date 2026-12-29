// @vitest-environment node
import { SignJWT, type JWTPayload } from "jose";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  SESSION_DURATION_SECONDS,
  signSessionToken,
  verifySessionToken,
} from "./session-token";

const SECRET = "a".repeat(32);
const session = { userId: "user-1", accountId: "account-1" };

const signRaw = (payload: JWTPayload, alg = "HS256") =>
  new SignJWT(payload)
    .setProtectedHeader({ alg })
    .sign(new TextEncoder().encode(SECRET));

afterEach(() => {
  vi.unstubAllEnvs();
  vi.useRealTimers();
});

describe("signSessionToken", () => {
  it("round-trips the session", async () => {
    const token = await signSessionToken(session, SECRET);

    expect(await verifySessionToken(token, SECRET)).toEqual(session);
  });

  it("falls back to JWT_SECRET", async () => {
    vi.stubEnv("JWT_SECRET", SECRET);
    const token = await signSessionToken(session);

    expect(await verifySessionToken(token, SECRET)).toEqual(session);
  });

  it.each([
    ["missing", ""],
    ["shorter than 32 characters", "a".repeat(31)],
  ])("throws when the secret is %s", (_, secret) => {
    expect(() => signSessionToken(session, secret)).toThrow(
      "Missing JWT secret",
    );
  });
});

describe("verifySessionToken", () => {
  it("expires after SESSION_DURATION_SECONDS", async () => {
    vi.useFakeTimers({ now: 0, toFake: ["Date"] });
    const token = await signSessionToken(session, SECRET);

    vi.setSystemTime((SESSION_DURATION_SECONDS - 1) * 1000);
    expect(await verifySessionToken(token, SECRET)).toEqual(session);

    vi.setSystemTime(SESSION_DURATION_SECONDS * 1000);
    expect(await verifySessionToken(token, SECRET)).toBeNull();
  });

  it.each([
    ["is undefined", () => undefined],
    ["is malformed", () => "not-a-jwt"],
    ["has another signature", () => signSessionToken(session, "b".repeat(32))],
    [
      "uses another algorithm",
      () => signRaw({ sub: "u", accountId: "a" }, "HS512"),
    ],
    ["has no subject", () => signRaw({ accountId: "a" })],
    ["has no accountId", () => signRaw({ sub: "u" })],
  ])("returns null when the token %s", async (_, createToken) => {
    expect(await verifySessionToken(await createToken(), SECRET)).toBeNull();
  });
});
