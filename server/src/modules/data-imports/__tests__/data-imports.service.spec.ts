import {
  EDataImportFieldType,
  EDataImportStatus,
  EDataImportType,
} from "@payback-billing/contracts";
import ExcelJS from "exceljs";
import { Readable } from "node:stream";
import { describe, expect, it } from "vitest";
import { DataImportRegistry } from "../data-import.registry";
import { ImportSkipped, type TImportRow } from "../data-import.types";
import {
  DataImportsService,
  PROCESS_DATA_IMPORT_BATCH_JOB,
  type TDataImportJob,
} from "../data-imports.service";
import type { DataImportEntity } from "../entities/data-import.entity";

const TYPE = EDataImportType.PRODUCTS;

async function sheet(rows: unknown[][]): Promise<Express.Multer.File> {
  const book = new ExcelJS.Workbook();
  const worksheet = book.addWorksheet("Sheet1");
  for (const row of rows) worksheet.addRow(row);
  const buffer = Buffer.from(await book.xlsx.writeBuffer());
  return {
    originalname: "items.xlsx",
    size: buffer.length,
    buffer,
    mimetype: "",
  } as Express.Multer.File;
}

/** The service over in-memory stand-ins for the database, storage and queue. */
function harness() {
  const rows = new Map<string, DataImportEntity>();
  const files = new Map<string, Buffer>();
  const jobs: { name: string; data: TDataImportJob }[] = [];
  const notices: { title: string }[] = [];
  let ids = 0;

  const bound = {
    create: async (data: Partial<DataImportEntity>) => {
      const row = {
        id: `import-${++ids}`,
        processedRows: 0,
        successCount: 0,
        failedCount: 0,
        skippedCount: 0,
        totalRows: 0,
        errors: [],
        message: null,
        completedAt: null,
        createdByUserId: "user-1",
        createdAt: new Date(),
        updatedAt: new Date(),
        ...data,
      } as DataImportEntity;
      rows.set(row.id, row);
      return row;
    },
    get: async (id: string) => rows.get(id) ?? null,
    require: async (id: string) => {
      const row = rows.get(id);
      if (!row) throw new Error("not found");
      return row;
    },
    update: async (id: string, patch: Partial<DataImportEntity>) => {
      const row = { ...rows.get(id)!, ...patch, updatedAt: new Date() };
      rows.set(id, row as DataImportEntity);
      return row;
    },
  };
  const repository = {
    findOne: async ({ where }: { where: { id: string } }) => {
      const row = rows.get(where.id);
      return row?.fileId ? { ...row, file: { path: row.fileId } } : row;
    },
    find: async () =>
      [...rows.values()].filter(
        (row) => row.updatedAt.getTime() < Date.now() - 24 * 60 * 60 * 1000,
      ),
    delete: async (id: string) => rows.delete(id),
  };

  const registry = new DataImportRegistry({ register: () => undefined } as never);
  const service = new DataImportsService(
    { bind: () => bound, getRepository: () => repository } as never,
    registry,
    {
      createFile: async (_input: unknown, file: Express.Multer.File) => {
        const id = `file-${++ids}`;
        files.set(id, file.buffer);
        return { id, path: id };
      },
      deleteFile: async (id: string) => files.delete(id),
    } as never,
    { notify: async (input: { title: string }) => notices.push(input) } as never,
    {
      add: async (name: string, data: TDataImportJob) => jobs.push({ name, data }),
    } as never,
    { getReadStream: async (key: string) => Readable.from(files.get(key)!) } as never,
  );

  /** Runs queued jobs, one after another, until none are left. */
  const drain = async (stopAfter = Infinity) => {
    let ran = 0;
    while (jobs.length && ran < stopAfter) {
      const job = jobs.shift()!;
      if (job.name === PROCESS_DATA_IMPORT_BATCH_JOB) {
        await service.processBatch(job.data);
      } else {
        await service.prepare(job.data);
      }
      ran += 1;
    }
  };

  return { service, registry, rows, files, jobs, notices, drain };
}

describe("DataImportsService", () => {
  it("uploads, suggests a mapping, and imports every row in batches", async () => {
    const { service, registry, drain, notices, files } = harness();
    const seen: TImportRow[] = [];
    registry.register({
      type: TYPE,
      noun: "products",
      fields: [
        { key: "name", label: "Name", required: true },
        { key: "price", label: "Price", type: EDataImportFieldType.NUMBER },
      ],
      importRecord: async (rows) => {
        const [row] = rows;
        if (row.values.name === "dup") throw new ImportSkipped("exists");
        if (row.values.name === "bad") throw new Error("boom");
        seen.push(row);
        return "created";
      },
    });

    const data: unknown[][] = [["Product Name", "PRICE"]];
    for (let i = 1; i <= 118; i += 1) data.push([`item ${i}`, i]);
    data.push(["dup", 1], ["bad", 1], [null, 5], ["x", "abc"]);

    const uploaded = await service.upload(TYPE, await sheet(data));
    expect(uploaded.headers).toEqual(["Product Name", "PRICE"]);
    expect(uploaded.import.status).toBe(EDataImportStatus.UPLOADED);
    expect(uploaded.import.totalRows).toBe(122);
    // "Name" is not the heading, so it is left for the user to choose.
    expect(uploaded.mapping).toEqual({ name: null, price: "PRICE" });
    expect(uploaded.sampleRows[0]).toEqual(["item 1", "1"]);

    await expect(
      service.start(TYPE, uploaded.import.id, { mapping: {}, options: {} }),
    ).rejects.toThrow(/"Name" — it is required/);

    await service.start(TYPE, uploaded.import.id, {
      mapping: { name: "Product Name", price: "PRICE" },
      options: {},
    });
    await drain();

    const done = await service.get(TYPE, uploaded.import.id);
    expect(done.status).toBe(EDataImportStatus.COMPLETED);
    expect(done.processedRows).toBe(122);
    expect(done.successCount).toBe(118);
    expect(done.skippedCount).toBe(1);
    expect(done.failedCount).toBe(3);
    expect(seen).toHaveLength(118);
    expect(seen[0]).toEqual({ rowNumber: 2, values: { name: "item 1", price: 1 } });
    expect(done.errors.map((error) => error.message)).toEqual([
      "exists",
      "boom",
      '"Name" is required',
      '"Price" must be a number — got "abc"',
    ]);
    expect(done.errors[0].row).toBe(120);
    expect(notices).toHaveLength(1);
    // The sheet stays until the clean-up; the row still names it.
    expect(files.size).toBe(1);
  });

  it("keeps rows that share a group key in one record, across batches", async () => {
    const { service, registry, drain } = harness();
    const records: number[][] = [];
    registry.register({
      type: TYPE,
      noun: "billings",
      fields: [
        { key: "invoice", label: "Invoice" },
        { key: "amount", label: "Amount", type: EDataImportFieldType.NUMBER },
      ],
      groupBy: "invoice",
      importRecord: async (rows) => {
        records.push(rows.map((row) => row.rowNumber));
        return "created";
      },
    });

    const data: unknown[][] = [["Invoice", "Amount"]];
    for (let i = 1; i <= 48; i += 1) data.push([null, i]); // rows 2-49, each alone
    for (let i = 0; i < 5; i += 1) data.push(["INV-1", 10]); // rows 50-54, over the batch edge
    data.push(["INV-2", 10], ["INV-2", 10], [null, 1]); // rows 55-57

    const uploaded = await service.upload(TYPE, await sheet(data));
    await service.start(TYPE, uploaded.import.id, {
      mapping: uploaded.mapping,
      options: {},
    });
    await drain();

    const done = await service.get(TYPE, uploaded.import.id);
    expect(done.successCount).toBe(56);
    expect(records).toHaveLength(51);
    expect(records[48]).toEqual([50, 51, 52, 53, 54]);
    expect(records[49]).toEqual([55, 56]);
    expect(records[50]).toEqual([57]);
  });

  it("stops at the batch it is on when cancelled, and drops the file", async () => {
    const { service, registry, drain, files, jobs } = harness();
    let written = 0;
    registry.register({
      type: TYPE,
      noun: "products",
      fields: [{ key: "name", label: "Name" }],
      importRecord: async () => {
        written += 1;
        return "created";
      },
    });
    const data: unknown[][] = [["Name"]];
    for (let i = 1; i <= 120; i += 1) data.push([`item ${i}`]);

    const uploaded = await service.upload(TYPE, await sheet(data));
    await service.start(TYPE, uploaded.import.id, {
      mapping: uploaded.mapping,
      options: {},
    });
    await drain(2); // the prepare job and the first batch

    const cancelled = await service.cancel(TYPE, uploaded.import.id);
    expect(cancelled.status).toBe(EDataImportStatus.CANCELLED);
    expect(cancelled.message).toBe("Cancelled after 50 of 120 rows.");
    expect(files.size).toBe(0);

    await drain();
    expect(written).toBe(50);
    expect(jobs).toHaveLength(0);
    expect((await service.get(TYPE, uploaded.import.id)).status).toBe(
      EDataImportStatus.CANCELLED,
    );
  });

  it("cleans up imports a day old, with their files, and leaves newer ones", async () => {
    const { service, registry, rows, files } = harness();
    registry.register({
      type: TYPE,
      noun: "products",
      fields: [{ key: "name", label: "Name" }],
      importRecord: async () => "created",
    });
    const old = await service.upload(TYPE, await sheet([["Name"], ["a"]]));
    const fresh = await service.upload(TYPE, await sheet([["Name"], ["b"]]));
    rows.get(old.import.id)!.updatedAt = new Date(Date.now() - 25 * 60 * 60 * 1000);

    expect(await service.cleanup()).toBe(1);
    expect(rows.has(old.import.id)).toBe(false);
    expect(rows.has(fresh.import.id)).toBe(true);
    expect(files.size).toBe(1);
  });

  it("refuses a sheet with headings but no rows, and an unknown type", async () => {
    const { service, registry } = harness();
    await expect(
      service.upload(TYPE, await sheet([["Name"], ["a"]])),
    ).rejects.toThrow(/No import is available/);
    registry.register({
      type: TYPE,
      noun: "products",
      fields: [{ key: "name", label: "Name" }],
      importRecord: async () => "created",
    });
    await expect(service.upload(TYPE, await sheet([["Name"]]))).rejects.toThrow(
      /no rows/,
    );
  });
});
