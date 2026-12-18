import {
  Injectable,
  BadRequestException,
  UnauthorizedException,
} from "@nestjs/common";
import { JwtService } from "@nestjs/jwt";
import { ConfigService } from "@nestjs/config";
import * as bcrypt from "bcrypt";
import { UsersService } from "../users/users.service";
import { RegisterDto } from "./dto/register.dto";
import { LoginDto } from "./dto/login.dto";
import { UserDocument } from "../users/schemas/user.schema";
import { StringValue } from "ms";
import { AuthTokens, LoginResult } from "./auth.types";
import { OAuth2Client } from "google-auth-library";
import { randomBytes } from "crypto";

@Injectable()
export class AuthService {
  private readonly googleClient = new OAuth2Client();

  constructor(
    private usersService: UsersService,
    private jwtService: JwtService,
    private configService: ConfigService,
  ) {}

  async register(registerDto: RegisterDto): Promise<UserDocument> {
    const { name, email, password } = registerDto;

    const existingUser = await this.usersService.findByEmail(email);
    if (existingUser) {
      throw new BadRequestException("Email already registered");
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    const user = await this.usersService.create({
      name,
      email,
      password: hashedPassword,
    });

    return user;
  }

  async generateTokens(userId: string, email: string): Promise<AuthTokens> {
    const payload = { email, sub: userId };

    const accessToken = this.jwtService.sign(payload, {
      secret: this.configService.get<string>("JWT_SECRET") as StringValue,
      expiresIn: this.configService.get<string>(
        "JWT_EXPIRES_IN",
      ) as StringValue,
    });

    const refreshToken = this.jwtService.sign(payload, {
      secret: this.configService.get<string>(
        "JWT_REFRESH_SECRET",
      ) as StringValue,
      expiresIn: this.configService.get<string>(
        "JWT_REFRESH_EXPIRES_IN",
      ) as StringValue,
    });

    return { accessToken, refreshToken };
  }

  async login(loginDto: LoginDto): Promise<LoginResult> {
    const { email, password } = loginDto;

    const user = await this.usersService.findByEmail(email);
    if (!user) {
      throw new UnauthorizedException("Invalid credentials");
    }

    const isPasswordValid = await bcrypt.compare(password, user.password);
    if (!isPasswordValid) {
      throw new UnauthorizedException("Invalid credentials");
    }

    const tokens = await this.generateTokens(user._id.toString(), user.email);

    const hashedRefreshToken = await bcrypt.hash(tokens.refreshToken, 10);
    await this.usersService.setRefreshToken(
      user._id.toString(),
      hashedRefreshToken,
    );

    return {
      accessToken: tokens.accessToken,
      refreshToken: tokens.refreshToken,
      user: {
        id: user._id.toString(),
        name: user.name,
        email: user.email,
        role: user.role,
      },
    };
  }

  async loginWithGoogle(credential: string): Promise<LoginResult> {
    const googleClientId = this.configService.get<string>("GOOGLE_CLIENT_ID");
    if (!googleClientId) {
      throw new UnauthorizedException("Google Sign-In is not configured");
    }

    let payload;
    try {
      const ticket = await this.googleClient.verifyIdToken({
        idToken: credential,
        audience: googleClientId,
      });
      payload = ticket.getPayload();
    } catch {
      throw new UnauthorizedException("Invalid Google credential");
    }

    if (!payload?.sub || !payload.email || !payload.email_verified) {
      throw new UnauthorizedException("Google email is not verified");
    }

    let user = await this.usersService.findByGoogleId(payload.sub);
    if (!user) {
      const existingUser = await this.usersService.findByEmailInsensitive(
        payload.email,
      );
      if (existingUser) {
        user = await this.usersService.linkGoogleIdentity(
          existingUser._id.toString(),
          payload.sub,
          existingUser.avatar || payload.picture,
        );
      } else {
        const inaccessiblePassword = await bcrypt.hash(
          randomBytes(32).toString("hex"),
          10,
        );
        user = await this.usersService.create({
          name: payload.name?.trim() || payload.email.split("@")[0],
          email: payload.email.toLowerCase(),
          password: inaccessiblePassword,
          googleId: payload.sub,
          authProvider: "google",
          avatar: payload.picture || "",
        });
      }
    }

    const tokens = await this.generateTokens(user._id.toString(), user.email);
    await this.usersService.setRefreshToken(
      user._id.toString(),
      await bcrypt.hash(tokens.refreshToken, 10),
    );

    return {
      ...tokens,
      user: {
        id: user._id.toString(),
        name: user.name,
        email: user.email,
        role: user.role,
      },
    };
  }

  async logout(userId: string, _refreshToken?: string): Promise<void> {
    void _refreshToken;
    await this.usersService.removeAllRefreshTokens(userId);
    await this.usersService.updateStatus(userId, "offline");
  }

  async refreshTokens(
    userId: string,
    refreshToken: string,
  ): Promise<AuthTokens> {
    const user = await this.usersService.findById(userId);
    if (!user || !user.refreshTokens || user.refreshTokens.length === 0) {
      throw new UnauthorizedException("Access Denied");
    }

    let isMatched = false;
    for (const tokenHash of user.refreshTokens) {
      if (await bcrypt.compare(refreshToken, tokenHash)) {
        isMatched = true;
        break;
      }
    }
    if (!isMatched) {
      await this.usersService.removeAllRefreshTokens(user._id.toString());
      throw new UnauthorizedException("Access Denied");
    }

    const tokens = await this.generateTokens(user._id.toString(), user.email);
    const hashedRefreshToken = await bcrypt.hash(tokens.refreshToken, 10);

    await this.usersService.updateRefreshToken(
      user._id.toString(),
      hashedRefreshToken,
    );

    return tokens;
  }
}
