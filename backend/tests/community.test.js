import { start, playTurn } from "../shared/game/competition.js";
import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID, createHash } from "node:crypto";
import { once } from "node:events";
import mysql from "mysql2/promise";
import express from "express";
import { createPool } from "../db/pool.js";
import { migrateOnline } from "../db/online.js";
import { communityRouter } from "../routes/community.routes.js";
import { createUserRouter } from "../routes/user.routes.js";
import { createAdminRouter } from "../routes/admin.routes.js";
import { migrateShop, matchLoadout } from "../services/shop.js";
import { createPlayRouter } from "../routes/play.routes.js";

test(
  "007 profiles, friends, wallet, catalog and mod entitlement",
  { skip: process.env.BIRO_TEST_MYSQL !== "1" },
  async (t) => {
    const e = process.env;
    const admin = await mysql.createConnection({
      host: e.MYSQL_HOST,
      port: e.MYSQL_PORT,
      user: e.MYSQL_USER,
      password: e.MYSQL_PASSWORD,
    });
    const database = "biro_community_" + process.pid + "_" + Date.now();
    await admin.query("CREATE DATABASE ?? CHARACTER SET utf8mb4", [database]);
    t.after(async () => {
      await admin.query("DROP DATABASE ??", [database]);
      await admin.end();
    });
    const db = await createPool({ ...e, MYSQL_DATABASE: database });
    await migrateOnline(db);
    await migrateShop(db);
    const users = createUserRouter(db);
    const app = express();
    app.use(express.json());
    app.use(
      "/api/community",
      communityRouter(db, users.authenticate, "boss@example.test"),
    );
    app.use("/api/users", users);
    app.use(
      "/api/admin",
      createAdminRouter({ pool: db, adminEmail: "boss@example.test" }),
    );
    const server = app.listen(0, "127.0.0.1");
    await once(server, "listening");
    const game = createPlayRouter(db, Date.now, true);
    t.after(async () => {
      server.close();
      game.close();
      await db.end();
    });
    for (const login of ["ada", "sam", "boss"]) {
      const [row] = await db.execute(
        "INSERT INTO users(display_name,email) VALUES(?,?)",
        [login, login + "@example.test"],
      );
      await db.execute(
        "INSERT INTO sessions(token_hash,user_id,expires_at) VALUES(?,?,DATE_ADD(UTC_TIMESTAMP(), INTERVAL 30 MINUTE))",
        [createHash("sha256").update(login).digest("hex"), row.insertId],
      );
    }
    async function request(
      token,
      path,
      body,
      status = 200,
      method = body ? "POST" : "GET",
    ) {
      const url = path.startsWith("/api") ? path : "/api/community" + path;
      const r = await fetch("http://127.0.0.1:" + server.address().port + url, {
        method,
        headers: {
          "Content-Type": "application/json",
          Authorization: "Bearer " + token,
        },
        body: JSON.stringify(body),
      });
      const text = await r.text();
      assert.equal(r.status, status, url + " " + text.slice(0, 180));
      return JSON.parse(text);
    }
    const profile = { name: "Ada", username: "Ada_01", avatar: 3 };
    await request("ada", "/profile", profile, 200, "PUT");
    await request("sam", "/profile", profile, 409, "PUT");
    await request(
      "sam",
      "/profile",
      { name: "Samuel", username: "sam_02", avatar: 4 },
      200,
      "PUT",
    );
    assert.equal(
      (await request("ada", "/friends?q=sam")).rows[0].username,
      "sam_02",
    );
    await request("ada", "/friends/1", { action: "request" }, 400);
    await request("ada", "/friends/2", { action: "request" });
    await request("ada", "/friends/2", { action: "accept" }, 409);
    const incoming = (await request("sam", "/friends")).rows[0];
    assert.equal(incoming.relation, "received");
    assert.ok(!("email" in incoming));
    await request("sam", "/friends/1", { action: "accept" });
    assert.equal((await request("ada", "/friends")).rows[0].relation, "friend");
    assert.equal(
      (await game.request({ action: "board", friends: true }, { id: 1 })).rows
        .length,
      2,
    );
    await request("sam", "/friends/1", { action: "remove" });
    assert.equal((await request("ada", "/friends")).rows.length, 0);
    const credit = { receipt: randomUUID(), amount: 500 };
    await request("sam", "/credits/1", credit, 401);
    await request("boss", "/credits/1", { ...credit, amount: -100 }, 400);
    await Promise.all([
      request("boss", "/credits/1", credit),
      request("boss", "/credits/1", credit),
    ]);
    const directory = await request("boss", "/api/admin/users?q=@ada");
    assert.equal(Number(directory.users[0].balance), 500);
    assert.equal(directory.users.length, 1);
    const spoof = {
      save: {
        cash: 9000,
        mods: { 0: { weight: 1 } },
        owned: [0, 11],
        modUnlocked: true,
      },
    };
    await request("ada", "/api/users/me/save", spoof, 200, "PUT");
    const me = await request("ada", "/api/users/me");
    assert.equal(me.save.cash, 500);
    assert.equal(me.save.mods[0]?.weight, undefined);
    assert.equal(me.profile.username, "ada_01");
    const input = { pen: 11, mods: { 0: { weight: 1 } } };
    assert.deepEqual((await matchLoadout(db, { id: 1 }, input)).mods, {});
    await request("boss", "/catalog", { sku: "mod:all", price: 120 });
    await request("ada", "/catalog", { sku: "mod:all", price: 1 }, 401);
    await request("ada", "/trade", { sku: "mod:all", pen: 0, price: 150 }, 409);
    await request("sam", "/trade", { sku: "mod:all", pen: 0, price: 120 }, 409);
    assert.equal(
      (await request("ada", "/trade", { sku: "mod:all", pen: 0, price: 120 }))
        .cash,
      380,
    );
    await request("ada", "/trade", { sku: "mod:all", pen: 0, price: 120 }, 409);
    assert.deepEqual(
      (await matchLoadout(db, { id: 1 }, input)).mods,
      input.mods,
    );
    const pen = {
      kind: "pen",
      name: "Lagos Lime",
      color: "#00cc77",
      price: 100,
      template: 3,
    };
    await request("boss", "/catalog", pen);
    await request("boss", "/catalog", { ...pen, kind: "skin", name: "Lime" });
    await migrateShop(db);
    const items = await request("ada", "/catalog");
    const added = items.find((i) => i.name === "Lagos Lime");
    assert.equal(items.find((i) => i.kind === "mod").price, 120);
    const purchase = await request("ada", "/trade", {
      sku: added.sku,
      price: 100,
    });
    assert.ok(purchase.owned.includes(Number(added.itemKey)));
    const second = Number(added.itemKey);
    assert.deepEqual(purchase.modPens, [0]);
    const equipped = await matchLoadout(
      db,
      { id: 1 },
      { pen: second, mods: { ...input.mods, [second]: { weight: 1 } } },
    );
    assert.equal(equipped.pen, second);
    assert.deepEqual(equipped.mods, input.mods);
    const skin = items.find((i) => i.name === "Lime");
    assert.ok(
      (
        await request("ada", "/trade", { sku: skin.sku, price: 100 })
      ).skins.includes(skin.itemKey),
    );
    await request("ada", "/trade", { sku: added.sku, price: 50, sell: true });
    await request("ada", "/api/users/me/save", spoof, 200, "PUT");
    const latest = await request("ada", "/wallet");
    assert.deepEqual(latest.owned, [0]);
    assert.equal(latest.cash, 230);
    assert.deepEqual(latest.modPens, [0]);
    await request(
      "ada",
      "/trade",
      { sku: "mod:all", pen: second, price: 120 },
      400,
    );
    let state = start({ kit: [0], foe: 6, openingLevel: 1, moveLimit: null });
    const shots = [];
    for (let j = 0; j < 20 && state.winner == null; j++) {
      const [a, b] = state.pieces;
      const shot = {
        index: state.turn,
        angle: state.turn ? 0 : Math.atan2(b.y - a.y, b.x - a.x),
        offset: 0,
        power: 1,
      };
      shots.push(shot);
      state = playTurn(state, shot).state;
    }
    assert.equal(state.winner, 0);
    const win = {
      save: { practiceRewards: [{ pen: 0, foe: 6, venue: 0, shots }] },
    };
    for (let i = 0; i < 2; i++)
      assert.equal(
        (await request("ada", "/api/users/me/save", win, 200, "PUT")).wallet
          .cash,
        280,
      );
    assert.equal(
      (
        await request(
          "ada",
          "/api/users/me/save",
          {
            save: {
              practiceRewards: [
                { pen: 0, foe: 6, venue: 0, shots: shots.slice(1) },
              ],
            },
          },
          200,
          "PUT",
        )
      ).wallet.cash,
      280,
    );
    await request("ada", "/trade", { sku: added.sku, price: 100 });
    const upgraded = await request("ada", "/trade", {
      sku: "mod:all", pen: second, price: 120,
    });
    assert.deepEqual(upgraded.modPens, [0, second]);
    assert.equal(upgraded.cash, 60);
    assert.deepEqual((await request("ada", "/wallet")).modPens, [0, second]);
  },
);
