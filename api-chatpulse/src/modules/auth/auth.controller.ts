import {
  Controller,
  Post,
  Body,
  Get,
  UseGuards,
  HttpCode,
  HttpStatus,
  Req,
  Res,
  UnauthorizedException,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { Throttle } from "@nestjs/throttler";
import type { Request, Response } from "express";
import { AuthService } from "./auth.service";
import { RegisterDto } from "./dto/register.dto";
import { LoginDto } from "./dto/login.dto";
import { RefreshTokenDto } from "./dto/refresh-token.dto";
import {
  CurrentUser,
  JwtAuthGuard,
  JwtRefreshGuard,
} from "../../shared/shared.module";
import { AuthUser } from "../../shared/interfaces/auth-user.interface";
import { GoogleLoginDto } from "./dto/google-login.dto";
import {
  clearRefreshTokenCookie,
  extractRefreshTokenFromRequest,
  setRefreshTokenCookie,
} from "./auth.cookies";

@Controller("auth")
export class AuthController {
  constructor(
    private authService: AuthService,
    private configService: ConfigService,
  ) {}

  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Post("register")
  async register(@Body() registerDto: RegisterDto) {
    const user = await this.authService.register(registerDto);
    return {
      message: "Registration successful",
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
      },
    };
  }

  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Post("login")
  @HttpCode(HttpStatus.OK)
  async login(
    @Body() loginDto: LoginDto,
    @Res({ passthrough: true }) res: Response,
  ) {
    const result = await this.authService.login(loginDto);
    setRefreshTokenCookie(res, result.refreshToken, this.configService);
    return {
      accessToken: result.accessToken,
      user: result.user,
    };
  }

  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Post("google")
  @HttpCode(HttpStatus.OK)
  async loginWithGoogle(
    @Body() googleLoginDto: GoogleLoginDto,
    @Res({ passthrough: true }) res: Response,
  ) {
    const result = await this.authService.loginWithGoogle(
      googleLoginDto.credential,
    );
    setRefreshTokenCookie(res, result.refreshToken, this.configService);
    return {
      accessToken: result.accessToken,
      user: result.user,
    };
  }

  @UseGuards(JwtAuthGuard)
  @Post("logout")
  @HttpCode(HttpStatus.OK)
  async logout(
    @CurrentUser() user: AuthUser,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const refreshToken = extractRefreshTokenFromRequest(req) ?? undefined;
    await this.authService.logout(user._id.toString(), refreshToken);
    clearRefreshTokenCookie(res, this.configService);
    return {
      message: "Logout successful",
    };
  }

  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @UseGuards(JwtRefreshGuard)
  @Post("refresh")
  @HttpCode(HttpStatus.OK)
  async refresh(
    @CurrentUser() user: AuthUser,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
    @Body() _refreshTokenDto?: RefreshTokenDto,
  ) {
    void _refreshTokenDto;
    const refreshToken = extractRefreshTokenFromRequest(req);
    if (!refreshToken) {
      throw new UnauthorizedException("Refresh token is required");
    }
    const tokens = await this.authService.refreshTokens(
      user._id.toString(),
      refreshToken,
    );
    setRefreshTokenCookie(res, tokens.refreshToken, this.configService);
    return {
      accessToken: tokens.accessToken,
    };
  }

  @UseGuards(JwtAuthGuard)
  @Get("me")
  getMe(@CurrentUser() user: AuthUser) {
    return {
      id: user._id,
      name: user.name,
      email: user.email,
      role: user.role,
      avatar: user.avatar,
    };
  }
}
