import { defineRoute } from "@/lib/sazito/route";
import { getSessionCart } from "@/lib/sazito/cart";

export const POST = defineRoute({
  module: "checkout",
  operation: "bootstrap",
  method: "POST",
  auth: "either",
  run: async ({ client, opts }) => {
    const credentials = client.getCredentialsManager();
    const emptyCheckout = { data: { cart: null, invoice: null } };
    if (!credentials.getCartCredentials()?.identifier) return emptyCheckout;

    const cart = await getSessionCart(client, opts);
    if (cart.error) {
      if (cart.error.status === 404 || cart.error.status === 410) {
        credentials.clearInvoiceCredentials();
        return emptyCheckout;
      }
      return { error: cart.error };
    }
    if (cart.data.items.length === 0) return emptyCheckout;

    let invoice;
    if (credentials.getInvoiceCredentials()) {
      invoice = await client.invoices.refresh(opts);
      // An expired, missing or finalized invoice cannot be resumed.
      if ([404, 410, 423].includes(invoice.error?.status ?? 0)) {
        invoice = await client.invoices.create(opts);
      }
    } else {
      invoice = await client.invoices.create(opts);
    }
    if (invoice.error) return { error: invoice.error };

    return { data: { cart: cart.data, invoice: invoice.data } };
  },
});
