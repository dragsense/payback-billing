import { EUserLevels } from "@payback-billing/contracts";
import { describe, expect, it } from "vitest";
import { RequestContext } from "../../context";
import {
  applyTenantScope,
  resolveAccessScopes,
  resolveDefaultOwnerScope,
} from "../tenant-scope";
import { applyAccessScopes } from "../apply-access";

function fakeRepo(columns: string[]) {
  return {
    metadata: {
      columns: columns.map((propertyName) => ({ propertyName })),
    },
  };
}

describe("applyTenantScope", () => {
  it("filters by tenantId from RequestContext", () => {
    RequestContext.run(() => {
      RequestContext.set("tenantId", "ten-1");
      const clauses: Array<{ sql: string; params: Record<string, unknown> }> =
        [];
      const qb = {
        andWhere(sql: string, params: Record<string, unknown>) {
          clauses.push({ sql, params });
          return this;
        },
      };
      applyTenantScope(qb as never, fakeRepo(["id", "tenantId"]), "task");
      expect(clauses).toHaveLength(1);
      expect(clauses[0]!.sql).toBe("task.tenantId = :__tenantScopeId");
      expect(clauses[0]!.params.__tenantScopeId).toBe("ten-1");
    });
  });

  it("skips tables without tenantId", () => {
    RequestContext.run(() => {
      RequestContext.set("tenantId", "ten-1");
      const clauses: unknown[] = [];
      const qb = {
        andWhere(...args: unknown[]) {
          clauses.push(args);
          return this;
        },
      };
      applyTenantScope(qb as never, fakeRepo(["id", "email"]), "user");
      expect(clauses).toHaveLength(0);
    });
  });
});

describe("resolveDefaultOwnerScope", () => {
  it("scopes clients to createdByUserId", () => {
    RequestContext.run(() => {
      RequestContext.set("userId", "u-1");
      RequestContext.set("userLevel", EUserLevels.CLIENT);
      expect(
        resolveDefaultOwnerScope(fakeRepo(["id", "createdByUserId"])),
      ).toEqual({ type: "owner", userId: "u-1" });
    });
  });

  it("scopes staff to createdByUserId", () => {
    RequestContext.run(() => {
      RequestContext.set("userId", "u-1");
      RequestContext.set("userLevel", EUserLevels.STAFF);
      expect(
        resolveDefaultOwnerScope(fakeRepo(["id", "createdByUserId"])),
      ).toEqual({ type: "owner", userId: "u-1" });
    });
  });

  for (const level of [
    EUserLevels.PLATFORM_OWNER,
    EUserLevels.SUPER_ADMIN,
    EUserLevels.ADMIN,
  ]) {
    it(`skips owner for ${EUserLevels[level]} (tenant filter is enough)`, () => {
      RequestContext.run(() => {
        RequestContext.set("userId", "u-1");
        RequestContext.set("userLevel", level);
        expect(
          resolveDefaultOwnerScope(fakeRepo(["id", "createdByUserId"])),
        ).toBeUndefined();
      });
    });
  }
});

describe("resolveAccessScopes", () => {
  it("uses caller access instead of default owner", () => {
    RequestContext.run(() => {
      RequestContext.set("userId", "u-1");
      RequestContext.set("userLevel", EUserLevels.CLIENT);
      const scopes = resolveAccessScopes(
        fakeRepo(["id", "createdByUserId", "recipientId"]),
        { type: "eq", column: "recipientId", value: "u-1" },
      );
      expect(scopes).toEqual([
        { type: "eq", column: "recipientId", value: "u-1" },
      ]);
    });
  });

  it("falls back to default owner when access omitted", () => {
    RequestContext.run(() => {
      RequestContext.set("userId", "u-1");
      RequestContext.set("userLevel", EUserLevels.STAFF);
      expect(
        resolveAccessScopes(fakeRepo(["id", "createdByUserId"]), undefined),
      ).toEqual([{ type: "owner", userId: "u-1" }]);
    });
  });
});

describe("applyAccessScopes owner", () => {
  it("adds createdByUserId equality predicate", () => {
    const clauses: Array<{ sql: string; params: Record<string, unknown> }> =
      [];
    const qb = {
      andWhere(sql: string, params: Record<string, unknown>) {
        clauses.push({ sql, params });
        return this;
      },
    };
    applyAccessScopes(qb as never, "task", {
      type: "owner",
      userId: "u-42",
    });
    expect(clauses).toHaveLength(1);
    expect(clauses[0]!.sql).toMatch(/^task\.createdByUserId = :owner_\d+$/);
    expect(Object.values(clauses[0]!.params)[0]).toBe("u-42");
  });
});
