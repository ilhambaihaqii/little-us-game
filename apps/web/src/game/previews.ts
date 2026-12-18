import * as THREE from "three";
import type {
  CharacterAnimation,
  CharacterLook,
  EquippedGift,
  GiftCustomization,
  GiftModelType,
  PetAccessory,
  PetSpecies,
} from "@little-us/types";
import { DEFAULT_LOOK, FURNITURE_BY_ID } from "@little-us/shared";
import type { PreviewContent } from "../components/ThreePreview";
import { createCharacterRig } from "./characters/CharacterRig";
import { createPetRig } from "./pets/PetRig";
import { createGiftModel } from "./gifts/GiftModels";
import { createFurnitureModel } from "./furniture/FurnitureModels";
import { heartMesh, rbox, cyl, mat, at } from "./utils";

/** Two chibi characters standing together — used on landing/auth pages. */
export function couplePreviewContent(): PreviewContent {
  const a = createCharacterRig({ ...DEFAULT_LOOK, name: "Bunga", hairStyle: "long", hairColor: "#5A3B2E", topStyle: "cardigan", topColor: "#F8DCE8", bottomStyle: "skirt", bottomColor: "#FFF0D5", accessory: "ribbon", expression: "blush" }, []);
  const b = createCharacterRig({ ...DEFAULT_LOOK, name: "Senja", bodyType: "tall", hairStyle: "short", hairColor: "#3B2B2B", topStyle: "hoodie", topColor: "#C7D9F5", bottomStyle: "pants", bottomColor: "#5C4A58", accessory: "headphones", expression: "smile" }, []);
  const group = new THREE.Group();
  a.root.position.set(-0.78, 0, 0);
  a.root.rotation.y = 0.22;
  b.root.position.set(0.78, 0, 0);
  b.root.rotation.y = -0.22;
  b.root.scale.setScalar(0.93);
  group.add(a.root, b.root);
  // Floating heart between the two.
  const heart = heartMesh(0.42, "#F4A6C0");
  heart.position.set(0, 2.45, 0.1);
  group.add(heart);
  // Soft ground disc.
  const disc = at(cyl(1.75, 1.85, 0.12, "#FFF7FB", { rough: 0.9 }), 0, -0.06, 0);
  group.add(disc);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(1.78, 0.05, 10, 60), mat("#F4B6C8"));
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.01;
  group.add(ring);
  return {
    object: group,
    height: 2.75,
    centerY: 1.38,
    update: (t, dt) => {
      a.update("idle", t, dt);
      const cycle = t % 7.5;
      b.update(cycle > 1.2 && cycle < 3.4 ? "wave" : cycle > 5.2 && cycle < 6.6 ? "dance" : "idle", t, dt);
      heart.position.y = 2.45 + Math.sin(t * 2.2) * 0.08;
      heart.rotation.y = Math.sin(t * 1.3) * 0.25;
    },
  };
}

/** Single character preview (Character Creator). */
export function characterPreviewContent(look: Partial<CharacterLook>, equipped: EquippedGift[] = [], anim: CharacterAnimation = "idle", lookKey = ""): PreviewContent {
  const rig = createCharacterRig(look, equipped);
  let lastKey = lookKey;
  void lastKey;
  return {
    object: rig.root,
    height: 2.35,
    centerY: 1.15,
    update: (t, dt) => rig.update(anim, t, dt),
  };
}

/** Pet preview. */
export function petPreviewContent(pet: { species: PetSpecies; color: string; accessory: PetAccessory }): PreviewContent {
  const rig = createPetRig(pet);
  rig.root.rotation.y = 0.35;
  return {
    object: rig.root,
    height: pet.species === "rabbit" ? 1.3 : 1.2,
    update: (t, dt) => rig.update(t, dt, false, t % 4 < 2),
  };
}

export interface GiftPreviewInput {
  modelType: GiftModelType | string;
  color: string;
  accessory: string;
  ribbonColor: string;
  charm?: string | null;
  engraving?: string | null;
  scale?: number;
}

/** Gift 3D preview using the real generated model. */
export function giftPreviewContent(input: GiftPreviewInput): PreviewContent {
  const custom: Partial<GiftCustomization> = {
    color: input.color,
    accessory: input.accessory,
    ribbonColor: input.ribbonColor,
    charm: input.charm ?? null,
    engraving: input.engraving ?? null,
    scale: input.scale ?? 1,
  };
  const model = createGiftModel(input.modelType as GiftModelType, custom, { placeholderEmoji: "🎁" });
  return {
    object: model,
    update: (t, dt) => {
      void t;
      void dt;
    },
  };
}

/** Furniture preview. */
export function furniturePreviewContent(catalogId: string, color?: string): PreviewContent | null {
  const cat = FURNITURE_BY_ID[catalogId];
  if (!cat) return null;
  const model = createFurnitureModel(cat.modelType, color || cat.defaultColor);
  return { object: model };
}

/** Small extra group helper for pages that compose custom previews. */
export function softStage(radius = 1.3, color = "#FFF7FB"): THREE.Group {
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius * 1.08, 0.14, 48), mat(color, { rough: 0.92 }));
  base.position.y = -0.07;
  base.receiveShadow = true;
  g.add(base);
  return g;
}

export { rbox, cyl, at };
