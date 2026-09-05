import { describe, expect, it } from "vitest";
import {
  matchesSecurityPath,
  requestPathFromUrl,
} from "../security-skip.config";

describe("security skip path matching", () => {
  it("matches auth refresh and skips login", () => {
    const protectedPaths = [/^\/$/ , /^\//];
    const skip = [/^\/auth\/login\/?$/];
    expect(matchesSecurityPath("/auth/refresh", protectedPaths)).toBe(true);
    expect(matchesSecurityPath("/auth/login", skip)).toBe(true);
    expect(matchesSecurityPath("/auth/login?x=1", skip)).toBe(true);
  });

  it("strips query from originalUrl", () => {
    expect(requestPathFromUrl("/auth/logout?foo=1", "/auth/logout")).toBe(
      "/auth/logout",
    );
  });
});
