import { test } from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { startServer } from "../server.js";

test("root stays available while health distinguishes setup from database failure", async t => {
  const setup = Promise.withResolvers();
  const server = startServer({port: 0, connect: () => setup.promise});
  t.after(() => server.close());
  await once(server, "listening");
  const url = "http://127.0.0.1:" + server.address().port;
  const root = await fetch(url);
  assert.equal(root.status, 200);
  assert.deepEqual(await root.json(), {message: "Biro Brawl backend is running", health: "/api/health"});
  const startup = await fetch(url + "/api/health");
  assert.equal(startup.status, 503);
  assert.equal(startup.headers.get("retry-after"), "3");
  assert.equal((await startup.json()).status, "starting");
  setup.reject(Object.assign(new Error("private details"), {code:"ECONNREFUSED"}));
  const failed = await fetch(url + "/api/health");
  assert.equal(failed.status, 503);
  const body = await failed.json();
  assert.equal(body.code, "STARTUP_FAILED");
  assert.doesNotMatch(JSON.stringify(body), /private details/);
  assert.equal((await fetch(url)).status, 200);
});
