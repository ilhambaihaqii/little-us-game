import { useMemo, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { Coins, LoaderCircle, Pencil, Plus, Sparkles } from "lucide-react";
import type { Pet, PetAccessory, PetSpecies } from "@little-us/types";
import { PET_ACCESSORIES, PET_ACTIONS, PET_ADOPTION_FEE, PET_SPECIES, formatCoins, petMood } from "@little-us/shared";
import { ThreePreview } from "../components/ThreePreview";
import { petPreviewContent } from "../game/previews";
import { ErrorNote, PageHead, StatBar } from "../components/ui";
import { Modal } from "../components/Modal";
import { api, errorMessage } from "../services/api";
import { applyBootstrapResponse, useAuthStore } from "../stores/authStore";
import { toast } from "../stores/toastStore";

const MAX_PETS = 6;

function PetPreview({ species, color, accessory }: { species: PetSpecies; color: string; accessory: PetAccessory }) {
  const content = useMemo(() => petPreviewContent({ species, color, accessory }), [species, color, accessory]);
  return <ThreePreview content={content} hint={false} autoRotate />;
}

function PetCard({ pet, onAction, onEdit, busyAction }: { pet: Pet; onAction: (action: string) => void; onEdit: () => void; busyAction: string | null }) {
  const bootstrap = useAuthStore((s) => s.bootstrap)!;
  const mood = petMood(pet);
  const species = PET_SPECIES.find((s) => s.value === pet.species);
  const acc = PET_ACCESSORIES.find((a) => a.value === pet.accessory);
  const me = bootstrap.profile.id;
  const partner = bootstrap.members.find((m) => m.userId !== me);
  const followerName =
    pet.followingUserId === me
      ? "Kamu"
      : pet.followingUserId === partner?.userId
        ? partner?.displayName || "Pasanganmu"
        : null;
  const content = useMemo(() => petPreviewContent({ species: pet.species, color: pet.color, accessory: pet.accessory }), [pet.species, pet.color, pet.accessory]);
  return (
    <div className="pet-card">
      <div className="pet-preview-box">
        <ThreePreview content={content} autoRotate hint={false} />
        <div className="row" style={{ position: "absolute", top: 10, left: 10, gap: 6 }}>
          <span className="badge badge-white">{species?.emoji} {species?.label || pet.species}</span>
          {acc && acc.value !== "none" ? <span className="badge badge-white tiny">{acc.emoji} {acc.label}</span> : null}
        </div>
        {pet.followingUserId ? (
          <span className="badge badge-mint" style={{ position: "absolute", top: 10, right: 10 }}>
            🐾 Mengikuti {followerName || "seseorang"}
          </span>
        ) : null}
      </div>
      <div className="card-pad col" style={{ gap: "0.5rem" }}>
        <div className="row-between">
          <div>
            <div className="strong" style={{ fontSize: "1.1rem" }}>{pet.name}</div>
            <div className="tiny muted">Tinggal di {pet.room === "garden" ? "taman" : pet.room === "living" ? "ruang tengah" : pet.room} · {mood.emoji} {mood.label}</div>
          </div>
          <button className="btn btn-ghost btn-icon btn-sm" title="Ubah nama, warna & aksesori" onClick={onEdit}><Pencil size={16} /></button>
        </div>
        <div className="col" style={{ gap: "0.3rem" }}>
          <StatBar label="Kenyang" value={pet.hunger} color="#F7C873" />
          <StatBar label="Senang" value={pet.happiness} color="#F29BB8" />
          <StatBar label="Bersih" value={pet.cleanliness} color="#8FCBE8" />
        </div>
        <div className="pet-actions">
          {PET_ACTIONS.map((a) => (
            <button
              key={a.action}
              className={`btn btn-xs ${a.action === "follow" && pet.followingUserId === me ? "btn-mint" : "btn-secondary"}`}
              title={`${a.description}${a.cost ? ` · ${a.cost} koin` : ""}`}
              disabled={busyAction !== null}
              onClick={() => onAction(a.action)}
            >
              {busyAction === a.action ? <LoaderCircle className="spin" size={12} /> : a.emoji} {a.label}
              {a.cost ? <span className="tiny muted">· {a.cost}🪙</span> : null}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

export function PetCollectionPage() {
  const bootstrap = useAuthStore((s) => s.bootstrap)!;
  const pets = bootstrap.pets;
  const coins = bootstrap.couple?.coins ?? 0;
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [editing, setEditing] = useState<Pet | null>(null);
  const [editName, setEditName] = useState("");
  const [editColor, setEditColor] = useState("#FFF0D5");
  const [editAccessory, setEditAccessory] = useState<PetAccessory>("none");
  const [editBusy, setEditBusy] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);

  const [adoptSpecies, setAdoptSpecies] = useState<PetSpecies>("cat");
  const [adoptName, setAdoptName] = useState("");
  const [adoptColor, setAdoptColor] = useState(PET_SPECIES[0].colors[0]);
  const [adoptAccessory, setAdoptAccessory] = useState<PetAccessory>("none");
  const [adoptBusy, setAdoptBusy] = useState(false);
  const [adoptError, setAdoptError] = useState<string | null>(null);

  const speciesDef = PET_SPECIES.find((s) => s.value === adoptSpecies)!;
  const editSpeciesDef = PET_SPECIES.find((s) => s.value === editing?.species) || PET_SPECIES[0];

  const adoptContent = useMemo(
    () => petPreviewContent({ species: adoptSpecies, color: adoptColor, accessory: adoptAccessory }),
    [adoptSpecies, adoptColor, adoptAccessory],
  );
  const editContent = useMemo(
    () => (editing ? petPreviewContent({ species: editing.species, color: editColor, accessory: editAccessory }) : null),
    [editing, editColor, editAccessory],
  );

  const pickSpecies = (s: PetSpecies) => {
    setAdoptSpecies(s);
    const def = PET_SPECIES.find((x) => x.value === s)!;
    setAdoptColor((prev) => (def.colors.includes(prev) ? prev : def.colors[0]));
  };

  const runAction = async (pet: Pet, action: string) => {
    setBusyAction(action);
    try {
      const res = await api.petAction(pet.id, action);
      applyBootstrapResponse(res);
      const label = PET_ACTIONS.find((a) => a.action === action)?.label || action;
      if (action === "follow") {
        toast.success(res.pet.followingUserId ? `${pet.name} sekarang mengikutimu! 🐾` : `${pet.name} berhenti mengikutimu.`);
      } else if (action === "feed") toast.success(`${pet.name} makan dengan lahap! ${label} 🍖`);
      else toast.success(`${label} untuk ${pet.name} berhasil! 💗`);
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusyAction(null);
    }
  };

  const openEdit = (pet: Pet) => {
    setEditing(pet);
    setEditName(pet.name);
    setEditColor(pet.color);
    setEditAccessory(pet.accessory);
    setEditError(null);
  };

  const saveEdit = async () => {
    if (!editing) return;
    setEditError(null);
    const name = editName.trim();
    if (name.length < 1) return setEditError("Nama hewan tidak boleh kosong.");
    setEditBusy(true);
    try {
      const res = await api.updatePet(editing.id, { name, color: editColor, accessory: editAccessory });
      applyBootstrapResponse(res);
      toast.success(`${name} berhasil diperbarui! ✨`);
      setEditing(null);
    } catch (err) {
      setEditError(errorMessage(err));
    } finally {
      setEditBusy(false);
    }
  };

  const adopt = async (e: FormEvent) => {
    e.preventDefault();
    setAdoptError(null);
    const name = adoptName.trim();
    if (name.length < 1) return setAdoptError("Beri nama untuk hewan barumu dulu ya.");
    if (coins < PET_ADOPTION_FEE) return setAdoptError(`Koin bersama belum cukup. Butuh ${PET_ADOPTION_FEE} koin.`);
    setAdoptBusy(true);
    try {
      const res = await api.adoptPet({ species: adoptSpecies, name, color: adoptColor, accessory: adoptAccessory });
      applyBootstrapResponse(res);
      toast.success(`Selamat datang di keluarga, ${name}! ${speciesDef.emoji}💗`);
      setAdoptName("");
      setAdoptAccessory("none");
    } catch (err) {
      setAdoptError(errorMessage(err));
    } finally {
      setAdoptBusy(false);
    }
  };

  return (
    <div>
      <PageHead
        eyebrow="Pet Collection"
        title="Hewan Peliharaan Kalian"
        desc="Adopsi kucing, anjing, atau kelinci lucu. Rawat mereka dengan memberi makan, bermain, membelai, memandikan, dan mengajak jalan-jalan agar selalu bahagia."
        actions={<Link to="/world?panel=pets" className="btn btn-lav btn-sm"><Sparkles size={15} /> Temui di Dunia 3D</Link>}
      />

      {pets.length === 0 ? (
        <div className="card card-pad center mb-2" style={{ padding: "2rem 1.2rem" }}>
          <div style={{ fontSize: "3rem" }}>🐾</div>
          <h3>Belum ada hewan peliharaan</h3>
          <p className="muted small" style={{ maxWidth: 440, margin: "0 auto" }}>
            Adopsi teman berbulu pertamamu di panel di bawah! Mereka akan berjalan-jalan di dunia 3D dan bisa mengikutimu berkeliling rumah.
          </p>
        </div>
      ) : (
        <div className="pet-grid mb-2">
          {pets.map((pet) => (
            <PetCard key={pet.id} pet={pet} busyAction={busyAction} onAction={(a) => void runAction(pet, a)} onEdit={() => openEdit(pet)} />
          ))}
        </div>
      )}

      <div className="adopt-panel">
        <div>
          <div className="preview pet-preview-box" style={{ height: 320 }}>
            <ThreePreview content={adoptContent} autoRotate hint="Seret untuk memutar calon hewan peliharaanmu" />
          </div>
          <div className="row mt-2" style={{ justifyContent: "center", gap: "0.4rem", flexWrap: "wrap" }}>
            <span className="badge badge-lav">{speciesDef.emoji} {speciesDef.label}</span>
            <span className="badge badge-cream"><Coins size={12} /> Biaya adopsi {PET_ADOPTION_FEE} koin</span>
            <span className="badge badge-mint">Koin kalian: {formatCoins(coins)}</span>
          </div>
        </div>

        <form onSubmit={adopt} className="col">
          <div className="eyebrow">Adopsi teman baru</div>
          <h2 style={{ margin: 0 }}>Pilih Hewan Peliharaan</h2>
          <p className="muted small" style={{ margin: 0 }}>Maksimal {MAX_PETS} hewan per rumah. Biaya adopsi memakai koin bersama.</p>

          <div className="field">
            <span className="label">1. Jenis hewan</span>
            <div className="choice-row">
              {PET_SPECIES.map((s) => (
                <button key={s.value} type="button" className={`choice ${adoptSpecies === s.value ? "choice-active" : ""}`} onClick={() => pickSpecies(s.value)}>
                  {s.emoji} {s.label}
                </button>
              ))}
            </div>
            <div className="tiny muted">{speciesDef.description}</div>
          </div>

          <label className="field">
            <span className="label">2. Nama hewan</span>
            <input className="input" placeholder="Misalnya: Mochi, Biscuit, Snow" value={adoptName} maxLength={14} onChange={(e) => setAdoptName(e.target.value)} required />
          </label>

          <div className="field">
            <span className="label">3. Warna bulu</span>
            <div className="swatch-row">
              {speciesDef.colors.map((c) => (
                <button
                  key={c}
                  type="button"
                  className={`swatch ${adoptColor.toLowerCase() === c.toLowerCase() ? "swatch-active" : ""}`}
                  style={{ background: c }}
                  onClick={() => setAdoptColor(c)}
                  aria-label={`Warna ${c}`}
                  title={c}
                />
              ))}
            </div>
          </div>

          <div className="field">
            <span className="label">4. Aksesori</span>
            <div className="choice-row">
              {PET_ACCESSORIES.map((a) => (
                <button key={a.value} type="button" className={`choice ${adoptAccessory === a.value ? "choice-active" : ""}`} onClick={() => setAdoptAccessory(a.value)}>
                  {a.emoji} {a.label}
                </button>
              ))}
            </div>
          </div>

          <ErrorNote message={adoptError} />
          {pets.length >= MAX_PETS ? (
            <div className="notice small">Rumah kalian sudah penuh dengan {MAX_PETS} hewan peliharaan.</div>
          ) : (
            <button className="btn btn-primary btn-lg" type="submit" disabled={adoptBusy || coins < PET_ADOPTION_FEE}>
              {adoptBusy ? <LoaderCircle className="spin" size={18} /> : <Plus size={18} />} Adopsi {adoptName.trim() || speciesDef.label} ({PET_ADOPTION_FEE} 🪙)
            </button>
          )}
          {coins < PET_ADOPTION_FEE && pets.length < MAX_PETS ? (
            <div className="tiny muted">Koin belum cukup — main Fishing Together atau berkebun dulu untuk menambah koin bersama 🎣🌷</div>
          ) : null}
        </form>
      </div>

      <Modal open={editing !== null} onClose={() => setEditing(null)} title={`Ubah ${editing?.name || "Hewan"}`}>
        {editing ? (
          <div className="col">
            <div className="preview pet-preview-box" style={{ height: 240 }}>
              {editContent ? <ThreePreview content={editContent} autoRotate hint={false} /> : null}
            </div>
            <label className="field">
              <span className="label">Nama</span>
              <input className="input" value={editName} maxLength={14} onChange={(e) => setEditName(e.target.value)} />
            </label>
            <div className="field">
              <span className="label">Warna bulu</span>
              <div className="swatch-row">
                {editSpeciesDef.colors.map((c) => (
                  <button
                    key={c}
                    type="button"
                    className={`swatch ${editColor.toLowerCase() === c.toLowerCase() ? "swatch-active" : ""}`}
                    style={{ background: c }}
                    onClick={() => setEditColor(c)}
                    aria-label={`Warna ${c}`}
                  />
                ))}
              </div>
            </div>
            <div className="field">
              <span className="label">Aksesori</span>
              <div className="choice-row">
                {PET_ACCESSORIES.map((a) => (
                  <button key={a.value} type="button" className={`choice ${editAccessory === a.value ? "choice-active" : ""}`} onClick={() => setEditAccessory(a.value)}>
                    {a.emoji} {a.label}
                  </button>
                ))}
              </div>
            </div>
            <ErrorNote message={editError} />
            <div className="row" style={{ justifyContent: "flex-end" }}>
              <button className="btn btn-ghost" onClick={() => setEditing(null)}>Batal</button>
              <button className="btn btn-primary" onClick={() => void saveEdit()} disabled={editBusy}>
                {editBusy ? <LoaderCircle className="spin" size={16} /> : null} Simpan Perubahan
              </button>
            </div>
          </div>
        ) : null}
      </Modal>
    </div>
  );
}
