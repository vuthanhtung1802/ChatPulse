# Phase 1: Auth & Security Hardening Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Complete and test Google Sign-In, migrate refresh tokens from `sessionStorage` to `httpOnly` cookies with proper rotation, and add API rate limiting and security headers.

**Architecture:** Backend (`api-chatpulse`) introduces a dedicated cookie helper for `chatpulse_refresh_token`, updates `AuthController` and `JwtRefreshStrategy` to issue/read/clear `httpOnly` cookies while fixing multi-token matching in `AuthService`, and adds `helmet` + `@nestjs/throttler` globally with tighter limits on auth routes. Frontend (`chatpulse`) enables `withCredentials: true` on `apiClient` and removes refresh-token storage from `sessionStorage`.

**Tech Stack:** NestJS 11, Passport JWT, `cookie-parser`, `google-auth-library`, `helmet`, `@nestjs/throttler`, Jest, React 19, Axios, Vite.

**Spec:** [2026-12-18-chatpulse-v2-upgrade-design.md](../specs/2026-12-18-chatpulse-v2-upgrade-design.md)

## Global Constraints

- Backend verification must pass: `cd api-chatpulse && npm test -- --runInBand && npm run build`.
- Frontend verification must pass: `cd chatpulse && npm run lint && npm run build`.
- Preserve `ValidationPipe({ whitelist: true, transform: true, forbidNonWhitelisted: true })` and global `/api` prefix.
- Do not store Google access/refresh tokens; only verify Google ID tokens on `POST /api/auth/google`.
- `CORS_ORIGINS` must remain allowlist-based with `credentials: true`.

## Review Focus

- **Google-only user calling `PUT /api/users/password`:** Must reject with a clear `BadRequestException` ("Google-only accounts do not have a local password") instead of failing opaquely on random hash comparison.
- **Unverified or missing Google email / unconfigured `GOOGLE_CLIENT_ID`:** `POST /api/auth/google` must return `401 UnauthorizedException` without creating a user.
- **Refresh cookie missing or expired:** `POST /api/auth/refresh` must return `401` and frontend interceptor must trigger `auth-unauthorized` once without infinite retry loops.
- **Refresh token reuse / mismatch:** If a stale refresh token is presented after rotation, `AuthService.refreshTokens` must reject with `401` and invalidate stored tokens.
- **Auth brute-force requests:** Exceeding throttle limit on `/api/auth/login`, `/api/auth/register`, or `/api/auth/google` must return `429 Too Many Requests` without breaking normal `/api/health` or standard API calls.

---

### Task 1: Test & Harden Google Sign-In and AuthService

**Files:**
- Modify: `api-chatpulse/src/modules/users/users.service.ts`
- Test: `api-chatpulse/src/modules/auth/auth.service.spec.ts` (Create)

**Interfaces:**
- Consumes: `AuthService.loginWithGoogle(credential: string): Promise<LoginResult>`, `AuthService.login(loginDto: LoginDto): Promise<LoginResult>`, `AuthService.refreshTokens(userId: string, refreshToken: string): Promise<AuthTokens>`, `UsersService.changePassword(userId: string, dto: ChangePasswordDto)`
- Produces: Verified unit test suite for `AuthService` and guarded `changePassword` for `authProvider === "google"` users.

- [ ] **Step 1: Write failing unit tests for `AuthService` (Google Sign-In + login + refresh token rotation)**

Create `api-chatpulse/src/modules/auth/auth.service.spec.ts` with tests covering:
- `loginWithGoogle`: throws `UnauthorizedException` when `GOOGLE_CLIENT_ID` is missing.
- `loginWithGoogle`: throws `UnauthorizedException` when `verifyIdToken` rejects or `email_verified` is false.
- `loginWithGoogle`: links existing email account (`linkGoogleIdentity`) when user exists without `googleId`.
- `loginWithGoogle`: creates new user with `authProvider: "google"` when no user exists, and stores hashed refresh token.
- `refreshTokens`: matches against any stored hash in `user.refreshTokens` (not only index 0) and rotates to a new hash.
- `refreshTokens`: throws `UnauthorizedException` when token does not match any stored hash.

- [ ] **Step 2: Run Jest to verify tests fail where behavior is missing**

Run: `cd api-chatpulse && npx jest src/modules/auth/auth.service.spec.ts --runInBand`
Expected: FAIL on multi-token matching / any unhandled edge case.

- [ ] **Step 3: Fix `AuthService.refreshTokens` matching and guard `UsersService.changePassword`**

- In `api-chatpulse/src/modules/auth/auth.service.ts`: iterate through `user.refreshTokens` with `bcrypt.compare` instead of checking only `user.refreshTokens[0]`; if none match, revoke stored refresh tokens (`removeAllRefreshTokens`) and throw `UnauthorizedException("Access Denied")`.
- In `api-chatpulse/src/modules/users/users.service.ts`: in `changePassword`, if `user.authProvider === "google"`, throw `BadRequestException("Google-only accounts cannot change password without setting a local password first")`.

- [ ] **Step 4: Run Jest to verify all auth tests pass**

Run: `cd api-chatpulse && npx jest src/modules/auth/auth.service.spec.ts --runInBand`
Expected: PASS (all cases green).

- [ ] **Step 5: Commit Google Sign-In baseline + AuthService tests**

```bash
git add README.md api-chatpulse chatpulse
git commit -m "feat(auth): complete Google Sign-In and add AuthService tests"
```

---

### Task 2: Migrate Backend Refresh Token to `httpOnly` Cookie

**Files:**
- Create: `api-chatpulse/src/modules/auth/auth.cookies.ts`
- Modify: `api-chatpulse/src/modules/auth/auth.controller.ts`
- Modify: `api-chatpulse/src/modules/auth/strategies/jwt-refresh.strategy.ts`
- Modify: `api-chatpulse/src/modules/auth/dto/refresh-token.dto.ts`
- Modify: `api-chatpulse/src/config/environment.ts`
- Test: `api-chatpulse/src/modules/auth/auth.cookies.spec.ts` (Create)

**Interfaces:**
- Produces:
  - `REFRESH_TOKEN_COOKIE_NAME = "chatpulse_refresh_token"`
  - `setRefreshTokenCookie(res: Response, token: string, configService: ConfigService): void`
  - `clearRefreshTokenCookie(res: Response, configService: ConfigService): void`
  - `extractRefreshTokenFromRequest(req: Request): string | null` (reads `req.cookies?.[REFRESH_TOKEN_COOKIE_NAME]` first, falls back to `req.body?.refreshToken` only if explicitly needed for non-browser tests)

- [ ] **Step 1: Write failing tests for cookie helper (`auth.cookies.spec.ts`)**

Test assertions:
- `setRefreshTokenCookie` sets cookie `chatpulse_refresh_token` with `httpOnly: true`, `sameSite: "lax"`, `path: "/api/auth"`, and `secure: true` when `NODE_ENV === "production"` (and `false` in development).
- `clearRefreshTokenCookie` clears `chatpulse_refresh_token` with matching `path: "/api/auth"` and `httpOnly: true`.
- `extractRefreshTokenFromRequest` prefers `req.cookies.chatpulse_refresh_token` over `req.body.refreshToken` and returns `null` when both are absent.

- [ ] **Step 2: Run test to verify it fails**

Run: `cd api-chatpulse && npx jest src/modules/auth/auth.cookies.spec.ts --runInBand`
Expected: FAIL (`Cannot find module './auth.cookies'`).

- [ ] **Step 3: Implement `auth.cookies.ts` and wire into `AuthController` + `JwtRefreshStrategy`**

- Create `api-chatpulse/src/modules/auth/auth.cookies.ts` implementing the exported helpers.
- Update `api-chatpulse/src/modules/auth/strategies/jwt-refresh.strategy.ts` to use `extractRefreshTokenFromRequest` in both `jwtFromRequest` and `validate`.
- Update `api-chatpulse/src/modules/auth/auth.controller.ts`:
  - `POST /auth/login` and `POST /auth/google`: inject `@Res({ passthrough: true }) res: Response`, call `setRefreshTokenCookie(res, result.refreshToken, this.configService)`, and return `{ accessToken: result.accessToken, user: result.user }` (do not expose `refreshToken` in JSON response body).
  - `POST /auth/refresh`: read token via `extractRefreshTokenFromRequest(req)`, call `authService.refreshTokens(...)`, call `setRefreshTokenCookie(res, tokens.refreshToken, this.configService)`, and return `{ accessToken: tokens.accessToken }`.
  - `POST /auth/logout`: call `clearRefreshTokenCookie(res, this.configService)` and revoke tokens.
- Update `api-chatpulse/src/modules/auth/dto/refresh-token.dto.ts` so `refreshToken` is optional (since browser requests send it via cookie).

- [ ] **Step 4: Run full backend test suite & build**

Run: `cd api-chatpulse && npm test -- --runInBand && npm run build`
Expected: PASS with 0 failures and clean NestJS build.

- [ ] **Step 5: Commit backend `httpOnly` cookie migration**

```bash
git add api-chatpulse/src/modules/auth api-chatpulse/src/config/environment.ts
git commit -m "feat(auth): store refresh token in httpOnly cookie"
```

---

### Task 3: Migrate Frontend Client to Cookie-Based Refresh

**Files:**
- Modify: `chatpulse/src/lib/api/client.ts`
- Modify: `chatpulse/src/features/auth/services/auth.service.ts`

**Interfaces:**
- Consumes: `POST /api/auth/login`, `POST /api/auth/google`, `POST /api/auth/refresh`, `POST /api/auth/logout` with `httpOnly` cookie `chatpulse_refresh_token`.
- Produces: `tokenStorage` managing only `accessToken` in `sessionStorage`; `apiClient` configured with `withCredentials: true`.

- [ ] **Step 1: Update `chatpulse/src/lib/api/client.ts`**

- Add `withCredentials: true` to `axios.create({ baseURL: API_URL, withCredentials: true })`.
- Remove `REFRESH_TOKEN_KEY` and `getRefreshToken` from `tokenStorage`; `setTokens(accessToken: string)` stores only `chatpulse_accessToken` (and also clears any legacy `chatpulse_refreshToken` key in `clearTokens()`).
- In the 401 response interceptor, call `axios.post(`${API_URL}/auth/refresh`, {}, { withCredentials: true })` and save only the returned `accessToken`.

- [ ] **Step 2: Update `chatpulse/src/features/auth/services/auth.service.ts`**

- Update `register`, `login`, `loginWithGoogle` to call `tokenStorage.setTokens(response.data.accessToken)`.
- Update `logout` to call `apiClient.post("/auth/logout")` without reading a refresh token from `sessionStorage`.

- [ ] **Step 3: Verify frontend TypeScript check and production build**

Run: `cd chatpulse && npm run lint && npm run build`
Expected: PASS with 0 TypeScript errors and clean Vite bundle.

- [ ] **Step 4: Commit frontend cookie-based refresh migration**

```bash
git add chatpulse/src/lib/api/client.ts chatpulse/src/features/auth/services/auth.service.ts
git commit -m "feat(web): use withCredentials cookie refresh and drop sessionStorage refreshToken"
```

---

### Task 4: Add Rate Limiting (`@nestjs/throttler`) & Security Headers (`helmet`)

**Files:**
- Modify: `api-chatpulse/package.json`
- Modify: `api-chatpulse/src/main.ts`
- Modify: `api-chatpulse/src/app.module.ts`
- Modify: `api-chatpulse/src/modules/auth/auth.controller.ts`
- Modify: `api-chatpulse/src/app.controller.ts`

**Interfaces:**
- Produces: Global `ThrottlerGuard` (default: 100 req / 60s), stricter auth route limits (`@Throttle({ default: { limit: 10, ttl: 60000 } })` on `login`, `register`, `google`, `refresh`), `@SkipThrottle()` on `GET /api/health`, and `helmet()` middleware in `main.ts`.

- [ ] **Step 1: Install `helmet` and `@nestjs/throttler` in `api-chatpulse`**

Run: `cd api-chatpulse && npm install helmet @nestjs/throttler`
Expected: Packages installed in `api-chatpulse/package.json` and `package-lock.json`.

- [ ] **Step 2: Configure `helmet` in `main.ts` and `ThrottlerModule` in `app.module.ts`**

- In `api-chatpulse/src/main.ts`: register `app.use(helmet({ crossOriginResourcePolicy: { policy: "cross-origin" } }))` before CORS/routes so Cloudinary/media assets load cleanly.
- In `api-chatpulse/src/app.module.ts`: register `ThrottlerModule.forRoot([{ ttl: 60_000, limit: 100 }])` and bind `{ provide: APP_GUARD, useClass: ThrottlerGuard }`.
- In `api-chatpulse/src/modules/auth/auth.controller.ts`: apply `@Throttle({ default: { limit: 10, ttl: 60_000 } })` to `register`, `login`, `loginWithGoogle`, and `refresh`.
- In `api-chatpulse/src/app.controller.ts`: apply `@SkipThrottle()` to `GET /api/health`.

- [ ] **Step 3: Run backend tests and build**

Run: `cd api-chatpulse && npm test -- --runInBand && npm run build`
Expected: PASS.

- [ ] **Step 4: Commit security headers and rate limiting**

```bash
git add api-chatpulse/package.json api-chatpulse/package-lock.json api-chatpulse/src/main.ts api-chatpulse/src/app.module.ts api-chatpulse/src/app.controller.ts api-chatpulse/src/modules/auth/auth.controller.ts
git commit -m "feat(security): add helmet headers and NestJS rate limiting"
```

---

### Task 5: Update Architecture Docs & Full Phase 1 Verification

**Files:**
- Modify: `ARCH_FLOWS.md`

- [ ] **Step 1: Update `ARCH_FLOWS.md` Section 2 & Section 12**

Document `POST /api/auth/google`, `httpOnly` cookie `chatpulse_refresh_token`, rate limiting, and remove the old limitation stating refresh token is stored in `sessionStorage`.

- [ ] **Step 2: Run full backend + frontend verification**

Run:
```bash
cd api-chatpulse && npm test -- --runInBand && npm run build
cd ../chatpulse && npm run lint && npm run build
```
Expected: All tests pass, zero lint/type errors, both builds succeed.

- [ ] **Step 3: Commit docs update**

```bash
git add ARCH_FLOWS.md
git commit -m "docs(arch): document Google Sign-In, httpOnly refresh cookie, and rate limiting"
```
