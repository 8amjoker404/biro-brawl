import express from "express";
import { requireAdminSession } from "../middleware/adminAuth.js";
import {
  classmates,
  editIdentity,
  changeFriend,
} from "../services/classmates.js";
import {
  catalog,
  check,
  upsertProduct,
  topUp,
  trade,
  transaction,
  wallet,
  walletView,
} from "../services/shop.js";

export function communityRouter(pool, authenticate, adminEmail) {
  const router = express.Router();
  router.use((req, res, next) => {
    res.set("Cache-Control", "no-store");
    next();
  });
  const handle = (work) => async (req, res, next) => {
    try {
      res.json(await work(req));
    } catch (error) {
      if (error.publicStatus)
        return res.status(error.publicStatus).json({ error: error.message });
      if (error.code === "ER_DUP_ENTRY")
        return res
          .status(409)
          .json({ error: "Already taken. Try a different username." });
      next(error);
    }
  };
  const admin = (work) =>
    handle(async (req) => {
      const operator = await requireAdminSession(req, pool, adminEmail);
      check(operator, "Admin sign-in required", 401);
      return work(req, operator);
    });
  router.get(
    "/catalog",
    handle(() => catalog(pool)),
  );
  router.post(
    "/catalog",
    admin((req) => upsertProduct(pool, req.body || {})),
  );
  router.post(
    "/credits/:id",
    admin((req, operator) =>
      topUp(pool, Number(req.params.id), req.body || {}, operator),
    ),
  );
  router.use(authenticate);
  router.get(
    "/wallet",
    handle((req) =>
      transaction(pool, async (tx) =>
        walletView(await wallet(tx, req.user.id)),
      ),
    ),
  );
  router.post(
    "/trade",
    handle((req) => trade(pool, req.user.id, req.body || {})),
  );
  router.put(
    "/profile",
    handle((req) => editIdentity(pool, req.user.id, req.body || {})),
  );
  router.get(
    "/friends",
    handle((req) => classmates(pool, req.user.id, req.query.q)),
  );
  router.post(
    "/friends/:id",
    handle((req) =>
      changeFriend(pool, req.user.id, Number(req.params.id), req.body?.action),
    ),
  );
  return router;
}
