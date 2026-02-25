import { useState, useEffect, useRef } from "react";
import { api } from "../../api";

const API = import.meta.env.VITE_API_URL || "http://localhost:8000";

interface Patient {
    id: string;
    display_name: string;
}

interface RecordData {
    id: string;
    title: string;
    body: string;
    image_url: string | null;
    hospital_name: string | null;
    hospital_address: string | null;
    department: string | null;
    created_at: string;
    updated_at: string;
}

export default function DoctorDashboard() {
    const [patients, setPatients] = useState<Patient[]>([]);
    const [selectedPatient, setSelectedPatient] = useState<string>("");
    const [records, setRecords] = useState<RecordData[]>([]);
    const [form, setForm] = useState({
        title: "",
        body: "",
        hospital_name: "",
        hospital_address: "",
        department: "",
    });
    const [imageFile, setImageFile] = useState<File | null>(null);
    const [imagePreview, setImagePreview] = useState<string | null>(null);
    const [editingId, setEditingId] = useState<string | null>(null);
    const fileInputRef = useRef<HTMLInputElement>(null);

    useEffect(() => {
        api<Patient[]>("/api/doctor/patients").then(setPatients).catch(() => { });
    }, []);

    useEffect(() => {
        if (selectedPatient) {
            api<RecordData[]>(`/api/doctor/records/${selectedPatient}`)
                .then(setRecords)
                .catch(() => { });
        }
    }, [selectedPatient]);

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

    async function handleSubmit() {
        try {
            let imageUrl: string | null = null;
            if (imageFile) {
                imageUrl = await uploadImage(imageFile);
            }

            const body: Record<string, unknown> = { ...form };
            if (imageUrl) body.image_url = imageUrl;

            if (editingId) {
                await api(`/api/doctor/records/${editingId}`, {
                    method: "PUT",
                    body: JSON.stringify(body),
                });
            } else {
                body.patient_id = selectedPatient;
                await api("/api/doctor/records", {
                    method: "POST",
                    body: JSON.stringify(body),
                });
            }
            resetForm();
            // Reload
            const data = await api<RecordData[]>(`/api/doctor/records/${selectedPatient}`);
            setRecords(data);
        } catch { }
    }

    function resetForm() {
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
    }

    function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
        const file = e.target.files?.[0];
        if (!file) return;
        setImageFile(file);
        const reader = new FileReader();
        reader.onload = () => setImagePreview(reader.result as string);
        reader.readAsDataURL(file);
    }

    return (
        <div className="max-w-3xl mx-auto py-6 px-4">
            <h1 className="text-2xl font-bold text-slate-900 mb-6">医師ダッシュボード</h1>

            {/* Patient selector */}
            <select
                value={selectedPatient}
                onChange={(e) => { setSelectedPatient(e.target.value); resetForm(); }}
                className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm mb-6"
            >
                <option value="">患者を選択してください</option>
                {patients.map((p) => (
                    <option key={p.id} value={p.id}>{p.display_name}</option>
                ))}
            </select>

            {selectedPatient && (
                <>
                    {/* Record form */}
                    <div className="border border-slate-200 rounded-xl p-5 mb-6 shadow-sm">
                        <h2 className="font-semibold text-slate-900 mb-4">
                            {editingId ? "カルテ編集" : "新規カルテ"}
                        </h2>
                        <div className="space-y-3">
                            <input
                                placeholder="タイトル"
                                value={form.title}
                                onChange={(e) => setForm({ ...form, title: e.target.value })}
                                className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm"
                            />
                            <textarea
                                placeholder="診察内容..."
                                value={form.body}
                                onChange={(e) => setForm({ ...form, body: e.target.value })}
                                rows={4}
                                className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm resize-none"
                            />
                            <div className="grid grid-cols-2 gap-3">
                                <input
                                    placeholder="病院名"
                                    value={form.hospital_name}
                                    onChange={(e) => setForm({ ...form, hospital_name: e.target.value })}
                                    className="border border-slate-200 rounded-lg px-3 py-2 text-sm"
                                />
                                <input
                                    placeholder="診療科"
                                    value={form.department}
                                    onChange={(e) => setForm({ ...form, department: e.target.value })}
                                    className="border border-slate-200 rounded-lg px-3 py-2 text-sm"
                                />
                            </div>
                            <input
                                placeholder="病院住所"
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
                                onClick={handleSubmit}
                                disabled={!form.title.trim() || !form.body.trim()}
                                className="bg-slate-900 text-white px-4 py-2 rounded-lg text-sm disabled:opacity-40"
                            >
                                {editingId ? "更新" : "保存"}
                            </button>
                            {editingId && (
                                <button
                                    onClick={resetForm}
                                    className="bg-slate-100 text-slate-600 px-4 py-2 rounded-lg text-sm"
                                >
                                    キャンセル
                                </button>
                            )}
                        </div>
                    </div>

                    {/* Records list */}
                    <h2 className="font-semibold text-slate-900 mb-3">作成済みカルテ</h2>
                    <div className="space-y-4">
                        {records.map((r) => (
                            <div key={r.id} className="border border-slate-200 rounded-xl p-5 shadow-sm">
                                <div className="flex items-start justify-between mb-2">
                                    <h3 className="font-semibold text-slate-900">{r.title}</h3>
                                    <button
                                        onClick={() => startEdit(r)}
                                        className="text-xs text-blue-500 hover:text-blue-700"
                                    >
                                        編集
                                    </button>
                                </div>
                                {(r.hospital_name || r.department) && (
                                    <div className="bg-slate-50 rounded-lg p-2.5 mb-3 text-sm text-slate-600">
                                        {r.hospital_name && <span className="font-medium">{r.hospital_name}</span>}
                                        {r.department && <span className="ml-2">/ {r.department}</span>}
                                        {r.hospital_address && (
                                            <p className="text-xs text-slate-400 mt-0.5">{r.hospital_address}</p>
                                        )}
                                    </div>
                                )}
                                <p className="text-slate-700 whitespace-pre-wrap text-sm mb-2">{r.body}</p>
                                {r.image_url && (
                                    <img
                                        src={`${API}${r.image_url}`}
                                        alt="カルテ画像"
                                        className="w-full max-h-48 object-cover rounded-lg border border-slate-200 mb-2"
                                    />
                                )}
                                <p className="text-xs text-slate-400">
                                    作成: {new Date(r.created_at).toLocaleString("ja-JP")}
                                </p>
                            </div>
                        ))}
                        {records.length === 0 && (
                            <p className="text-slate-400 text-sm text-center py-4">カルテがありません</p>
                        )}
                    </div>
                </>
            )}
        </div>
    );
}
