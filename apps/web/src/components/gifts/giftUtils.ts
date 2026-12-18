import type { Gift, GiftCatalogItem, GiftCategory, GiftModelType } from "@little-us/types";
import { GIFT_CATALOG, GIFT_CATALOG_SEED } from "@little-us/shared";
import type { PreviewContent } from "../ThreePreview";
import { giftPreviewContent } from "../../game/previews";

export function catalogForGift(gift: Gift, catalog: GiftCatalogItem[]): GiftCatalogItem {
  return (
    catalog.find((c) => c.id === gift.catalogId) ||
    GIFT_CATALOG[gift.catalogId] ||
    GIFT_CATALOG_SEED.find((c) => c.id === gift.catalogId) ||
    GIFT_CATALOG_SEED[0]
  );
}

export function modelTypeForGift(gift: Gift, catalog: GiftCatalogItem[]): GiftModelType {
  const cat = catalogForGift(gift, catalog);
  return (gift.modelType || cat.modelType || "gift_box") as GiftModelType;
}

export function categoryForGift(gift: Gift, catalog: GiftCatalogItem[]): GiftCategory {
  const cat = catalogForGift(gift, catalog);
  return (gift.category || cat.category || "display") as GiftCategory;
}

const MODEL_EMOJI: Record<string, string> = {
  teddy: "🧸",
  bunny_plush: "🐰",
  bouquet: "💐",
  gift_box: "🎁",
  ring: "💍",
  necklace: "📿",
  bracelet: "📿",
  watch: "⌚",
  keychain: "🔑",
  letter: "💌",
  music_box: "🎵",
  hair_clip: "🎀",
  photo_frame: "🖼️",
  mug: "☕",
};

export function emojiForModel(modelType: string): string {
  return MODEL_EMOJI[modelType] || "🎁";
}

export function emojiForGift(gift: Gift, catalog: GiftCatalogItem[]): string {
  return emojiForModel(gift.modelType || catalogForGift(gift, catalog).modelType || "gift_box");
}

/** 3D preview content for a gift, using its saved customization. */
export function giftPreviewFor(gift: Gift, catalog: GiftCatalogItem[]): PreviewContent {
  const modelType = modelTypeForGift(gift, catalog);
  const c = gift.customization;
  return giftPreviewContent({
    modelType,
    color: c?.color || "#F8DCE8",
    accessory: c?.accessory || "Tanpa Aksesori",
    ribbonColor: c?.ribbonColor || "#E98FAE",
    charm: c?.charm ?? null,
    engraving: c?.engraving ?? null,
    scale: c?.scale ?? 1,
  });
}

const RARITY_LABEL: Record<string, string> = { common: "Common", special: "Special", treasure: "Treasure" };

export function rarityLabel(rarity: string | null | undefined): string {
  return RARITY_LABEL[rarity || "common"] || "Common";
}
