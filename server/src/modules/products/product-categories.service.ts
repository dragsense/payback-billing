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
import { ProductCategoryEntity, ProductEntity } from "./entities";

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
 * A product points at its category by id and also keeps the name as text, so
 * a rename here is carried onto the products in it, and deleting a category
 * leaves its products uncategorised.
 */
@Injectable()
export class ProductCategoriesService {
  private readonly logger = new Logger(ProductCategoriesService.name);
  private readonly entity: IBoundEntityService<ProductCategoryEntity>;
  private readonly products: IBoundEntityService<ProductEntity>;

  constructor(entityService: EntityService) {
    this.entity = entityService.bind(
      ProductCategoryEntity,
      PRODUCT_CATEGORY_QUERY,
    );
    this.products = entityService.bind(ProductEntity, {
      alias: "product",
      searchable: [],
      sortable: [],
      defaultSort: { field: "name", order: "ASC" },
      filters: {},
    });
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

  /**
   * What a product's category columns should hold for the category it was
   * sent with: the id wins when both are sent, a name is looked up (or
   * created), and `undefined` means the product's category is left as it is.
   */
  async resolve(input: {
    categoryId?: string | null;
    category?: string | null;
  }): Promise<{ categoryId: string | null; category: string | null } | undefined> {
    if (input.categoryId !== undefined) {
      if (!input.categoryId) return { categoryId: null, category: null };
      const row = await this.entity.require(input.categoryId, { access: [] });
      return { categoryId: row.id, category: row.name };
    }
    if (input.category !== undefined) {
      const row = await this.ensure(input.category);
      return { categoryId: row?.id ?? null, category: row?.name ?? null };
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
      {
        // The products that carried the old name carry the new one — in the
        // same transaction, so the two never disagree.
        afterUpdate: async (_saved, manager) => {
          if (!renamed) return;
          const scope = await this.products.query(undefined, { access: [] });
          const ids = (await scope.select(`${scope.alias}.id`, "id")
            .andWhere(`${scope.alias}."categoryId" = :id`, { id })
            .getRawMany<{ id: string }>()).map((item) => item.id);
          if (ids.length) {
            await manager
              .getRepository(ProductEntity)
              .update(ids, { category: input.name as string });
          }
        },
      },
      { access: [] },
    );
    this.logger.log(`Product category updated: ${row.id}`);
    return { message: "Category updated successfully", ...this.view(row) };
  }

  async remove(id: string): Promise<IMessageResponse> {
    await this.entity.hardDelete(
      id,
      {
        // The link is cleared by the database; the name goes with it, so a
        // product never keeps a category that no longer exists.
        beforeDelete: async (_row, manager) => {
          await manager
            .getRepository(ProductEntity)
            .update({ categoryId: id }, { category: null });
        },
      },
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
