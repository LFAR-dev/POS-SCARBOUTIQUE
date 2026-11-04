export type ProductImage = {
  id: string;
  storage_path: string;
  is_primary: boolean;
  display_order: number;
};

export type ProductVariant = {
  id: string;
  product_id: string;
  sku: string;
  barcode: string | null;
  size: string | null;
  color: string | null;
  price: number;
  cost: number;
  stock: number;
  min_stock: number;
  qr_code: string | null;
  is_active: boolean;
};

export type Product = {
  id: string;
  category_id: string | null;
  name: string;
  description: string | null;
  brand: string | null;
  is_active: boolean;
  created_at: string;
  categories?: { id: string; name: string } | null;
  product_variants: ProductVariant[];
  product_images: ProductImage[];
};
