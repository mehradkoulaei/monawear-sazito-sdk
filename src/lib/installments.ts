export const INSTALLMENT_COUNT = 4;

export function estimateInstallments(purchase: number, credit: number) {
  const financed = Math.min(purchase, credit);
  const dueUpfront = purchase - financed;
  const base = Math.floor(financed / INSTALLMENT_COUNT);
  const remainder = financed % INSTALLMENT_COUNT;

  // Allocate indivisible tomans to the earliest payments so the schedule sums to the purchase.
  const payments = Array.from({ length: INSTALLMENT_COUNT }, (_, index) =>
    base + Number(index < remainder) + (index === 0 ? dueUpfront : 0),
  );

  return { financed, dueUpfront, payments };
}
