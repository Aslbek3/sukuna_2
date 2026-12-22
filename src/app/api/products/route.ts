import { getProducts, parseFilters } from "@/lib/products";

// Katalogning keyingi qismi (pastga surilganda chaqiriladi): ?page=2 va katalogdagi filtrlar
export async function GET(req: Request) {
  const sp = new URL(req.url).searchParams;
  const page = Number(sp.get("page"));
  if (!Number.isInteger(page) || page < 2 || page > 10_000) {
    return Response.json({ error: "page noto'g'ri" }, { status: 400 });
  }
  const filters = parseFilters({
    q: sp.get("q"),
    brand: sp.get("brand"),
    sort: sp.get("sort"),
    condition: sp.get("condition"),
  });
  const { products, hasMore } = await getProducts(filters, page);
  return Response.json({ products, hasMore });
}
