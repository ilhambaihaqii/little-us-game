import type { ReactNode } from "react";
import { BrowserRouter, Link, Navigate, Outlet, Route, Routes, useLocation } from "react-router-dom";
import { HeartHandshake } from "lucide-react";
import { useAuthStore } from "./stores/authStore";
import { AppShell } from "./components/AppShell";
import { EmptyState, LoadingBlock } from "./components/ui";
import { LandingPage } from "./pages/LandingPage";
import { LoginPage } from "./pages/LoginPage";
import { RegisterPage } from "./pages/RegisterPage";
import { DashboardPage } from "./pages/DashboardPage";
import { CharacterCreatorPage } from "./pages/CharacterCreatorPage";
import { WorldPage } from "./pages/WorldPage";
import { HouseEditorPage } from "./pages/HouseEditorPage";
import { SharedHomePage } from "./pages/SharedHomePage";
import { PetCollectionPage } from "./pages/PetCollectionPage";
import { MiniGamesPage } from "./pages/MiniGamesPage";
import { MemoriesPage } from "./pages/MemoriesPage";
import { MemoryGalleryPage } from "./pages/MemoryGalleryPage";
import { MemoryTimelinePage } from "./pages/MemoryTimelinePage";
import { MemoryGardenPage } from "./pages/MemoryGardenPage";
import { MemoryRoomPage } from "./pages/MemoryRoomPage";
import { GiftCollectionPage } from "./pages/GiftCollectionPage";
import { GiftCatalogPage } from "./pages/GiftCatalogPage";
import { AddGiftPage } from "./pages/AddGiftPage";
import { GiftCustomizerPage } from "./pages/GiftCustomizerPage";
import { GiftDetailPage } from "./pages/GiftDetailPage";
import { GiftDisplayRoomPage } from "./pages/GiftDisplayRoomPage";
import { SettingsPage } from "./pages/SettingsPage";
import { NotFoundPage } from "./pages/NotFoundPage";

function RequireAuth({ children }: { children?: ReactNode }) {
  const status = useAuthStore((s) => s.status);
  const location = useLocation();
  if (status === "loading") return <LoadingBlock full label="Menyiapkan duniamu..." />;
  if (status !== "ready") {
    return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
  }
  return <>{children ?? <Outlet />}</>;
}

/** Pages other than Dashboard & Settings need an active couple world. */
function RequireCouple() {
  const couple = useAuthStore((s) => s.bootstrap?.couple);
  if (!couple) {
    return (
      <EmptyState emoji="🏡" title="Buat atau gabung dunia dulu ya">
        <p style={{ margin: "0 0 0.9rem" }}>
          Fitur ini adalah bagian dari dunia kecil kalian berdua. Buat dunia baru atau gabungkan akunmu dengan kode undangan pasangan di Dashboard.
        </p>
        <Link to="/dashboard" className="btn btn-primary">
          <HeartHandshake size={16} /> Ke Dashboard
        </Link>
      </EmptyState>
    );
  }
  return <Outlet />;
}

export function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />

        {/* Fullscreen 3D world (no app shell) */}
        <Route
          path="/world"
          element={
            <RequireAuth>
              <RequireCouple />
            </RequireAuth>
          }
        >
          <Route index element={<WorldPage />} />
        </Route>

        <Route
          element={
            <RequireAuth>
              <AppShell />
            </RequireAuth>
          }
        >
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route element={<RequireCouple />}>
            <Route path="/character" element={<CharacterCreatorPage />} />
            <Route path="/home" element={<SharedHomePage />} />
            <Route path="/editor" element={<HouseEditorPage />} />
            <Route path="/pets" element={<PetCollectionPage />} />
            <Route path="/minigames" element={<MiniGamesPage />} />

            <Route path="/memories" element={<MemoriesPage />} />
            <Route path="/memories/gallery" element={<MemoryGalleryPage />} />
            <Route path="/memories/timeline" element={<MemoryTimelinePage />} />
            <Route path="/memories/garden" element={<MemoryGardenPage />} />
            <Route path="/memories/room" element={<MemoryRoomPage />} />

            <Route path="/gifts" element={<GiftCollectionPage />} />
            <Route path="/gifts/catalog" element={<GiftCatalogPage />} />
            <Route path="/gifts/add" element={<AddGiftPage />} />
            <Route path="/gifts/customize" element={<GiftCustomizerPage />} />
            <Route path="/gifts/customize/:id" element={<GiftCustomizerPage />} />
            <Route path="/gifts/display" element={<GiftDisplayRoomPage />} />
            <Route path="/gifts/:id" element={<GiftDetailPage />} />
          </Route>
          <Route path="/settings" element={<SettingsPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}

export default App;
