import { UnauthorizedException } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { JwtService } from "@nestjs/jwt";
import * as bcrypt from "bcrypt";
import { AuthService } from "./auth.service";
import { UsersService } from "../users/users.service";

describe("AuthService", () => {
  let service: AuthService;
  let usersService: jest.Mocked<Partial<UsersService>>;
  let jwtService: jest.Mocked<Partial<JwtService>>;
  let configService: jest.Mocked<Partial<ConfigService>>;

  const envMap: Record<string, string | undefined> = {
    JWT_SECRET: "test-jwt-secret",
    JWT_EXPIRES_IN: "15m",
    JWT_REFRESH_SECRET: "test-refresh-secret",
    JWT_REFRESH_EXPIRES_IN: "7d",
    GOOGLE_CLIENT_ID: "google-client-id.apps.googleusercontent.com",
  };

  beforeEach(() => {
    usersService = {
      findByEmail: jest.fn(),
      findByGoogleId: jest.fn(),
      findByEmailInsensitive: jest.fn(),
      linkGoogleIdentity: jest.fn(),
      create: jest.fn(),
      findById: jest.fn(),
      setRefreshToken: jest.fn(),
      updateRefreshToken: jest.fn(),
      removeAllRefreshTokens: jest.fn(),
      updateStatus: jest.fn(),
    };

    jwtService = {
      sign: jest
        .fn()
        .mockReturnValueOnce("access-token-1")
        .mockReturnValueOnce("refresh-token-1"),
    };

    configService = {
      get: jest.fn((key: string) => envMap[key]),
    };

    service = new AuthService(
      usersService as unknown as UsersService,
      jwtService as unknown as JwtService,
      configService as unknown as ConfigService,
    );
  });

  describe("loginWithGoogle", () => {
    it("throws UnauthorizedException when GOOGLE_CLIENT_ID is not configured", async () => {
      configService.get = jest.fn(() => undefined);

      await expect(service.loginWithGoogle("token")).rejects.toThrow(
        UnauthorizedException,
      );
    });

    it("throws UnauthorizedException when Google ID token verification fails", async () => {
      jest
        .spyOn(
          (service as unknown as { googleClient: { verifyIdToken: jest.Mock } })
            .googleClient,
          "verifyIdToken",
        )
        .mockRejectedValue(new Error("invalid token"));

      await expect(service.loginWithGoogle("bad-token")).rejects.toThrow(
        UnauthorizedException,
      );
    });

    it("throws UnauthorizedException when Google email is not verified", async () => {
      jest
        .spyOn(
          (service as unknown as { googleClient: { verifyIdToken: jest.Mock } })
            .googleClient,
          "verifyIdToken",
        )
        .mockResolvedValue({
          getPayload: () => ({
            sub: "google-123",
            email: "user@example.com",
            email_verified: false,
          }),
        } as never);

      await expect(service.loginWithGoogle("unverified")).rejects.toThrow(
        UnauthorizedException,
      );
    });

    it("links an existing local account by email when no googleId matches", async () => {
      jest
        .spyOn(
          (service as unknown as { googleClient: { verifyIdToken: jest.Mock } })
            .googleClient,
          "verifyIdToken",
        )
        .mockResolvedValue({
          getPayload: () => ({
            sub: "google-123",
            email: "existing@example.com",
            email_verified: true,
            name: "Existing User",
            picture: "https://example.com/pic.png",
          }),
        } as never);

      const existing = {
        _id: { toString: () => "u1" },
        name: "Existing User",
        email: "existing@example.com",
        role: "user",
        avatar: "",
      };
      const linked = { ...existing, googleId: "google-123", authProvider: "both" };

      (usersService.findByGoogleId as jest.Mock).mockResolvedValue(null);
      (usersService.findByEmailInsensitive as jest.Mock).mockResolvedValue(
        existing,
      );
      (usersService.linkGoogleIdentity as jest.Mock).mockResolvedValue(linked);

      const result = await service.loginWithGoogle("valid-token");

      expect(usersService.linkGoogleIdentity).toHaveBeenCalledWith(
        "u1",
        "google-123",
        "https://example.com/pic.png",
      );
      expect(usersService.setRefreshToken).toHaveBeenCalledWith(
        "u1",
        expect.any(String),
      );
      expect(result.accessToken).toBe("access-token-1");
      expect(result.user.id).toBe("u1");
    });

    it("creates a new google-only user when neither googleId nor email exists", async () => {
      jest
        .spyOn(
          (service as unknown as { googleClient: { verifyIdToken: jest.Mock } })
            .googleClient,
          "verifyIdToken",
        )
        .mockResolvedValue({
          getPayload: () => ({
            sub: "google-new",
            email: "NewUser@Example.com",
            email_verified: true,
            name: "New User",
            picture: "https://example.com/new.png",
          }),
        } as never);

      const created = {
        _id: { toString: () => "u2" },
        name: "New User",
        email: "newuser@example.com",
        role: "user",
        authProvider: "google",
      };

      (usersService.findByGoogleId as jest.Mock).mockResolvedValue(null);
      (usersService.findByEmailInsensitive as jest.Mock).mockResolvedValue(null);
      (usersService.create as jest.Mock).mockResolvedValue(created);

      const result = await service.loginWithGoogle("valid-token");

      expect(usersService.create).toHaveBeenCalledWith(
        expect.objectContaining({
          email: "newuser@example.com",
          googleId: "google-new",
          authProvider: "google",
          avatar: "https://example.com/new.png",
        }),
      );
      expect(result.user.id).toBe("u2");
    });
  });

  describe("refreshTokens", () => {
    it("matches a valid refresh token stored at a non-zero index and rotates tokens", async () => {
      const staleHash = await bcrypt.hash("old-token", 4);
      const validHash = await bcrypt.hash("active-refresh-token", 4);

      (usersService.findById as jest.Mock).mockResolvedValue({
        _id: { toString: () => "u1" },
        email: "u1@example.com",
        refreshTokens: [staleHash, validHash],
      });

      const tokens = await service.refreshTokens("u1", "active-refresh-token");

      expect(tokens).toEqual({
        accessToken: "access-token-1",
        refreshToken: "refresh-token-1",
      });
      expect(usersService.updateRefreshToken).toHaveBeenCalledWith(
        "u1",
        expect.any(String),
      );
    });

    it("revokes all refresh tokens and throws UnauthorizedException on token mismatch", async () => {
      const storedHash = await bcrypt.hash("different-token", 4);

      (usersService.findById as jest.Mock).mockResolvedValue({
        _id: { toString: () => "u1" },
        email: "u1@example.com",
        refreshTokens: [storedHash],
      });

      await expect(
        service.refreshTokens("u1", "reused-stale-token"),
      ).rejects.toThrow(UnauthorizedException);
      expect(usersService.removeAllRefreshTokens).toHaveBeenCalledWith("u1");
    });
  });
});
