import "reflect-metadata";
import "../load-env";
import { DataSource, type DataSourceOptions } from "typeorm";
import { join } from "path";

const shared = {
  type: "postgres" as const,
  entities: [join(__dirname, "../**/*.entity{.ts,.js}")],
  migrations: [join(__dirname, "../migrations/*{.ts,.js}")],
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
