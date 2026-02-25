import { useState, useEffect } from "react";
import type { ReactNode } from "react";
import { NavLink, useNavigate, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { api } from "../api";

const NAV_ITEMS = [
    { to: "/mypage", label: "マイページ", badge: false },
    { to: "/community", label: "交流", badge: false },
    { to: "/messages", label: "メッセージ", badge: false },
    { to: "/groups", label: "グループ", badge: false },
    { to: "/friends", label: "フレンド", badge: false },
    { to: "/notifications", label: "通知", badge: true },
] as const;

export default function Layout({ children }: { children: ReactNode }) {
    const { user, logout } = useAuth();
    const navigate = useNavigate();
    const location = useLocation();
    const [unread, setUnread] = useState(0);
    const [menuOpen, setMenuOpen] = useState(false);

    useEffect(() => {
        if (user?.role === "patient") {
            const poll = () => {
                api<{ unread_count: number }>("/api/patient/me/notifications?unread=true")
                    .then((d) => setUnread(d.unread_count))
                    .catch(() => { });
            };
            poll();
            const interval = setInterval(poll, 15000);
            return () => clearInterval(interval);
        }
    }, [user]);

    // Close menu on navigation
    useEffect(() => { setMenuOpen(false); }, [location.pathname]);

    async function handleLogout() {
        await logout();
        navigate("/login");
    }

    const linkClass = ({ isActive }: { isActive: boolean }) =>
        `text-sm font-medium transition ${isActive ? "text-slate-900" : "text-slate-500 hover:text-slate-700"}`;

    const mobileLinkClass = (isActive: boolean) =>
        `flex items-center gap-3 px-4 py-3 text-sm font-medium transition rounded-lg ${isActive ? "bg-slate-100 text-slate-900" : "text-slate-600 hover:bg-slate-50"}`;

    return (
        <div className="min-h-screen bg-white">
            <header className="border-b border-slate-200 bg-white sticky top-0 z-30">
                <div className="max-w-5xl mx-auto px-4 h-14 flex items-center justify-between">
                    <NavLink to="/" className="font-bold text-slate-900 text-lg tracking-tight">
                        シェアカル
                    </NavLink>

                    {/* Desktop nav */}
                    <nav className="hidden md:flex items-center gap-4">
                        {user?.role === "patient" && (
                            <>
                                {NAV_ITEMS.map(item => (
                                    <NavLink key={item.to} to={item.to} className={linkClass}>
                                        {item.badge && unread > 0 ? (
                                            <span className="relative">
                                                {item.label}
                                                <span className="absolute -top-2 -right-3 bg-red-500 text-white text-[10px] rounded-full w-4 h-4 flex items-center justify-center">
                                                    {unread}
                                                </span>
                                            </span>
                                        ) : item.label}
                                    </NavLink>
                                ))}
                            </>
                        )}
                        {user?.role === "doctor" && (
                            <NavLink to="/doctor" className={linkClass}>ダッシュボード</NavLink>
                        )}
                        {user?.role === "company" && (
                            <NavLink to="/company" className={linkClass}>管理画面</NavLink>
                        )}
                        {user?.role === "admin" && (
                            <NavLink to="/admin" className={linkClass}>管理者パネル</NavLink>
                        )}
                        <span className="text-sm text-slate-500">{user?.display_name}</span>
                        <button
                            onClick={handleLogout}
                            className="text-sm text-slate-500 hover:text-slate-700"
                        >
                            ログアウト
                        </button>
                    </nav>

                    {/* Mobile hamburger */}
                    <button
                        onClick={() => setMenuOpen(!menuOpen)}
                        className="md:hidden flex flex-col items-center justify-center w-8 h-8 gap-1.5"
                    >
                        <span className={`w-5 h-0.5 bg-slate-700 transition transform ${menuOpen ? "rotate-45 translate-y-[4px]" : ""}`} />
                        <span className={`w-5 h-0.5 bg-slate-700 transition ${menuOpen ? "opacity-0" : ""}`} />
                        <span className={`w-5 h-0.5 bg-slate-700 transition transform ${menuOpen ? "-rotate-45 -translate-y-[4px]" : ""}`} />
                    </button>
                </div>
            </header>

            {/* Mobile drawer */}
            {menuOpen && (
                <>
                    <div className="fixed inset-0 bg-black/20 z-40 md:hidden" onClick={() => setMenuOpen(false)} />
                    <div className="fixed top-14 right-0 w-64 bg-white shadow-xl z-50 md:hidden border-l border-slate-200 rounded-bl-2xl overflow-hidden">
                        <div className="px-4 py-3 border-b border-slate-100">
                            <p className="text-sm font-medium text-slate-900">{user?.display_name}</p>
                            <p className="text-xs text-slate-400">
                                {user?.role === "patient" ? "患者" : user?.role === "doctor" ? "医師" : "企業"}
                            </p>
                        </div>
                        <nav className="py-2 px-2">
                            {user?.role === "patient" && NAV_ITEMS.map(item => (
                                <NavLink key={item.to} to={item.to} className={() => mobileLinkClass(location.pathname === item.to)}>
                                    <span>{item.label}</span>
                                    {item.badge && unread > 0 && (
                                        <span className="ml-auto bg-red-500 text-white text-[10px] rounded-full w-5 h-5 flex items-center justify-center">
                                            {unread}
                                        </span>
                                    )}
                                </NavLink>
                            ))}
                            {user?.role === "doctor" && (
                                <NavLink to="/doctor" className={() => mobileLinkClass(location.pathname === "/doctor")}>
                                    <span>ダッシュボード</span>
                                </NavLink>
                            )}
                            {user?.role === "company" && (
                                <NavLink to="/company" className={() => mobileLinkClass(location.pathname === "/company")}>
                                    <span>管理画面</span>
                                </NavLink>
                            )}
                            {user?.role === "admin" && (
                                <NavLink to="/admin" className={() => mobileLinkClass(location.pathname === "/admin")}>
                                    <span>管理者パネル</span>
                                </NavLink>
                            )}
                        </nav>
                        <div className="border-t border-slate-100 p-3">
                            <button
                                onClick={handleLogout}
                                className="w-full text-left text-sm text-red-500 hover:text-red-600 px-4 py-2 rounded-lg hover:bg-red-50"
                            >
                                ログアウト
                            </button>
                        </div>
                    </div>
                </>
            )}

            {/* Mobile bottom tab bar */}
            {user?.role === "patient" && (
                <nav className="fixed bottom-0 left-0 right-0 bg-white border-t border-slate-200 z-30 md:hidden safe-area-bottom">
                    <div className="flex justify-around gap-1 py-1.5 overflow-x-auto px-1">
                        {NAV_ITEMS.map(item => {
                            const isActive = location.pathname === item.to;
                            return (
                                <NavLink key={item.to} to={item.to} className="flex flex-col items-center py-2 px-2">
                                    <span className={`text-xs transition ${isActive ? "text-slate-900 font-semibold" : "text-slate-500 font-medium"}`}>{item.label}</span>
                                    {item.badge && unread > 0 && (
                                        <span className="absolute top-1 right-2 bg-red-500 text-white text-[8px] rounded-full w-3.5 h-3.5 flex items-center justify-center">
                                            {unread}
                                        </span>
                                    )}
                                </NavLink>
                            );
                        })}
                    </div>
                </nav>
            )}

            <main className="max-w-5xl mx-auto px-4 pb-20 md:pb-4">
                {children}
            </main>
        </div>
    );
}
