import { useState, useEffect } from "react";
import { api } from "../../api";

interface FriendData {
    id: string;
    patient_id: string;
    friend_id: string;
    friend_display_name: string;
    friend_username: string;
    created_at: string;
}

export default function Friends() {
    const [friends, setFriends] = useState<FriendData[]>([]);
    const [loading, setLoading] = useState(true);
    const [newFriendUsername, setNewFriendUsername] = useState("");
    const [adding, setAdding] = useState(false);
    const [errorMsg, setErrorMsg] = useState("");
    const [successMsg, setSuccessMsg] = useState("");

    useEffect(() => {
        loadFriends();
    }, []);

    async function loadFriends() {
        setLoading(true);
        try {
            const data = await api<FriendData[]>("/api/patient/me/friends");
            setFriends(data);
        } catch (e) {
            console.error("Failed to load friends", e);
        } finally {
            setLoading(false);
        }
    }

    async function handleAddFriend() {
        if (!newFriendUsername.trim()) return;
        setAdding(true);
        setErrorMsg("");
        setSuccessMsg("");

        try {
            await api("/api/patient/me/friends", {
                method: "POST",
                body: JSON.stringify({ username: newFriendUsername.trim() }),
            });
            setSuccessMsg("フレンドを追加しました");
            setNewFriendUsername("");
            loadFriends();
        } catch (e: any) {
            setErrorMsg(e.message || "フレンドの追加に失敗しました。ユーザー名が正しいか確認してください。");
        } finally {
            setAdding(false);
        }
    }

    async function handleRemoveFriend(friendId: string) {
        if (!confirm("本当にこのフレンドを削除しますか？")) return;

        try {
            await api(`/api/patient/me/friends/${friendId}`, {
                method: "DELETE",
            });
            loadFriends();
        } catch (e) {
            console.error("Failed to remove friend", e);
            alert("削除に失敗しました");
        }
    }

    return (
        <div className="max-w-2xl mx-auto py-6 px-4">
            <h1 className="text-2xl font-bold text-slate-900 mb-6">フレンド管理</h1>

            {/* Add Friend Form */}
            <div className="bg-white border border-slate-200 rounded-xl p-5 mb-8 shadow-sm">
                <h2 className="text-lg font-bold text-slate-800 mb-3">新しいフレンドを追加</h2>
                <p className="text-sm text-slate-500 mb-4">
                    追加したい相手の「ユーザー名 (username)」を入力してください。<br />
                    追加すると、プライベートメッセージの送信先に指定できるようになります。
                </p>

                {errorMsg && <div className="text-sm text-red-600 mb-3 bg-red-50 p-3 rounded-lg">{errorMsg}</div>}
                {successMsg && <div className="text-sm text-green-600 mb-3 bg-green-50 p-3 rounded-lg">{successMsg}</div>}

                <div className="flex flex-col sm:flex-row gap-3">
                    <input
                        type="text"
                        value={newFriendUsername}
                        onChange={(e) => setNewFriendUsername(e.target.value)}
                        placeholder="ユーザー名を入力 (例: taro01)"
                        className="flex-1 border border-slate-200 rounded-lg px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900"
                    />
                    <button
                        onClick={handleAddFriend}
                        disabled={adding || !newFriendUsername.trim()}
                        className="bg-slate-900 text-white px-6 py-2.5 rounded-lg text-sm font-medium hover:bg-slate-800 disabled:opacity-50 whitespace-nowrap"
                    >
                        {adding ? "追加中..." : "追加する"}
                    </button>
                </div>
            </div>

            {/* Friend List */}
            <div>
                <h2 className="text-lg font-bold text-slate-800 mb-4">現在のフレンド</h2>

                {loading ? (
                    <div className="text-center py-8 text-slate-400 text-sm animate-pulse">読み込み中...</div>
                ) : friends.length > 0 ? (
                    <div className="space-y-3">
                        {friends.map(friend => (
                            <div key={friend.id} className="bg-white border border-slate-200 rounded-xl p-4 flex items-center justify-between shadow-sm">
                                <div>
                                    <div className="font-bold text-slate-900">{friend.friend_display_name}</div>
                                    <div className="text-sm text-slate-500">@{friend.friend_username}</div>
                                </div>
                                <button
                                    onClick={() => handleRemoveFriend(friend.id)}
                                    className="text-sm text-red-500 hover:text-red-700 hover:bg-red-50 px-3 py-1.5 rounded-lg transition"
                                >
                                    削除
                                </button>
                            </div>
                        ))}
                    </div>
                ) : (
                    <div className="text-center py-10 border border-dashed border-slate-200 rounded-xl bg-slate-50">
                        <p className="text-slate-500 text-sm">現在フレンドはいません。</p>
                        <p className="text-slate-400 text-xs mt-1">上のフォームからフレンドを追加して、つながりましょう！</p>
                    </div>
                )}
            </div>
        </div>
    );
}
