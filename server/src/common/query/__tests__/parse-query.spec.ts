import { describe, expect, it } from "vitest";
import { parseSortFields, toStringArray } from "../parse-query";

describe("entity query parse helpers", () => {
  it("parses sortFields with sortable allowlist", () => {
    expect(
      parseSortFields(
        ["createdAt:DESC", "title:ASC", "hack:DESC"],
        undefined,
        undefined,
        ["createdAt", "title"],
      ),
    ).toEqual([
      { field: "createdAt", order: "DESC" },
      { field: "title", order: "ASC" },
    ]);
  });

  it("falls back to sortBy / default", () => {
    expect(
      parseSortFields(undefined, "name", "ASC", ["name", "createdAt"]),
    ).toEqual([{ field: "name", order: "ASC" }]);
    expect(
      parseSortFields(undefined, "nope", "ASC", ["name"], {
        field: "createdAt",
        order: "DESC",
      }),
    ).toEqual([{ field: "createdAt", order: "DESC" }]);
  });

  it("splits comma arrays", () => {
    expect(toStringArray("a, b ,c")).toEqual(["a", "b", "c"]);
    expect(toStringArray(["a", "b,c"])).toEqual(["a", "b", "c"]);
  });
});
