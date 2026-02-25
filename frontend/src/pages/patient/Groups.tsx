import { useState, useEffect } from "react";
import { api } from "../../api";

interface GroupMember {
    id: string;
    member_patient_id: string;
    display_name: string;
}

interface GroupData {
    id: string;
    name: string;
    member_count: number;
    members: GroupMember[];
    created_at: string;
}

interface PatientSearch {
    id: string;
    display_name: string;
}

export default function Groups() {
    const [groups, setGroups] = useState<GroupData[]>([]);
    const [newName, setNewName] = useState("");
    const [searchQ, setSearchQ] = useState("");
    const [searchResults, setSearchResults] = useState<PatientSearch[]>([]);
    const [addingToGroupId, setAddingToGroupId] = useState<string | null>(null);

    useEffect(() => {
        loadGroups();
    }, []);

    async function loadGroups() {
        try {
            const data = await api<GroupData[]>("/api/patient/me/groups");
            setGroups(data);
        } catch { }
    }

    async function handleCreateGroup() {
        if (!newName.trim()) return;
        try {
            await api("/api/patient/me/groups", {
                method: "POST",
                body: JSON.stringify({ name: newName }),
            });
            setNewName("");
            loadGroups();
        } catch { }
    }

    async function handleDeleteGroup(id: string) {
        if (!confirm("このグループを削除しますか？")) return;
        try {
            await api(`/api/patient/me/groups/${id}`, { method: "DELETE" });
            loadGroups();
        } catch { }
    }

    async function handleSearch(q: string) {
        setSearchQ(q);
        if (!q.trim()) {
            setSearchResults([]);
            return;
        }
        try {
            const results = await api<PatientSearch[]>(`/api/patient/me/groups/patients?q=${encodeURIComponent(q)}`);
            setSearchResults(results);
        } catch { }
    }

    async function handleAddMember(groupId: string, patientId: string) {
        try {
            await api(`/api/patient/me/groups/${groupId}/members`, {
                method: "POST",
                body: JSON.stringify({ member_patient_id: patientId }),
            });
            setSearchQ("");
            setSearchResults([]);
            loadGroups();
        } catch (e: any) {
            alert(e.message || "追加に失敗しました");
        }
    }

    async function handleRemoveMember(groupId: string, memberId: string) {
        try {
            await api(`/api/patient/me/groups/${groupId}/members/${memberId}`, { method: "DELETE" });
            loadGroups();
        } catch { }
    }

    return (
        <div className="max-w-2xl mx-auto py-6 px-4">
            <h1 className="text-2xl font-bold text-slate-900 mb-6">グループ管理</h1>
            <p className="text-sm text-slate-500 mb-6">
                グループを作成して、限定公開の投稿を共有する相手を管理できます。
            </p>

            {/* Create group */}
            <div className="flex gap-2 mb-8">
                <input
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    placeholder="新しいグループ名"
                    className="flex-1 border border-slate-200 rounded-lg px-3 py-2 text-sm"
                    onKeyDown={(e) => e.key === "Enter" && handleCreateGroup()}
                />
                <button
                    onClick={handleCreateGroup}
                    disabled={!newName.trim()}
                    className="bg-slate-900 text-white px-4 py-2 rounded-lg text-sm disabled:opacity-40"
                >
                    作成
                </button>
            </div>

            {/* Groups */}
            <div className="space-y-4">
                {groups.map((g) => (
                    <div key={g.id} className="border border-slate-200 rounded-xl p-5 shadow-sm">
                        <div className="flex items-center justify-between mb-3">
                            <div>
                                <h3 className="font-semibold text-slate-900">{g.name}</h3>
                                <span className="text-xs text-slate-400">{g.member_count} 人のメンバー</span>
                            </div>
                            <button
                                onClick={() => handleDeleteGroup(g.id)}
                                className="text-xs text-red-400 hover:text-red-600"
                            >
                                削除
                            </button>
                        </div>

                        {/* Members */}
                        {g.members.length > 0 && (
                            <div className="space-y-1 mb-3">
                                {g.members.map((m) => (
                                    <div key={m.id} className="flex items-center justify-between bg-slate-50 rounded-lg px-3 py-2">
                                        <span className="text-sm text-slate-700">{m.display_name}</span>
                                        <button
                                            onClick={() => handleRemoveMember(g.id, m.id)}
                                            className="text-xs text-red-400 hover:text-red-600"
                                        >
                                            除外
                                        </button>
                                    </div>
                                ))}
                            </div>
                        )}

                        {/* Add member */}
                        {addingToGroupId === g.id ? (
                            <div className="mt-3 pt-3 border-t border-slate-100">
                                <input
                                    value={searchQ}
                                    onChange={(e) => handleSearch(e.target.value)}
                                    placeholder="表示名で検索..."
                                    className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm mb-2"
                                    autoFocus
                                />
                                {searchResults.length > 0 && (
                                    <div className="space-y-1">
                                        {searchResults.map((p) => (
                                            <div
                                                key={p.id}
                                                className="flex items-center justify-between bg-slate-50 rounded-lg px-3 py-2"
                                            >
                                                <span className="text-sm text-slate-700">{p.display_name}</span>
                                                <button
                                                    onClick={() => handleAddMember(g.id, p.id)}
                                                    className="text-xs text-blue-500 hover:text-blue-700"
                                                >
                                                    追加
                                                </button>
                                            </div>
                                        ))}
                                    </div>
                                )}
                                <button
                                    onClick={() => { setAddingToGroupId(null); setSearchQ(""); setSearchResults([]); }}
                                    className="mt-2 text-xs text-slate-400 hover:text-slate-600"
                                >
                                    キャンセル
                                </button>
                            </div>
                        ) : (
                            <button
                                onClick={() => setAddingToGroupId(g.id)}
                                className="text-xs text-blue-500 hover:text-blue-700 mt-2"
                            >
                                + メンバーを追加
                            </button>
                        )}
                    </div>
                ))}
                {groups.length === 0 && (
                    <p className="text-center text-slate-400 py-8">
                        グループがありません。上のフォームから作成してください。
                    </p>
                )}
            </div>
        </div>
    );
}
