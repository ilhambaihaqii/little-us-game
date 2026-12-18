import { useEffect, type ReactNode } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Fish, Flower2, Layers, Sparkles } from "lucide-react";
import { useAuthStore } from "../stores/authStore";
import { useWorldStore } from "../stores/worldStore";
import { MinigamePanel, type MinigameTab } from "../components/world/MinigamePanel";
import { PageHead } from "../components/ui";

const TAB_INFO: Record<MinigameTab, { title: string; emoji: string; desc: string; how: string[]; bg: string }> = {
  fishing: {
    title: "Fishing Together",
    emoji: "🎣",
    desc: "Memancing berdua di kolam taman. Tunggu pelampung bergerak, lalu tarik pancing sebelum ikannya kabur!",
    how: ["Tekan “Mulai Memancing” untuk melempar pancing.", "Tunggu beberapa detik sampai ada ikan menggigit.", "Saat tombol “TARIK PANCING SEKARANG!” muncul, segera klik!", "Ikan yang ditangkap masuk koleksi dan memberi koin bersama."],
    bg: "#DCEEFB",
  },
  match: {
    title: "Memory Match",
    emoji: "🃏",
    desc: "Permainan kartu bergiliran untuk berdua. Temukan pasangan kartu yang sama dan kumpulkan poin terbanyak.",
    how: ["Mulai permainan untuk membagikan 16 kartu tertutup.", "Pemain bergiliran membuka dua kartu.", "Cocok = 1 poin dan giliran tetap; tidak cocok = giliran pindah.", "Pemain dengan poin terbanyak menang!"],
    bg: "#F1E9FD",
  },
  garden: {
    title: "Garden Together",
    emoji: "🌷",
    desc: "Berkebun bunga bersama di enam petak taman. Tanam benih, siram, lalu panen bunga untuk koin bersama.",
    how: ["Pilih petak kosong lalu tanam benih (memakai koin bersama).", "Siram tanaman; jika pasangan juga menyiram, pertumbuhannya lebih cepat!", "Tunggu tunas → kuncup → mekar.", "Panen bunga mekar untuk mendapatkan koin dan koleksi bunga."],
    bg: "#DDF0DE",
  },
};

const TABS: { id: MinigameTab; label: string; icon: ReactNode }[] = [
  { id: "fishing", label: "Fishing Together", icon: <Fish size={15} /> },
  { id: "match", label: "Memory Match", icon: <Layers size={15} /> },
  { id: "garden", label: "Garden Together", icon: <Flower2 size={15} /> },
];

export function MiniGamesPage() {
  const [search, setSearch] = useSearchParams();
  const navigate = useNavigate();
  const bootstrap = useAuthStore((s) => s.bootstrap)!;
  const token = useAuthStore((s) => s.token);
  const connect = useWorldStore((s) => s.connect);
  const couple = bootstrap.couple!;
  const rawTab = search.get("tab");
  const tab: MinigameTab = rawTab === "match" || rawTab === "garden" ? rawTab : "fishing";
  const info = TAB_INFO[tab];
  const partner = bootstrap.members.find((m) => m.userId !== bootstrap.profile.id);

  // Connect to the realtime room so the mini-games are live (and the partner shows online).
  useEffect(() => {
    if (couple?.id && token) void connect(couple.id, token);
  }, [couple?.id, token, connect]);

  return (
    <div>
      <PageHead
        eyebrow="Mini Games"
        title="Bermain Berdua di Dunia Kalian"
        desc="Tiga mini game real-time yang tersinkron dengan pasanganmu. Bisa dimainkan dari halaman ini atau langsung di dalam Dunia 3D."
        actions={
          <button className="btn btn-lav" onClick={() => navigate(`/world?panel=minigames&tab=${tab}`)}>
            <Sparkles size={16} /> Buka di Dunia 3D
          </button>
        }
      />

      <div className="two-col">
        <div className="col">
          <div className="card card-pad">
            <div className="tabs mb-2">
              {TABS.map((t) => (
                <button
                  key={t.id}
                  className={`tab ${tab === t.id ? "tab-active" : ""}`}
                  onClick={() => setSearch({ tab: t.id }, { replace: true })}
                >
                  <span className="icon-text">{t.icon} {t.label}</span>
                </button>
              ))}
            </div>
            {/* key forces fresh internal state when switching tabs via the URL */}
            <MinigamePanel key={tab} initialTab={tab} onOpenWorld={() => navigate(`/world?panel=minigames&tab=${tab}`)} />
          </div>
        </div>

        <div className="col">
          <div className="card card-pad" style={{ background: info.bg }}>
            <div className="eyebrow">Panduan bermain</div>
            <h2 style={{ margin: "0.15rem 0 0.4rem" }}>{info.emoji} {info.title}</h2>
            <p className="small" style={{ marginTop: 0 }}>{info.desc}</p>
            <ol className="small muted" style={{ paddingLeft: "1.1rem", margin: "0 0 0.6rem", display: "flex", flexDirection: "column", gap: "0.3rem" }}>
              {info.how.map((h) => <li key={h}>{h}</li>)}
            </ol>
            <div className="notice small">
              Mini game berjalan di server real-time. {partner ? `Ajak ${partner.displayName || "pasanganmu"} membuka halaman ini atau Dunia 3D di perangkatnya agar bisa bermain bersama.` : "Bagikan kode undangan di Dashboard agar pasanganmu bisa bergabung dan bermain bersama."}
            </div>
          </div>
          <div className="card card-pad">
            <h3>🏆 Hadiah &amp; Koin</h3>
            <div className="col small muted" style={{ gap: "0.4rem" }}>
              <div>🎣 <strong>Fishing</strong> — setiap ikan yang berhasil ditangkap memberi koin bersama; ikan langka memberi reward lebih besar.</div>
              <div>🃏 <strong>Memory Match</strong> — tidak memakai koin, hanya seru-seruan berdua dan melatih ingatan.</div>
              <div>🌷 <strong>Garden</strong> — menanam benih memakai koin, panen bunga mekar memberi koin lebih banyak. Bunga masuk koleksi kalian.</div>
              <div>🪙 Koin bersama saat ini: <strong>{(bootstrap.couple?.coins ?? 0).toLocaleString("id-ID")}</strong></div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
