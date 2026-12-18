import { ConfigService } from "@nestjs/config";
import type { Request, Response } from "express";
import {
  REFRESH_TOKEN_COOKIE_NAME,
  clearRefreshTokenCookie,
  extractRefreshTokenFromRequest,
  setRefreshTokenCookie,
} from "./auth.cookies";

describe("auth.cookies", () => {
  const createConfig = (env: Record<string, string | undefined>) =>
    ({
      get: jest.fn((key: string) => env[key]),
    }) as unknown as ConfigService;

  it("sets httpOnly refresh cookie with secure=false in development", () => {
    const res = { cookie: jest.fn() } as unknown as Response;
    const config = createConfig({
      NODE_ENV: "development",
      JWT_REFRESH_EXPIRES_IN: "7d",
    });

    setRefreshTokenCookie(res, "refresh-123", config);

    expect(res.cookie).toHaveBeenCalledWith(
      REFRESH_TOKEN_COOKIE_NAME,
      "refresh-123",
      expect.objectContaining({
        httpOnly: true,
        sameSite: "lax",
        secure: false,
        path: "/api/auth",
        maxAge: 7 * 24 * 60 * 60 * 1000,
      }),
    );
  });

  it("sets secure=true in production", () => {
    const res = { cookie: jest.fn() } as unknown as Response;
    const config = createConfig({
      NODE_ENV: "production",
      JWT_REFRESH_EXPIRES_IN: "7d",
    });

    setRefreshTokenCookie(res, "refresh-prod", config);

    expect(res.cookie).toHaveBeenCalledWith(
      REFRESH_TOKEN_COOKIE_NAME,
      "refresh-prod",
      expect.objectContaining({
        httpOnly: true,
        sameSite: "lax",
        secure: true,
        path: "/api/auth",
      }),
    );
  });

  it("clears refresh cookie with matching options", () => {
    const res = { clearCookie: jest.fn() } as unknown as Response;
    const config = createConfig({ NODE_ENV: "development" });

    clearRefreshTokenCookie(res, config);

    expect(res.clearCookie).toHaveBeenCalledWith(
      REFRESH_TOKEN_COOKIE_NAME,
      expect.objectContaining({
        httpOnly: true,
        sameSite: "lax",
        secure: false,
        path: "/api/auth",
      }),
    );
  });

  it("extracts refresh token from cookie before falling back to body", () => {
    const reqWithBoth = {
      cookies: { [REFRESH_TOKEN_COOKIE_NAME]: "from-cookie" },
      body: { refreshToken: "from-body" },
    } as unknown as Request;

    const reqBodyOnly = {
      cookies: {},
      body: { refreshToken: "from-body" },
    } as unknown as Request;

    const reqEmpty = { cookies: {}, body: {} } as unknown as Request;

    expect(extractRefreshTokenFromRequest(reqWithBoth)).toBe("from-cookie");
    expect(extractRefreshTokenFromRequest(reqBodyOnly)).toBe("from-body");
    expect(extractRefreshTokenFromRequest(reqEmpty)).toBeNull();
  });
});
