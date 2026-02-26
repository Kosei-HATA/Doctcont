import { useState, useEffect, useRef } from 'react';
import { api } from '../../api';

const API = import.meta.env.VITE_API_URL ?? "";

interface MessageItem {
    id: string;
    sender_patient_id: string;
    subject: string | null;
    body: string | null;
    document_ids: string[];
    include_health_profile: boolean;
    include_vitals: boolean;
    created_at: string;
}

interface HealthProfileData {
    diet_restrictions: string[];
    can_travel: boolean | null;
    exercise_level: string | null;
    allergies: string[];
    current_medications: string[];
    mobility_level: string | null;
    sleep_quality: string | null;
    pain_level: number | null;
    additional_notes: string | null;
}

interface VitalItem {
    temperature: number | null;
    systolic_bp: number | null;
    diastolic_bp: number | null;
    weight: number | null;
    recorded_at: string;
}

interface DocItem {
    id: string;
    title: string;
    file_url: string;
    doc_type: string | null;
}

// ── LocalStorage read tracking ───────────────────────
const STORAGE_KEY = 'inbox_read_ids';
function getReadIds(): Set<string> {
    try { return new Set(JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]')); }
    catch { return new Set(); }
}
function markRead(id: string) {
    const s = getReadIds(); s.add(id);
    localStorage.setItem(STORAGE_KEY, JSON.stringify([...s]));
}

// ── Shared data sub-views ────────────────────────────
function HealthProfileView({ msgId }: { msgId: string }) {
    const [data, setData] = useState<HealthProfileData | null>(null);
    const [err, setErr] = useState(false);
    useEffect(() => {
        api<HealthProfileData>(`/api/patient/me/inbox/${msgId}/sender-health`)
            .then(setData).catch(() => setErr(true));
    }, [msgId]);
    if (err) return <p className="text-xs text-red-400">データを読み込めませんでした</p>;
    if (!data) return <p className="text-xs text-slate-400 animate-pulse">読み込み中...</p>;

    const rows = [
        data.can_travel !== null ? { label: '旅行', value: data.can_travel ? '可能' : '制限あり' } : null,
        data.exercise_level ? { label: '運動', value: data.exercise_level } : null,
        data.mobility_level ? { label: '移動', value: data.mobility_level } : null,
        data.sleep_quality ? { label: '睡眠', value: data.sleep_quality } : null,
        data.pain_level !== null ? { label: '痛み', value: `${data.pain_level}/10` } : null,
        data.allergies.length ? { label: 'アレルギー', value: data.allergies.join(', ') } : null,
        data.current_medications.length ? { label: '服薬', value: data.current_medications.join(', ') } : null,
        data.diet_restrictions.length ? { label: '食事制限', value: data.diet_restrictions.join(', ') } : null,
    ].filter(Boolean) as { label: string; value: string }[];

    return (
        <div className="bg-emerald-50 rounded-xl p-3 border border-emerald-100">
            <p className="text-xs font-bold text-emerald-700 mb-2">健康プロファイル</p>
            {rows.length === 0 ? <p className="text-xs text-slate-400">データなし</p> : (
                <div className="grid grid-cols-2 gap-x-4 gap-y-1">
                    {rows.map(r => (
                        <div key={r.label}>
                            <span className="text-xs text-slate-400">{r.label}：</span>
                            <span className="text-xs font-semibold text-slate-700">{r.value}</span>
                        </div>
                    ))}
                </div>
            )}
            {data.additional_notes && <p className="mt-2 text-xs text-slate-500">{data.additional_notes}</p>}
        </div>
    );
}

function VitalsView({ msgId }: { msgId: string }) {
    const [data, setData] = useState<VitalItem[] | null>(null);
    const [err, setErr] = useState(false);
    useEffect(() => {
        api<VitalItem[]>(`/api/patient/me/inbox/${msgId}/sender-vitals`)
            .then(setData).catch(() => setErr(true));
    }, [msgId]);
    if (err) return <p className="text-xs text-red-400">データを読み込めませんでした</p>;
    if (!data) return <p className="text-xs text-slate-400 animate-pulse">読み込み中...</p>;
    const latest = data[0];
    if (!latest) return <p className="text-xs text-slate-400">バイタルデータなし</p>;
    return (
        <div className="bg-rose-50 rounded-xl p-3 border border-rose-100">
            <p className="text-xs font-bold text-rose-700 mb-2">
                バイタルデータ（最新：{new Date(latest.recorded_at).toLocaleDateString('ja-JP')}）
            </p>
            <div className="grid grid-cols-2 gap-x-4 gap-y-1">
                {latest.temperature !== null && <div><span className="text-xs text-slate-400">体温：</span><span className="text-xs font-bold text-slate-700">{latest.temperature}℃</span></div>}
                {latest.weight !== null && <div><span className="text-xs text-slate-400">体重：</span><span className="text-xs font-bold text-slate-700">{latest.weight}kg</span></div>}
                {latest.systolic_bp !== null && <div><span className="text-xs text-slate-400">収縮期：</span><span className="text-xs font-bold text-slate-700">{latest.systolic_bp}mmHg</span></div>}
                {latest.diastolic_bp !== null && <div><span className="text-xs text-slate-400">拡張期：</span><span className="text-xs font-bold text-slate-700">{latest.diastolic_bp}mmHg</span></div>}
            </div>
            {data.length > 1 && <p className="text-xs text-slate-400 mt-1">過去{data.length}件のデータを含む</p>}
        </div>
    );
}

function DocumentsView({ msgId }: { msgId: string }) {
    const [docs, setDocs] = useState<DocItem[]>([]);
    const [err, setErr] = useState(false);
    const [loading, setLoading] = useState(true);
    useEffect(() => {
        api<DocItem[]>(`/api/patient/me/inbox/${msgId}/sender-documents`)
            .then(setDocs)
            .catch(() => setErr(true))
            .finally(() => setLoading(false));
    }, [msgId]);
    if (err) return <p className="text-xs text-red-400">書類を読み込めませんでした</p>;
    if (loading) return <p className="text-xs text-slate-400 animate-pulse">読み込み中...</p>;
    if (docs.length === 0) return <p className="text-xs text-slate-400">書類なし</p>;
    return (
        <div className="space-y-2">
            {docs.map(doc => (
                <a
                    key={doc.id}
                    href={doc.file_url.startsWith("http") ? doc.file_url : `${API}${doc.file_url}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-2.5 bg-indigo-50 border border-indigo-100 hover:bg-indigo-100 text-indigo-700 rounded-xl px-4 py-2.5 transition"
                >
                    <svg className="w-4 h-4 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                    </svg>
                    <span className="text-sm font-medium">{doc.title}</span>
                    {doc.doc_type && <span className="text-xs text-indigo-400 ml-auto">{doc.doc_type}</span>}
                </a>
            ))}
        </div>
    );
}

// ── Modal ────────────────────────────────────────────
function MessageModal({ msg, sender, onClose }: { msg: MessageItem; sender: string; onClose: () => void }) {
    return (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-4" onClick={onClose}>
            <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" />
            <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-lg max-h-[85vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
                <div className="flex items-start justify-between p-5 border-b border-slate-100">
                    <div>
                        <p className="text-xs text-slate-400 mb-0.5">{sender}</p>
                        <h3 className="font-bold text-slate-900 text-base leading-snug">
                            {msg.subject || <span className="text-slate-400 italic font-normal">（件名なし）</span>}
                        </h3>
                        <p className="text-xs text-slate-400 mt-1">
                            {new Date(msg.created_at).toLocaleString('ja-JP', { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                        </p>
                    </div>
                    <button onClick={onClose} className="text-slate-400 hover:text-slate-700 ml-4 flex-shrink-0">
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                        </svg>
                    </button>
                </div>
                <div className="p-5 space-y-4">
                    {msg.body && <p className="text-sm text-slate-700 whitespace-pre-wrap leading-relaxed">{msg.body}</p>}
                    {msg.include_health_profile && <HealthProfileView msgId={msg.id} />}
                    {msg.include_vitals && <VitalsView msgId={msg.id} />}
                    {msg.document_ids.length > 0 && (
                        <div>
                            <p className="text-xs font-semibold text-slate-400 uppercase tracking-wide mb-2">添付書類</p>
                            <DocumentsView msgId={msg.id} />
                        </div>
                    )}
                    {!msg.body && !msg.include_health_profile && !msg.include_vitals && msg.document_ids.length === 0 && (
                        <p className="text-sm text-slate-400 italic">内容なし</p>
                    )}
                </div>
            </div>
        </div>
    );
}

// ── Message card ─────────────────────────────────────
function MessageCard({ msg, sender, isUnread, onOpen }: {
    msg: MessageItem; sender: string; isUnread: boolean; onOpen?: () => void;
}) {
    const [open, setOpen] = useState(false);

    const handleClick = () => {
        markRead(msg.id);
        onOpen?.();
        setOpen(true);
    };

    return (
        <>
            <button
                type="button"
                className={`w-full text-left rounded-xl p-4 transition border ${isUnread ? 'bg-indigo-50 border-indigo-100 hover:bg-indigo-100 active:bg-indigo-200' : 'bg-white border-slate-200 hover:bg-slate-50 active:bg-slate-100'}`}
                onClick={handleClick}
            >
                <div className="flex items-start justify-between gap-2">
                    <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-0.5">
                            {isUnread && <span className="w-2 h-2 rounded-full bg-indigo-500 flex-shrink-0" />}
                            <p className="text-xs text-slate-400">{sender}</p>
                        </div>
                        <p className="font-semibold text-slate-900 text-sm truncate">
                            {msg.subject || <span className="text-slate-400 italic font-normal">（件名なし）</span>}
                        </p>
                    </div>
                    <div className="shrink-0 flex items-center gap-2">
                        <span className="text-xs text-slate-400">
                            {new Date(msg.created_at).toLocaleString('ja-JP', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                        </span>
                        <svg className="w-4 h-4 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                        </svg>
                    </div>
                </div>
                {(msg.include_health_profile || msg.include_vitals || msg.document_ids.length > 0) && (
                    <div className="flex gap-1.5 mt-2 flex-wrap">
                        {msg.include_health_profile && <span className="text-xs bg-emerald-50 text-emerald-600 px-2 py-0.5 rounded-full">健康プロファイル</span>}
                        {msg.include_vitals && <span className="text-xs bg-rose-50 text-rose-600 px-2 py-0.5 rounded-full">バイタル</span>}
                        {msg.document_ids.length > 0 && <span className="text-xs bg-indigo-50 text-indigo-600 px-2 py-0.5 rounded-full">📄 書類 {msg.document_ids.length}件</span>}
                    </div>
                )}
            </button>
            {open && <MessageModal msg={msg} sender={sender} onClose={() => setOpen(false)} />}
        </>
    );
}

// ── Main component ───────────────────────────────────
// showAll=false (default) → top tile, only unread
// showAll=true → all messages (for MyPage inbox tab)
export default function InboxTile({ showAll = false }: { showAll?: boolean }) {
    const [messages, setMessages] = useState<MessageItem[]>([]);
    const [senders, setSenders] = useState<Record<string, string>>({});
    const [loading, setLoading] = useState(true);
    // expandedToAll: when user taps the header in unread mode, show all
    const [expandedToAll, setExpandedToAll] = useState(false);

    // Snapshot of unread IDs at mount time — never changes reactively.
    const initialUnreadRef = useRef<Set<string>>(new Set());

    useEffect(() => {
        api<MessageItem[]>('/api/patient/me/inbox')
            .then(async msgs => {
                setMessages(msgs);
                const initRead = getReadIds();
                const unread = new Set(msgs.map(m => m.id).filter(id => !initRead.has(id)));
                initialUnreadRef.current = unread;

                const friends = await api<{ friend_id: string; friend_display_name: string; friend_username: string }[]>(
                    '/api/patient/me/friends'
                ).catch(() => []);
                const map: Record<string, string> = {};
                friends.forEach(f => { map[f.friend_id] = f.friend_display_name || f.friend_username; });
                setSenders(map);
            })
            .catch(() => { })
            .finally(() => setLoading(false));
    }, []);

    const unreadIds = initialUnreadRef.current;
    const unreadCount = messages.filter(m => unreadIds.has(m.id)).length;
    const isShowingAll = showAll || expandedToAll;
    const displayed = isShowingAll ? messages : messages.filter(m => unreadIds.has(m.id));

    return (
        <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden mb-4">
            {/* Header — tappable to expand to all when in unread mode */}
            <button
                className="w-full px-5 py-4 border-b border-slate-100 flex items-center justify-between text-left"
                onClick={() => !showAll && setExpandedToAll(v => !v)}
                disabled={showAll}
            >
                <div>
                    <h2 className="font-bold text-slate-900">受信メッセージ</h2>
                    <p className="text-xs text-slate-400 mt-0.5">
                        {isShowingAll ? 'フレンドから届いたすべてのメッセージ' : '未読のメッセージ（タップで全件表示）'}
                    </p>
                </div>
                <div className="flex items-center gap-2">
                    {unreadCount > 0 && (
                        <span className="bg-indigo-500 text-white text-xs font-bold px-2.5 py-1 rounded-full">
                            {unreadCount}件未読
                        </span>
                    )}
                    {!showAll && (
                        <svg className={`w-4 h-4 text-slate-400 transition-transform ${expandedToAll ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                        </svg>
                    )}
                </div>
            </button>

            <div className="p-4 space-y-3">
                {loading ? (
                    <p className="text-center text-slate-300 text-sm py-4">読み込み中...</p>
                ) : displayed.length === 0 ? (
                    <p className="text-center text-slate-400 text-sm py-4">
                        {isShowingAll ? '受信したメッセージはありません' : '未読メッセージはありません'}
                    </p>
                ) : (
                    displayed.map(msg => (
                        <MessageCard
                            key={msg.id}
                            msg={msg}
                            sender={senders[msg.sender_patient_id] || `ユーザー (${msg.sender_patient_id.substring(0, 6)}...)`}
                            isUnread={unreadIds.has(msg.id)}
                        />
                    ))
                )}
            </div>
        </div>
    );
}
