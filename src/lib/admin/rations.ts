/** Price, our approximate cost and what is left of it. */
export function rationMoney(price: number, cost: number) {
  const left = price - cost;
  return { price, cost, left, share: price > 0 ? left / price : 0 };
}

/**
 * Average cost of the dishes of one ration day, from the cost prices in the menu. `menu` holds the dish ids of each day.
 * A dish without a cost price is counted at the average of the others. Null when no dish has one.
 */
export function foodPerDay(menu: string[][], costOf: (id: string) => number | undefined): number | null {
  let sum = 0, known = 0, portions = 0;
  for (const id of menu.flat()) {
    portions++;
    const cost = costOf(id);
    if (cost) { sum += cost; known++; }
  }
  return known ? ((sum / known) * portions) / menu.length : null;
}
