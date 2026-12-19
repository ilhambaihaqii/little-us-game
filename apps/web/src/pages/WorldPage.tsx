import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import {
  Check,
  ChevronLeft,
  Coins,
  Gamepad2,
  Globe,
  Heart,
  Map as MapIcon,
  MessageCircle,
  PawPrint,
  PencilRuler,
  RotateCcw,
  Smile,
  Sparkles,
  User as UserIcon,
  X,
  ZoomIn,
  LoaderCircle,
} from "lucide-react";
import type { CharacterAnimation, CoupleMember, Gift, InteractionType, Memory, Pet, RoomZone } from "@little-us/types";
import { PET_ACTIONS, ZONE_LABEL, formatCoins, petMood } from "@little-us/shared";
import { useAuthStore, applyBootstrapResponse } from "../stores/authStore";
import { useWorldStore } from "../stores/worldStore";
import { toast } from "../stores/toastStore";
import { WorldScene, type CameraPreset, type SceneMode, type SceneSelection } from "../game/world/WorldScene";
import { ActionPanel, ChatPanel, EmotePanel, InteractionRequestModal, InteractionsPanel, Joystick, PetsPanel } from "../components/world/WorldPanels";
import { MinigamePanel, type MinigameTab } from "../components/world/MinigamePanel";
import { SelectionCard } from "../components/world/SelectionCard";
import { EditorPanel } from "../components/world/EditorPanel";
import { api, errorMessage } from "../services/api";

type Panel = "chat" | "emotes" | "actions" | "interactions" | "pets" | "minigames" | null;

const CAM_PRESETS: { value: CameraPreset; label: string; icon: ReactNode }[] = [
  { value: "follow", label: "Ikuti karakter", icon: <UserIcon size={17} /> },
  { value: "near", label: "Dekat", icon: <ZoomIn size={17} /> },
  { value: "top", label: "Dari atas", icon: <MapIcon size={17} /> },
  { value: "world", label: "Lihat seluruh dunia", icon: <Globe size={17} /> },
];

export function WorldPage({ initialMode, initialPanel, initialMinigameTab }: { initialMode?: SceneMode; initialPanel?: Panel; initialMinigameTab?: MinigameTab }) {
  const location = useLocation();
  const params = useMemo(() => new URLSearchParams(location.search), [location.search]);
  const focus = params.get("focus");
  const modeStart: SceneMode = initialMode ?? (params.get("mode") === "editor" ? "editor" : "play");
  const panelParam = params.get("panel");
  const panelStart: Panel = initialPanel !== undefined ? initialPanel : panelParam === "minigames" ? "minigames" : panelParam === "pets" ? "pets" : panelParam === "chat" ? "chat" : null;
  const tabStart: MinigameTab = initialMinigameTab ?? (params.get("tab") === "match" || params.get("tab") === "garden" || params.get("tab") === "fishing" ? (params.get("tab") as MinigameTab) : "fishing");
  const bootstrap = useAuthStore((s) => s.bootstrap)!;
  const token = useAuthStore((s) => s.token);
  const profile = bootstrap.profile;
  const couple = bootstrap.couple!;
  const members: CoupleMember[] = bootstrap.members;
  const partner = members.find((m) => m.userId !== profile.id);

  const status = useWorldStore((s) => s.status);
  const error = useWorldStore((s) => s.error);
  const snapshot = useWorldStore((s) => s.snapshot);
  const chat = useWorldStore((s) => s.chat);
  const lastEmote = useWorldStore((s) => s.lastEmote);
  const lastBought = useWorldStore((s) => s.lastBought);
  const connect = useWorldStore((s) => s.connect);
  const send = useWorldStore((s) => s.send);

  const stageRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<WorldScene | null>(null);
  const navigate = useNavigate();

  const [mode, setMode] = useState<SceneMode>(modeStart);
  const [panel, setPanel] = useState<Panel>(panelStart);
  const [sel, setSel] = useState<SceneSelection | null>(null);
  const [zone, setZone] = useState<RoomZone>("living");
  const [cam, setCam] = useState<CameraPreset>(focus ? "world" : "follow");
  const [unread, setUnread] = useState(0);
  const [isTouch, setIsTouch] = useState(false);
  const prevChatRef = useRef(0);
  const wasBoughtRef = useRef(0);

  // ── Connect to realtime room ───────────────────────────────────────────────
  useEffect(() => {
    if (couple?.id && token) void connect(couple.id, token);
  }, [couple?.id, token, connect]);

  // ── Touch detection ────────────────────────────────────────────────────────
  useEffect(() => {
    const check = () => setIsTouch(window.matchMedia("(pointer: coarse)").matches || window.innerWidth < 900);
    check();
    window.addEventListener("resize", check);
    return () => window.removeEventListener("resize", check);
  }, []);

  // ── Create the 3D scene once ───────────────────────────────────────────────
  useEffect(() => {
    const container = stageRef.current;
    if (!container) return;
    let scene: WorldScene;
    try {
      scene = new WorldScene({
        container,
        localUserId: profile.id,
        onSelect: (s) => setSel(s),
        onZoneChange: (z) => setZone(z),
      });
    } catch (err) {
      toast.error("Perangkatmu belum mendukung WebGL2 untuk dunia 3D. Coba browser Chrome terbaru.");
      console.error(err);
      return;
    }
    sceneRef.current = scene;
    if (focus) {
      scene.setCameraPreset("world");
      const hint =
        focus === "garden"
          ? "Kamera diarahkan ke seluruh dunia — lihat Memory Garden & kolam di bagian belakang rumah 🌳"
          : focus === "memory_room"
            ? "Kamera diarahkan ke seluruh dunia — Memory Room & Gift Display Room ada di sisi kanan rumah 🖼️"
            : "Kamera diarahkan untuk melihat seluruh dunia 3D kalian ✨";
      toast.info(hint);
    }
    return () => {
      sceneRef.current = null;
      scene.destroy();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ── Push context into the scene ────────────────────────────────────────────
  const giftsMap = useMemo(() => {
    const map: Record<string, Gift> = {};
    for (const g of bootstrap.gifts) map[g.id] = g;
    return map;
  }, [bootstrap.gifts]);
  const memoriesMap = useMemo(() => {
    const map: Record<string, Memory> = {};
    for (const m of bootstrap.memories) map[m.id] = m;
    return map;
  }, [bootstrap.memories]);

  useEffect(() => {
    sceneRef.current?.updateContext({
      snapshot,
      localUserId: profile.id,
      gifts: giftsMap,
      memories: memoriesMap,
      lastEmote,
    });
  }, [snapshot, profile.id, giftsMap, memoriesMap, lastEmote]);

  useEffect(() => {
    sceneRef.current?.setMode(mode);
  }, [mode]);

  useEffect(() => {
    sceneRef.current?.setSelected(sel);
  }, [sel]);

  // Clear a selection whose entity disappeared from the snapshot.
  useEffect(() => {
    if (!sel) return;
    if (sel.kind === "partner" && !snapshot.players[sel.id]) setSel(null);
    else if (sel.kind === "pet" && !snapshot.pets[sel.id]) setSel(null);
    else if (sel.kind === "furniture" && !snapshot.furniture[sel.id]?.placed) setSel(null);
    else if (sel.kind === "gift" && !snapshot.giftPlacements[sel.id]) setSel(null);
    else if (sel.kind === "memoryObject" && !snapshot.memoryObjects[sel.id]) setSel(null);
  }, [snapshot, sel]);

  // Unread chat counter.
  useEffect(() => {
    const total = chat.length;
    const prev = prevChatRef.current;
    prevChatRef.current = total;
    if (panel === "chat") {
      setUnread(0);
      return;
    }
    if (total > prev) setUnread((u) => u + (total - prev));
  }, [chat.length, panel]);

  // Highlight newly bought furniture in the editor.
  useEffect(() => {
    if (!lastBought || lastBought.at === wasBoughtRef.current) return;
    wasBoughtRef.current = lastBought.at;
    if (mode === "editor") setSel({ kind: "furniture", id: lastBought.id });
  }, [lastBought, mode]);

  // ── Handlers ───────────────────────────────────────────────────────────────
  const togglePanel = (p: Exclude<Panel, null>) => {
    if (mode === "editor") return;
    setPanel((cur) => (cur === p ? null : p));
  };

  const setPreset = (p: CameraPreset) => {
    sceneRef.current?.setCameraPreset(p);
    setCam(p);
  };

  const resetCamera = () => {
    sceneRef.current?.resetCamera();
  };

  const toggleEditor = () => {
    if (mode === "editor") {
      setMode("play");
      setSel(null);
      setPanel(null);
    } else {
      setMode("editor");
      setPanel(null);
      setSel(null);
      toast.info("Mode edit aktif: seret furnitur untuk memindahkan posisinya 🛠️");
    }
  };

  const requestInteraction = (type: InteractionType) => {
    if (!partner) return;
    const ok = send("interaction:request", { type, targetUserId: partner.userId });
    if (!ok) {
      toast.error("Belum terhubung ke dunia.");
      return;
    }
    if (type !== "wave") setPanel(null);
  };

  const cancelInteraction = () => {
    send("interaction:cancel", {});
  };

  const sendChat = (text: string) => {
    if (!send("chat", { text })) toast.error("Belum terhubung ke dunia. Pesan belum terkirim.");
  };

  const pickEmote = (emoji: string) => {
    if (!send("emote", { emoji })) toast.error("Belum terhubung ke dunia.");
    else setPanel(null);
  };

  const petAction = useCallback(
    async (petId: string, action: string) => {
      if (useWorldStore.getState().status === "connected") {
        const ok = send("pet:action", { petId, action });
        if (ok) return;
      }
      try {
        const res = await api.petAction(petId, action);
        applyBootstrapResponse(res);
      } catch (err) {
        toast.error(errorMessage(err));
      }
    },
    [send],
  );

  const selectPet = (petId: string) => {
    setPanel(null);
    setSel({ kind: "pet", id: petId });
  };

  const moveToEditor = (s: SceneSelection) => {
    setSel(s);
    setMode("editor");
    setPanel(null);
  };

  // ── Derived data ───────────────────────────────────────────────────────────
  const coins = snapshot.coins || couple.coins;
  const worldName = snapshot.world?.name || couple.name;
  const partnerSnap = partner ? snapshot.players[partner.userId] : undefined;
  const partnerOnline = Boolean(partnerSnap?.online);
  const localSnap = snapshot.players[profile.id];
  const activeInteraction = localSnap?.interaction || "";
  const pets: Pet[] = Object.values(snapshot.pets).sort((a, b) => a.createdAt.localeCompare(b.createdAt));

  return (
    <div className="world-root">
      <div className="world-stage" ref={stageRef} />
      <div className="world-hud">
        {/* Top bar */}
        <div className="hud-top">
          <div className="hud-group">
            <button className="hud-btn" title="Kembali ke Dashboard" onClick={() => navigate("/dashboard")}>
              <ChevronLeft size={20} />
            </button>
            <span className="hud-pill hud-zone">{ZONE_LABEL[zone]}</span>
            <span className="hud-pill hud-coins" title="Koin bersama"><Coins size={14} /> {formatCoins(coins)}</span>
            <span className="hud-pill hud-worldname" style={{ maxWidth: 190, overflow: "hidden", textOverflow: "ellipsis" }} title={worldName}>{worldName}</span>
            {partner ? (
              <span className="hud-pill hud-partner" title={partnerOnline ? "Pasanganmu online" : "Pasanganmu offline"}>
                <span className={`online-dot ${partnerOnline ? "on" : ""}`} />
                {partnerNameOf(members, partner.userId)} · {partnerOnline ? "online" : "offline"}
              </span>
            ) : (
              <span className="hud-pill hud-partner">💌 Menunggu pasangan bergabung</span>
            )}
          </div>
          <div className="hud-group" style={{ justifyContent: "flex-end" }}>
            <div className="cam-group">
              {CAM_PRESETS.map((c) => (
                <button key={c.value} className={`cam-btn ${cam === c.value ? "active" : ""}`} title={c.label} onClick={() => setPreset(c.value)}>
                  {c.icon}
                </button>
              ))}
              <button className="cam-btn" title="Reset kamera" onClick={resetCamera}><RotateCcw size={15} /></button>
            </div>
            <button className={`hud-btn ${panel === "chat" ? "active" : ""}`} title="Chat dengan pasangan" onClick={() => togglePanel("chat")} disabled={mode === "editor"}>
              <MessageCircle size={19} />
              {unread > 0 && panel !== "chat" ? <span className="hud-badge">{Math.min(unread, 99)}</span> : null}
            </button>
          </div>
        </div>

        {/* Connection state */}
        {status !== "connected" ? (
          <div className="conn-banner">
            {status === "error" ? (
              <>
                <span>{error || "Koneksi ke dunia terputus."}</span>
                <button className="btn btn-soft btn-xs" onClick={() => void connect(couple.id, token || "")}>Coba lagi</button>
              </>
            ) : (
              <>
                <LoaderCircle size={15} className="spin" />
                <span>{status === "reconnecting" ? "Menyambung ulang ke dunia kalian..." : status === "connecting" ? "Menyambungkan ke dunia kalian..." : "Menyiapkan dunia..."}</span>
              </>
            )}
          </div>
        ) : null}

        {/* Panels */}
        {mode === "play" && panel === "chat" ? (
          <ChatPanel chat={chat} myId={profile.id} members={members} onSend={sendChat} onClose={() => setPanel(null)} />
        ) : null}
        {mode === "play" && panel === "emotes" ? <EmotePanel onPick={pickEmote} onClose={() => setPanel(null)} /> : null}
        {mode === "play" && panel === "actions" ? (
          <ActionPanel onAction={(anim: CharacterAnimation, ms: number) => sceneRef.current?.triggerAction(anim, ms)} onClose={() => setPanel(null)} />
        ) : null}
        {mode === "play" && panel === "interactions" ? (
          <InteractionsPanel
            partnerName={partner ? partnerNameOf(members, partner.userId) : "Pasanganmu"}
            partnerOnline={partnerOnline}
            activeInteraction={activeInteraction}
            onRequest={requestInteraction}
            onCancel={cancelInteraction}
            onClose={() => setPanel(null)}
          />
        ) : null}
        {mode === "play" && panel === "pets" ? (
          <PetsPanel pets={pets} myId={profile.id} onAction={(id, a) => void petAction(id, a)} onSelect={selectPet} onClose={() => setPanel(null)} />
        ) : null}
        {mode === "play" && panel === "minigames" ? (
          <div className="side-panel side-right" style={{ width: "min(420px, calc(100vw - 1.4rem))" }}>
            <div className="side-head">
              <span>🎮 Mini Games Berdua</span>
              <button className="btn btn-ghost btn-icon btn-xs" onClick={() => setPanel(null)} aria-label="Tutup"><X size={16} /></button>
            </div>
            <div className="side-body">
              <MinigamePanel initialTab={tabStart} onClose={() => setPanel(null)} onOpenWorld={() => setPanel(null)} />
            </div>
          </div>
        ) : null}
        {mode === "editor" ? (
          <EditorPanel snapshot={snapshot} selected={sel} onSelect={setSel} onClose={toggleEditor} />
        ) : null}

        {/* Selection card */}
        {mode === "play" && sel && !panel ? (
          <SelectionCard
            sel={sel}
            snapshot={snapshot}
            profileId={profile.id}
            members={members}
            gifts={bootstrap.gifts}
            memories={bootstrap.memories}
            onClose={() => setSel(null)}
            onOpenPanel={(p) => setPanel(p)}
            onRequestInteraction={requestInteraction}
            onCancelInteraction={cancelInteraction}
            onMoveToEditor={moveToEditor}
          />
        ) : null}

        {/* Bottom dock */}
        <div className="hud-bottom">
          <div className="hud-group" style={{ alignItems: "flex-end" }}>
            {mode === "play" && isTouch ? (
              <div className="hud-pill hud-touch-hint" style={{ pointerEvents: "none" }}>🕹️ Geser joystick untuk bergerak · seret layar untuk memutar kamera</div>
            ) : mode === "play" ? (
              <div className="hud-dock" style={{ pointerEvents: "none" }}>
                <span className="tiny muted strong" style={{ padding: "0 0.5rem" }}>WASD / panah jalan · Shift lari · Spasi lompat · Q lambai · H senang · klik objek / pasangan untuk berinteraksi</span>
              </div>
            ) : (
              <div className="hud-pill">🛠️ Mode Edit Rumah · perubahan tersinkron otomatis</div>
            )}
          </div>
          <div className="hud-dock">
            {mode === "play" ? (
              <>
                <DockBtn active={panel === "actions"} onClick={() => togglePanel("actions")} icon={<Sparkles size={18} />} label="Aksi" title="Gerakan & ekspresi karakter" />
                <DockBtn active={panel === "emotes"} onClick={() => togglePanel("emotes")} icon={<Smile size={18} />} label="Emote" title="Kirim emote" />
                <DockBtn active={panel === "interactions"} onClick={() => togglePanel("interactions")} icon={<Heart size={18} />} label="Interaksi" title="Interaksi dengan pasangan" />
                <DockBtn active={panel === "pets"} onClick={() => togglePanel("pets")} icon={<PawPrint size={18} />} label="Hewan" title="Hewan peliharaan" badge={pets.length || undefined} />
                <DockBtn active={panel === "minigames"} onClick={() => togglePanel("minigames")} icon={<Gamepad2 size={18} />} label="Mini Games" title="Mini games berdua" />
              </>
            ) : null}
            <DockBtn active={mode === "editor"} onClick={toggleEditor} icon={mode === "editor" ? <Check size={18} /> : <PencilRuler size={18} />} label={mode === "editor" ? "Selesai" : "Edit Rumah"} title="Edit rumah" />
          </div>
        </div>

        {/* Joystick (touch devices) */}
        {mode === "play" && isTouch ? <Joystick onChange={(x, y) => sceneRef.current?.setJoystick(x, y)} /> : null}
      </div>

      <InteractionRequestModal />
    </div>
  );
}

function DockBtn({ active, onClick, icon, label, title, badge }: { active?: boolean; onClick: () => void; icon: ReactNode; label: string; title: string; badge?: number }) {
  return (
    <button className={`hud-pill clickable ${active ? "active" : ""}`} onClick={onClick} title={title} style={{ padding: "0.42rem 0.7rem" }}>
      {icon}
      <span className="dock-label">{label}</span>
      {badge ? <span className="badge badge-mint tiny" style={{ padding: "0 0.35rem" }}>{badge}</span> : null}
    </button>
  );
}

function partnerNameOf(members: CoupleMember[], partnerId: string): string {
  return members.find((m) => m.userId === partnerId)?.displayName || "Pasanganmu";
}
