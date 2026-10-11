export { ProductSerialsModule } from "./product-serials.module";
export {
  ProductSerialsService,
  type TSerialReceipt,
  type TSerialSale,
} from "./product-serials.service";
export { ProductSerialEntity } from "./entities";
export { assertSerialCount, cleanSerialNumbers } from "./lib/serial-numbers";
