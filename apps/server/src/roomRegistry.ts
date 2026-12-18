import type { WorldRoom } from "./rooms/WorldRoom.js";

/**
 * In-process registry of live world rooms keyed by couple id.
 * REST routes use this to push external changes (memories, gifts, pets, etc.)
 * into the realtime room without a separate message broker (single-node mode).
 */
const rooms = new Map<string, WorldRoom>();

export const roomRegistry = {
  register(coupleId: string, room: WorldRoom): void {
    rooms.set(coupleId, room);
  },
  unregister(coupleId: string, room: WorldRoom): void {
    if (rooms.get(coupleId) === room) rooms.delete(coupleId);
  },
  get(coupleId: string): WorldRoom | null {
    return rooms.get(coupleId) ?? null;
  },
  isUserOnline(userId: string): boolean {
    for (const room of rooms.values()) {
      if (room.isUserOnline(userId)) return true;
    }
    return false;
  },
  onlineUserIds(): string[] {
    const ids: string[] = [];
    for (const room of rooms.values()) ids.push(...room.onlineUserIds());
    return ids;
  },
  all(): WorldRoom[] {
    return [...rooms.values()];
  },
};
