import { ConfigService } from "@nestjs/config";
import type { CookieOptions, Request, Response } from "express";

export const REFRESH_TOKEN_COOKIE_NAME = "chatpulse_refresh_token";
const DEFAULT_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

function parseDurationMs(value?: string): number {
  if (!value) return DEFAULT_MAX_AGE_MS;
  const match = value.trim().match(/^(\d+)\s*(ms|s|m|h|d)?$/i);
  if (!match) return DEFAULT_MAX_AGE_MS;

  const amount = Number(match[1]);
  const unit = (match[2] || "ms").toLowerCase();
  const multipliers: Record<string, number> = {
    ms: 1,
    s: 1000,
    m: 60 * 1000,
    h: 60 * 60 * 1000,
    d: 24 * 60 * 60 * 1000,
  };
  return amount * (multipliers[unit] ?? 1);
}

function getRefreshCookieBaseOptions(
  configService: ConfigService,
): CookieOptions {
  const isProd = configService.get<string>("NODE_ENV") === "production";
  return {
    httpOnly: true,
    sameSite: "lax",
    secure: isProd,
    path: "/api/auth",
  };
}

export function setRefreshTokenCookie(
  res: Response,
  token: string,
  configService: ConfigService,
): void {
  const maxAge = parseDurationMs(
    configService.get<string>("JWT_REFRESH_EXPIRES_IN"),
  );
  res.cookie(REFRESH_TOKEN_COOKIE_NAME, token, {
    ...getRefreshCookieBaseOptions(configService),
    maxAge,
  });
}

export function clearRefreshTokenCookie(
  res: Response,
  configService: ConfigService,
): void {
  res.clearCookie(
    REFRESH_TOKEN_COOKIE_NAME,
    getRefreshCookieBaseOptions(configService),
  );
}

export function extractRefreshTokenFromRequest(req?: Request): string | null {
  const fromCookie = req?.cookies?.[REFRESH_TOKEN_COOKIE_NAME];
  if (typeof fromCookie === "string" && fromCookie.trim()) {
    return fromCookie;
  }

  const fromBody = req?.body?.refreshToken;
  if (typeof fromBody === "string" && fromBody.trim()) {
    return fromBody;
  }

  return null;
}
