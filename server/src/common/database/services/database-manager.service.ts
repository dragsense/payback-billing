import { Injectable } from "@nestjs/common";
import { InjectDataSource } from "@nestjs/typeorm";
import {
  DataSource,
  type EntityTarget,
  type ObjectLiteral,
  type Repository,
} from "typeorm";
import type { TenantContext } from "../types";

/**
 * Single-DB manager for now (Payback main postgres).
 * Same surface as moon multi-db manager — tenant routing can plug in later.
 */
@Injectable()
export class DatabaseManager {
  constructor(
    @InjectDataSource()
    private readonly main: DataSource,
  ) {}

  getMode(): "single" {
    return "single";
  }

  getRepository<T extends ObjectLiteral>(
    entity: EntityTarget<T>,
    _context?: TenantContext,
  ): Repository<T> {
    return this.main.getRepository(entity);
  }

  async createTenantResources(_tenantId: string): Promise<void> {
    /* multi-db later */
  }

  async tenantExists(_tenantId: string): Promise<boolean> {
    return false;
  }
}
