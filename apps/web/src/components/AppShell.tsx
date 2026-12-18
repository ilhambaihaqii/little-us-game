import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import {
  CalendarHeart,
  Coins,
  FileHeart,
  Gamepad2,
  Gift,
  Globe,
  Fish,
  Heart,
  House,
  Image,
  Images,
  LayoutDashboard,
  LogOut,
  PawPrint,
  PencilRuler,
  Settings,
  Shirt,
  Sparkles,
  Store,
  Swords,
  Trees,
  LayoutGrid,
  type LucideIcon,
} from "lucide-react";
import { useAuthStore } from "../stores/authStore";
import { useWorldStore } from "../stores/worldStore";
import { formatCoins } from "@little-us/shared";
import { Avatar } from "./ui";

interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
  end?: boolean;
}

const NAV_SECTIONS: { title: string; items: NavItem[] }[] = [
  {
    title: "Utama",
    items: [
      { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
      { to: "/character", label: "Character Creator", icon: Shirt },
      { to: "/world", label: "Dunia 3D", icon: Globe },
    ],
  },
  {
    title: "Rumah & Teman",
    items: [
      { to: "/home", label: "Shared Home", icon: House },
      { to: "/editor", label: "House Editor", icon: PencilRuler },
      { to: "/pets", label: "Pet Collection", icon: PawPrint },
    ],
  },
  {
    title: "Bermain",
    items: [
      { to: "/minigames", label: "Mini Games", icon: Gamepad2 },
      { to: "/minigames?tab=fishing", label: "Fishing Together", icon: Fish },
      { to: "/minigames?tab=match", label: "Memory Match", icon: Swords },
      { to: "/minigames?tab=garden", label: "Garden Together", icon: Trees },
    ],
  },
  {
    title: "Kenangan",
    items: [
      { to: "/memories", label: "Memories", icon: Images, end: true },
      { to: "/memories/gallery", label: "Memory Gallery", icon: Image },
      { to: "/memories/timeline", label: "Memory Timeline", icon: CalendarHeart },
      { to: "/memories/garden", label: "Memory Garden", icon: Trees },
      { to: "/memories/room", label: "Memory Room", icon: LayoutGrid },
    ],
  },
  {
    title: "Hadiah",
    items: [
      { to: "/gifts", label: "Gift Collection", icon: Gift, end: true },
      { to: "/gifts/catalog", label: "Gift Catalog", icon: Store },
      { to: "/gifts/add", label: "Add New Gift", icon: Sparkles },
      { to: "/gifts/customize", label: "Gift Customizer", icon: Heart },
      { to: "/gifts/display", label: "Gift Display Room", icon: House },
    ],
  },
  {
    title: "Lainnya",
    items: [{ to: "/settings", label: "Settings", icon: Settings }],
  },
];

function titleForPath(pathname: string): string {
  if (pathname === "/dashboard") return "Dashboard";
  if (pathname === "/character") return "Character Creator";
  if (pathname === "/home") return "Shared Home";
  if (pathname === "/editor") return "House Editor";
  if (pathname === "/pets") return "Pet Collection";
  if (pathname === "/minigames") return "Mini Games";
  if (pathname === "/memories") return "Memories";
  if (pathname === "/memories/gallery") return "Memory Gallery";
  if (pathname === "/memories/timeline") return "Memory Timeline";
  if (pathname === "/memories/garden") return "Memory Garden";
  if (pathname === "/memories/room") return "Memory Room";
  if (pathname === "/gifts") return "Gift Collection";
  if (pathname === "/gifts/add") return "Add New Gift";
  if (pathname === "/gifts/catalog") return "Gift Catalog";
  if (pathname === "/gifts/customize") return "Gift Customizer";
  if (pathname === "/gifts/display") return "Gift Display Room";
  if (pathname.startsWith("/gifts/")) return "Gift Detail";
  if (pathname === "/settings") return "Settings";
  return "Little Us";
}

const TAB_ITEMS: NavItem[] = [
  { to: "/dashboard", label: "Beranda", icon: LayoutDashboard },
  { to: "/world", label: "Dunia", icon: Sparkles },
  { to: "/home", label: "Rumah", icon: House },
  { to: "/memories", label: "Kenangan", icon: Images },
  { to: "/gifts", label: "Hadiah", icon: Gift },
];

export function AppShell() {
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const logout = useAuthStore((s) => s.logout);
  const online = useWorldStore((s) => s.onlineUserIds);
  const location = useLocation();
  const navigate = useNavigate();

  if (!bootstrap) return null;
  const { profile, couple, members } = bootstrap;
  const partner = members.find((m) => m.userId !== profile.id);
  const partnerOnline = partner ? online.includes(partner.userId) : false;

  return (
    <div className="shell">
      <aside className="sidebar">
        <NavLink to="/dashboard" className="brand">
          <span className="brand-mark">💗</span>
          <span>
            <span className="brand-name">Little Us</span>
            <br />
            <span className="brand-sub">A little world, made for two</span>
          </span>
        </NavLink>
        <nav className="nav">
          {NAV_SECTIONS.map((sec) => (
            <div key={sec.title}>
              <div className="nav-section">{sec.title}</div>
              {sec.items.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) => {
                    if (item.to.includes("?")) {
                      const tab = new URLSearchParams(location.search).get("tab");
                      const wanted = item.to.split("tab=")[1];
                      return `nav-item ${location.pathname === "/minigames" && tab === wanted ? "nav-item-active" : ""}`;
                    }
                    return `nav-item ${isActive ? "nav-item-active" : ""}`;
                  }}
                >
                  <item.icon size={18} />
                  <span>{item.label}</span>
                </NavLink>
              ))}
            </div>
          ))}
        </nav>
        <div className="sidebar-foot">
          <div className="user-chip">
            <Avatar name={profile.displayName} color={profile.avatarColor} />
            <div className="grow" style={{ minWidth: 0 }}>
              <div className="strong" style={{ fontSize: "0.9rem", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                {profile.displayName}
              </div>
              <div className="tiny muted" style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                {couple ? couple.name : "Belum punya dunia"}
              </div>
            </div>
            <button className="btn btn-ghost btn-icon btn-sm" title="Keluar" onClick={() => { logout(); navigate("/"); }}>
              <LogOut size={17} />
            </button>
          </div>
        </div>
      </aside>

      <div className="main">
        <header className="topbar">
          <div className="topbar-title">
            <span>{titleForPath(location.pathname)}</span>
            {couple ? <span className="badge badge-lav" style={{ fontWeight: 800 }}>{couple.name}</span> : null}
          </div>
          <div className="row" style={{ gap: "0.45rem" }}>
            {partner ? (
              <span className="badge badge-white" title={partnerOnline ? "Pasanganmu sedang online di dunia" : "Pasanganmu sedang offline"}>
                <span className={`online-dot ${partnerOnline ? "on" : ""}`} /> {partner.displayName || "Pasangan"}
              </span>
            ) : null}
            {couple ? (
              <span className="coin-pill" title="Koin bersama">
                <Coins size={15} /> {formatCoins(couple.coins)}
              </span>
            ) : null}
          </div>
        </header>
        <main className="content">
          <Outlet />
        </main>
      </div>

      <nav className="tabbar">
        {TAB_ITEMS.map((item) => (
          <NavLink key={item.to} to={item.to} className={({ isActive }) => (isActive ? "active" : "")}>
            <item.icon size={20} />
            <span>{item.label}</span>
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
