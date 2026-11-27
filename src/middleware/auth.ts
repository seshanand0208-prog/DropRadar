// src/middleware/auth.ts
import { Request, Response, NextFunction } from 'express';
import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import { eq } from 'drizzle-orm';
import { adminAuth } from '../lib/firebase-admin.ts';
import { db } from '../db/index.ts';
import { users } from '../db/schema.ts';

// Ephemeral fallback secret for dev when JWT_SECRET is unset
const RUNTIME_JWT_SECRET = process.env.JWT_SECRET || crypto.randomBytes(32).toString('hex');

export interface AuthenticatedUser {
  id: number;
  uid: string;
  email: string;
  name: string;
  role: string;
  themePreference: string;
}

export interface AuthRequest extends Request {
  authUser?: AuthenticatedUser;
}

export function signAppToken(payload: { uid: string; email: string; role: string }): string {
  return jwt.sign(payload, RUNTIME_JWT_SECRET, { expiresIn: '7d' });
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, expectedHex] = parts;
  const derived = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(expectedHex, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

export async function upsertUserRecord(params: {
  uid: string;
  email: string;
  name: string;
  avatarUrl?: string | null;
  authProvider: string;
}) {
  const referralCode = `DR-${params.uid.slice(0, 6).toUpperCase()}`;
  const result = await db
    .insert(users)
    .values({
      uid: params.uid,
      email: params.email.toLowerCase(),
      name: params.name,
      avatarUrl: params.avatarUrl || null,
      authProvider: params.authProvider,
      referralCode,
    })
    .onConflictDoUpdate({
      target: users.email,
      set: {
        uid: params.uid,
        name: params.name,
        avatarUrl: params.avatarUrl || null,
      },
    })
    .returning();
  return result[0];
}

async function resolveTokenToUser(token: string): Promise<AuthenticatedUser | null> {
  // 1. Try Firebase ID Token verification first
  try {
    const decoded = await adminAuth.verifyIdToken(token);
    const email = decoded.email || `${decoded.uid}@firebase.local`;
    const name = decoded.name || email.split('@')[0];
    const dbUser = await upsertUserRecord({
      uid: decoded.uid,
      email,
      name,
      avatarUrl: decoded.picture || null,
      authProvider: 'google',
    });
    return {
      id: dbUser.id,
      uid: dbUser.uid,
      email: dbUser.email,
      name: dbUser.name,
      role: dbUser.role,
      themePreference: dbUser.themePreference,
    };
  } catch {
    // Fallback to app-issued JWT for Email/Password auth
  }

  try {
    const decoded = jwt.verify(token, RUNTIME_JWT_SECRET) as { uid: string; email: string };
    const found = await db.select().from(users).where(eq(users.uid, decoded.uid)).limit(1);
    if (!found.length) return null;
    const dbUser = found[0];
    return {
      id: dbUser.id,
      uid: dbUser.uid,
      email: dbUser.email,
      name: dbUser.name,
      role: dbUser.role,
      themePreference: dbUser.themePreference,
    };
  } catch {
    return null;
  }
}

export const requireAuth = async (req: AuthRequest, res: Response, next: NextFunction) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Unauthorized: Missing sign-in token.' });
  }
  const token = authHeader.slice(7).trim();
  const user = await resolveTokenToUser(token);
  if (!user) {
    return res.status(401).json({ error: 'Unauthorized: Session expired or invalid.' });
  }
  req.authUser = user;
  next();
};

export const optionalAuth = async (req: AuthRequest, _res: Response, next: NextFunction) => {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.slice(7).trim();
    const user = await resolveTokenToUser(token);
    if (user) req.authUser = user;
  }
  next();
};
