import "server-only";
import type { RequestOptions, SazitoClient } from "@sazito/client-sdk";

export async function getSessionCart(client: SazitoClient, opts: RequestOptions) {
  const credentials = client.getCredentialsManager();
  const previous = credentials.getCartCredentials();
  const result = await client.cart.get(opts);

  // The SDK clears cart credentials on any read error. Keep them unless
  // Sazito confirms the cart is gone so a later request can still recover it.
  if (previous?.identifier && result.error && result.error.status !== 404 && result.error.status !== 410) {
    credentials.setCartCredentials(previous);
  }
  return result;
}
