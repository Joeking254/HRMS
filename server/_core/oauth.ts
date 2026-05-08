import { COOKIE_NAME, ONE_YEAR_MS } from "@shared/const";
import { isUserRole } from "@shared/auth";
import type { Express, Request, Response } from "express";
import { createHash } from "crypto";
import * as db from "../db";
import { getSessionCookieOptions } from "./cookies";
import { ENV } from "./env";
import { hashLocalPassword, verifyLocalPassword } from "./password";
import { sdk } from "./sdk";

function getQueryParam(req: Request, key: string): string | undefined {
  const value = req.query[key];
  return typeof value === "string" ? value : undefined;
}

function isLocalAuthEnabled() {
  return ENV.authMode === "local";
}

function createLocalOpenId(email: string) {
  const normalized = email.trim().toLowerCase();
  const digest = createHash("sha256").update(normalized).digest("hex");
  return `local_${digest.slice(0, 32)}`;
}

const MIN_LOCAL_PASSWORD_LENGTH = 8;

function resolveLocalAuthError(error: unknown) {
  const rawMessage =
    (error as { cause?: { message?: string }; message?: string })?.cause
      ?.message ??
    (error as { message?: string })?.message ??
    String(error);
  const message = rawMessage.toLowerCase();

  if (message.includes("access denied")) {
    return {
      status: 503,
      message:
        "Database authentication failed. Update DATABASE_URL with the correct password and restart the server.",
    };
  }

  if (
    message.includes("econnrefused") ||
    message.includes("enotfound") ||
    message.includes("timeout")
  ) {
    return {
      status: 503,
      message:
        "Database connection failed. Verify DATABASE_URL host/port/SSL settings and restart the server.",
    };
  }

  return null;
}

export function registerOAuthRoutes(app: Express) {
  app.post("/api/auth/local/signup", async (req: Request, res: Response) => {
    if (!isLocalAuthEnabled()) {
      res.status(403).json({
        error:
          "Local auth is disabled. Set AUTH_MODE=local and VITE_AUTH_MODE=local to enable it.",
      });
      return;
    }
    if (!ENV.allowLocalSelfSignup) {
      res.status(403).json({
        error:
          "Self-signup is disabled. Contact HR/Admin for your account credentials.",
      });
      return;
    }

    const email = String(req.body?.email ?? "").trim().toLowerCase();
    const name = String(req.body?.name ?? "").trim();
    const password = String(req.body?.password ?? "");

    if (!email) {
      res.status(400).json({ error: "email is required" });
      return;
    }

    if (!name) {
      res.status(400).json({ error: "name is required" });
      return;
    }

    if (!password) {
      res.status(400).json({ error: "password is required" });
      return;
    }

    if (password.length < MIN_LOCAL_PASSWORD_LENGTH) {
      res.status(400).json({
        error: `password must be at least ${MIN_LOCAL_PASSWORD_LENGTH} characters`,
      });
      return;
    }

    const dbConn = await db.getDb();
    if (!dbConn) {
      res.status(503).json({
        error:
          "Database is unavailable. Set a working DATABASE_URL (including password) and restart.",
      });
      return;
    }

    try {
      const existingUser = await db.getUserByEmail(email);
      const passwordHash = await hashLocalPassword(password);
      let openId = existingUser?.openId;

      if (existingUser?.passwordHash) {
        res.status(409).json({
          error: "User already exists. Use local login with your password.",
        });
        return;
      }

      if (!openId) {
        openId = createLocalOpenId(email);
      }

      await db.upsertUser({
        openId,
        name: name || existingUser?.name || null,
        email,
        loginMethod: "local",
        passwordHash,
        mustChangePassword: false,
        lastSignedIn: new Date(),
      });
      const user = await db.getUserByOpenId(openId);

      if (!user) {
        res.status(500).json({ error: "Failed to create local user" });
        return;
      }
      const normalizedRole = isUserRole((user as { role: unknown }).role)
        ? user.role
        : "employee";
      if (normalizedRole !== user.role) {
        await db.updateUserRole(user.id, normalizedRole);
      }

      const sessionToken = await sdk.createSessionToken(user.openId, {
        name: user.name || name,
        expiresInMs: ONE_YEAR_MS,
      });

      const cookieOptions = getSessionCookieOptions(req);
      res.cookie(COOKIE_NAME, sessionToken, {
        ...cookieOptions,
        maxAge: ONE_YEAR_MS,
      });

      res.status(201).json({
        success: true,
        user: {
          id: user.id,
          openId: user.openId,
          name: user.name,
          email: user.email,
          role: normalizedRole,
        },
      });
    } catch (error) {
      console.error("[Auth] Local signup failed", error);
      const resolvedError = resolveLocalAuthError(error);
      if (resolvedError) {
        res.status(resolvedError.status).json({ error: resolvedError.message });
        return;
      }
      res.status(500).json({ error: "Local signup failed" });
    }
  });

  app.post("/api/auth/local/login", async (req: Request, res: Response) => {
    if (!isLocalAuthEnabled()) {
      res.status(403).json({
        error:
          "Local auth is disabled. Set AUTH_MODE=local and VITE_AUTH_MODE=local to enable it.",
      });
      return;
    }

    const email = String(req.body?.email ?? "").trim().toLowerCase();
    const password = String(req.body?.password ?? "");

    if (!email) {
      res.status(400).json({ error: "email is required" });
      return;
    }

    if (!password) {
      res.status(400).json({ error: "password is required" });
      return;
    }

    const dbConn = await db.getDb();
    if (!dbConn) {
      res.status(503).json({
        error:
          "Database is unavailable. Set a working DATABASE_URL (including password) and restart.",
      });
      return;
    }

    try {
      const user = await db.getUserByEmail(email);
      if (!user) {
        res.status(401).json({ error: "Invalid email or password." });
        return;
      }

      if (!user.passwordHash) {
        res.status(401).json({
          error:
            "No local password is set for this account. Use signup to create one.",
        });
        return;
      }

      const isPasswordValid = await verifyLocalPassword(
        password,
        user.passwordHash
      );
      if (!isPasswordValid) {
        res.status(401).json({ error: "Invalid email or password." });
        return;
      }
      const normalizedRole = isUserRole((user as { role: unknown }).role)
        ? user.role
        : "employee";
      if (normalizedRole !== user.role) {
        await db.updateUserRole(user.id, normalizedRole);
      }

      if (user.mustChangePassword) {
        res.status(403).json({
          error:
            "Password change required before first sign in. Please reset your temporary password.",
          requiresPasswordChange: true,
        });
        return;
      }

      await db.upsertUser({
        openId: user.openId,
        lastSignedIn: new Date(),
      });

      const sessionToken = await sdk.createSessionToken(user.openId, {
        name: user.name || user.email || "User",
        expiresInMs: ONE_YEAR_MS,
      });
      const cookieOptions = getSessionCookieOptions(req);
      res.cookie(COOKIE_NAME, sessionToken, {
        ...cookieOptions,
        maxAge: ONE_YEAR_MS,
      });

      res.status(200).json({
        success: true,
        user: {
          id: user.id,
          openId: user.openId,
          name: user.name,
          email: user.email,
          role: normalizedRole,
        },
      });
    } catch (error) {
      console.error("[Auth] Local login failed", error);
      const resolvedError = resolveLocalAuthError(error);
      if (resolvedError) {
        res.status(resolvedError.status).json({ error: resolvedError.message });
        return;
      }
      res.status(500).json({ error: "Local login failed" });
    }
  });

  app.post(
    "/api/auth/local/change-password",
    async (req: Request, res: Response) => {
      if (!isLocalAuthEnabled()) {
        res.status(403).json({
          error:
            "Local auth is disabled. Set AUTH_MODE=local and VITE_AUTH_MODE=local to enable it.",
        });
        return;
      }

      const email = String(req.body?.email ?? "").trim().toLowerCase();
      const currentPassword = String(req.body?.currentPassword ?? "");
      const newPassword = String(req.body?.newPassword ?? "");

      if (!email) {
        res.status(400).json({ error: "email is required" });
        return;
      }
      if (!currentPassword) {
        res.status(400).json({ error: "currentPassword is required" });
        return;
      }
      if (!newPassword) {
        res.status(400).json({ error: "newPassword is required" });
        return;
      }
      if (newPassword.length < MIN_LOCAL_PASSWORD_LENGTH) {
        res.status(400).json({
          error: `newPassword must be at least ${MIN_LOCAL_PASSWORD_LENGTH} characters`,
        });
        return;
      }
      if (newPassword === currentPassword) {
        res.status(400).json({
          error: "newPassword must be different from currentPassword",
        });
        return;
      }

      try {
        const user = await db.getUserByEmail(email);
        if (!user?.passwordHash) {
          res.status(401).json({ error: "Invalid email or password." });
          return;
        }

        const isCurrentPasswordValid = await verifyLocalPassword(
          currentPassword,
          user.passwordHash
        );
        if (!isCurrentPasswordValid) {
          res.status(401).json({ error: "Invalid email or password." });
          return;
        }

        const newPasswordHash = await hashLocalPassword(newPassword);
        await db.upsertUser({
          openId: user.openId,
          passwordHash: newPasswordHash,
          mustChangePassword: false,
          loginMethod: "local",
        });

        res.status(200).json({ success: true });
      } catch (error) {
        console.error("[Auth] Local password change failed", error);
        const resolvedError = resolveLocalAuthError(error);
        if (resolvedError) {
          res
            .status(resolvedError.status)
            .json({ error: resolvedError.message });
          return;
        }
        res.status(500).json({ error: "Local password change failed" });
      }
    }
  );

  app.get("/api/oauth/callback", async (req: Request, res: Response) => {
    if (isLocalAuthEnabled()) {
      res.status(400).json({
        error:
          "OAuth callback is disabled in local auth mode. Use /login for local login/signup.",
      });
      return;
    }

    const code = getQueryParam(req, "code");
    const state = getQueryParam(req, "state");

    if (!code || !state) {
      res.status(400).json({ error: "code and state are required" });
      return;
    }

    try {
      const tokenResponse = await sdk.exchangeCodeForToken(code, state);
      const userInfo = await sdk.getUserInfo(tokenResponse.accessToken);

      if (!userInfo.openId) {
        res.status(400).json({ error: "openId missing from user info" });
        return;
      }

      await db.upsertUser({
        openId: userInfo.openId,
        name: userInfo.name || null,
        email: userInfo.email ?? null,
        loginMethod: userInfo.loginMethod ?? userInfo.platform ?? null,
        lastSignedIn: new Date(),
      });

      const sessionToken = await sdk.createSessionToken(userInfo.openId, {
        name: userInfo.name || "",
        expiresInMs: ONE_YEAR_MS,
      });

      const cookieOptions = getSessionCookieOptions(req);
      res.cookie(COOKIE_NAME, sessionToken, { ...cookieOptions, maxAge: ONE_YEAR_MS });

      res.redirect(302, "/");
    } catch (error) {
      console.error("[OAuth] Callback failed", error);
      res.status(500).json({ error: "OAuth callback failed" });
    }
  });
}
