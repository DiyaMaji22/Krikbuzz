import { createHmac, randomBytes, scrypt, scryptSync, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import type { RequestHandler } from "express";
import { db } from "./db";

export interface User { id: number; email: string; name: string; role: "fan" | "admin" }
const secret = process.env.JWT_SECRET ?? "";
if (secret.length < 32) throw new Error("JWT_SECRET must be at least 32 characters");

const scryptAsync = promisify(scrypt);
const sign = (body: string) => createHmac("sha256", secret).update(body).digest("base64url");
const safeEqual = (a: Buffer, b: Buffer) => a.length === b.length && timingSafeEqual(a, b);
function parseHash(hash: string): { salt: string; expected: Buffer } | null {
  const parts = hash.split(":");
  if (parts.length !== 2) return null;
  const [salt, hex] = parts;
  if (!salt || !hex || hex.length % 2 !== 0 || !/^[0-9a-f]+$/i.test(hex)) return null;
  return { salt, expected: Buffer.from(hex, "hex") };
}
export const hashPassword = (password: string, salt = randomBytes(16).toString("hex")) =>
  `${salt}:${scryptSync(password, salt, 32).toString("hex")}`;
export const hashPasswordAsync = async (password: string, salt = randomBytes(16).toString("hex")): Promise<string> =>
  `${salt}:${((await scryptAsync(password, salt, 32)) as Buffer).toString("hex")}`;
export const verifyPassword = (password: string, hash: string): boolean => {
  const parsed = parseHash(hash);
  if (!parsed) return false;
  return safeEqual(scryptSync(password, parsed.salt, 32), parsed.expected);
};
export const verifyPasswordAsync = async (password: string, hash: string): Promise<boolean> => {
  const parsed = parseHash(hash);
  if (!parsed) return false;
  return safeEqual((await scryptAsync(password, parsed.salt, 32)) as Buffer, parsed.expected);
};
export const DUMMY_HASH = hashPassword(randomBytes(16).toString("hex"));

export function issueToken(userId: number): string {
  const body = Buffer.from(JSON.stringify({ userId, exp: Date.now() + 86_400_000 })).toString("base64url");
  return `${body}.${sign(body)}`;
}

function userFromToken(token: string): User | undefined {
  const parts = token.split(".");
  if (parts.length !== 2) return undefined;
  const [body, signature] = parts;
  if (!body || !signature || !safeEqual(Buffer.from(signature), Buffer.from(sign(body)))) return undefined;
  let payload: { userId?: unknown; exp?: unknown };
  try {
    payload = JSON.parse(Buffer.from(body, "base64url").toString()) as { userId?: unknown; exp?: unknown };
  } catch {
    return undefined;
  }
  if (!payload || typeof payload.userId !== "number" || typeof payload.exp !== "number" || !Number.isFinite(payload.exp) || payload.exp < Date.now()) {
    return undefined;
  }
  return db.prepare("SELECT id,email,name,role FROM users WHERE id=?").get(payload.userId) as unknown as User | undefined;
}

export const requireRole = (...roles: User["role"][]): RequestHandler => (req, res, next) => {
  const header = req.headers.authorization;
  const match = typeof header === "string" ? /^Bearer\s+(.+)$/i.exec(header.trim()) : null;
  const user = match ? userFromToken(match[1]) : undefined;
  if (!user) return void res.status(401).json({ error: "Log in to continue" });
  if (!roles.includes(user.role)) return void res.status(403).json({ error: "Not allowed" });
  res.locals.user = user;
  next();
};
