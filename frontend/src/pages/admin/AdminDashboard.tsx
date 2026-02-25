import { useState, useEffect } from "react";
import { api } from "../../api";

const API = import.meta.env.VITE_API_URL ?? "";

interface UserData {
    id: string;
    username: string;
    role: string;
    display_name: string;
    age: number | null;
    diagnosis: string | null;
    is_approved: boolean;
    created_at: string;
}

interface PostData {
    id: string;
    author_display_name: string;
    text: string;
    created_at: string;
    image_url: string | null;
}

type AdminTab = "pending" | "users" | "posts";

export default function AdminDashboard() {
    const [tab, setTab] = useState<AdminTab>("pending");

    // Pending approval
    const [pending, setPending] = useState<UserData[]>([]);
    const [approving, setApproving] = useState<string | null>(null);

    // All users
    const [users, setUsers] = useState<UserData[]>([]);
    const [banning, setBanning] = useState<string | null>(null);

    // Community posts
    const [posts, setPosts] = useState<PostData[]>([]);
    const [deletingPost, setDeletingPost] = useState<string | null>(null);

    const [loading, setLoading] = useState(false);

    useEffect(() => { loadTab(tab); }, [tab]);

    async function loadTab(t: AdminTab) {
        setLoading(true);
        try {
            if (t === "pending") {
                const data = await api<UserData[]>("/api/admin/pending");
                setPending(data);
            } else if (t === "users") {
                const data = await api<UserData[]>("/api/admin/users");
                setUsers(data);
            } else if (t === "posts") {
                // Fetch posts from community feed as admin
                const data = await api<{ posts: PostData[] }>("/api/community/feed?limit=50");
                setPosts(data.posts);
            }
        } catch { }
        setLoading(false);
    }

    async function handleApprove(userId: string) {
        setApproving(userId);
        try {
            await api(`/api/admin/users/${userId}/approve`, { method: "POST" });
            setPending(p => p.filter(u => u.id !== userId));
        } catch { }
        setApproving(null);
    }

    async function handleBan(userId: string) {
        if (!confirm("このユーザーをBANしますか？ログインできなくなります。")) return;
        setBanning(userId);
        try {
            await api(`/api/admin/users/${userId}`, { method: "DELETE" });
            setUsers(u => u.filter(x => x.id !== userId));
        } catch { }
        setBanning(null);
    }

    async function handleDeletePost(postId: string) {
        if (!confirm("この投稿を削除しますか？")) return;
        setDeletingPost(postId);
        try {
            await api(`/api/admin/posts/${postId}`, { method: "DELETE" });
            setPosts(p => p.filter(x => x.id !== postId));
        } catch { }
        setDeletingPost(null);
    }

    const roleLabel = (r: string) => ({ doctor: "医師", company: "企業", patient: "患者" }[r] || r);
    const roleColor = (r: string) => ({ doctor: "bg-blue-50 text-blue-600", company: "bg-purple-50 text-purple-600", patient: "bg-green-50 text-green-600" }[r] || "bg-slate-100 text-slate-500");

    return (
        <div className="max-w-4xl mx-auto py-6 px-4">
            <h1 className="text-2xl font-bold text-slate-900 mb-6">管理者ダッシュボード</h1>

            {/* Tabs */}
            <div className="flex gap-1 mb-6 bg-slate-100 rounded-lg p-1">
                {([
                    { key: "pending" as const, label: "承認待ち" },
                    { key: "users" as const, label: "ユーザー管理" },
                    { key: "posts" as const, label: "投稿管理" },
                ]).map(t => (
                    <button
                        key={t.key}
                        onClick={() => setTab(t.key)}
                        className={`flex-1 py-2.5 rounded-md text-sm font-medium transition ${tab === t.key ? "bg-white text-slate-900 shadow-sm" : "text-slate-500 hover:text-slate-700"}`}
                    >
                        {t.label}
                        {t.key === "pending" && pending.length > 0 && (
                            <span className="ml-1.5 bg-red-500 text-white text-xs px-1.5 py-0.5 rounded-full">{pending.length}</span>
                        )}
                    </button>
                ))}
            </div>

            {loading ? (
                <div className="p-12 text-center text-slate-400">読み込み中...</div>
            ) : (
                <>
                    {/* Pending approval */}
                    {tab === "pending" && (
                        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                            {pending.length === 0 ? (
                                <div className="p-8 text-center text-slate-500">承認待ちのアカウントはありません</div>
                            ) : (
                                <div className="divide-y divide-slate-100">
                                    {pending.map(u => (
                                        <div key={u.id} className="p-4 flex items-center justify-between hover:bg-slate-50">
                                            <div>
                                                <div className="flex items-center gap-2 mb-1">
                                                    <span className="font-semibold text-slate-900">{u.display_name}</span>
                                                    <span className={`text-xs px-2 py-0.5 rounded-full ${roleColor(u.role)}`}>{roleLabel(u.role)}</span>
                                                </div>
                                                <p className="text-sm text-slate-500">@{u.username}</p>
                                            </div>
                                            <button
                                                onClick={() => handleApprove(u.id)}
                                                disabled={approving === u.id}
                                                className="px-4 py-2 bg-slate-900 text-white text-sm font-medium rounded-lg hover:bg-slate-800 disabled:opacity-50"
                                            >
                                                {approving === u.id ? "承認中..." : "承認する"}
                                            </button>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    )}

                    {/* User management */}
                    {tab === "users" && (
                        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                            {users.length === 0 ? (
                                <div className="p-8 text-center text-slate-500">ユーザーがいません</div>
                            ) : (
                                <div className="divide-y divide-slate-100">
                                    {users.map(u => (
                                        <div key={u.id} className="p-4 flex items-center justify-between hover:bg-slate-50">
                                            <div>
                                                <div className="flex items-center gap-2 mb-1">
                                                    <span className="font-semibold text-slate-900">{u.display_name}</span>
                                                    <span className={`text-xs px-2 py-0.5 rounded-full ${roleColor(u.role)}`}>{roleLabel(u.role)}</span>
                                                    {!u.is_approved && <span className="text-xs px-2 py-0.5 rounded-full bg-red-50 text-red-500">BAN済</span>}
                                                </div>
                                                <p className="text-sm text-slate-500">@{u.username} · {new Date(u.created_at).toLocaleDateString("ja-JP")}</p>
                                            </div>
                                            {u.is_approved && (
                                                <button
                                                    onClick={() => handleBan(u.id)}
                                                    disabled={banning === u.id}
                                                    className="px-4 py-2 bg-red-500 text-white text-sm font-medium rounded-lg hover:bg-red-600 disabled:opacity-50"
                                                >
                                                    {banning === u.id ? "処理中..." : "BANする"}
                                                </button>
                                            )}
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    )}

                    {/* Post management */}
                    {tab === "posts" && (
                        <div className="space-y-3">
                            {posts.length === 0 ? (
                                <div className="p-8 text-center text-slate-500">投稿がありません</div>
                            ) : posts.map(p => (
                                <div key={p.id} className="bg-white border border-slate-200 rounded-xl p-4">
                                    <div className="flex items-start justify-between gap-3">
                                        <div className="flex-1 min-w-0">
                                            <div className="flex items-center gap-2 mb-1">
                                                <span className="font-semibold text-sm text-slate-900">{p.author_display_name}</span>
                                                <span className="text-xs text-slate-400">{new Date(p.created_at).toLocaleString("ja-JP")}</span>
                                            </div>
                                            <p className="text-sm text-slate-700 whitespace-pre-wrap line-clamp-3">{p.text}</p>
                                            {p.image_url && (
                                                <img src={`${API}${p.image_url}`} alt="投稿画像" className="mt-2 h-16 w-24 object-cover rounded-lg border border-slate-100" />
                                            )}
                                        </div>
                                        <button
                                            onClick={() => handleDeletePost(p.id)}
                                            disabled={deletingPost === p.id}
                                            className="flex-shrink-0 px-3 py-1.5 bg-red-50 text-red-600 border border-red-200 text-sm font-medium rounded-lg hover:bg-red-100 disabled:opacity-50"
                                        >
                                            {deletingPost === p.id ? "削除中..." : "削除"}
                                        </button>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </>
            )}
        </div>
    );
}
