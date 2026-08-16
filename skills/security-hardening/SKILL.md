---
name: security-hardening
description: Comprehensive application security, vulnerability mitigation, identity management, and threat modeling guidelines for AI coding agents (Claude Code, Antigravity, GitHub Copilot, Cursor, etc.). Use this skill whenever creating, refactoring, or auditing fullstack code, authentication, API routes, database access, file uploads, headers, or client-server communications to ensure zero vulnerabilities.
---

# Global Security Hardening Skill for AI Agents

This skill provides an authoritative, production-grade security standard for AI coding agents (including Claude Code, Antigravity, GitHub Copilot, Cursor, Gemini, and others) when building or modifying fullstack web applications.

---

## 1. Core Security Principles (Zero-Trust Model)

1. **Never Trust Client Input**: All incoming parameters, query strings, headers, and request bodies must be strictly parsed and sanitized on the server before processing.
2. **Defense in Depth**: Rely on multiple layers of security (e.g., input validation + parameterized DB queries + strict authorization + secure headers).
3. **Principle of Least Privilege**: Grant users, services, tokens, and database connections only the minimal access rights necessary.
4. **Fail Securely**: When errors or exceptions occur, fail safely, log full diagnostics internally (sanitized of PII/secrets), and return sanitized, generic error responses to callers.
5. **No Secrets in Client Code**: All private API keys, database credentials, encryption secrets, and server tokens must reside solely in server environment variables.

---

## 2. Authentication & Session Security

### 2.1 Password Storage & Management
- Use modern cryptographic hashing algorithms: **Argon2id** (preferred) or **bcrypt** with an appropriate work factor (salt rounds >= 12).
- Never store plaintext or MD5/SHA1/SHA256 hashes of passwords.
- Enforce strong minimum password requirements (length >= 10, mix of character types).
- Use constant-time comparison algorithms (e.g., `crypto.timingSafeEqual`) to prevent timing attacks.

### 2.2 Token & Session Lifecycle
- **Access Tokens**: Keep short-lived (5 to 15 minutes).
- **Refresh Tokens**: Store securely, rotate on every refresh (Token Rotation), and invalidate family chains on reuse detection.
- **Cookies**: Use `HttpOnly`, `Secure`, and `SameSite=Lax` (or `SameSite=Strict`) flags to prevent client-side script access (XSS token theft) and mitigate CSRF.
- **2FA / TOTP**: Protect 2FA setup and verification endpoints with strict rate limiting and single-use verification tokens.

### 2.3 Brute Force & Rate Limiting
- Apply aggressive rate limiting on authentication routes (`/api/auth/login`, `/api/auth/register`, `/api/auth/otp`, `/api/auth/forgot-password`).
- Track attempts by IP address and identifier (email/phone).
- Implement exponential backoff or temporary account lockout after repeated failed attempts.

---

## 3. Authorization & Access Control (Broken Object Level Authorization - BOLA / IDOR)

### 3.1 Ownership Verification on Every Request
- Never assume an ID provided in a URL path or query (`/api/resource/:id`) belongs to the authenticated user.
- **Always verify ownership or role** in the database query:
  ```typescript
  // ❌ Vulnerable to IDOR:
  const document = await db.documents.findById(req.params.id);

  // ✅ Secure: Scope query to authenticated user or verify permissions
  const document = await db.documents.findOne({
    _id: req.params.id,
    userId: currentUser.id,
  });
  if (!document) {
    throw new NotFoundError("Document not found or access denied");
  }
  ```

### 3.2 Role-Based Access Control (RBAC)
- Enforce role validation at middleware level and verify permissions before executing any business logic.
- Avoid client-side-only permission gates; the server must independently authorize every action.

---

## 4. Input Validation & Injection Prevention

### 4.1 Schema Validation (Zod / Typebox)
- Validate every request body, query parameter, and route parameter using strict schemas (e.g., Zod) with `.strip()` or `.strict()` to reject mass-assignment payloads:
  ```typescript
  import { z } from "zod";

  export const UpdateProfileSchema = z.object({
    displayName: z.string().trim().min(1).max(80),
    bio: z.string().trim().max(500).optional(),
  }).strict(); // Disallow injected fields like isAdmin or role
  ```

### 4.2 SQL / NoSQL Injection Prevention
- Use parameterized queries, prepared statements, or ORM/ODM query builders (Drizzle, Prisma, Mongoose with typed finders).
- In MongoDB / Document DBs: Sanitize query objects to prevent operator injection (e.g., reject `{ "$gt": "" }` in user inputs).

### 4.3 Cross-Site Scripting (XSS) Prevention
- In React/Vite: Never use `dangerouslySetInnerHTML` with unsanitized user content.
- If rich text is required, sanitize using `DOMPurify` (or `isomorphic-dompurify`) with strict allowed tags and attribute whitelists.
- Always escape dynamic variables rendered inside HTML templates or email generation templates.

---

## 5. Network & HTTP Security

### 5.1 Content Security Policy (CSP) & Secure Headers
Ensure the backend server applies industry-standard HTTP security headers:
- `Content-Security-Policy`: Restrict source origins for scripts, styles, frames, and connections.
- `Strict-Transport-Security` (`HSTS`): `max-age=31536000; includeSubDomains; preload`.
- `X-Content-Type-Options`: `nosniff`.
- `X-Frame-Options`: `DENY` or `SAMEORIGIN` (configured appropriately for iframe embeds).
- `Referrer-Policy`: `strict-origin-when-cross-origin` or `no-referrer`.
- `Permissions-Policy`: Disable unused browser features (e.g., `geolocation=(), camera=(), microphone=()`).

### 5.2 Cross-Origin Resource Sharing (CORS)
- Never use wildcard `origin: "*"` combined with `credentials: true` in production.
- Explicitly whitelist allowed origin domains.

### 5.3 Cross-Site Request Forgery (CSRF)
- Use anti-CSRF tokens or `SameSite` cookies with custom header validation (`X-Requested-With` or `X-CSRF-Token`) for state-changing HTTP methods (`POST`, `PUT`, `DELETE`, `PATCH`).

---

## 6. File Uploads & Asset Security

1. **MIME Type & Magic Bytes Verification**: Validate actual file magic bytes on the server, not just the file extension or `Content-Type` header.
2. **File Size Limits**: Enforce strict upper bounds (e.g., max 5MB for avatars, 20MB for documents).
3. **Randomized Filenames**: Never use the user-supplied filename directly on the filesystem or S3/GCS bucket:
   ```typescript
   import { randomUUID } from "node:crypto";
   const safeKey = `uploads/${userId}/${randomUUID()}.${allowedExtension}`;
   ```
4. **Path Traversal Prevention**: Prevent `../` sequences in filenames and file access operations.
5. **Private Storage by Default**: Serve uploaded files via authenticated endpoints or short-lived signed URLs.

---

## 7. Error Handling & Information Leakage

- Never return stack traces, internal database error messages, or internal file paths to API clients.
- Use a global error middleware:
  ```typescript
  app.onError((err, c) => {
    logger.error("Internal Server Error:", {
      message: err.message,
      stack: process.env.NODE_ENV === "development" ? err.stack : undefined,
    });

    if (err instanceof AppError) {
      return c.json({ error: err.message, code: err.code }, err.statusCode);
    }

    return c.json({ error: "An unexpected error occurred. Please try again later." }, 500);
  });
  ```

---

## 8. Agent Pre-Commit Security Checklist

Before generating code or completing any task, every AI agent must verify:
- [ ] Are all API route inputs validated with a strict Zod schema?
- [ ] Is authentication verified, and is the resource owner explicitly checked before read/write operations?
- [ ] Are sensitive environment variables isolated to the server environment?
- [ ] Is password/token generation using cryptographically secure random sources (`crypto.randomBytes` / `crypto.randomUUID`)?
- [ ] Are rate limits applied on public or expensive endpoints?
- [ ] Are all database operations parameterized against injection?
- [ ] Is there zero exposure of internal system error stacks in client responses?
