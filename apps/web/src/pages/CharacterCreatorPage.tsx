import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { LoaderCircle, RotateCcw, Save, Shuffle, Sparkles } from "lucide-react";
import type { CharacterAnimation, CharacterLook, EquippedGift } from "@little-us/types";
import {
  CHARACTER_OPTIONS,
  COUPLE_OUTFITS,
  DEFAULT_LOOK,
  EYE_COLORS,
  HAIR_COLORS,
  PASTEL_COLORS,
  SKIN_TONES,
} from "@little-us/shared";
import { ThreePreview } from "../components/ThreePreview";
import { characterPreviewContent } from "../game/previews";
import { PageHead, ErrorNote } from "../components/ui";
import { api, errorMessage } from "../services/api";
import { applyBootstrapResponse, useAuthStore } from "../stores/authStore";
import { toast } from "../stores/toastStore";

const ANIMS: { value: CharacterAnimation; label: string }[] = [
  { value: "idle", label: "Idle" },
  { value: "walk", label: "Jalan" },
  { value: "run", label: "Lari" },
  { value: "jump", label: "Lompat" },
  { value: "wave", label: "Melambai" },
  { value: "dance", label: "Menari" },
  { value: "sit", label: "Duduk" },
  { value: "hug", label: "Pelukan" },
  { value: "hold_hands", label: "Gandengan" },
  { value: "kiss", label: "Cium" },
  { value: "happy", label: "Senang" },
  { value: "sad", label: "Sedih" },
  { value: "sleep", label: "Tidur" },
  { value: "interact", label: "Interaksi" },
];

function Swatches({ colors, value, onChange }: { colors: string[]; value: string; onChange: (c: string) => void }) {
  return (
    <div className="swatch-row">
      {colors.map((c) => (
        <button
          key={c}
          type="button"
          className={`swatch ${value.toLowerCase() === c.toLowerCase() ? "swatch-active" : ""}`}
          style={{ background: c }}
          onClick={() => onChange(c)}
          aria-label={`Warna ${c}`}
          title={c}
        />
      ))}
    </div>
  );
}

function Choices<T extends string>({ options, value, onChange }: { options: { value: T; label: string }[]; value: T; onChange: (v: T) => void }) {
  return (
    <div className="choice-row">
      {options.map((o) => (
        <button key={o.value} type="button" className={`choice ${value === o.value ? "choice-active" : ""}`} onClick={() => onChange(o.value)}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function CharacterCreatorPage() {
  const bootstrap = useAuthStore((s) => s.bootstrap)!;
  const profile = bootstrap.profile;
  const existing = bootstrap.character;
  const initial: CharacterLook = useMemo(() => {
    const base: CharacterLook = { ...DEFAULT_LOOK, name: profile.displayName };
    if (!existing) return base;
    return {
      name: existing.name || profile.displayName,
      modelKind: existing.modelKind ?? "classic",
      bodyType: existing.bodyType,
      skinColor: existing.skinColor,
      eyeShape: existing.eyeShape,
      eyeColor: existing.eyeColor,
      hairStyle: existing.hairStyle,
      hairColor: existing.hairColor,
      topStyle: existing.topStyle,
      topColor: existing.topColor,
      bottomStyle: existing.bottomStyle,
      bottomColor: existing.bottomColor,
      shoesStyle: existing.shoesStyle,
      shoesColor: existing.shoesColor,
      accessory: existing.accessory,
      expression: existing.expression,
      coupleOutfit: existing.coupleOutfit,
      coupleColor: existing.coupleColor,
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const [look, setLook] = useState<CharacterLook>(initial);
  const [anim, setAnim] = useState<CharacterAnimation>("wave");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const navigate = useNavigate();

  const equipped: EquippedGift[] = useMemo(() => {
    return bootstrap.gifts
      .filter((g) => g.equipment && g.equipment.userId === profile.id)
      .map((g) => {
        const cat = bootstrap.giftCatalog.find((c) => c.id === g.catalogId);
        return {
          giftId: g.id,
          name: g.name,
          modelType: g.modelType ?? cat?.modelType ?? "teddy",
          color: g.customization.color,
          accessory: g.customization.accessory,
          slot: g.equipment!.slot,
        } as EquippedGift;
      });
  }, [bootstrap.gifts, bootstrap.giftCatalog, profile.id]);

  const content = useMemo(() => characterPreviewContent(look, equipped, anim), [look, equipped, anim]);

  const set = <K extends keyof CharacterLook>(key: K, value: CharacterLook[K]) => setLook((l) => ({ ...l, [key]: value }));

  const randomize = () => {
    const pick = <T,>(arr: T[]): T => arr[Math.floor(Math.random() * arr.length)];
    setLook((l) => ({
      ...l,
      bodyType: pick(CHARACTER_OPTIONS.bodyType).value,
      skinColor: pick(SKIN_TONES),
      eyeShape: pick(CHARACTER_OPTIONS.eyeShape).value,
      eyeColor: pick(EYE_COLORS),
      hairStyle: pick(CHARACTER_OPTIONS.hairStyle).value,
      hairColor: pick(HAIR_COLORS),
      topStyle: pick(CHARACTER_OPTIONS.topStyle).value,
      topColor: pick(PASTEL_COLORS),
      bottomStyle: pick(CHARACTER_OPTIONS.bottomStyle).value,
      bottomColor: pick(PASTEL_COLORS),
      shoesStyle: pick(CHARACTER_OPTIONS.shoesStyle).value,
      shoesColor: pick(PASTEL_COLORS),
      accessory: pick(CHARACTER_OPTIONS.accessory).value,
      expression: pick(CHARACTER_OPTIONS.expression).value,
    }));
  };

  const applyCoupleOutfit = (key: string) => {
    const outfit = COUPLE_OUTFITS.find((o) => o.key === key);
    if (!outfit) return;
    setLook((l) => ({ ...l, coupleOutfit: true, coupleColor: outfit.a, topColor: outfit.a, bottomColor: outfit.b }));
  };

  const save = async (goWorld = false) => {
    setError(null);
    const name = look.name.trim() || profile.displayName;
    if (name.length < 1) return setError("Nama karakter wajib diisi.");
    setBusy(true);
    try {
      const res = await api.updateCharacter({ ...look, name });
      applyBootstrapResponse(res);
      toast.success("Penampilan karaktermu tersimpan! ✨");
      if (goWorld) navigate("/world");
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <PageHead
        eyebrow="Character Creator"
        title="Rancang karaktermu"
        desc="Pilih model, coba animasinya, lalu simpan untuk memakai karakter ini di dunia kalian."
        actions={
          <>
            {look.modelKind === "classic" && <button className="btn btn-secondary btn-sm" onClick={randomize}><Shuffle size={15} /> Acak</button>}
            <button className="btn btn-ghost btn-sm" onClick={() => { setLook(initial); setAnim("wave"); }}><RotateCcw size={15} /> Kembalikan</button>
          </>
        }
      />

      <div className="creator-layout">
        <div>
          <div className="creator-stage">
            <ThreePreview content={content} autoRotate={false} hint="Seret untuk memutar karakter" />
          </div>
          <div className="card card-pad mt-2">
            <div className="row-between mb-1">
              <span className="label">Pratinjau animasi</span>
              <span className="tiny muted">Animasi procedural 3D</span>
            </div>
            <div className="choice-row">
              {ANIMS.map((a) => (
                <button key={a.value} type="button" className={`choice ${anim === a.value ? "choice-active" : ""}`} onClick={() => setAnim(a.value)}>
                  {a.label}
                </button>
              ))}
            </div>
            {equipped.length > 0 ? (
              <div className="notice notice-pink mt-2 small">
                💎 Sedang memakai: {equipped.map((e) => e.name).join(", ")} — aksesori hadiah ikut tampil di karaktermu.
              </div>
            ) : null}
            <div className="row mt-2">
              <button className="btn btn-primary grow" onClick={() => save(false)} disabled={busy}>
                {busy ? <LoaderCircle className="spin" size={17} /> : <Save size={17} />} Simpan Penampilan
              </button>
              <button className="btn btn-lav" onClick={() => save(true)} disabled={busy}>
                <Sparkles size={16} /> Simpan &amp; ke Dunia
              </button>
            </div>
            <ErrorNote message={error} />
          </div>
        </div>

        <div>
          <div className="opt-card">
            <div className="opt-title"><span>Nama karakter</span><span>ditampilkan di dunia</span></div>
            <input className="input" value={look.name} maxLength={16} onChange={(e) => set("name", e.target.value)} placeholder="Nama karakter" />
          </div>

          <div className="opt-card">
            <div className="opt-title"><span>Model 3D</span></div>
            <Choices options={CHARACTER_OPTIONS.modelKind} value={look.modelKind} onChange={(v) => set("modelKind", v)} />
            {look.modelKind !== "classic" && <>
              <p className="tiny muted">Wajah dan pakaian model ini tetap. Pilih Klasik untuk mengatur detail penampilan.</p>
              <div className="opt-title mt-2"><span>Tinggi karakter</span></div>
              <Choices options={CHARACTER_OPTIONS.bodyType} value={look.bodyType} onChange={(v) => set("bodyType", v)} />
            </>}
          </div>

          {look.modelKind === "classic" && <>
          <div className="opt-card">
            <div className="opt-title"><span>👗 Couple Outfit</span><span>warna serasi berdua</span></div>
            <p className="tiny muted" style={{ marginTop: -2 }}>Pilih palet pakaian couple — warna atas &amp; bawah langsung menyesuaikan. Pasanganmu bisa memilih palet yang sama.</p>
            <div className="choice-row">
              {COUPLE_OUTFITS.map((o) => (
                <button
                  key={o.key}
                  type="button"
                  className={`choice ${look.coupleOutfit && look.coupleColor.toLowerCase() === o.a.toLowerCase() ? "choice-active" : ""}`}
                  onClick={() => applyCoupleOutfit(o.key)}
                >
                  <span style={{ display: "inline-flex", gap: 4, marginRight: 6, verticalAlign: "-2px" }}>
                    <span style={{ width: 12, height: 12, borderRadius: "50%", background: o.a, display: "inline-block", boxShadow: "0 0 0 1px rgba(0,0,0,0.08)" }} />
                    <span style={{ width: 12, height: 12, borderRadius: "50%", background: o.b, display: "inline-block", boxShadow: "0 0 0 1px rgba(0,0,0,0.08)" }} />
                  </span>
                  {o.label}
                </button>
              ))}
            </div>
            {look.coupleOutfit ? (
              <label className="checkbox-row mt-1">
                <input type="checkbox" checked={look.coupleOutfit} onChange={(e) => set("coupleOutfit", e.target.checked)} /> Tandai sebagai couple outfit
              </label>
            ) : null}
          </div>

          <div className="opt-card">
            <div className="opt-title"><span>🧍 Bentuk tubuh</span></div>
            <Choices options={CHARACTER_OPTIONS.bodyType} value={look.bodyType} onChange={(v) => set("bodyType", v)} />
            <div className="opt-title mt-2"><span>🎨 Warna kulit</span></div>
            <Swatches colors={SKIN_TONES} value={look.skinColor} onChange={(c) => set("skinColor", c)} />
          </div>

          <div className="opt-card">
            <div className="opt-title"><span>👀 Mata</span></div>
            <Choices options={CHARACTER_OPTIONS.eyeShape} value={look.eyeShape} onChange={(v) => set("eyeShape", v)} />
            <div className="opt-title mt-2"><span>Warna mata</span></div>
            <Swatches colors={EYE_COLORS} value={look.eyeColor} onChange={(c) => set("eyeColor", c)} />
            <div className="opt-title mt-2"><span>😊 Ekspresi</span></div>
            <Choices options={CHARACTER_OPTIONS.expression} value={look.expression} onChange={(v) => set("expression", v)} />
          </div>

          <div className="opt-card">
            <div className="opt-title"><span>💇 Gaya rambut</span></div>
            <Choices options={CHARACTER_OPTIONS.hairStyle} value={look.hairStyle} onChange={(v) => set("hairStyle", v)} />
            <div className="opt-title mt-2"><span>Warna rambut</span></div>
            <Swatches colors={HAIR_COLORS} value={look.hairColor} onChange={(c) => set("hairColor", c)} />
          </div>

          <div className="opt-card">
            <div className="opt-title"><span>👕 Atasan</span></div>
            <Choices options={CHARACTER_OPTIONS.topStyle} value={look.topStyle} onChange={(v) => set("topStyle", v)} />
            <div className="opt-title mt-2"><span>Warna atasan</span></div>
            <Swatches colors={PASTEL_COLORS} value={look.topColor} onChange={(c) => set("topColor", c)} />
          </div>

          <div className="opt-card">
            <div className="opt-title"><span>👖 Bawahan</span></div>
            <Choices options={CHARACTER_OPTIONS.bottomStyle} value={look.bottomStyle} onChange={(v) => set("bottomStyle", v)} />
            <div className="opt-title mt-2"><span>Warna bawahan</span></div>
            <Swatches colors={PASTEL_COLORS} value={look.bottomColor} onChange={(c) => set("bottomColor", c)} />
          </div>

          <div className="opt-card">
            <div className="opt-title"><span>👟 Sepatu</span></div>
            <Choices options={CHARACTER_OPTIONS.shoesStyle} value={look.shoesStyle} onChange={(v) => set("shoesStyle", v)} />
            <div className="opt-title mt-2"><span>Warna sepatu</span></div>
            <Swatches colors={PASTEL_COLORS} value={look.shoesColor} onChange={(c) => set("shoesColor", c)} />
          </div>

          <div className="opt-card">
            <div className="opt-title"><span>🎀 Aksesori</span></div>
            <Choices options={CHARACTER_OPTIONS.accessory} value={look.accessory} onChange={(v) => set("accessory", v)} />
          </div>
          </>}
        </div>
      </div>
    </div>
  );
}
