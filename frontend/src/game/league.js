const tiers = [
  "Bronze",
  "Silver",
  "Gold",
  "Platinum",
  "Diamond",
  "Master",
  "Grandmaster",
];
export const league = (rating) =>
  tiers[[1000, 1150, 1300, 1450, 1600, 1800].filter((n) => rating >= n).length];
