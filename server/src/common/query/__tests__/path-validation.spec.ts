import { BadRequestException } from "@nestjs/common";
import type { ObjectLiteral, Repository } from "typeorm";
import { describe, expect, it } from "vitest";
import {
  assertSelectablePaths,
  isRestrictedField,
  relationPrefixesFromPaths,
} from "../path-validation";
import { columnRefForPath, joinAliasFor } from "../apply-query-options";

/** Minimal stand-in for the slice of `EntityMetadata` the walker touches. */
type FakeColumn = { propertyName: string; isSelect: boolean };

function metadataFor(
  columns: FakeColumn[],
  relations: Record<string, FakeColumn[]> = {},
) {
  const meta = {
    columns,
    findColumnWithPropertyName: (name: string) =>
      columns.find((c) => c.propertyName === name),
    findRelationWithPropertyPath: (name: string) =>
      relations[name]
        ? { inverseEntityMetadata: metadataFor(relations[name]!) }
        : undefined,
  };
  return meta;
}

function fakeRepo(
  columns: FakeColumn[],
  relations: Record<string, FakeColumn[]> = {},
): Repository<ObjectLiteral> {
  return { metadata: metadataFor(columns, relations) } as unknown as Repository<
    ObjectLiteral
  >;
}

const col = (propertyName: string): FakeColumn => ({
  propertyName,
  isSelect: true,
});
const hidden = (propertyName: string): FakeColumn => ({
  propertyName,
  isSelect: false,
});

describe("isRestrictedField", () => {
  it("blocks exact, prefix, and nested suffix matches", () => {
    const restricted = ["passwordHash", "keyHash"];
    expect(isRestrictedField("passwordHash", restricted)).toBe(true);
    expect(isRestrictedField("user.passwordHash", restricted)).toBe(true);
    expect(
      isRestrictedField("participants.user.passwordHash", restricted),
    ).toBe(true);
    expect(isRestrictedField("keyHash", restricted)).toBe(true);
    expect(isRestrictedField("email", restricted)).toBe(false);
    expect(isRestrictedField("user.email", restricted)).toBe(false);
  });
});

describe("assertSelectablePaths", () => {
  const repo = fakeRepo(
    [col("id"), col("email"), hidden("password"), hidden("passwordHistory")],
    { user: [col("id"), col("email"), hidden("password")] },
  );

  it("allows ordinary columns, on the root and through relations", () => {
    expect(() =>
      assertSelectablePaths(repo, ["id", "email", "user.email"], undefined),
    ).not.toThrow();
  });

  it("blocks `select: false` columns even with no restrictedFields", () => {
    expect(() => assertSelectablePaths(repo, ["password"], undefined)).toThrow(
      BadRequestException,
    );
    expect(() =>
      assertSelectablePaths(repo, ["passwordHistory"], undefined),
    ).toThrow(BadRequestException);
  });

  it("blocks `select: false` columns reached through a relation", () => {
    expect(() =>
      assertSelectablePaths(repo, ["user.password"], undefined),
    ).toThrow(BadRequestException);
  });

  it("still honours restrictedFields for selectable columns", () => {
    expect(() => assertSelectablePaths(repo, ["email"], ["email"])).toThrow(
      BadRequestException,
    );
  });

  it("rejects unknown paths", () => {
    expect(() => assertSelectablePaths(repo, ["nope"], undefined)).toThrow(
      /Unknown field/,
    );
  });
});

describe("relationPrefixesFromPaths", () => {
  it("derives nested relation paths from select/search/filter columns", () => {
    expect(
      relationPrefixesFromPaths([
        "id",
        "sender.firstName",
        "participants.user.email",
        "participants.user.fullName",
      ]).sort(),
    ).toEqual(["participants", "participants.user", "sender"].sort());
  });
});

describe("nested relation aliases", () => {
  it("joins nested paths with underscore aliases", () => {
    expect(joinAliasFor("participants")).toBe("participants");
    expect(joinAliasFor("participants.user")).toBe("participants_user");
    expect(joinAliasFor("lastMessage.sender")).toBe("lastMessage_sender");
  });

  it("maps nested select/sort paths to join aliases", () => {
    expect(columnRefForPath("chat", "name")).toBe("chat.name");
    expect(columnRefForPath("chat", "sender.firstName")).toBe(
      "sender.firstName",
    );
    expect(columnRefForPath("chat", "participants.user.email")).toBe(
      "participants_user.email",
    );
  });
});
