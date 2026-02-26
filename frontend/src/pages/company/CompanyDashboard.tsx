import { useState, useEffect } from "react";
import { api } from "../../api";

export interface MessageResponse {
    id: string;
    sender_patient_id: string;
    sender_display_name: string | null;
    sender_real_name: string | null;
    recipient_type: string;
    recipient_user_id: string | null;
    recipient_name: string | null;
    recipient_email: string | null;
    subject: string | null;
    body: string | null;
    document_ids: string[];
    include_health_profile: boolean;
    include_vitals: boolean;
    created_at: string;
}

interface DocData {
    id: string;
    title: string;
    file_url: string;
    doc_type: string | null;
}

function DocumentBadge({ docId }: { docId: string }) {
    const [doc, setDoc] = useState<DocData | null>(null);

    useEffect(() => {
        api<DocData[]>(`/api/company/documents?ids=${docId}`)
            .then(d => d.length > 0 ? setDoc(d[0]) : null)
            .catch(() => null);
    }, [docId]);

    if (!doc) return (
        <span className="text-xs bg-slate-100 text-slate-400 px-2 py-1 rounded border border-slate-200 animate-pulse">
            書類読み込み中...
        </span>
    );

    const API = import.meta.env.VITE_API_URL ?? "";
    // If file_url is already a full URL (e.g. GCS), don't prepend API base
    const downloadUrl = doc.file_url.startsWith("http") ? doc.file_url : `${API}${doc.file_url}`;
    return (
        <a
            href={downloadUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 text-xs bg-indigo-50 text-indigo-700 px-2 py-1 rounded border border-indigo-100 hover:bg-indigo-100 transition"
        >
            <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
            </svg>
            {doc.title}
        </a>
    );
}

export default function CompanyDashboard() {
    const [messages, setMessages] = useState<MessageResponse[]>([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        api<MessageResponse[]>("/api/company/messages")
            .then(setMessages)
            .catch(() => { })
            .finally(() => setLoading(false));
    }, []);

    if (loading) return <div className="p-8 text-center text-slate-500">読み込み中...</div>;

    return (
        <div className="max-w-4xl mx-auto py-6 px-4">
            <h1 className="text-2xl font-bold text-slate-900 mb-6">企業ダッシュボード</h1>

            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                <div className="bg-slate-50 px-4 py-3 border-b border-slate-200">
                    <h2 className="font-semibold text-slate-700">受信メッセージ一覧</h2>
                </div>

                {messages.length === 0 ? (
                    <div className="p-8 text-center text-slate-500">
                        受信したメッセージはありません
                    </div>
                ) : (
                    <div className="divide-y divide-slate-100">
                        {messages.map(msg => (
                            <div key={msg.id} className="p-4 hover:bg-slate-50 transition">
                                <div className="flex justify-between items-start mb-2">
                                    <h3 className="font-semibold text-slate-900">{msg.subject || <span className="text-slate-400 font-normal italic">（件名なし）</span>}</h3>
                                    <span className="text-xs text-slate-400">
                                        {new Date(msg.created_at).toLocaleString("ja-JP")}
                                    </span>
                                </div>
                                <div className="flex flex-wrap gap-2 items-center mb-2">
                                    {msg.sender_real_name ? (
                                        <span className="text-sm font-semibold text-slate-900">{msg.sender_real_name}</span>
                                    ) : msg.sender_display_name ? (
                                        <span className="text-sm font-semibold text-slate-900">{msg.sender_display_name}</span>
                                    ) : null}
                                    <span className="bg-blue-50 text-blue-700 px-2 py-0.5 rounded text-xs">
                                        ID: {msg.sender_patient_id.substring(0, 8)}...
                                    </span>
                                </div>
                                {msg.body && (
                                    <div className="text-sm border-l-2 border-slate-200 pl-3 py-1 mb-3 text-slate-700 whitespace-pre-wrap">
                                        {msg.body}
                                    </div>
                                )}
                                <div className="flex flex-wrap gap-2 mt-2">
                                    {msg.include_health_profile && (
                                        <span className="text-xs bg-emerald-50 text-emerald-700 px-2 py-1 rounded border border-emerald-100">
                                            健康プロファイル添付
                                        </span>
                                    )}
                                    {msg.include_vitals && (
                                        <span className="text-xs bg-rose-50 text-rose-700 px-2 py-1 rounded border border-rose-100">
                                            バイタルデータ添付
                                        </span>
                                    )}
                                    {msg.document_ids.map(docId => (
                                        <DocumentBadge key={docId} docId={docId} />
                                    ))}
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </div>
        </div>
    );
}
