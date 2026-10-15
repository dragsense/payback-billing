import { ConflictException, Injectable, Logger } from "@nestjs/common";
import type {
  IMessageResponse,
  IPaginatedResponse,
  IProductCategory,
  TCreateProductCategoryData,
  TProductCategoryListQuery,
  TSaveProductCategoryResponse,
  TUpdateProductCategoryData,
} from "@payback-billing/contracts";
import {
  EntityService,
  type IBoundEntityService,
} from "../../common/database";
import type { EntityQueryConfig } from "../../common/query";
import { ProductCategoryEntity } from "./entities";

export const PRODUCT_CATEGORY_QUERY: EntityQueryConfig = {
  alias: "productCategory",
  searchable: ["name", "description"],
  sortable: ["name", "createdAt"],
  defaultSort: { field: "name", order: "ASC" },
  filters: {},
};

/**
 * The categories products are filed under.
 *
 * Products refer to categories by id. Renames are reflected through the
 * relation, and deleting a category clears that relation.
 */
@Injectable()
export class ProductCategoriesService {
  private readonly logger = new Logger(ProductCategoriesService.name);
  private readonly entity: IBoundEntityService<ProductCategoryEntity>;

  constructor(entityService: EntityService) {
    this.entity = entityService.bind(
      ProductCategoryEntity,
      PRODUCT_CATEGORY_QUERY,
    );
  }

  list(
    query: TProductCategoryListQuery,
  ): Promise<IPaginatedResponse<IProductCategory>> {
    return this.entity.list(query, { access: [] });
  }

  /** The category with this name in this business, whatever its letter case. */
  private async findByName(
    name: string,
  ): Promise<ProductCategoryEntity | null> {
    const qb = await this.entity.query(undefined, { access: [] });
    return qb
      .andWhere(`LOWER("${qb.alias}"."name") = LOWER(:name)`, { name: name.trim() })
      .getOne();
  }

  private async assertNameFree(name: string, exceptId?: string): Promise<void> {
    const taken = await this.findByName(name);
    if (taken && taken.id !== exceptId) {
      throw new ConflictException(`A category named "${taken.name}" already exists`);
    }
  }

  async create(
    input: TCreateProductCategoryData,
  ): Promise<TSaveProductCategoryResponse> {
    await this.assertNameFree(input.name);
    const row = await this.entity.create({
      name: input.name,
      description: input.description ?? null,
    });
   
    this.logger.log(`Product category created: ${row.id}`);
    return { message: "Category created successfully", ...this.view(row) };
  }

  /**
   * The category for a name a product was saved with — typed into the form, or
   * read from an imported sheet — created if it isn't there yet, so the list
   * of categories never falls behind the products.
   */
  async ensure(
    name: string | null | undefined,
  ): Promise<ProductCategoryEntity | null> {
    const trimmed = name?.trim();
    if (!trimmed) return null;
    return (
      (await this.findByName(trimmed)) ??
      this.entity.create({ name: trimmed, description: null })
    );
  }

  /** Validate the selected category relation; `undefined` leaves it unchanged. */
  async resolve(input: {
    categoryId?: string | null;
  }): Promise<{ categoryId: string | null } | undefined> {
    if (input.categoryId !== undefined) {
      if (!input.categoryId) return { categoryId: null };
      const row = await this.entity.require(input.categoryId, { access: [] });
      return { categoryId: row.id };
    }
    return undefined;
  }

  async update(
    id: string,
    input: TUpdateProductCategoryData,
  ): Promise<TSaveProductCategoryResponse> {
    const existing = await this.entity.require(id, { access: [] });
    const renamed = input.name !== undefined && input.name !== existing.name;
    if (renamed) await this.assertNameFree(input.name as string, id);

    const row = await this.entity.update(
      id,
      {
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(input.description !== undefined
          ? { description: input.description ?? null }
          : {}),
      },
      {},
      { access: [] },
    );
    this.logger.log(`Product category updated: ${row.id}`);
    return { message: "Category updated successfully", ...this.view(row) };
  }

  async remove(id: string): Promise<IMessageResponse> {
    await this.entity.hardDelete(
      id,
      {},
      { access: [] },
    );
    return { message: "Category deleted successfully" };
  }

  private view(row: ProductCategoryEntity): IProductCategory {
    return {
      id: row.id,
      name: row.name,
      description: row.description,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    };
  }
}
