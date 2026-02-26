import { useState, useEffect, useRef } from "react";
import { api } from "../../api";

const API = import.meta.env.VITE_API_URL ?? "";

interface DocData {
    id: string;
    patient_id: string;
    title: string;
    file_url: string;
    doc_type: string | null;
    created_at: string;
}

export interface MessageResponse {
    id: string;
    sender_patient_id: string;
    recipient_type: string;
    recipient_user_id: string | null;
    recipient_name: string | null;
    recipient_email: string | null;
    subject: string;
    body: string | null;
    document_ids: string[];
    include_health_profile: boolean;
    include_vitals: boolean;
    created_at: string;
}

interface CompanyData {
    id: string;
    display_name: string;
}

interface FriendData {
    id: string;
    patient_id: string;
    friend_id: string;
    friend_display_name: string;
    friend_username: string;
    created_at: string;
}

const RECIPIENT_TYPES = [
    { value: "company", label: "企業など" },
    { value: "private", label: "プライベート" },
];

const DOC_TYPES = [
    { value: "diagnosis", label: "診断書" },
    { value: "prescription", label: "処方箋" },
    { value: "other", label: "その他" },
];

const RECIPIENT_LABELS: Record<string, string> = {
    company: "企業",
    private: "プライベート",
};

export default function Messages() {
    const [tab, setTab] = useState<"compose" | "documents" | "history">("compose");
    const [docs, setDocs] = useState<DocData[]>([]);
    const [messages, setMessages] = useState<MessageResponse[]>([]);
    const [companies, setCompanies] = useState<CompanyData[]>([]);
    const [friends, setFriends] = useState<FriendData[]>([]);
    const [uploading, setUploading] = useState(false);
    const [sending, setSending] = useState(false);
    const [uploadTitle, setUploadTitle] = useState("");
    const [uploadType, setUploadType] = useState("diagnosis");
    const [selectedFileName, setSelectedFileName] = useState<string | null>(null);
    const fileRef = useRef<HTMLInputElement>(null);

    // Compose state
    const [recipientType, setRecipientType] = useState("company");
    const [recipientUserId, setRecipientUserId] = useState("");
    const [recipientEmail, setRecipientEmail] = useState("");
    const [subject, setSubject] = useState("");
    const [body, setBody] = useState("");
    const [selectedDocIds, setSelectedDocIds] = useState<string[]>([]);
    const [includeHealth, setIncludeHealth] = useState(false);
    const [includeVitals, setIncludeVitals] = useState(false);

    useEffect(() => {
        loadDocs();
        loadMessages();
        loadCompanies();
        loadFriends();
    }, []);

    async function loadDocs() {
        try { const d = await api<DocData[]>("/api/patient/me/documents"); setDocs(d); } catch { }
    }
    async function loadMessages() {
        try { const d = await api<MessageResponse[]>("/api/patient/me/messages"); setMessages(d); } catch { }
    }
    async function loadCompanies() {
        try { const d = await api<CompanyData[]>("/api/company/users"); setCompanies(d); } catch { }
    }
    async function loadFriends() {
        try { const d = await api<FriendData[]>("/api/patient/me/friends"); setFriends(d); } catch { }
    }

    async function handleUpload() {
        const file = fileRef.current?.files?.[0];
        if (!file) return;
        setUploading(true);
        try {
            const today = new Date().toLocaleDateString("ja-JP", { year: "numeric", month: "2-digit", day: "2-digit" });
            const autoTitle = uploadTitle.trim() || `${file.name.replace(/\.[^.]+$/, "")} (${today})`;
            const formData = new FormData();
            formData.append("file", file);
            formData.append("title", autoTitle);
            formData.append("doc_type", uploadType);
            const res = await fetch(`${API}/api/patient/me/documents`, {
                method: "POST",
                credentials: "include",
                body: formData,
            });
            if (res.ok) {
                setUploadTitle("");
                setUploadType("diagnosis");
                setSelectedFileName(null);
                if (fileRef.current) fileRef.current.value = "";
                loadDocs();
            }
        } catch { }
        setUploading(false);
    }

    async function deletDoc(id: string) {
        try { await api(`/api/patient/me/documents/${id}`, { method: "DELETE" }); loadDocs(); } catch { }
    }

    async function sendMessage() {
        const isMissingRecipient = !recipientUserId;
        const hasContent = subject.trim() || body.trim() || selectedDocIds.length > 0 || includeHealth || includeVitals;

        if (isMissingRecipient || !hasContent) return;

        setSending(true);
        try {
            const finalName = recipientType === "company"
                ? companies.find(c => c.id === recipientUserId)?.display_name || ""
                : friends.find(f => f.friend_id === recipientUserId)?.friend_display_name || "";

            await api("/api/patient/me/messages", {
                method: "POST",
                body: JSON.stringify({
                    recipient_type: recipientType,
                    recipient_user_id: recipientUserId,
                    recipient_name: finalName,
                    recipient_email: recipientEmail || null,
                    subject: subject || null,
                    body: body || null,
                    document_ids: selectedDocIds,
                    include_health_profile: includeHealth,
                    include_vitals: includeVitals,
                }),
            });
            // Reset form
            setRecipientUserId("");
            setRecipientEmail("");
            setSubject("");
            setBody("");
            setSelectedDocIds([]);
            setIncludeHealth(false);
            setIncludeVitals(false);
            loadMessages();
            setTab("history");
        } catch { }
        setSending(false);
    }

    function toggleDoc(id: string) {
        setSelectedDocIds(prev => prev.includes(id) ? prev.filter(d => d !== id) : [...prev, id]);
    }

    return (
        <div className="max-w-3xl mx-auto py-6 px-4">
            <h1 className="text-2xl font-bold text-slate-900 mb-6">書類・メッセージ</h1>

            {/* Tabs */}
            <div className="flex gap-1 mb-6 bg-slate-100 rounded-lg p-1">
                {([
                    { key: "compose" as const, label: "送信" },
                    { key: "documents" as const, label: "書類" },
                    { key: "history" as const, label: "履歴" },
                ] as const).map(({ key, label }) => (
                    <button
                        key={key}
                        onClick={() => setTab(key)}
                        className={`flex-1 py-2.5 px-3 rounded-md text-sm font-medium transition ${tab === key ? "bg-white text-slate-900 shadow-sm" : "text-slate-500 hover:text-slate-700"}`}
                    >{label}</button>
                ))}
            </div>

            {/* Compose tab */}
            {tab === "compose" && (
                <div className="space-y-5">
                    {/* Recipient type */}
                    <div className="border border-slate-200 rounded-xl p-4">
                        <h3 className="font-semibold text-slate-900 mb-3">送信先タイプ</h3>
                        <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                            {RECIPIENT_TYPES.map(rt => (
                                <button
                                    key={rt.value}
                                    onClick={() => {
                                        setRecipientType(rt.value);
                                        if (rt.value !== "company") setRecipientUserId("");
                                    }}
                                    className={`py-3 rounded-xl text-center transition border ${recipientType === rt.value ? "bg-slate-900 text-white border-slate-900" : "bg-white text-slate-600 border-slate-200 hover:border-slate-400"}`}
                                >
                                    <div className="text-xs">{rt.label}</div>
                                </button>
                            ))}
                        </div>
                    </div>

                    {/* Recipient details */}
                    <div className="border border-slate-200 rounded-xl p-4 space-y-3">
                        <h3 className="font-semibold text-slate-900">送信先情報</h3>

                        {recipientType === "company" ? (
                            <select
                                value={recipientUserId}
                                onChange={e => setRecipientUserId(e.target.value)}
                                className="w-full border border-slate-200 rounded-lg px-3 py-2.5 text-sm bg-white"
                            >
                                <option value="">企業を選択してください</option>
                                {companies.map(c => (
                                    <option key={c.id} value={c.id}>{c.display_name}</option>
                                ))}
                            </select>
                        ) : (
                            <select
                                value={recipientUserId}
                                onChange={e => setRecipientUserId(e.target.value)}
                                className="w-full border border-slate-200 rounded-lg px-3 py-2.5 text-sm bg-white"
                            >
                                <option value="">フレンドを選択してください</option>
                                {friends.map(f => (
                                    <option key={f.friend_id} value={f.friend_id}>{f.friend_display_name} (@{f.friend_username})</option>
                                ))}
                            </select>
                        )}
                        {recipientType === "private" && friends.length === 0 && (
                            <p className="text-xs text-amber-600">フレンドが登録されていません。フレンドページから追加してください。</p>
                        )}

                        <input
                            value={recipientEmail}
                            onChange={e => setRecipientEmail(e.target.value)}
                            placeholder="メールアドレス（任意・送信先に伝えるため）"
                            className="w-full border border-slate-200 rounded-lg px-3 py-2.5 text-sm"
                        />
                    </div>

                    {/* Message content */}
                    <div className="border border-slate-200 rounded-xl p-4 space-y-3">
                        <h3 className="font-semibold text-slate-900">メッセージ内容</h3>
                        <input
                            value={subject}
                            onChange={e => setSubject(e.target.value)}
                            placeholder="件名"
                            className="w-full border border-slate-200 rounded-lg px-3 py-2.5 text-sm"
                        />
                        <textarea
                            value={body}
                            onChange={e => setBody(e.target.value)}
                            placeholder="本文（任意）"
                            rows={3}
                            className="w-full border border-slate-200 rounded-lg px-3 py-2.5 text-sm resize-none"
                        />
                    </div>

                    {/* Attachments */}
                    <div className="border border-slate-200 rounded-xl p-4">
                        <h3 className="font-semibold text-slate-900 mb-3">添付情報を選択</h3>

                        {/* Profile sharing */}
                        <div className="space-y-2 mb-4">
                            <label className="flex items-center gap-2 cursor-pointer">
                                <input type="checkbox" checked={includeHealth} onChange={e => setIncludeHealth(e.target.checked)} className="rounded" />
                                <span className="text-sm">健康プロファイルを共有</span>
                            </label>
                            <label className="flex items-center gap-2 cursor-pointer">
                                <input type="checkbox" checked={includeVitals} onChange={e => setIncludeVitals(e.target.checked)} className="rounded" />
                                <span className="text-sm">バイタルデータを共有</span>
                            </label>
                        </div>

                        {/* Document selection */}
                        {docs.length > 0 && (
                            <div>
                                <p className="text-xs text-slate-500 mb-2">書類を添付:</p>
                                <div className="space-y-1.5">
                                    {docs.map(d => (
                                        <label key={d.id} className="flex items-center gap-2 cursor-pointer px-3 py-2 rounded-lg hover:bg-slate-50">
                                            <input type="checkbox" checked={selectedDocIds.includes(d.id)} onChange={() => toggleDoc(d.id)} className="rounded" />
                                            <span className="text-sm">{d.title}</span>
                                            <span className="text-xs text-slate-400">{d.doc_type}</span>
                                        </label>
                                    ))}
                                </div>
                            </div>
                        )}
                        {docs.length === 0 && (
                            <p className="text-xs text-slate-400">書類タブからアップロードしてください</p>
                        )}
                    </div>

                    <button
                        onClick={sendMessage}
                        disabled={sending || !recipientUserId || !(subject.trim() || body.trim() || selectedDocIds.length > 0 || includeHealth || includeVitals)}
                        className="w-full bg-slate-900 text-white py-3 rounded-xl text-sm font-medium disabled:opacity-40 hover:bg-slate-800 transition"
                    >
                        {sending ? "送信中..." : "送信する"}
                    </button>
                </div>
            )}

            {/* Documents tab */}
            {tab === "documents" && (
                <div className="space-y-4">
                    {/* Upload form */}
                    <div className="border border-slate-200 rounded-xl p-4 space-y-3">
                        <h3 className="font-semibold text-slate-900">書類をアップロード</h3>
                        <input
                            value={uploadTitle}
                            onChange={e => setUploadTitle(e.target.value)}
                            placeholder="書類タイトル（省略可 → ファイル名から自動設定）"
                            className="w-full border border-slate-200 rounded-lg px-3 py-2.5 text-sm"
                        />
                        <div className="flex gap-2 flex-wrap">
                            {DOC_TYPES.map(dt => (
                                <button
                                    key={dt.value}
                                    onClick={() => setUploadType(dt.value)}
                                    className={`px-3 py-1.5 rounded-full text-xs border transition ${uploadType === dt.value ? "bg-slate-900 text-white border-slate-900" : "bg-white text-slate-600 border-slate-200"}`}
                                >{dt.label}</button>
                            ))}
                        </div>
                        <input
                            ref={fileRef}
                            type="file"
                            accept=".pdf,.jpg,.jpeg,.png,.doc,.docx"
                            className="hidden"
                            onChange={e => setSelectedFileName(e.target.files?.[0]?.name || null)}
                        />
                        <button
                            type="button"
                            onClick={() => fileRef.current?.click()}
                            className="flex items-center gap-2 border border-slate-200 rounded-lg px-3 py-2.5 text-sm text-slate-600 hover:bg-slate-50 w-full"
                        >
                            <svg className="w-4 h-4 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
                            </svg>
                            {selectedFileName ? (
                                <span className="text-slate-800 font-medium truncate">{selectedFileName}</span>
                            ) : (
                                <span className="text-slate-400">ファイルを選択してください</span>
                            )}
                        </button>
                        <button
                            onClick={handleUpload}
                            disabled={uploading || !selectedFileName}
                            className="bg-slate-900 text-white px-4 py-2 rounded-lg text-sm disabled:opacity-40"
                        >
                            {uploading ? "アップロード中..." : "アップロード"}
                        </button>
                    </div>

                    {/* Document list */}
                    <div className="space-y-2">
                        {docs.map(d => (
                            <div key={d.id} className="border border-slate-200 rounded-xl p-3 flex items-center justify-between">
                                <div className="flex items-center gap-3">
                                    <div>
                                        <div className="text-sm font-medium text-slate-900">{d.title}</div>
                                        <div className="flex items-center gap-2 text-xs text-slate-400">
                                            <span className="bg-slate-100 px-2 py-0.5 rounded">{d.doc_type || "other"}</span>
                                            <span>{new Date(d.created_at).toLocaleDateString("ja-JP")}</span>
                                        </div>
                                    </div>
                                </div>
                                <div className="flex items-center gap-2">
                                    <a href={d.file_url.startsWith("http") ? d.file_url : `${API}${d.file_url}`} target="_blank" className="text-xs text-blue-600 hover:underline">表示</a>
                                    <button onClick={() => deletDoc(d.id)} className="text-xs text-red-400 hover:text-red-600">削除</button>
                                </div>
                            </div>
                        ))}
                        {docs.length === 0 && <p className="text-center text-slate-400 py-8">書類がありません</p>}
                    </div>
                </div>
            )}

            {/* History tab */}
            {tab === "history" && (
                <div className="space-y-3">
                    {messages.map(m => (
                        <div key={m.id} className="border border-slate-200 rounded-xl p-4">
                            <div className="flex items-start justify-between mb-2">
                                <div>
                                    <span className="text-sm">{RECIPIENT_LABELS[m.recipient_type] || m.recipient_type}</span>
                                    <span className="mx-2 text-slate-300">→</span>
                                    <span className="font-semibold text-slate-900">{m.recipient_name}</span>
                                </div>
                                <span className="text-xs text-slate-400">{new Date(m.created_at).toLocaleString("ja-JP")}</span>
                            </div>
                            <div className="text-sm font-medium text-slate-800 mb-1">{m.subject}</div>
                            {m.body && <p className="text-sm text-slate-500 mb-2">{m.body}</p>}
                            <div className="flex flex-wrap gap-1.5">
                                {m.include_health_profile && <span className="text-xs bg-emerald-50 text-emerald-600 px-2 py-0.5 rounded-full">健康プロファイル</span>}
                                {m.include_vitals && <span className="text-xs bg-orange-50 text-orange-600 px-2 py-0.5 rounded-full">バイタル</span>}
                                {m.document_ids.length > 0 && <span className="text-xs bg-blue-50 text-blue-600 px-2 py-0.5 rounded-full">書類 {m.document_ids.length}件</span>}
                            </div>
                            <div className="mt-2 flex items-center gap-1">
                                <span className="w-2 h-2 bg-green-400 rounded-full"></span>
                                <span className="text-xs text-green-600">送信済み</span>
                            </div>
                        </div>
                    ))}
                    {messages.length === 0 && <p className="text-center text-slate-400 py-8">送信履歴がありません</p>}
                </div>
            )}
        </div>
    );
}
