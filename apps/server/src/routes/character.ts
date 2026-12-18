import { Router } from "express";
import { requireAuth, requireCouple } from "../middleware/auth.js";
import * as store from "../store.js";
import { roomRegistry } from "../roomRegistry.js";
import { asyncHandler, bootstrapFor } from "../utils/http.js";

export const characterRouter = Router();

/** Create or update the authenticated player's character look. */
characterRouter.put(
  "/",
  requireAuth,
  asyncHandler(async (req, res) => {
    const { membership } = requireCouple(req);
    const character = store.updateCharacter(req.user!.id, membership.coupleId, req.body ?? {});
    const room = roomRegistry.get(membership.coupleId);
    if (room) room.updatePlayerLook(req.user!.id, character);
    res.json({ character, bootstrap: bootstrapFor(req.user!.id) });
  }),
);
