-- Make Product.sku truly nullable (PostgreSQL UNIQUE permits multiple NULLs)
ALTER TABLE "Product" ALTER COLUMN "sku" DROP NOT NULL;
