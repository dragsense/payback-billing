import { describe, expect, it } from "vitest";
import {
  EncryptionService,
  DB_FIELD_PREFIX,
} from "../services/encryption.service";
import {
  encryptedTextTransformer,
  bindDbEncryption,
} from "../db/db-encryption";

function makeService(opts: {
  enabled?: boolean;
  dbEnabled?: boolean;
  key?: string;
}) {
  const config = {
    enabled: opts.enabled ?? false,
    dbEnabled: opts.dbEnabled ?? false,
    key: opts.key ?? "dev-encryption-key-must-be-32chars-min!!",
    algorithm: "aes-256-gcm",
    ivLength: 16,
    saltLength: 64,
    tagLength: 16,
    keyLength: 32,
    iterations: 1000,
    hash: "sha512",
    additionalData: "WEB-API",
  };
  const configService = {
    getOrThrow: () => config,
  };
  const service = new EncryptionService(configService as never);
  service.onModuleInit();
  return service;
}

describe("DB field encryption", () => {
  it("is a no-op when DB_ENCRYPTION_ENABLED is false", () => {
    const service = makeService({ dbEnabled: false });
    expect(service.dbEnabled).toBe(false);
    expect(service.encryptField("secret")).toBe("secret");
    expect(service.decryptField("secret")).toBe("secret");
  });

  it("round-trips with enc:v1 prefix when enabled", () => {
    const service = makeService({ dbEnabled: true });
    expect(service.dbEnabled).toBe(true);
    const stored = service.encryptField("camera-pass");
    expect(stored?.startsWith(DB_FIELD_PREFIX)).toBe(true);
    expect(service.decryptField(stored)).toBe("camera-pass");
  });

  it("leaves legacy plaintext readable after enabling", () => {
    const service = makeService({ dbEnabled: true });
    expect(service.decryptField("old-plain")).toBe("old-plain");
  });

  it("keeps API enabled independent of DB flag", () => {
    const apiOnly = makeService({ enabled: true, dbEnabled: false });
    expect(apiOnly.enabled).toBe(true);
    expect(apiOnly.dbEnabled).toBe(false);

    const dbOnly = makeService({ enabled: false, dbEnabled: true });
    expect(dbOnly.enabled).toBe(false);
    expect(dbOnly.dbEnabled).toBe(true);
  });

  it("transformer uses bound service", () => {
    const service = makeService({ dbEnabled: true });
    bindDbEncryption(service);
    const out = encryptedTextTransformer.to("pw");
    expect(typeof out === "string" && out.startsWith(DB_FIELD_PREFIX)).toBe(
      true,
    );
    expect(encryptedTextTransformer.from(out)).toBe("pw");
  });
});
