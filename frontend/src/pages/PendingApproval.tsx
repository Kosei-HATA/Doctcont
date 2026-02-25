import { useAuth } from "../context/AuthContext";
import { LogOut } from "lucide-react";

export default function PendingApproval() {
    const { logout } = useAuth();

    return (
        <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center p-4">
            <div className="bg-white p-8 rounded-2xl shadow-sm border border-slate-100 max-w-sm w-full text-center">
                <div className="w-16 h-16 bg-amber-100 text-amber-600 rounded-full flex items-center justify-center mx-auto mb-6 text-2xl">
                    ⏳
                </div>
                <h1 className="text-xl font-bold text-slate-900 mb-3">承認待ちです</h1>
                <p className="text-sm text-slate-500 mb-8 leading-relaxed">
                    現在、管理者によるアカウントの確認を行っております。<br />
                    承認が完了するまでしばらくお待ちください。
                </p>
                <button
                    onClick={logout}
                    className="flexItems-center justify-center gap-2 w-full py-2.5 px-4 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl transition font-medium text-sm"
                >
                    <LogOut className="w-4 h-4" />
                    ログアウト
                </button>
            </div>
        </div>
    );
}
