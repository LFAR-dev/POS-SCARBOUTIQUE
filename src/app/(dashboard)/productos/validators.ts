import { z } from "zod";

export const variantSchema = z.object({
  id: z.string().optional(),
  size: z.string().max(20).optional(),
  color: z.string().max(40).optional(),
  sku: z.string().min(1, "SKU requerido").max(40, "Máximo 40 caracteres"),
  barcode: z.string().max(60).optional(),
  price: z.coerce.number().min(0, "Precio inválido"),
  cost: z.coerce.number().min(0, "Costo inválido").default(0),
  stock: z.coerce.number().int().min(0, "Stock inválido").default(0),
  min_stock: z.coerce.number().int().min(0, "Stock mínimo inválido").default(0),
});

export const productSchema = z.object({
  name: z.string().min(2, "Nombre requerido").max(120, "Máximo 120 caracteres"),
  description: z.string().max(500).optional(),
  brand: z.string().max(60).optional(),
  category_id: z.string().uuid().nullable().optional(),
  variants: z.array(variantSchema).min(1, "Agrega al menos una variante"),
});

export type VariantInput = z.infer<typeof variantSchema>;
export type ProductInput = z.infer<typeof productSchema>;
