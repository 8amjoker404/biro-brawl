import { start, legal, playTurn } from "../shared/game/competition.js";
import { venues } from "../shared/data/venues.js";
import { randomUUID, createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { models } from "../shared/data/pens.js";
import { roster } from "../shared/data/roster.js";
import { onlineStore } from "../db/online.js";

const stock = models.map((p) => ({ ...p }));
const base = stock.map((p) => [
  "pen",
  String(p.id),
  p.name,
  p.color,
  p.price,
  p.id,
]);
base.push(
  ["mod", "all", "Mod workshop", "#ff9a52", 150, null],
  ["skin", "inferno", "Inferno", "#ed5436", 100, null],
  ["skin", "icebreaker", "Icebreaker", "#83dce8", 125, null],
  ["skin", "goldrush", "Gold Rush", "#d8a347", 150, null],
  ["skin", "afterhours", "After Hours", "#7355c7", 175, null],
);

export function check(valid, message, status = 400) {
  if (!valid) throw Object.assign(new Error(message), { publicStatus: status });
}
export const parse = (data) =>
  typeof data === "string" ? JSON.parse(data) : data;
export const transaction = (pool, work) => onlineStore(pool).transaction(work);

export async function migrateShop(pool) {
  const sql = readFileSync(
    new URL("../migrations/007_classmates_shop.sql", import.meta.url),
    "utf8",
  );
  for (const statement of sql.replace(/^USE biro_brawl;/, "").split(";")) {
    if (statement.trim()) await pool.query(statement);
  }
  await pool.query(
    "INSERT IGNORE INTO shop_items(sku,kind,item_key,name,color,price,template) VALUES ?",
    [base.map((row) => [row[0] + ":" + row[1], ...row])],
  );
  await catalog(pool);
}

export async function catalog(pool) {
  const [items] = await pool.query(
    "SELECT sku,kind,item_key AS itemKey,name,color,price,template FROM shop_items ORDER BY kind,CAST(item_key AS UNSIGNED),sku",
  );
  for (const item of items)
    if (item.kind === "pen") {
      const id = Number(item.itemKey);
      models[id] = {
        ...stock[item.template],
        id,
        name: item.name,
        color: item.color,
        price: item.price,
      };
    }
  return items;
}

export async function upsertProduct(pool, body) {
  const { sku, kind, price, template, color } = body;
  const name = String(body.name || "").trim();
  check(
    Number.isInteger(price) && price >= 1 && price <= 1000000,
    "Price must be between 1 and 1,000,000 cheese.",
  );
  if (sku) {
    const [result] = await pool.execute(
      "UPDATE shop_items SET price=? WHERE sku=?",
      [price, sku],
    );
    check(result.affectedRows, "Item unavailable", 404);
  } else {
    check(
      ["pen", "skin"].includes(kind) &&
        name.length > 0 &&
        name.length <= 40 &&
        /^#[0-9a-f]{6}$/i.test(color),
      "Choose a name and colour.",
    );
    check(
      kind === "skin" || (Number.isInteger(template) && stock[template]),
      "Choose a stock pen.",
    );
    await transaction(pool, async (tx) => {
      // Lock a permanent row to allocate consecutive pen IDs even with concurrent editors.
      await tx.get("SELECT sku FROM shop_items WHERE sku='mod:all' FOR UPDATE");
      const { n } = await tx.get(
        "SELECT COUNT(*) AS n FROM shop_items WHERE kind=?",
        kind,
      );
      const key =
        kind === "pen" ? String(n) : "finish-" + randomUUID().slice(0, 12);
      await tx.run(
        "INSERT INTO shop_items(sku,kind,item_key,name,color,price,template) VALUES(?,?,?,?,?,?,?)",
        kind + ":" + key,
        kind,
        key,
        name,
        color,
        price,
        kind === "pen" ? template : null,
      );
    });
  }
  return catalog(pool);
}

export function permittedMods(inventory, mods) {
  const allowed = {};
  for (const [id, mod] of Object.entries(mods || {})) {
    if (!inventory.owned.includes(Number(id)) || !mod) continue;
    const filtered = inventory.modPens.includes(Number(id)) ? { ...mod } : {};
    if (mod.wrap === "copper" && !inventory.copper) delete filtered.wrap;
    if (typeof mod.color === "string" && /^#[0-9a-f]{6}$/i.test(mod.color))
      filtered.color = mod.color;
    if (Object.keys(filtered).length) allowed[id] = filtered;
  }
  return allowed;
}

export function safeMods(mods, kit) {
  return Object.fromEntries(
    kit.map((id) => {
      const clean = {};
      for (const [key, value] of Object.entries(mods?.[id] || {})) {
        if (
          ["weight", "cap", "eraser"].includes(key) &&
          [-1, 1].includes(value)
        )
          clean[key] = value;
        if (key === "coin" && Number.isFinite(value) && Math.abs(value) <= 1)
          clean.coin = value;
        if (
          [
            "pair",
            "double",
            "bands",
            "sleeve",
            "tape",
            "crown",
            "wrap",
          ].includes(key) &&
          value === true
        )
          clean[key] = true;
        if (
          key === "color" &&
          typeof value === "string" &&
          /^#[0-9a-f]{6}$/i.test(value)
        )
          clean.color = value;
        if (key === "wrap" && value === "copper") clean.wrap = value;
      }
      return [id, clean];
    }),
  );
}

const unique = (list) => [...new Set(list)];
// Convert legacy workshop buyers once, before a new pen can enter their case.
function inventoryOf(value) {
  const inventory = parse(value) || { owned: [0] };
  inventory.modPens ??= inventory.modUnlocked ? [...inventory.owned] : [];
  delete inventory.modUnlocked;
  return inventory;
}

export async function wallet(tx, id) {
  // Serialize first-time imports with credits and purchases, including accounts without saves.
  check(
    await tx.get("SELECT id FROM users WHERE id=? FOR UPDATE", id),
    "Player unavailable",
    404,
  );
  const row = await tx.get(
    "SELECT balance,inventory,revision FROM player_wallets WHERE user_id=? FOR UPDATE",
    id,
  );
  if (row)
    return {
      ...inventoryOf(row.inventory),
      cash: row.balance,
      walletRevision: row.revision,
    };
  const old =
    parse(
      (await tx.get("SELECT save_data FROM user_saves WHERE user_id=?", id))
        ?.save_data,
    ) || {};
  const cash =
    Number.isSafeInteger(old.cash) && old.cash >= 0 && old.cash <= 1e9
      ? old.cash
      : 0;
  const inventory = {
    owned: unique([
      0,
      ...(Array.isArray(old.owned) ? old.owned : []).filter(
        (i) => Number.isInteger(i) && models[i],
      ),
    ]),
    skins: Array.isArray(old.skins)
      ? old.skins.filter((s) => typeof s === "string")
      : [],
    modPens: [],
    registerDay: old.registerDay ?? -1,
    copper: !!old.copper,
    storyRank: Number(old.rank) || 0,
    starter: !!old.started,
    daily: old.daily || "",
  };
  await tx.run(
    "INSERT INTO player_wallets(user_id,balance,inventory) VALUES(?,?,?)",
    id,
    cash,
    JSON.stringify(inventory),
  );
  return { ...inventory, cash, walletRevision: 1 };
}

export function walletView(w) {
  const { cash, owned, skins, copper, registerDay, modPens, walletRevision } =
    w;
  return {
    cash,
    owned,
    skins,
    copper,
    registerDay,
    modPens,
    walletRevision,
  };
}

export async function record(
  tx,
  id,
  w,
  amount,
  description,
  receipt = randomUUID(),
  operator = null,
) {
  check(w.cash + amount >= 0, "Not enough cheese", 409);
  check(w.cash + amount <= 1e9, "Balance limit reached", 409);
  await tx.run(
    "INSERT INTO wallet_entries(user_id,receipt,amount,description,operator_id) VALUES(?,?,?,?,?)",
    id,
    receipt,
    amount,
    description,
    operator,
  );
  w.cash += amount;
  w.walletRevision++;
  const { cash, walletRevision, ...inventory } = w;
  await tx.run(
    "UPDATE player_wallets SET balance=?, inventory=?, revision=? WHERE user_id=?",
    cash,
    JSON.stringify(inventory),
    walletRevision,
    id,
  );
}

export async function trade(pool, id, body) {
  return transaction(pool, async (tx) => {
    const w = await wallet(tx, id);
    const item = await tx.get(
      "SELECT * FROM shop_items WHERE sku=? FOR UPDATE",
      String(body.sku),
    );
    check(item, "Item unavailable", 404);
    const key = item.kind === "pen" ? Number(item.item_key) : item.item_key;
    const sale = body.sell === true;
    const price = sale ? Math.floor(item.price / 2) : item.price;
    check(price === body.price, "Price changed. Reload the shop.", 409);
    if (sale) {
      check(
        item.kind === "pen" && w.owned.includes(key) && w.owned.length > 1,
        "You need a spare pen to sell.",
      );
      w.owned = w.owned.filter((i) => i !== key);
    } else if (item.kind === "mod") {
      check(
        Number.isInteger(body.pen) && w.owned.includes(body.pen),
        "Choose a pen you own.",
      );
      check(
        !w.modPens.includes(body.pen),
        "Mods already unlocked for this pen",
        409,
      );
      w.modPens.push(body.pen);
    } else {
      const list = item.kind === "pen" ? w.owned : w.skins;
      check(!list.includes(key), "Already owned", 409);
      list.push(key);
    }
    await record(
      tx,
      id,
      w,
      sale ? price : -price,
      item.kind === "mod"
        ? "Unlocked mods for pen " + body.pen
        : (sale ? "Sold " : "Bought ") + item.sku,
    );
    return walletView(w);
  });
}

export async function topUp(pool, id, body, admin) {
  const { amount, receipt } = body;
  check(
    Number.isInteger(amount) && amount > 0 && amount <= 1000000,
    "Enter 1 to 1,000,000 cheese.",
  );
  check(
    typeof receipt === "string" && /^[a-f0-9-]{36}$/i.test(receipt),
    "Missing credit reference.",
  );
  return transaction(pool, async (tx) => {
    const w = await wallet(tx, id);
    const key = "admin-" + receipt;
    const prior = await tx.get(
      "SELECT amount FROM wallet_entries WHERE user_id=? AND receipt=?",
      id,
      key,
    );
    if (!prior) await record(tx, id, w, amount, "Admin top-up", key, admin.id);
    else check(prior.amount === amount, "Credit reference reused", 409);
    return walletView(w);
  });
}

export async function applyAttendance(tx, id, w, grants) {
  for (const { day, reward } of grants) {
    if (day <= w.registerDay) continue;
    w.registerDay = day;
    if (reward.pen != null) w.owned = unique([...w.owned, reward.pen]);
    if (reward.skin) w.skins = unique([...w.skins, reward.skin]);
    if (reward.tape) w.copper = true;
    await record(tx, id, w, reward.coins || 0, "Attendance", "day-" + day);
  }
}

// Solo progress is local. Only predefined rewards can change the account wallet.
export async function syncRewards(tx, id, w, save) {
  if (!w.starter && save.started && Array.isArray(save.owned)) {
    const pen =
      [4, 5, 6].find((i) => save.owned.includes(i) && i === save.pen) ??
      [4, 5, 6].find((i) => save.owned.includes(i));
    if (pen) {
      w.starter = true;
      w.owned = unique([...w.owned, pen]);
      await record(tx, id, w, 0, "Starter", "starter");
    }
  }
  while (
    w.storyRank < save.rank &&
    roster[w.storyRank] &&
    save.encounters?.[w.storyRank]?.wins > 0
  ) {
    const rival = roster[w.storyRank++];
    w.owned = unique([...w.owned, rival.pen]);
    await record(tx, id, w, rival.coins, "Story win", "story-" + w.storyRank);
  }
  if (
    save.daily === new Date().toISOString().slice(0, 10) &&
    w.daily !== save.daily
  ) {
    w.daily = save.daily;
    await record(tx, id, w, 50, "Daily challenge", "daily-" + w.daily);
  }
  // The repeatable practice reward needs a complete, unique winning replay.
  const wins = Array.isArray(save.practiceRewards)
    ? save.practiceRewards.slice(-8)
    : [];
  for (const win of wins) {
    if (
      !win ||
      ![4, 5, 6].includes(win.foe) ||
      !w.owned.includes(win.pen) ||
      !Number.isInteger(win.venue) ||
      !venues[win.venue] ||
      !Array.isArray(win.shots) ||
      !win.shots.length ||
      win.shots.length > 160
    )
      continue;
    const shots = win.shots.map((s) => ({
      index: s?.index,
      angle: s?.angle,
      offset: s?.offset,
      power: s?.power,
    }));
    const key =
      "practice-" +
      createHash("sha256").update(JSON.stringify(shots)).digest("hex");
    if (
      await tx.get(
        "SELECT amount FROM wallet_entries WHERE user_id=? AND receipt=?",
        id,
        key,
      )
    )
      continue;
    const mods = w.modPens.includes(win.pen)
      ? safeMods({ [win.pen]: win.mod }, [win.pen])
      : {};
    let state = start({
      kit: [win.pen],
      foe: win.foe,
      venue: win.venue,
      openingLevel: [4, 6, 5].indexOf(win.foe),
      mods,
      moveLimit: null,
    });
    for (const shot of shots) {
      if (!legal(state, shot)) {
        state = null;
        break;
      }
      state = playTurn(state, shot).state;
      await new Promise((resolve) => setImmediate(resolve));
    }
    if (state?.winner !== 0) continue;
    w.owned = unique([...w.owned, win.foe]);
    await record(tx, id, w, 50, "Practice win", key);
  }
}

// Invites and public queues share the same server-side equipment checks.
export async function matchLoadout(pool, user, input) {
  if (!user) return { ...input, mods: {} };
  const [[row]] = await pool.execute(
    `SELECT p.nickname,p.avatar,w.inventory FROM users u
    LEFT JOIN player_profiles p ON p.user_id=u.id LEFT JOIN player_wallets w ON w.user_id=u.id WHERE u.id=?`,
    [user.id],
  );
  const inventory = inventoryOf(row?.inventory);
  const pen = inventory.owned.includes(input.pen)
    ? input.pen
    : inventory.owned[0];
  const kit = Array.isArray(input.kit)
    ? input.kit.filter(
        (i) => inventory.owned.includes(i) || [0, 1, 2].includes(i),
      )
    : undefined;
  return {
    ...input,
    name: row?.nickname || input.name,
    pen,
    kit,
    avatar: row?.avatar ?? input.avatar,
    mods: permittedMods(inventory, input.mods),
  };
}
export const extraPens = () =>
  models.length > stock.length ? models.slice(stock.length) : undefined;
