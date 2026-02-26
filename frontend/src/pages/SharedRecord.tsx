import { useState, useEffect } from "react";
import { useParams } from "react-router-dom";
import { api } from "../api";

const API = import.meta.env.VITE_API_URL || "http://localhost:8000";

interface SharedRecordData {
    title: string;
    body: string;
    doctor_name: string | null;
    created_at: string;
    is_verified: boolean;
    doctor_badge: boolean;
    image_url: string | null;
    hospital_name: string | null;
    hospital_address: string | null;
    department: string | null;
    record_type: string;
}

export default function SharedRecordPage() {
    const { token } = useParams<{ token: string }>();
    const [record, setRecord] = useState<SharedRecordData | null>(null);
    const [error, setError] = useState("");

    useEffect(() => {
        if (token) {
            api<SharedRecordData>(`/api/shared/${token}`)
                .then(setRecord)
                .catch((err) => setError(err.message));
        }
    }, [token]);

    if (error) {
        return (
            <div className="min-h-screen bg-white flex items-center justify-center">
                <div className="text-center">
                    <p className="text-red-500 text-lg mb-2">エラー</p>
                    <p className="text-slate-500">{error}</p>
                </div>
            </div>
        );
    }

    if (!record) {
        return (
            <div className="min-h-screen bg-white flex items-center justify-center">
                <p className="text-slate-500">読み込み中...</p>
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-white flex items-center justify-center">
            <div className="w-full max-w-2xl p-8">
                <p className="text-sm text-slate-500 mb-2">共有されたカルテ</p>
                <div className="border border-slate-200 rounded-xl shadow-sm p-6">
                    {/* Doctor badge */}
                    {record.doctor_badge && (
                        <div className="flex items-center gap-1.5 mb-3">
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-blue-50 text-blue-700 rounded-full text-xs font-semibold border border-blue-200">
                                <svg className="w-3.5 h-3.5" fill="currentColor" viewBox="0 0 20 20">
                                    <path fillRule="evenodd" d="M16.403 12.652a3 3 0 010-5.304 3 3 0 00-3.75-3.751 3 3 0 00-5.305 0 3 3 0 00-3.751 3.75 3 3 0 000 5.305 3 3 0 003.75 3.751 3 3 0 005.305 0 3 3 0 003.751-3.75zm-2.546-4.46a.75.75 0 00-1.214-.882l-3.483 4.79-1.88-1.88a.75.75 0 10-1.06 1.061l2.5 2.5a.75.75 0 001.137-.089l4-5.5z" clipRule="evenodd" />
                                </svg>
                                医師認証済み
                            </span>
                        </div>
                    )}

                    <h1 className="text-xl font-bold text-slate-900 mb-2">{record.title}</h1>

                    {/* Hospital info */}
                    {(record.hospital_name || record.department) && (
                        <div className="bg-slate-50 rounded-lg p-3 mb-4 text-sm text-slate-600">
                            {record.hospital_name && <p className="font-medium">{record.hospital_name}</p>}
                            {record.hospital_address && <p className="text-xs text-slate-400">{record.hospital_address}</p>}
                            {record.department && <p className="mt-1">{record.department}</p>}
                        </div>
                    )}

                    <p className="text-slate-700 whitespace-pre-wrap mb-4">{record.body}</p>

                    {/* Image */}
                    {record.image_url && (
                        <img
                            src={record.image_url.startsWith("http") ? record.image_url : `${API}${record.image_url}`}
                            alt="カルテ画像"
                            className="w-full rounded-lg mb-4 border border-slate-200"
                        />
                    )}

                    <div className="flex items-center justify-between text-xs text-slate-500">
                        <div>
                            {record.doctor_name ? (
                                <span>担当医: {record.doctor_name}</span>
                            ) : (
                                <span className="italic">患者メモ</span>
                            )}
                        </div>
                        <span>作成: {new Date(record.created_at).toLocaleString("ja-JP")}</span>
                    </div>
                </div>
            </div>
        </div>
    );
}
