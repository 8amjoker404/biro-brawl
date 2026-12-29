const tiers = [
  "Bronze",
  "Silver",
  "Gold",
  "Platinum",
  "Diamond",
  "Master",
  "Grandmaster",
];
export const league = (trophies) =>
  tiers[[50, 150, 300, 500, 750, 1000].filter((n) => trophies >= n).length];
