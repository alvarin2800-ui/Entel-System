import { Router } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { db, usersTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import {
  LoginBody,
  GetMeResponse,
  ListUsersResponse,
  CreateUserBody,
  GetUserParams,
  UpdateUserParams,
  UpdateUserBody,
  DeleteUserParams,
  ChangePasswordBody,
} from "@workspace/api-zod";

const router = Router();

const JWT_SECRET = process.env.SESSION_SECRET ?? "dsp-secret-key-change-me";
const COOKIE_NAME = "dsp_token";

export function signToken(userId: number, role: string) {
  return jwt.sign({ userId, role }, JWT_SECRET, { expiresIn: "7d" });
}

export function verifyToken(
  token: string,
): { userId: number; role: string } | null {
  try {
    return jwt.verify(token, JWT_SECRET) as { userId: number; role: string };
  } catch {
    return null;
  }
}

export async function requireAuth(
  req: import("express").Request,
  res: import("express").Response,
  next: import("express").NextFunction,
): Promise<void> {
  const token = req.cookies?.[COOKIE_NAME] as string | undefined;
  if (!token) {
    res.status(401).json({ error: "Not authenticated" });
    return;
  }
  const payload = verifyToken(token);
  if (!payload) {
    res.status(401).json({ error: "Invalid token" });
    return;
  }
  const [user] = await db
    .select()
    .from(usersTable)
    .where(eq(usersTable.id, payload.userId));
  if (!user || !user.isActive) {
    res.status(401).json({ error: "User not found or inactive" });
    return;
  }
  (req as import("express").Request & { currentUser: typeof user }).currentUser =
    user;
  next();
}

// POST /auth/login
router.post("/auth/login", async (req, res): Promise<void> => {
  const parsed = LoginBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const { username, password } = parsed.data;
  const [user] = await db
    .select()
    .from(usersTable)
    .where(eq(usersTable.username, username));
  if (!user || !user.isActive) {
    res.status(401).json({ error: "Invalid credentials" });
    return;
  }
  const valid = await bcrypt.compare(password, user.passwordHash);
  if (!valid) {
    res.status(401).json({ error: "Invalid credentials" });
    return;
  }
  const token = signToken(user.id, user.role);
  res.cookie(COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });
  const userOut = GetMeResponse.parse({
    id: user.id,
    username: user.username,
    role: user.role,
    providerId: user.providerId,
    createdAt: user.createdAt?.toISOString(),
  });
  res.json({ token, user: userOut });
});

// POST /auth/logout
router.post("/auth/logout", (_req, res): void => {
  res.clearCookie(COOKIE_NAME);
  res.json({ success: true });
});

// GET /auth/me
router.get("/auth/me", requireAuth, async (req, res): Promise<void> => {
  const user = (req as import("express").Request & { currentUser: import("@workspace/db").User }).currentUser;
  res.json(
    GetMeResponse.parse({
      id: user.id,
      username: user.username,
      role: user.role,
      providerId: user.providerId,
      createdAt: user.createdAt?.toISOString(),
    }),
  );
});

// POST /auth/change-password
router.post(
  "/auth/change-password",
  requireAuth,
  async (req, res): Promise<void> => {
    const user = (req as import("express").Request & { currentUser: import("@workspace/db").User }).currentUser;
    const parsed = ChangePasswordBody.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.message });
      return;
    }
    const valid = await bcrypt.compare(
      parsed.data.currentPassword,
      user.passwordHash,
    );
    if (!valid) {
      res.status(401).json({ error: "Invalid current password" });
      return;
    }
    const hash = await bcrypt.hash(parsed.data.newPassword, 10);
    await db
      .update(usersTable)
      .set({ passwordHash: hash })
      .where(eq(usersTable.id, user.id));
    res.json({ success: true });
  },
);

// GET /users
router.get("/users", requireAuth, async (req, res): Promise<void> => {
  const user = (req as import("express").Request & { currentUser: import("@workspace/db").User }).currentUser;
  if (user.role !== "admin" && user.role !== "gestor") {
    res.status(403).json({ error: "Forbidden" });
    return;
  }
  const users = await db.select().from(usersTable);
  res.json(
    ListUsersResponse.parse(
      users.map((u) => ({
        id: u.id,
        username: u.username,
        role: u.role,
        providerId: u.providerId,
        createdAt: u.createdAt?.toISOString(),
      })),
    ),
  );
});

// POST /users
router.post("/users", requireAuth, async (req, res): Promise<void> => {
  const user = (req as import("express").Request & { currentUser: import("@workspace/db").User }).currentUser;
  if (user.role !== "admin") {
    res.status(403).json({ error: "Admin only" });
    return;
  }
  const parsed = CreateUserBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const hash = await bcrypt.hash(parsed.data.password, 10);
  const [newUser] = await db
    .insert(usersTable)
    .values({
      username: parsed.data.username,
      passwordHash: hash,
      role: parsed.data.role as "admin" | "gestor" | "proveedor",
      providerId: parsed.data.providerId ?? null,
      isActive: true,
    })
    .returning();
  res.status(201).json({
    id: newUser.id,
    username: newUser.username,
    role: newUser.role,
    providerId: newUser.providerId,
    createdAt: newUser.createdAt?.toISOString(),
  });
});

// GET /users/:id
router.get("/users/:id", requireAuth, async (req, res): Promise<void> => {
  const params = GetUserParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: "Invalid id" });
    return;
  }
  const [u] = await db
    .select()
    .from(usersTable)
    .where(eq(usersTable.id, params.data.id));
  if (!u) {
    res.status(404).json({ error: "User not found" });
    return;
  }
  res.json({
    id: u.id,
    username: u.username,
    role: u.role,
    providerId: u.providerId,
    createdAt: u.createdAt?.toISOString(),
  });
});

// PATCH /users/:id
router.patch("/users/:id", requireAuth, async (req, res): Promise<void> => {
  const currentUser = (req as import("express").Request & { currentUser: import("@workspace/db").User }).currentUser;
  if (currentUser.role !== "admin") {
    res.status(403).json({ error: "Admin only" });
    return;
  }
  const params = UpdateUserParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: "Invalid id" });
    return;
  }
  const parsed = UpdateUserBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const [u] = await db
    .update(usersTable)
    .set({
      ...(parsed.data.username ? { username: parsed.data.username } : {}),
      ...(parsed.data.role ? { role: parsed.data.role as "admin" | "gestor" | "proveedor" } : {}),
      ...(parsed.data.providerId !== undefined
        ? { providerId: parsed.data.providerId }
        : {}),
      ...(parsed.data.isActive !== undefined
        ? { isActive: parsed.data.isActive }
        : {}),
    })
    .where(eq(usersTable.id, params.data.id))
    .returning();
  if (!u) {
    res.status(404).json({ error: "User not found" });
    return;
  }
  res.json({
    id: u.id,
    username: u.username,
    role: u.role,
    providerId: u.providerId,
    createdAt: u.createdAt?.toISOString(),
  });
});

// DELETE /users/:id
router.delete("/users/:id", requireAuth, async (req, res): Promise<void> => {
  const currentUser = (req as import("express").Request & { currentUser: import("@workspace/db").User }).currentUser;
  if (currentUser.role !== "admin") {
    res.status(403).json({ error: "Admin only" });
    return;
  }
  const params = DeleteUserParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: "Invalid id" });
    return;
  }
  await db.delete(usersTable).where(eq(usersTable.id, params.data.id));
  res.json({ success: true });
});

export default router;
