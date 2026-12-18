import { Link } from "react-router-dom";
import { EmptyState } from "../components/ui";

export function NotFoundPage() {
  return (
    <EmptyState emoji="🌙" title="Halaman ini tidak ditemukan">
      <p style={{ margin: "0 0 0.9rem" }}>Mungkin kamu tersesat di taman? Yuk kembali ke dunia kecil kalian.</p>
      <Link to="/dashboard" className="btn btn-primary">Kembali ke Dashboard</Link>
    </EmptyState>
  );
}
