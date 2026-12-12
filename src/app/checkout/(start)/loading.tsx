import { keylinePaths } from "@/lib/keyline-icons";
import styles from "./loading.module.css";

export default function CheckoutLoading() {
  return (
    <div className="shopping-page container py-8" data-checkout-loading>
      <div className={styles.panel}>
        <div className={styles.mark} aria-hidden="true">
          <svg width="44" height="44" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
            <path d={keylinePaths.cart} />
          </svg>
        </div>
        <p role="status" className="text-lg font-semibold text-foreground">در حال باز کردن فرم ثبت سفارش…</p>
        <div className={styles.track} aria-hidden="true"><span /></div>
      </div>
    </div>
  );
}
