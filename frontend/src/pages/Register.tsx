import { useState } from "react";
import { useAuth } from "../context/AuthContext";
import { Link, useNavigate } from "react-router-dom";

export default function Register() {
    const { register } = useAuth();
    const navigate = useNavigate();
    const [username, setUsername] = useState("");
    const [password, setPassword] = useState("");
    const [role, setRole] = useState("patient");
    const [realName, setRealName] = useState("");
    const [displayName, setDisplayName] = useState("");
    const [error, setError] = useState("");

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError("");
        try {
            await register(username, password, role, realName || undefined, displayName || undefined);
            navigate("/");
        } catch (err: any) {
            setError(err.message);
        }
    };

    return (
        <div className="min-h-screen bg-white flex items-center justify-center">
            <div className="w-full max-w-sm p-8">
                <h1 className="text-2xl font-bold text-slate-900 mb-6 text-center">新規登録</h1>
                {error && <p className="text-red-500 text-sm mb-4 text-center">{error}</p>}
                <form onSubmit={handleSubmit} className="space-y-4">
                    <div>
                        <label className="block text-sm font-medium text-slate-700 mb-1">ユーザー名</label>
                        <input
                            type="text"
                            value={username}
                            onChange={(e) => setUsername(e.target.value)}
                            className="w-full px-3 py-2 border border-slate-200 rounded-xl text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900"
                            required
                        />
                    </div>
                    <div>
                        <label className="block text-sm font-medium text-slate-700 mb-1">ロール</label>
                        <select
                            value={role}
                            onChange={(e) => setRole(e.target.value)}
                            className="w-full px-3 py-2 border border-slate-200 rounded-xl text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900"
                        >
                            <option value="patient">患者</option>
                            <option value="doctor">医師</option>
                            <option value="company">企業</option>
                        </select>
                    </div>
                    {role === "patient" && (
                        <div>
                            <label className="block text-sm font-medium text-slate-700 mb-1">本名（実名）</label>
                            <input
                                type="text"
                                value={realName}
                                onChange={(e) => setRealName(e.target.value)}
                                className="w-full px-3 py-2 border border-slate-200 rounded-xl text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900"
                                placeholder="医療機関・企業向け診断書等に使用されます"
                                required
                            />
                        </div>
                    )}
                    <div>
                        <label className="block text-sm font-medium text-slate-700 mb-1">表示名（ニックネーム）</label>
                        <input
                            type="text"
                            value={displayName}
                            onChange={(e) => setDisplayName(e.target.value)}
                            className="w-full px-3 py-2 border border-slate-200 rounded-xl text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900"
                            placeholder="匿名"
                        />
                    </div>
                    <div>
                        <label className="block text-sm font-medium text-slate-700 mb-1">パスワード</label>
                        <input
                            type="password"
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            className="w-full px-3 py-2 border border-slate-200 rounded-xl text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900"
                            required
                        />
                    </div>
                    <button
                        type="submit"
                        className="w-full py-2 bg-slate-900 text-white rounded-xl font-medium hover:bg-slate-800 transition"
                    >
                        登録
                    </button>
                </form>
                <p className="mt-4 text-center text-sm text-slate-500">
                    アカウントをお持ちの方は <Link to="/login" className="text-slate-900 underline">ログイン</Link>
                </p>
            </div >
        </div >
    );
}
