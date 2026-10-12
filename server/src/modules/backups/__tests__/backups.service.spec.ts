import { EBackupStatus, EBackupType } from "@payback-billing/contracts";
import { Readable } from "node:stream";
import { describe, expect, it } from "vitest";
import { BackupRegistry } from "../backup.registry";
import { BackupsService, type TBackupJob } from "../backups.service";
import type { BackupEntity } from "../entities/backup.entity";

const TYPE = EBackupType.PRODUCTS;
const DAY = 24 * 60 * 60 * 1000;

/** The service over in-memory stand-ins for the database, storage and queue. */
function harness(count: number) {
  const rows = new Map<string, BackupEntity>();
  const files = new Map<string, Buffer>();
  const jobs: TBackupJob[] = [];
  const notices: { title: string; metadata: Record<string, unknown> }[] = [];
  let ids = 0;
  let builds = 0;

  const bound = {
    create: async (data: Partial<BackupEntity>) => {
      const row = {
        id: `00000000-0000-4000-8000-${String(++ids).padStart(12, "0")}`,
        createdAt: new Date(),
        ...data,
      } as BackupEntity;
      rows.set(row.id, row);
      return row;
    },
    get: async (id: string) => rows.get(id) ?? null,
    require: async (id: string) => {
      const row = rows.get(id);
      if (!row) throw new Error("not found");
      return row;
    },
    update: async (id: string, patch: Partial<BackupEntity>) => {
      const row = { ...rows.get(id)!, ...patch } as BackupEntity;
      rows.set(id, row);
      return row;
    },
    list: async ({ type }: { type: EBackupType }) => ({
      data: [...rows.values()].filter((row) => row.type === type),
    }),
  };
  const repository = {
    delete: async (id: string) => rows.delete(id),
    find: async () =>
      [...rows.values()].filter(
        (row) => row.createdAt.getTime() < Date.now() - 7 * DAY,
      ),
  };

  const registry = new BackupRegistry();
  registry.register({
    type: TYPE,
    title: () => "Products backup",
    extension: "xlsx",
    preview: async () => ({ count }),
    build: async () => {
      builds += 1;
      return { buffer: Buffer.from(`file ${builds}`), rowCount: count };
    },
  });

  const service = new BackupsService(
    { bind: () => bound, getRepository: () => repository } as never,
    registry,
    {
      notify: async (input: (typeof notices)[number]) => notices.push(input),
    } as never,
    { add: async (_name: string, job: TBackupJob) => jobs.push(job) } as never,
    {
      upload: async (key: string, buffer: Buffer) => files.set(key, buffer),
      delete: async (key: string) => files.delete(key),
      getReadStream: async (key: string) => {
        if (!files.has(key)) throw new Error("missing");
        return Readable.from(files.get(key)!);
      },
    } as never,
  );
  return { service, rows, files, jobs, notices };
}

describe("BackupsService", () => {
  it("builds a small backup on the request and keeps only the newest", async () => {
    const { service, rows, files } = harness(120);

    const first = await service.request(TYPE, {});
    expect(first.mode).toBe("download");
    const second = await service.request(TYPE, {});
    if (second.mode !== "download") throw new Error("expected a download");

    expect(second.downloadPath).toBe(`/backups/products/${second.id}/download`);
    expect(rows.size).toBe(1);
    expect(files.size).toBe(1);
    expect(rows.has(first.id)).toBe(false);

    const current = await service.current(TYPE);
    expect(current?.status).toBe(EBackupStatus.COMPLETED);
    expect(current?.rowCount).toBe(120);
    expect(current?.downloadPath).toBe(second.downloadPath);
  });

  it("removes the backup, row and file, once it has been downloaded", async () => {
    const { service, rows, files } = harness(10);
    const answer = await service.request(TYPE, {});

    const { backup, contentType } = await service.openDownload(TYPE, answer.id);
    expect(contentType).toContain("spreadsheetml");
    await service.consume(backup);

    expect(rows.size).toBe(0);
    expect(files.size).toBe(0);
    expect(await service.current(TYPE)).toBeNull();
    await expect(service.openDownload(TYPE, answer.id)).rejects.toThrow();
  });

  it("queues a large backup and notifies with the link when it is built", async () => {
    const { service, rows, jobs, notices, files } = harness(5001);

    const answer = await service.request(TYPE, {});
    expect(answer.mode).toBe("queued");
    expect(files.size).toBe(0);
    expect((await service.current(TYPE))?.downloadPath).toBeNull();
    await expect(service.openDownload(TYPE, answer.id)).rejects.toThrow(
      /not ready/,
    );

    await service.process(jobs[0]);
    expect(rows.get(answer.id)?.status).toBe(EBackupStatus.COMPLETED);
    expect(notices).toHaveLength(1);
    expect(notices[0].metadata.downloadPath).toBe(
      `/backups/products/${answer.id}/download`,
    );
  });

  it("skips a queued backup that a newer request replaced", async () => {
    const { service, jobs, notices, rows } = harness(5001);
    await service.request(TYPE, {});
    const newer = await service.request(TYPE, {});

    await service.process(jobs[0]);
    expect(notices).toHaveLength(0);
    await service.process(jobs[1]);
    expect(notices).toHaveLength(1);
    expect([...rows.keys()]).toEqual([newer.id]);
  });

  it("refuses an empty backup, and another kind's id", async () => {
    await expect(harness(0).service.request(TYPE, {})).rejects.toThrow(
      /nothing to back up/,
    );
    const { service } = harness(5);
    const answer = await service.request(TYPE, {});
    await expect(
      service.openDownload(EBackupType.CLIENTS, answer.id),
    ).rejects.toThrow(/not found/);
  });

  it("cleans up backups a week old and leaves newer ones", async () => {
    const { service, rows, files } = harness(5);
    const answer = await service.request(TYPE, {});
    expect(await service.cleanup()).toBe(0);

    rows.get(answer.id)!.createdAt = new Date(Date.now() - 8 * DAY);
    expect(await service.cleanup()).toBe(1);
    expect(rows.size).toBe(0);
    expect(files.size).toBe(0);
  });
});
