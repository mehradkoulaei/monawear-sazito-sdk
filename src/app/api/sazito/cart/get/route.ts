import { defineRoute } from "@/lib/sazito/route";
import { getSessionCart } from "@/lib/sazito/cart";

export const GET = defineRoute({
  module: "cart",
  operation: "get",
  method: "GET",
  auth: "either",
  run: ({ client, opts }) =>
    getSessionCart(client, opts),
});
