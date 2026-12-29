export const finishesById = { lagoon: "#00c6d4", sakura: "#ff75a4" };
export function syncRegister(save, grants) {
  // The cursor is persisted with the inventory so retries can't mint cash or undo a sale.
  let next = save;
  for (const { day, reward } of grants) {
    if (day <= (next.registerDay ?? -1)) continue;
    next = { ...next, registerDay: day, cash: next.cash + (reward.coins || 0) };
    if (reward.skin) next.skins = [...new Set([...next.skins, reward.skin])];
    if (reward.tape) next.copper = true;
    if (reward.pen != null)
      next.owned = [...new Set([...next.owned, reward.pen])];
  }
  return next;
}
