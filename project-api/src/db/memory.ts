import { randomBytes } from "crypto";
import type {
  AuditLog,
  Notification,
  OtpRecord,
  PushSubscription,
  Repositories,
  User,
} from "../types";
import { sanitizeRegex, sanitizeSearchQuery } from "../utils/sanitize";

function generateId(): string {
  return randomBytes(12).toString("hex");
}

export function createMemoryRepositories(): {
  repos: Repositories;
  close: () => Promise<void>;
} {
  const users = new Map<string, User>();
  const otps = new Map<string, OtpRecord>();
  const notifications = new Map<string, Notification>();
  const auditLogs = new Map<string, AuditLog>();
  const pushSubscriptions = new Map<string, PushSubscription>();

  const repos: Repositories = {
    users: {
      async create(data) {
        const now = new Date();
        const id = generateId();
        const user: User = {
          _id: id,
          createdAt: now,
          updatedAt: now,
          tokenVersion: 0,
          failedLoginAttempts: 0,
          lockedUntil: null,
          lastFailedLoginAt: null,
          blocked: false,
          twoFactorEnabled: false,
          totpSecret: null,
          googleCalendarTokens: null,
          ...data,
        };
        users.set(id, { ...user });
        return { ...user };
      },
      async findById(id) {
        const user = users.get(id);
        return user ? { ...user } : null;
      },
      async findByPhone(phone) {
        for (const user of users.values()) {
          if (user.phone === phone) return { ...user };
        }
        return null;
      },
      async findByEmail(email) {
        for (const user of users.values()) {
          if (user.email && user.email.toLowerCase() === email.toLowerCase()) {
            return { ...user };
          }
        }
        return null;
      },
      async findByGoogleId(googleId) {
        for (const user of users.values()) {
          if (user.googleId === googleId) return { ...user };
        }
        return null;
      },
      async findAll() {
        return Array.from(users.values())
          .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
          .map((u) => ({ ...u }));
      },
      async findPaginated(page, limit) {
        const skip = (page - 1) * limit;
        const list = Array.from(users.values()).sort(
          (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
        );
        return list.slice(skip, skip + limit).map((u) => ({ ...u }));
      },
      async count() {
        return users.size;
      },
      async search(query, limit = 20) {
        const sanitized = sanitizeSearchQuery(query);
        if (!sanitized) return [];
        const regex = new RegExp(sanitizeRegex(sanitized), "i");
        const results: User[] = [];
        for (const u of users.values()) {
          if (regex.test(u.name) || regex.test(u.phone) || (u.email && regex.test(u.email))) {
            results.push({ ...u });
            if (results.length >= limit) break;
          }
        }
        return results;
      },
      async update(id, patch) {
        const existing = users.get(id);
        if (!existing) return null;
        const updated: User = {
          ...existing,
          ...patch,
          _id: id,
          updatedAt: new Date(),
        };
        users.set(id, updated);
        return { ...updated };
      },
      async delete(id) {
        return users.delete(id);
      },
      async getLockoutStatus(id) {
        const user = users.get(id);
        if (!user) return { locked: false, failedAttempts: 0 };
        const now = new Date();
        const lockedUntil = user.lockedUntil ? new Date(user.lockedUntil) : null;
        const isLocked = lockedUntil !== null && lockedUntil > now;
        return {
          locked: isLocked,
          lockedUntil: isLocked && lockedUntil ? lockedUntil : undefined,
          failedAttempts: user.failedLoginAttempts || 0,
        };
      },
      async recordFailedLogin(id) {
        const user = users.get(id);
        if (!user) return { locked: false };
        const now = new Date();
        const maxAttempts = 5;
        const lockoutDurationMs = 30 * 60 * 1000;
        const currentAttempts = (user.failedLoginAttempts || 0) + 1;

        if (currentAttempts >= maxAttempts) {
          const lockedUntil = new Date(now.getTime() + lockoutDurationMs);
          const updated: User = {
            ...user,
            failedLoginAttempts: currentAttempts,
            lockedUntil,
            lastFailedLoginAt: now,
            updatedAt: now,
          };
          users.set(id, updated);
          return { locked: true, lockedUntil };
        } else {
          const updated: User = {
            ...user,
            failedLoginAttempts: currentAttempts,
            lastFailedLoginAt: now,
            updatedAt: now,
          };
          users.set(id, updated);
          return { locked: false };
        }
      },
      async resetFailedLogins(id) {
        const user = users.get(id);
        if (!user) return;
        users.set(id, {
          ...user,
          failedLoginAttempts: 0,
          lockedUntil: null,
          updatedAt: new Date(),
        });
      },
      async incrementTokenVersion(id) {
        const user = users.get(id);
        if (!user) return null;
        const updated: User = {
          ...user,
          tokenVersion: (user.tokenVersion || 0) + 1,
          updatedAt: new Date(),
        };
        users.set(id, updated);
        return { ...updated };
      },
    },
    otps: {
      async create(data) {
        const id = generateId();
        const record: OtpRecord = {
          _id: id,
          used: false,
          failedAttempts: 0,
          createdAt: new Date(),
          ...data,
        };
        otps.set(id, record);
        return { ...record };
      },
      async findActive(identifier, code, purpose) {
        const now = new Date();
        for (const record of otps.values()) {
          if (
            record.identifier === identifier &&
            record.code === code &&
            record.purpose === purpose &&
            !record.used &&
            new Date(record.expiresAt) > now
          ) {
            return { ...record };
          }
        }
        return null;
      },
      async markUsed(id) {
        const record = otps.get(id);
        if (record) {
          otps.set(id, { ...record, used: true });
        }
      },
      async recordFailedAttempt(identifier, purpose) {
        const now = new Date();
        const since = new Date(Date.now() - 10 * 60 * 1000);
        let target: OtpRecord | null = null;
        for (const record of otps.values()) {
          if (
            record.identifier === identifier &&
            record.purpose === purpose &&
            !record.used &&
            new Date(record.expiresAt) > now &&
            new Date(record.createdAt) > since
          ) {
            if (!target || new Date(record.createdAt) > new Date(target.createdAt)) {
              target = record;
            }
          }
        }
        if (target) {
          const updated = { ...target, failedAttempts: target.failedAttempts + 1 };
          otps.set(target._id, updated);
          return updated.failedAttempts;
        }
        return 1;
      },
      async invalidateByIdentifier(identifier, purpose) {
        for (const [id, record] of otps.entries()) {
          if (record.identifier === identifier && record.purpose === purpose && !record.used) {
            otps.set(id, { ...record, used: true });
          }
        }
      },
      async deleteByIdentifier(identifier) {
        let count = 0;
        for (const [id, record] of otps.entries()) {
          if (record.identifier === identifier) {
            otps.delete(id);
            count++;
          }
        }
        return count;
      },
    },
    notifications: {
      async create(data) {
        const id = generateId();
        const now = new Date();
        const doc: Notification = {
          _id: id,
          createdAt: now,
          updatedAt: now,
          readed: false,
          ...data,
        };
        notifications.set(id, doc);
        return { ...doc };
      },
      async findById(id) {
        const n = notifications.get(id);
        return n ? { ...n } : null;
      },
      async findByUserId(userId) {
        return Array.from(notifications.values())
          .filter((n) => n.userId === userId)
          .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
          .map((n) => ({ ...n }));
      },
      async findByUserIdWithFilters(userId, options = {}) {
        let list = Array.from(notifications.values()).filter((n) => n.userId === userId);
        const unreadCount = list.filter((n) => !n.readed).length;

        if (options.readed !== undefined) {
          list = list.filter((n) => n.readed === options.readed);
        }

        list.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
        const total = list.length;
        const offset = options.offset || 0;
        const limit = options.limit || 50;
        const paginated = list.slice(offset, offset + limit).map((n) => ({ ...n }));

        return {
          notifications: paginated,
          unreadCount,
          total,
        };
      },
      async update(id, patch) {
        const existing = notifications.get(id);
        if (!existing) return null;
        const updated: Notification = {
          ...existing,
          ...patch,
          _id: id,
          updatedAt: new Date(),
        };
        notifications.set(id, updated);
        return { ...updated };
      },
      async markAllAsRead(userId) {
        const now = new Date();
        for (const [id, n] of notifications.entries()) {
          if (n.userId === userId && !n.readed) {
            notifications.set(id, { ...n, readed: true, updatedAt: now });
          }
        }
      },
      async delete(id) {
        return notifications.delete(id);
      },
      async deleteByUser(userId) {
        let count = 0;
        for (const [id, n] of notifications.entries()) {
          if (n.userId === userId) {
            notifications.delete(id);
            count++;
          }
        }
        return count;
      },
    },
    auditLogs: {
      async create(data) {
        const id = generateId();
        const doc: AuditLog = {
          _id: id,
          createdAt: new Date(),
          ...data,
        };
        auditLogs.set(id, doc);
        return { ...doc };
      },
      async findPaginated(page, limit, filters) {
        let list = Array.from(auditLogs.values());
        if (filters) {
          if (filters.adminId) list = list.filter((l) => l.adminId === filters.adminId);
          if (filters.action) list = list.filter((l) => l.action === filters.action);
          if (filters.resource) list = list.filter((l) => l.resource === filters.resource);
        }
        list.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
        const total = list.length;
        const skip = (page - 1) * limit;
        return {
          logs: list.slice(skip, skip + limit).map((l) => ({ ...l })),
          total,
        };
      },
    },
    pushSubscriptions: {
      async create(data) {
        const id = generateId();
        const now = new Date();
        const doc: PushSubscription = {
          _id: id,
          createdAt: now,
          updatedAt: now,
          ...data,
        };
        pushSubscriptions.set(id, doc);
        return { ...doc };
      },
      async findByUserId(userId) {
        return Array.from(pushSubscriptions.values())
          .filter((p) => p.userId === userId)
          .map((p) => ({ ...p }));
      },
      async findByEndpoint(endpoint) {
        for (const p of pushSubscriptions.values()) {
          if (p.endpoint === endpoint) return { ...p };
        }
        return null;
      },
      async deleteByEndpoint(endpoint) {
        for (const [id, p] of pushSubscriptions.entries()) {
          if (p.endpoint === endpoint) {
            pushSubscriptions.delete(id);
            return true;
          }
        }
        return false;
      },
      async deleteByUserId(userId) {
        let count = 0;
        for (const [id, p] of pushSubscriptions.entries()) {
          if (p.userId === userId) {
            pushSubscriptions.delete(id);
            count++;
          }
        }
        return count;
      },
    },
  };

  return {
    repos,
    close: async () => {
      users.clear();
      otps.clear();
      notifications.clear();
      auditLogs.clear();
      pushSubscriptions.clear();
    },
  };
}
