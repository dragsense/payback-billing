export { ProductsModule } from "./products.module";
export { ProductsService } from "./products.service";
export {
  StockIntakeService,
  type TIntakeLine,
  type TIntakeLineInput,
} from "./stock-intake.service";
export { ProductEntity, ProductUnitEntity } from "./entities";
export {
  toBaseQuantity,
  toBaseUnitCost,
  unitFactor,
} from "./lib/unit-conversion";
