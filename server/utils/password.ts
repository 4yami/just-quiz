// server/utils/password.ts
// Password hashing with Node's built-in scrypt. No external dependencies.

import { randomBytes, scrypt as scryptCallback, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";

const scrypt = promisify(scryptCallback);

const PREFIX = "scrypt";
const N = 16384;
const R = 8;
const P = 1;
const KEY_LENGTH = 64;
const SALT_BYTES = 16;

const derive = async (
  password: string,
  salt: Buffer,
  n: number,
  r: number,
  p: number
): Promise<Buffer> =>
  (await scrypt(password, salt, KEY_LENGTH, { N: n, r, p })) as Buffer;

/** Hash a password into `scrypt$N$r$p$<salt>$<hash>` (base64url parts). */
export const hashPassword = async (password: string): Promise<string> => {
  const salt = randomBytes(SALT_BYTES);
  const hash = await derive(password, salt, N, R, P);

  return [PREFIX, N, R, P, salt.toString("base64url"), hash.toString("base64url")].join("$");
};

/** Verify a password against a stored hash. Malformed hashes never match. */
export const verifyPassword = async (password: string, stored: string): Promise<boolean> => {
  if (typeof stored !== "string") return false;

  const parts = stored.split("$");
  if (parts.length !== 6 || parts[0] !== PREFIX) return false;

  const n = Number(parts[1]);
  const r = Number(parts[2]);
  const p = Number(parts[3]);
  if (!Number.isInteger(n) || !Number.isInteger(r) || !Number.isInteger(p)) return false;
  if (n <= 0 || r <= 0 || p <= 0) return false;

  const salt = Buffer.from(parts[4]!, "base64url");
  const expected = Buffer.from(parts[5]!, "base64url");
  if (salt.length === 0 || expected.length === 0) return false;

  let actual: Buffer;
  try {
    actual = await derive(password, salt, n, r, p);
  } catch {
    return false;
  }

  return actual.length === expected.length && timingSafeEqual(actual, expected);
};
