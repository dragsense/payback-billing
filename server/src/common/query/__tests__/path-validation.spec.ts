import { describe, expect, it } from "vitest";
import {
  isRestrictedField,
  relationPrefixesFromPaths,
} from "../path-validation";
import { columnRefForPath, joinAliasFor } from "../apply-query-options";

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
