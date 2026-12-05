import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { ProtectedRoute } from "./ProtectedRoute";
import { useAuth } from "../context/AuthContext";

vi.mock("../context/AuthContext", () => ({
  useAuth: vi.fn(),
}));

function renderWithRouter(initialRoute = "/protected") {
  return render(
    <MemoryRouter initialEntries={[initialRoute]}>
      <Routes>
        <Route path="/login" element={<div>Login page</div>} />
        <Route path="/" element={<div>Home page</div>} />
        <Route path="/protected" element={<ProtectedRoute><div>Secret content</div></ProtectedRoute>} />
        <Route path="/admin-only" element={<ProtectedRoute role="admin"><div>Admin content</div></ProtectedRoute>} />
      </Routes>
    </MemoryRouter>,
  );
}

describe("ProtectedRoute", () => {
  it("shows a loading state while auth status is being determined", () => {
    vi.mocked(useAuth).mockReturnValue({ user: null, loading: true, login: vi.fn(), logout: vi.fn(), refreshUser: vi.fn() });
    renderWithRouter();
    expect(screen.getByRole("status")).toBeInTheDocument();
  });

  it("redirects to /login when there is no authenticated user", () => {
    vi.mocked(useAuth).mockReturnValue({ user: null, loading: false, login: vi.fn(), logout: vi.fn(), refreshUser: vi.fn() });
    renderWithRouter();
    expect(screen.getByText("Login page")).toBeInTheDocument();
  });

  it("renders protected content for an authenticated user", () => {
    vi.mocked(useAuth).mockReturnValue({
      user: { id: "1", full_name: "Test", email: "t@example.com", phone: null, role: "citizen", is_demo: false, created_at: "" },
      loading: false, login: vi.fn(), logout: vi.fn(), refreshUser: vi.fn(),
    });
    renderWithRouter();
    expect(screen.getByText("Secret content")).toBeInTheDocument();
  });

  it("redirects a citizen away from an admin-only route", () => {
    vi.mocked(useAuth).mockReturnValue({
      user: { id: "1", full_name: "Test", email: "t@example.com", phone: null, role: "citizen", is_demo: false, created_at: "" },
      loading: false, login: vi.fn(), logout: vi.fn(), refreshUser: vi.fn(),
    });
    renderWithRouter("/admin-only");
    expect(screen.getByText("Home page")).toBeInTheDocument();
  });
});
