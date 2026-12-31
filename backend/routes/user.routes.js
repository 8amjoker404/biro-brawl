import { permittedMods, wallet, walletView,transaction,applyAttendance,syncRewards } from "../services/shop.js";
import { publicIdentity } from "../services/classmates.js";
import express from "express";
import { createHash, randomInt } from "node:crypto";
import { models } from "../shared/data/pens.js";

const DAY = 86400000;
const schedule = [
  { coins: 25 },
  { skin: "lagoon" },
  { coins: 50 },
  { tape: "copper" },
  { skin: "sakura" },
  { coins: 100 },
  { mystery: true },
];
const digest = (value) => createHash("sha256").update(value).digest("hex");
function createUserRouter(pool, clock = Date.now, adminEmail = "8amlight@gmail.com", trophies = () => 0) {
  const userRouter = express.Router();

  async function sessionUser(token) {
      const [rows] = await pool.execute(
        `SELECT u.id, u.email, u.display_name, u.avatar_url, u.google_sub, u.created_at
         FROM sessions s JOIN users u ON u.id=s.user_id
         WHERE s.token_hash=? AND s.expires_at>UTC_TIMESTAMP()`,
        [digest(token)],
      );
      return rows[0];
  }
  userRouter.sessionUser = sessionUser;

  async function authenticate(req, res, next) {
    const token = String(req.headers.authorization || "").match(/^Bearer\s+(.+)$/i)?.[1];
    if (!token) return res.status(401).json({ error: "Sign in required" });
    try {
      const user = await sessionUser(token);
      if (!user) return res.status(401).json({ error: "Sign in required" });
      req.user = user;
      req.token = token;
      return next();
    } catch (error) {
      console.error("User authentication failed", error);
      return res.status(500).json({ error: "User data is temporarily unavailable" });
    }
  }

  async function attendance(userId, claim, expectedDay) {
    const connection = await pool.getConnection();
    try {
      await connection.beginTransaction();
      const [rows] = await connection.execute(
        "SELECT day, slot, reward FROM user_attendance WHERE user_id=? ORDER BY day FOR UPDATE",
        [userId],
      );
      const grants = rows.map((row) => ({
        ...row,
        reward: typeof row.reward === "string" ? JSON.parse(row.reward) : row.reward,
      }));
      const now = clock();
      const day = Math.floor(now / DAY);
      const last = grants.at(-1);
      const due = !last || last.day < day;
      const slot = !due ? last.slot : last?.day === day - 1 ? (last.slot % 7) + 1 : 1;
      const granted = Boolean(claim && due && expectedDay === day);
      if (granted) {
        let reward = schedule[slot - 1];
        if (reward.mystery) {
          const poolIds = models.map((pen) => pen.id).filter((id) => id >= 7);
          const fresh = poolIds.filter((id) => !grants.some((g) => g.reward.pen === id));
          const choices = fresh.length ? fresh : poolIds;
          reward = { pen: choices[randomInt(choices.length)] };
        } else if (
          (reward.skin || reward.tape) &&
          grants.some((g) => g.reward.skin === reward.skin && g.reward.tape === reward.tape)
        ) {
          reward = { coins: 75 };
        }
        await connection.execute(
          "INSERT INTO user_attendance (user_id, day, slot, reward) VALUES (?, ?, ?, ?)",
          [userId, day, slot, JSON.stringify(reward)],
        );
        grants.push({ day, slot, reward });
      }
      const calendar = schedule.map((item, i) => {
        const receipt = grants.find((g) => g.day === day - slot + 1 + i);
        if (receipt) return receipt.reward;
        if (
          (item.skin || item.tape) &&
          grants.some((g) => g.reward.skin === item.skin && g.reward.tape === item.tape)
        )
          return { coins: 75 };
        return item;
      });
      await connection.commit();
      return {
        day,
        slot,
        calendar,
        grants,
        granted,
        claimed: !due || granted,
        refreshIn: (day + 1) * DAY - now,
      };
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  }

  async function readWallet(id,grants) {
    return transaction(pool,async tx=>{
      const w=await wallet(tx,id);
      await applyAttendance(tx,id,w,grants);
      return walletView(w);
    });
  }

  // GET /api/users/me
  userRouter.get("/me", authenticate, async (req, res) => {
    try {
      const [saveRows] = await pool.execute(
        "SELECT save_data FROM user_saves WHERE user_id=?",
        [req.user.id],
      );
      let save = saveRows[0]?.save_data || null;
      if (typeof save === "string") save = JSON.parse(save);
      const register=await attendance(req.user.id,false);
      return res.json({
        profile:await publicIdentity(pool,req.user.id),
        wallet:await readWallet(req.user.id,register.grants),
        user: req.user,
        trophies: await trophies(req.user.id),
        isAdmin: Boolean(adminEmail && req.user.email.toLowerCase() === adminEmail.toLowerCase()),
        save,
        attendance: register,
      });
    } catch (error) {
      console.error("Loading user profile failed", error);
      return res.status(500).json({ error: "User data is temporarily unavailable" });
    }
  });

  async function storeSave(req,res,reset) {
    const incoming=req.body?.save;
    if (!incoming || typeof incoming !== "object" || Array.isArray(incoming))
      return res.status(400).json({error:"Invalid save data"});
    try{
      const balance=await transaction(pool,async tx=>{
        const w=await wallet(tx,req.user.id);
        if(!reset)await syncRewards(tx,req.user.id,w,incoming);
        const verified={...incoming,...walletView(w)};
        delete verified.practiceRewards;
        if(!w.owned.includes(verified.pen))verified.pen=w.owned[0];
        delete verified.modUnlocked;
        verified.mods=permittedMods(w,verified.mods);
        await tx.run(`INSERT INTO user_saves(user_id,save_data) VALUES(?,?)
          ON DUPLICATE KEY UPDATE save_data=VALUES(save_data),updated_at=UTC_TIMESTAMP()`,req.user.id,JSON.stringify(verified));
        return walletView(w);
      });
      return res.json({[reset?"reset":"saved"]:true,wallet:balance,updatedAt:new Date().toISOString()});
    }catch(error){
      console.error("Saving player failed",error.code);
      return res.status(500).json({error:"Could not save user data"});
    }
  }
  userRouter.put("/me/save",authenticate,(req,res)=>storeSave(req,res,false));
  userRouter.post("/me/reset",authenticate,(req,res)=>storeSave(req,res,true));

  // POST /api/users/logout
  userRouter.post("/logout", authenticate, async (req, res) => {
    try {
      await pool.execute(
        "DELETE FROM sessions WHERE token_hash=? AND user_id=?",
        [digest(req.token), req.user.id],
      );
      return res.json({ signedOut: true });
    } catch (error) {
      console.error("Signing out failed", error);
      return res.status(500).json({ error: "Could not sign out" });
    }
  });

  // POST /api/users/attendance
  userRouter.post("/attendance", authenticate, async (req, res) => {
    try {
      const register=await attendance(req.user.id,req.body?.claim===true,req.body?.day);
      return res.json({...register,wallet:await readWallet(req.user.id,register.grants)});
    } catch (error) {
      console.error("Updating attendance failed", error);
      return res.status(500).json({ error: "Attendance is temporarily unavailable" });
    }
  });

  userRouter.authenticate = authenticate;
  return userRouter;
}

export { createUserRouter };
