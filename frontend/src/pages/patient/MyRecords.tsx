import { useState, useEffect, useRef } from "react";
import { api } from "../../api";

const API = import.meta.env.VITE_API_URL || "http://localhost:8000";

interface RecordData {
    id: string;
    patient_id: string;
    doctor_id: string | null;
    record_type: string;
    title: string;
    body: string;
    image_url: string | null;
    hospital_name: string | null;
    hospital_address: string | null;
    department: string | null;
    created_at: string;
    updated_at: string;
    doctor_name: string | null;
    is_doctor_authored: boolean;
}

interface ShareData {
    id: string;
    record_id: string;
    token?: string;
    expires_at: string | null;
    created_at: string;
}

export default function MyRecords() {
    const [records, setRecords] = useState<RecordData[]>([]);
    const [shares, setShares] = useState<ShareData[]>([]);
    const [tab, setTab] = useState<"all" | "doctor" | "mine">("all");
    const [showForm, setShowForm] = useState(false);
    const [editingId, setEditingId] = useState<string | null>(null);
    const [form, setForm] = useState({ title: "", body: "", hospital_name: "", hospital_address: "", department: "" });
    const [imageFile, setImageFile] = useState<File | null>(null);
    const [imagePreview, setImagePreview] = useState<string | null>(null);
    const [shareToken, setShareToken] = useState<string | null>(null);
    const fileInputRef = useRef<HTMLInputElement>(null);

    useEffect(() => {
        loadRecords();
        loadShares();
    }, []);

    async function loadRecords() {
        try {
            const data = await api<RecordData[]>("/api/patient/me/records");
            setRecords(data);
        } catch { }
    }

    async function loadShares() {
        try {
            const data = await api<ShareData[]>("/api/patient/me/shares");
            setShares(data);
        } catch { }
    }

    async function uploadImage(file: File): Promise<string | null> {
        const formData = new FormData();
        formData.append("file", file);
        const res = await fetch(`${API}/api/upload`, {
            method: "POST",
            body: formData,
            credentials: "include",
        });
        if (!res.ok) throw new Error("Upload failed");
        const data = await res.json();
        return data.url;
    }

    async function handleSaveNote() {
        try {
            let imageUrl: string | null = null;
            if (imageFile) {
                imageUrl = await uploadImage(imageFile);
            }

            const body: Record<string, unknown> = { ...form };
            if (imageUrl) body.image_url = imageUrl;

            if (editingId) {
                await api(`/api/patient/me/records/${editingId}`, {
                    method: "PUT",
                    body: JSON.stringify(body),
                });
            } else {
                await api("/api/patient/me/records", {
                    method: "POST",
                    body: JSON.stringify(body),
                });
            }
            resetForm();
            loadRecords();
        } catch { }
    }

    async function handleDeleteNote(id: string) {
        if (!confirm("この記録を削除しますか？")) return;
        try {
            await api(`/api/patient/me/records/${id}`, { method: "DELETE" });
            loadRecords();
        } catch { }
    }

    async function handleCreateShare(recordId: string) {
        try {
            const data = await api<ShareData>(`/api/patient/me/records/${recordId}/share`, {
                method: "POST",
                body: JSON.stringify({ expires_in_hours: 24 }),
            });
            if (data.token) {
                setShareToken(data.token);
            }
            loadShares();
        } catch { }
    }

    async function handleRevokeShare(shareId: string) {
        try {
            await api(`/api/patient/me/shares/${shareId}`, { method: "DELETE" });
            loadShares();
        } catch { }
    }

    function resetForm() {
        setShowForm(false);
        setEditingId(null);
        setForm({ title: "", body: "", hospital_name: "", hospital_address: "", department: "" });
        setImageFile(null);
        setImagePreview(null);
    }

    function startEdit(r: RecordData) {
        setEditingId(r.id);
        setForm({
            title: r.title,
            body: r.body,
            hospital_name: r.hospital_name || "",
            hospital_address: r.hospital_address || "",
            department: r.department || "",
        });
        if (r.image_url) setImagePreview(`${API}${r.image_url}`);
        setShowForm(true);
    }

    function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
        const file = e.target.files?.[0];
        if (!file) return;
        setImageFile(file);
        const reader = new FileReader();
        reader.onload = () => setImagePreview(reader.result as string);
        reader.readAsDataURL(file);
    }

    const filteredRecords = records.filter((r) => {
        if (tab === "doctor") return r.record_type === "doctor_record";
        if (tab === "mine") return r.record_type === "patient_note";
        return true;
    });

    return (
        <div className="max-w-3xl mx-auto py-6 px-4">
            <div className="flex items-center justify-between mb-6">
                <h1 className="text-2xl font-bold text-slate-900">カルテ・記録</h1>
                <button
                    onClick={() => { resetForm(); setShowForm(true); }}
                    className="bg-slate-900 text-white px-4 py-2 rounded-lg text-sm hover:bg-slate-800"
                >
                    + 自分の記録を追加
                </button>
            </div>

            {/* Tabs */}
            <div className="flex gap-1 mb-6 bg-slate-100 rounded-lg p-1">
                {[
                    { key: "all" as const, label: "すべて" },
                    { key: "doctor" as const, label: "医師カルテ" },
                    { key: "mine" as const, label: "自分の記録" },
                ].map(({ key, label }) => (
                    <button
                        key={key}
                        onClick={() => setTab(key)}
                        className={`flex-1 py-2 px-3 rounded-md text-sm font-medium transition ${tab === key
                            ? "bg-white text-slate-900 shadow-sm"
                            : "text-slate-500 hover:text-slate-700"
                            }`}
                    >
                        {label}
                    </button>
                ))}
            </div>

            {/* Create / Edit form */}
            {showForm && (
                <div className="border border-slate-200 rounded-xl p-5 mb-6 shadow-sm">
                    <h2 className="font-semibold text-slate-900 mb-4">
                        {editingId ? "記録を編集" : "自分の記録を追加"}
                    </h2>
                    <div className="space-y-3">
                        <input
                            placeholder="タイトル"
                            value={form.title}
                            onChange={(e) => setForm({ ...form, title: e.target.value })}
                            className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm"
                        />
                        <textarea
                            placeholder="内容を入力..."
                            value={form.body}
                            onChange={(e) => setForm({ ...form, body: e.target.value })}
                            rows={4}
                            className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm resize-none"
                        />
                        <div className="grid grid-cols-2 gap-3">
                            <input
                                placeholder="病院名 (任意)"
                                value={form.hospital_name}
                                onChange={(e) => setForm({ ...form, hospital_name: e.target.value })}
                                className="border border-slate-200 rounded-lg px-3 py-2 text-sm"
                            />
                            <input
                                placeholder="診療科 (任意)"
                                value={form.department}
                                onChange={(e) => setForm({ ...form, department: e.target.value })}
                                className="border border-slate-200 rounded-lg px-3 py-2 text-sm"
                            />
                        </div>
                        <input
                            placeholder="病院住所 (任意)"
                            value={form.hospital_address}
                            onChange={(e) => setForm({ ...form, hospital_address: e.target.value })}
                            className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm"
                        />

                        {/* Image */}
                        <div>
                            <input ref={fileInputRef} type="file" accept="image/*" onChange={handleFileSelect} className="hidden" />
                            <button
                                onClick={() => fileInputRef.current?.click()}
                                className="text-sm text-slate-500 border border-slate-200 rounded-lg px-3 py-2 hover:bg-slate-50"
                            >
                                画像を追加
                            </button>
                            {imagePreview && (
                                <div className="relative mt-2">
                                    <img src={imagePreview} alt="preview" className="w-full max-h-48 object-cover rounded-lg" />
                                    <button
                                        onClick={() => { setImageFile(null); setImagePreview(null); }}
                                        className="absolute top-2 right-2 bg-black/60 text-white rounded-full w-6 h-6 flex items-center justify-center text-sm"
                                    >
                                        ×
                                    </button>
                                </div>
                            )}
                        </div>
                    </div>
                    <div className="flex gap-2 mt-4">
                        <button
                            onClick={handleSaveNote}
                            disabled={!form.title.trim() || !form.body.trim()}
                            className="bg-slate-900 text-white px-4 py-2 rounded-lg text-sm disabled:opacity-40"
                        >
                            {editingId ? "更新" : "保存"}
                        </button>
                        <button
                            onClick={resetForm}
                            className="bg-slate-100 text-slate-600 px-4 py-2 rounded-lg text-sm"
                        >
                            キャンセル
                        </button>
                    </div>
                </div>
            )}

            {/* Records list */}
            <div className="space-y-4">
                {filteredRecords.map((r) => {
                    const recordShares = shares.filter((s) => s.record_id === r.id);
                    return (
                        <div key={r.id} className="border border-slate-200 rounded-xl p-5 shadow-sm">
                            <div className="flex items-start justify-between mb-2">
                                <div className="flex items-center gap-2">
                                    <h3 className="font-semibold text-slate-900">{r.title}</h3>
                                    {r.is_doctor_authored ? (
                                        <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-blue-50 text-blue-700 rounded-full text-xs font-semibold border border-blue-200">
                                            <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 20 20">
                                                <path fillRule="evenodd" d="M16.403 12.652a3 3 0 010-5.304 3 3 0 00-3.75-3.751 3 3 0 00-5.305 0 3 3 0 00-3.751 3.75 3 3 0 000 5.305 3 3 0 003.75 3.751 3 3 0 005.305 0 3 3 0 003.751-3.75zm-2.546-4.46a.75.75 0 00-1.214-.882l-3.483 4.79-1.88-1.88a.75.75 0 10-1.06 1.061l2.5 2.5a.75.75 0 001.137-.089l4-5.5z" clipRule="evenodd" />
                                            </svg>
                                            医師
                                        </span>
                                    ) : (
                                        <span className="text-xs bg-green-50 text-green-600 px-2 py-0.5 rounded-full border border-green-200">
                                            自分の記録
                                        </span>
                                    )}
                                </div>
                                <span className="text-xs text-slate-400">
                                    {new Date(r.created_at).toLocaleString("ja-JP")}
                                </span>
                            </div>

                            {/* Hospital info */}
                            {(r.hospital_name || r.department) && (
                                <div className="bg-slate-50 rounded-lg p-2.5 mb-3 text-sm text-slate-600">
                                    {r.hospital_name && <span className="font-medium">{r.hospital_name}</span>}
                                    {r.department && <span className="ml-2">/ {r.department}</span>}
                                    {r.hospital_address && (
                                        <p className="text-xs text-slate-400 mt-0.5">{r.hospital_address}</p>
                                    )}
                                </div>
                            )}

                            <p className="text-slate-700 whitespace-pre-wrap mb-3 text-sm">{r.body}</p>

                            {/* Image */}
                            {r.image_url && (
                                <img
                                    src={`${API}${r.image_url}`}
                                    alt="記録画像"
                                    className="w-full max-h-64 object-cover rounded-lg mb-3 border border-slate-200"
                                />
                            )}

                            <div className="flex items-center justify-between text-xs text-slate-500">
                                <div>
                                    {r.doctor_name && <span>担当医: {r.doctor_name}</span>}
                                </div>
                            </div>

                            {/* Actions */}
                            <div className="flex gap-2 mt-3 pt-3 border-t border-slate-100">
                                <button
                                    onClick={() => handleCreateShare(r.id)}
                                    className="text-xs text-blue-500 hover:text-blue-700"
                                >
                                    共有リンクを作成
                                </button>
                                {r.record_type === "patient_note" && (
                                    <>
                                        <button
                                            onClick={() => startEdit(r)}
                                            className="text-xs text-slate-500 hover:text-slate-700"
                                        >
                                            編集
                                        </button>
                                        <button
                                            onClick={() => handleDeleteNote(r.id)}
                                            className="text-xs text-red-400 hover:text-red-600"
                                        >
                                            削除
                                        </button>
                                    </>
                                )}
                            </div>

                            {/* Active shares */}
                            {recordShares.length > 0 && (
                                <div className="mt-3 pt-3 border-t border-slate-100">
                                    <p className="text-xs text-slate-500 mb-1">有効な共有リンク:</p>
                                    {recordShares.map((s) => (
                                        <div key={s.id} className="flex items-center justify-between text-xs mb-1">
                                            <span className="text-slate-400">
                                                作成: {new Date(s.created_at).toLocaleString("ja-JP")}
                                                {s.expires_at && ` · 期限: ${new Date(s.expires_at).toLocaleString("ja-JP")}`}
                                            </span>
                                            <button
                                                onClick={() => handleRevokeShare(s.id)}
                                                className="text-red-400 hover:text-red-600"
                                            >
                                                取り消す
                                            </button>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    );
                })}
                {filteredRecords.length === 0 && (
                    <p className="text-center text-slate-400 py-8">記録がありません</p>
                )}
            </div>

            {/* Share token modal */}
            {shareToken && (
                <div
                    className="fixed inset-0 bg-black/30 flex items-center justify-center z-50"
                    onClick={() => setShareToken(null)}
                >
                    <div
                        className="bg-white rounded-xl p-6 w-full max-w-md shadow-lg"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <h3 className="font-bold text-slate-900 mb-3">共有リンクが作成されました</h3>
                        <p className="text-xs text-slate-500 mb-2">このリンクは一度だけ表示されます:</p>
                        <div className="bg-slate-50 p-3 rounded-lg break-all text-sm font-mono text-slate-700 border">
                            {`${window.location.origin}/shared/${shareToken}`}
                        </div>
                        <button
                            onClick={() => {
                                navigator.clipboard.writeText(`${window.location.origin}/shared/${shareToken}`);
                                setShareToken(null);
                            }}
                            className="mt-4 w-full bg-slate-900 text-white py-2 rounded-lg text-sm"
                        >
                            コピーして閉じる
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
}
