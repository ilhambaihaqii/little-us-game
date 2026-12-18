import { Router } from "express";
import { requireAuth, requireCouple } from "../middleware/auth.js";
import * as store from "../store.js";
import { roomRegistry } from "../roomRegistry.js";
import { asyncHandler, bootstrapFor } from "../utils/http.js";

export const worldRouter = Router();

/** Update shared world settings (theme, weather, colors, garden style). */
worldRouter.patch(
  "/",
  requireAuth,
  asyncHandler(async (req, res) => {
    const { membership, couple } = requireCouple(req);
    const world = store.updateWorld(couple.id, req.body ?? {});
    const room = roomRegistry.get(couple.id);
    if (room) {
      room.refreshWorld(world);
      room.broadcastSystemMessage(`${req.user ? store.getProfileById(req.user.id)?.displayName || "Pasanganmu" : "Pasanganmu"} memperbarui suasana dunia. 🎨`);
    }
    res.json({ world, bootstrap: bootstrapFor(req.user!.id) });
  }),
);

/** Inventory summary (fish, flowers). */
worldRouter.get(
  "/inventory",
  requireAuth,
  asyncHandler(async (req, res) => {
    const { couple } = requireCouple(req);
    res.json({ inventory: store.listInventory(couple.id) });
  }),
);
