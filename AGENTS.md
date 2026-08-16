# Agent Instructions & Security Skill Mandate

This repository follows strict security and architecture standards for all autonomous and interactive AI coding agents (Antigravity, Claude Code, GitHub Copilot, Cursor, Gemini, etc.).

## 🛡️ Global Security Hardening Skill

When implementing, modifying, or refactoring code in this project, you MUST reference and adhere to the security rules defined in:
👉 [`skills/security-hardening/SKILL.md`](./skills/security-hardening/SKILL.md)

### Key Rules for Every Agent:
1. **Server-Side Security First**: Never rely solely on client-side validation or authorization checks.
2. **Zero Injections**: Parameterize all database queries and validate all request schemas using strict Zod models.
3. **No IDOR / Broken Access Control**: Verify user/tenant ownership on all database operations accessing resources by ID.
4. **Secret Isolation**: Never expose private API keys, database URLs, or signing secrets to client-side bundles (`VITE_*` public variables).
5. **Rate Limiting & Brute Force Protection**: Protect all authentication, password reset, and sensitive endpoints.
6. **Safe File Handling**: Validate MIME types and file sizes on the server, randomize stored file names, and prevent path traversal.
7. **Graceful Error Handling**: Return generic, secure error messages to clients without leaking system internals, file paths, or stack traces.
