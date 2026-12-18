import { MapSchema, Schema, type } from "@colyseus/schema";

export class PlayerState extends Schema {
  @type("string") userId = "";
  @type("string") coupleId = "";
  @type("string") name = "";
  @type("number") x = 0;
  @type("number") y = 0;
  @type("number") z = 0;
  @type("number") rotation = 0;
  @type("string") animation = "idle";
  @type("boolean") online = true;
  @type("string") followingId = "";
  @type("string") interaction = "";
  @type("string") interactionWith = "";
  @type("string") lookJson = "{}";
  @type("string") equipmentJson = "[]";
}

export class FurnitureState extends Schema {
  @type("string") id = "";
  @type("string") catalogId = "";
  @type("string") name = "";
  @type("string") room = "living";
  @type("number") x = 0;
  @type("number") y = 0;
  @type("number") z = 0;
  @type("number") rotation = 0;
  @type("string") color = "#F8DCE8";
  @type("boolean") placed = true;
  @type("string") updatedAt = "";
}

export class PetState extends Schema {
  @type("string") id = "";
  @type("string") species = "cat";
  @type("string") name = "";
  @type("string") color = "#FFF0D5";
  @type("string") accessory = "none";
  @type("number") hunger = 80;
  @type("number") happiness = 80;
  @type("number") cleanliness = 80;
  @type("string") room = "living";
  @type("number") x = 0;
  @type("number") z = 0;
  @type("string") followingUserId = "";
  @type("string") lastInteractionAt = "";
  @type("string") createdBy = "";
  @type("string") createdAt = "";
  @type("string") updatedAt = "";
}

export class MemoryObjectState extends Schema {
  @type("string") id = "";
  @type("string") coupleId = "";
  @type("string") memoryId = "";
  @type("string") objectType = "tree";
  @type("string") zone = "garden";
  @type("number") x = 0;
  @type("number") y = 0;
  @type("number") z = 0;
  @type("number") rotation = 0;
  @type("number") scale = 1;
  @type("string") label = "";
  @type("string") createdAt = "";
}

export class GiftPlacementState extends Schema {
  @type("string") id = "";
  @type("string") giftId = "";
  @type("string") coupleId = "";
  @type("string") room = "memory_room";
  @type("number") x = 0;
  @type("number") y = 0;
  @type("number") z = 0;
  @type("number") rotation = 0;
  @type("string") createdAt = "";
}

export class WorldState extends Schema {
  @type({ map: PlayerState }) players = new MapSchema<PlayerState>();
  @type({ map: FurnitureState }) furniture = new MapSchema<FurnitureState>();
  @type({ map: PetState }) pets = new MapSchema<PetState>();
  @type({ map: MemoryObjectState }) memoryObjects = new MapSchema<MemoryObjectState>();
  @type({ map: GiftPlacementState }) giftPlacements = new MapSchema<GiftPlacementState>();
  /** JSON-encoded MinigameRoomState (fishing, memory match, garden). */
  @type("string") minigameJson = "{}";
  /** JSON-encoded WorldConfig. */
  @type("string") worldJson = "{}";
  @type("number") coins = 0;
  @type("number") tick = 0;
}
