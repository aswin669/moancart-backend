-- AlterTable
ALTER TABLE "products" ADD COLUMN     "costPrice" DECIMAL(12,2),
ADD COLUMN     "supplierUrl" TEXT;

-- AlterTable
ALTER TABLE "order_items" ADD COLUMN     "costPrice" DECIMAL(12,2),
ADD COLUMN     "supplierOrderNumber" TEXT;
