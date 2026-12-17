import { requireAdmin } from "@/lib/session";
import { ProductForm } from "../product-form";

export default async function NewProduct() {
  await requireAdmin();
  return (
    <div>
      <h1 className="font-display text-xl font-bold">Yangi telefon</h1>
      <ProductForm />
    </div>
  );
}
