import "reflect-metadata";
import "../load-env";
import { DataSource, type DataSourceOptions } from "typeorm";
import { join } from "path";
import { migrations } from "../migrations";

/** Running from TypeScript (ts-node CLI) vs. the bundled `dist/data-source.js`. */
const fromSource = __filename.endsWith(".ts");

const shared = {
  type: "postgres" as const,
  // Entities only matter for `migration:generate` (source). The bundle only
  // runs migrations, and a glob from `dist` would sweep the whole server dir.
  entities: fromSource ? [join(__dirname, "../**/*.entity.ts")] : [],
  // The registered list (`migrations/index.ts`), not a folder glob — one
  // source of truth for what exists and the order it runs in.
  migrations,
  migrationsTableName: "migrations",
  synchronize: false,
  logging: false,
};

export const dataSourceOptions: DataSourceOptions = process.env.DATABASE_URL
  ? { ...shared, url: process.env.DATABASE_URL }
  : {
      ...shared,
      host: process.env.DB_HOST || "localhost",
      port: parseInt(process.env.DB_PORT || "5432", 10),
      username: process.env.DB_USER || "postgres",
      password: process.env.DB_PASS || "postgres",
      database: process.env.DB_NAME || "payback_billing",
    };

const AppDataSource = new DataSource(dataSourceOptions);
export default AppDataSource;
