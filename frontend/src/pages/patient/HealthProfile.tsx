import { useState, useEffect, useId } from "react";
import { api } from "../../api";

interface HealthProfileData {
    id: string;
    patient_id: string;
    diet_restrictions: string[];
    can_travel: boolean | null;
    travel_notes: string | null;
    exercise_level: string | null;
    allergies: string[];
    current_medications: string[];
    mobility_level: string | null;
    sleep_quality: string | null;
    pain_level: number | null;
    additional_notes: string | null;
    updated_at: string;
}

interface VitalData {
    id: string;
    patient_id: string;
    temperature: number | null;
    systolic_bp: number | null;
    diastolic_bp: number | null;
    weight: number | null;
    note: string | null;
    recorded_at: string;
}

const DIET_OPTIONS = [
    { value: "低塩分", label: "低塩分" },
    { value: "低糖質", label: "低糖質" },
    { value: "グルテンフリー", label: "グルテンフリー" },
    { value: "乳製品控えめ", label: "乳製品控えめ" },
    { value: "高タンパク", label: "高タンパク" },
    { value: "制限なし", label: "制限なし" },
];

const EXERCISE_OPTIONS = [
    { value: "none", label: "運動なし" },
    { value: "light", label: "軽い運動" },
    { value: "moderate", label: "中程度" },
    { value: "active", label: "活発" },
];

const MOBILITY_OPTIONS = [
    { value: "independent", label: "自立" },
    { value: "assisted", label: "一部介助" },
    { value: "wheelchair", label: "車椅子" },
    { value: "bedridden", label: "寝たきり" },
];

const SLEEP_OPTIONS = [
    { value: "good", label: "良好" },
    { value: "fair", label: "普通" },
    { value: "poor", label: "不良" },
];

// Animated Water-level Trend Graph Component
function WaterLevelChart({ data, maxValue, colorClass, label }: { data: { val: number, date: string }[], maxValue: number, colorClass: string, label: string }) {
    // useId generates a stable, unique ID per component instance —
    // critical for Safari/WebKit which requires globally unique SVG gradient IDs.
    const uid = useId();
    const gradientId = `grad-${uid.replace(/:/g, "")}`;

    if (data.length === 0) return null;

    // We create a wave path by animating multiple paths via CSS
    const width = 1000;
    const height = 200;
    const step = data.length > 1 ? width / (data.length - 1) : width;

    // Map data to y-coordinates relative to history
    const pathPoints = data.map((d, i) => {
        const x = i * step;
        const boundedVal = Math.max(0, Math.min(d.val, maxValue));
        const y = height - (boundedVal / maxValue) * height * 0.8; // Leave 20% room at top
        return `${x},${y}`;
    }).join(" ");

    return (
        <div className="relative w-full h-32 rounded-xl overflow-hidden bg-slate-50 border border-slate-100 flex flex-col justify-end">
            <div className="absolute top-2 left-3 z-10 text-xs font-semibold text-slate-500">{label}</div>

            <svg viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none" className="absolute bottom-0 left-0 w-full h-full opacity-80">
                <style>
                    {`
                        @keyframes wave-${gradientId} {
                            0% { transform: translateX(0); }
                            100% { transform: translateX(${width * -1}px); }
                        }
                        .wave1-${gradientId} { animation: wave-${gradientId} 12s linear infinite; }
                        .wave2-${gradientId} { animation: wave-${gradientId} 8s linear infinite reverse; opacity: 0.5; }
                    `}
                </style>
                <defs>
                    <linearGradient id={gradientId} x1="0" x2="0" y1="0" y2="1">
                        <stop offset="0%" stopColor="currentColor" stopOpacity="0.6" className={colorClass} />
                        <stop offset="100%" stopColor="currentColor" stopOpacity="0.1" className={colorClass} />
                    </linearGradient>
                </defs>

                {/* Background wave (offset) */}
                <g className={`wave2-${gradientId}`}>
                    <path
                        d={`M0,${height} L${pathPoints} L${width},${height} L${width * 2},${height} Z`}
                        fill={`url(#${gradientId})`}
                    />
                </g>
                {/* Foreground wave */}
                <g className={`wave1-${gradientId}`}>
                    <path
                        d={`M0,${height} L${pathPoints} L${width * 2},${height} Z`}
                        fill={`url(#${gradientId})`}
                    />
                </g>
                <polyline
                    points={pathPoints}
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="3"
                    className={colorClass}
                />
            </svg>

            {/* Render data values at points */}
            <div className="absolute top-0 left-0 w-full h-full flex justify-between items-end px-2 pb-1 pointer-events-none">
                {data.map((d, i) => (
                    <div key={i} className="flex flex-col items-center gap-1 z-10">
                        <span className="text-[10px] font-medium text-slate-700 bg-white/70 px-1 rounded">{d.val}</span>
                    </div>
                ))}
            </div>

            {/* Dates */}
            <div className="absolute bottom-1 w-full flex justify-between items-center px-2">
                {data.map((d, i) => (
                    <span key={i} className="text-[8px] text-slate-400 z-10 bg-white/50 px-1 rounded">{d.date}</span>
                ))}
            </div>
        </div>
    );
}

export default function HealthProfile() {
    const [profile, setProfile] = useState<HealthProfileData | null>(null);
    const [vitals, setVitals] = useState<VitalData[]>([]);
    const [tab, setTab] = useState<"overview" | "questionnaire" | "vitals">("overview");
    const [saving, setSaving] = useState(false);
    const [vitalForm, setVitalForm] = useState({ temperature: "", systolic_bp: "", diastolic_bp: "", weight: "", note: "" });
    const [editProfile, setEditProfile] = useState<HealthProfileData | null>(null);
    const [newAllergy, setNewAllergy] = useState("");
    const [newMed, setNewMed] = useState("");

    useEffect(() => { loadProfile(); loadVitals(); }, []);

    async function loadProfile() {
        try { const d = await api<HealthProfileData>("/api/patient/me/health"); setProfile(d); } catch { }
    }
    async function loadVitals() {
        try { const d = await api<VitalData[]>("/api/patient/me/vitals"); setVitals(d); } catch { }
    }

    async function saveProfile() {
        if (!editProfile) return;
        setSaving(true);
        try {
            const d = await api<HealthProfileData>("/api/patient/me/health", {
                method: "PUT",
                body: JSON.stringify({
                    diet_restrictions: editProfile.diet_restrictions,
                    can_travel: editProfile.can_travel,
                    travel_notes: editProfile.travel_notes,
                    exercise_level: editProfile.exercise_level,
                    allergies: editProfile.allergies,
                    current_medications: editProfile.current_medications,
                    mobility_level: editProfile.mobility_level,
                    sleep_quality: editProfile.sleep_quality,
                    pain_level: editProfile.pain_level,
                    additional_notes: editProfile.additional_notes,
                }),
            });
            setProfile(d);
            setEditProfile(null);
            setTab("overview");
        } catch { }
        setSaving(false);
    }

    async function addVital() {
        try {
            await api("/api/patient/me/vitals", {
                method: "POST",
                body: JSON.stringify({
                    temperature: vitalForm.temperature ? parseFloat(vitalForm.temperature) : null,
                    systolic_bp: vitalForm.systolic_bp ? parseInt(vitalForm.systolic_bp) : null,
                    diastolic_bp: vitalForm.diastolic_bp ? parseInt(vitalForm.diastolic_bp) : null,
                    weight: vitalForm.weight ? parseFloat(vitalForm.weight) : null,
                    note: vitalForm.note || null,
                }),
            });
            setVitalForm({ temperature: "", systolic_bp: "", diastolic_bp: "", weight: "", note: "" });
            loadVitals();
        } catch { }
    }

    async function deleteVital(id: string) {
        try { await api(`/api/patient/me/vitals/${id}`, { method: "DELETE" }); loadVitals(); } catch { }
    }

    const exerciseLabel = (v: string | null) => EXERCISE_OPTIONS.find(o => o.value === v)?.label || "未設定";
    const mobilityLabel = (v: string | null) => MOBILITY_OPTIONS.find(o => o.value === v)?.label || "未設定";
    const sleepLabel = (v: string | null) => SLEEP_OPTIONS.find(o => o.value === v)?.label || "未設定";

    return (
        <div className="py-2">
            {/* Tabs */}
            <div className="flex gap-1 mb-6 bg-slate-100 rounded-lg p-1">
                {([
                    { key: "overview" as const, label: "概要" },
                    { key: "questionnaire" as const, label: "質問票" },
                    { key: "vitals" as const, label: "バイタル" },
                ] as const).map(({ key, label }) => (
                    <button
                        key={key}
                        onClick={() => { setTab(key); if (key === "questionnaire" && profile) setEditProfile({ ...profile }); }}
                        className={`flex-1 py-2.5 px-3 rounded-md text-sm font-medium transition ${tab === key ? "bg-white text-slate-900 shadow-sm" : "text-slate-500 hover:text-slate-700"}`}
                    >{label}</button>
                ))}
            </div>

            {/* Overview Tab */}
            {tab === "overview" && profile && (
                <div className="space-y-4">
                    {/* Status Cards */}
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                        <div className="border border-slate-200 rounded-xl p-4 text-center">
                            <div className="text-xs text-slate-500">旅行</div>
                            <div className="text-sm font-semibold text-slate-900 mt-1">{profile.can_travel === null ? "未設定" : profile.can_travel ? "可能" : "制限あり"}</div>
                        </div>
                        <div className="border border-slate-200 rounded-xl p-4 text-center">
                            <div className="text-xs text-slate-500">運動</div>
                            <div className="text-sm font-semibold text-slate-900 mt-1">{exerciseLabel(profile.exercise_level)}</div>
                        </div>
                        <div className="border border-slate-200 rounded-xl p-4 text-center">
                            <div className="text-xs text-slate-500">移動能力</div>
                            <div className="text-sm font-semibold text-slate-900 mt-1">{mobilityLabel(profile.mobility_level)}</div>
                        </div>
                        <div className="border border-slate-200 rounded-xl p-4 text-center">
                            <div className="text-xs text-slate-500">睡眠</div>
                            <div className="text-sm font-semibold text-slate-900 mt-1">{sleepLabel(profile.sleep_quality)}</div>
                        </div>
                        <div className="border border-slate-200 rounded-xl p-4 text-center">
                            <div className="text-xs text-slate-500">痛みレベル</div>
                            <div className="text-sm font-semibold text-slate-900 mt-1">{profile.pain_level !== null ? `${profile.pain_level}/10` : "未設定"}</div>
                        </div>
                        <div className="border border-slate-200 rounded-xl p-4 text-center">
                            <div className="text-xs text-slate-500">食事制限</div>
                            <div className="text-sm font-semibold text-slate-900 mt-1">{profile.diet_restrictions.length > 0 ? profile.diet_restrictions.length + "件" : "なし"}</div>
                        </div>
                    </div>

                    {/* Detail sections */}
                    {profile.diet_restrictions.length > 0 && (
                        <div className="border border-slate-200 rounded-xl p-4">
                            <h3 className="font-semibold text-slate-900 mb-2">食事制限</h3>
                            <div className="flex flex-wrap gap-2">
                                {profile.diet_restrictions.map((d, i) => (
                                    <span key={i} className="bg-slate-100 text-slate-700 px-3 py-1 rounded-full text-sm">{d}</span>
                                ))}
                            </div>
                        </div>
                    )}
                    {profile.allergies.length > 0 && (
                        <div className="border border-slate-200 rounded-xl p-4">
                            <h3 className="font-semibold text-slate-900 mb-2">アレルギー</h3>
                            <div className="flex flex-wrap gap-2">
                                {profile.allergies.map((a, i) => (
                                    <span key={i} className="bg-slate-100 text-slate-700 px-3 py-1 rounded-full text-sm">{a}</span>
                                ))}
                            </div>
                        </div>
                    )}
                    {profile.current_medications.length > 0 && (
                        <div className="border border-slate-200 rounded-xl p-4">
                            <h3 className="font-semibold text-slate-900 mb-2">服用中の薬</h3>
                            <div className="flex flex-wrap gap-2">
                                {profile.current_medications.map((m, i) => (
                                    <span key={i} className="bg-slate-100 text-slate-700 px-3 py-1 rounded-full text-sm">{m}</span>
                                ))}
                            </div>
                        </div>
                    )}

                    {/* Latest Vitals mini */}
                    {vitals.length > 0 && (
                        <div className="border border-slate-200 rounded-xl p-4">
                            <h3 className="font-semibold text-slate-900 mb-3">最新のバイタル</h3>
                            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                                {vitals[0].temperature && (
                                    <div className="bg-slate-50 rounded-lg p-3 text-center border border-slate-100">
                                        <div className="text-xs text-slate-500">体温</div>
                                        <div className="text-lg font-bold text-slate-700">{vitals[0].temperature}°C</div>
                                    </div>
                                )}
                                {vitals[0].systolic_bp && (
                                    <div className="bg-slate-50 rounded-lg p-3 text-center border border-slate-100">
                                        <div className="text-xs text-slate-500">血圧</div>
                                        <div className="text-lg font-bold text-slate-700">{vitals[0].systolic_bp}/{vitals[0].diastolic_bp}</div>
                                    </div>
                                )}
                                {vitals[0].weight && (
                                    <div className="bg-slate-50 rounded-lg p-3 text-center border border-slate-100">
                                        <div className="text-xs text-slate-500">体重</div>
                                        <div className="text-lg font-bold text-slate-700">{vitals[0].weight}kg</div>
                                    </div>
                                )}
                                <div className="bg-slate-50 rounded-lg p-3 text-center border border-slate-100">
                                    <div className="text-xs text-slate-500">記録日</div>
                                    <div className="text-sm font-bold text-slate-700 mt-1">{new Date(vitals[0].recorded_at).toLocaleDateString("ja-JP")}</div>
                                </div>
                            </div>
                        </div>
                    )}

                    <button
                        onClick={() => { setEditProfile(profile ? { ...profile } : null); setTab("questionnaire"); }}
                        className="w-full bg-slate-900 text-white py-3 rounded-xl text-sm font-medium hover:bg-slate-800 transition"
                    >
                        質問票を更新する
                    </button>
                </div>
            )}

            {/* Questionnaire Tab */}
            {tab === "questionnaire" && editProfile && (
                <div className="space-y-5">
                    {/* Diet */}
                    <div className="border border-slate-200 rounded-xl p-4">
                        <h3 className="font-semibold text-slate-900 mb-3">食事について</h3>
                        <p className="text-sm text-slate-500 mb-2">食事制限がありますか？（複数選択可）</p>
                        <div className="flex flex-wrap gap-2">
                            {DIET_OPTIONS.map(opt => (
                                <button
                                    key={opt.value}
                                    onClick={() => {
                                        const has = editProfile.diet_restrictions.includes(opt.value);
                                        setEditProfile({
                                            ...editProfile,
                                            diet_restrictions: has
                                                ? editProfile.diet_restrictions.filter(d => d !== opt.value)
                                                : [...editProfile.diet_restrictions, opt.value]
                                        });
                                    }}
                                    className={`px-3 py-1.5 rounded-full text-sm border transition ${editProfile.diet_restrictions.includes(opt.value) ? "bg-slate-900 text-white border-slate-900" : "bg-white text-slate-600 border-slate-200 hover:border-slate-400"}`}
                                >{opt.label}</button>
                            ))}
                        </div>
                    </div>

                    {/* Travel */}
                    <div className="border border-slate-200 rounded-xl p-4">
                        <h3 className="font-semibold text-slate-900 mb-3">旅行について</h3>
                        <p className="text-sm text-slate-500 mb-2">旅行は可能ですか？</p>
                        <div className="flex gap-3 mb-3">
                            {[{ v: true, l: "はい" }, { v: false, l: "いいえ" }].map(({ v, l }) => (
                                <button
                                    key={String(v)}
                                    onClick={() => setEditProfile({ ...editProfile, can_travel: v })}
                                    className={`px-4 py-2 rounded-lg text-sm border transition ${editProfile.can_travel === v ? "bg-slate-900 text-white border-slate-900" : "bg-white text-slate-600 border-slate-200"}`}
                                >{l}</button>
                            ))}
                        </div>
                        <input
                            placeholder="旅行に関するメモ（任意）"
                            value={editProfile.travel_notes || ""}
                            onChange={e => setEditProfile({ ...editProfile, travel_notes: e.target.value })}
                            className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm"
                        />
                    </div>

                    {/* Exercise */}
                    <div className="border border-slate-200 rounded-xl p-4">
                        <h3 className="font-semibold text-slate-900 mb-3">運動レベル</h3>
                        <div className="grid grid-cols-2 gap-2">
                            {EXERCISE_OPTIONS.map(opt => (
                                <button
                                    key={opt.value}
                                    onClick={() => setEditProfile({ ...editProfile, exercise_level: opt.value })}
                                    className={`py-2.5 rounded-lg text-sm border transition ${editProfile.exercise_level === opt.value ? "bg-slate-900 text-white border-slate-900" : "bg-white text-slate-600 border-slate-200"}`}
                                >{opt.label}</button>
                            ))}
                        </div>
                    </div>

                    {/* Allergies */}
                    <div className="border border-slate-200 rounded-xl p-4">
                        <h3 className="font-semibold text-slate-900 mb-3">アレルギー</h3>
                        <div className="flex flex-wrap gap-2 mb-2">
                            {editProfile.allergies.map((a, i) => (
                                <span key={i} className="bg-slate-50 text-slate-700 px-3 py-1 rounded-full text-sm border border-slate-200 flex items-center gap-1">
                                    {a}
                                    <button onClick={() => setEditProfile({ ...editProfile, allergies: editProfile.allergies.filter((_, j) => j !== i) })} className="text-slate-400 hover:text-slate-600">×</button>
                                </span>
                            ))}
                        </div>
                        <div className="flex gap-2">
                            <input value={newAllergy} onChange={e => setNewAllergy(e.target.value)} placeholder="アレルギーを追加" className="flex-1 border border-slate-200 rounded-lg px-3 py-2 text-sm" />
                            <button onClick={() => { if (newAllergy.trim()) { setEditProfile({ ...editProfile, allergies: [...editProfile.allergies, newAllergy.trim()] }); setNewAllergy(""); } }} className="bg-slate-100 text-slate-700 px-3 py-2 rounded-lg text-sm">追加</button>
                        </div>
                    </div>

                    {/* Medications */}
                    <div className="border border-slate-200 rounded-xl p-4">
                        <h3 className="font-semibold text-slate-900 mb-3">服用中の薬</h3>
                        <div className="flex flex-wrap gap-2 mb-2">
                            {editProfile.current_medications.map((m, i) => (
                                <span key={i} className="bg-slate-50 text-slate-700 px-3 py-1 rounded-full text-sm border border-slate-200 flex items-center gap-1">
                                    {m}
                                    <button onClick={() => setEditProfile({ ...editProfile, current_medications: editProfile.current_medications.filter((_, j) => j !== i) })} className="text-slate-400 hover:text-slate-600">×</button>
                                </span>
                            ))}
                        </div>
                        <div className="flex gap-2">
                            <input value={newMed} onChange={e => setNewMed(e.target.value)} placeholder="薬を追加" className="flex-1 border border-slate-200 rounded-lg px-3 py-2 text-sm" />
                            <button onClick={() => { if (newMed.trim()) { setEditProfile({ ...editProfile, current_medications: [...editProfile.current_medications, newMed.trim()] }); setNewMed(""); } }} className="bg-slate-100 text-slate-700 px-3 py-2 rounded-lg text-sm">追加</button>
                        </div>
                    </div>

                    {/* Mobility */}
                    <div className="border border-slate-200 rounded-xl p-4">
                        <h3 className="font-semibold text-slate-900 mb-3">移動能力</h3>
                        <div className="grid grid-cols-2 gap-2">
                            {MOBILITY_OPTIONS.map(opt => (
                                <button
                                    key={opt.value}
                                    onClick={() => setEditProfile({ ...editProfile, mobility_level: opt.value })}
                                    className={`py-2.5 rounded-lg text-sm border transition ${editProfile.mobility_level === opt.value ? "bg-slate-900 text-white border-slate-900" : "bg-white text-slate-600 border-slate-200"}`}
                                >{opt.label}</button>
                            ))}
                        </div>
                    </div>

                    {/* Sleep */}
                    <div className="border border-slate-200 rounded-xl p-4">
                        <h3 className="font-semibold text-slate-900 mb-3">睡眠の質</h3>
                        <div className="grid grid-cols-3 gap-2">
                            {SLEEP_OPTIONS.map(opt => (
                                <button
                                    key={opt.value}
                                    onClick={() => setEditProfile({ ...editProfile, sleep_quality: opt.value })}
                                    className={`py-2.5 rounded-lg text-sm border transition ${editProfile.sleep_quality === opt.value ? "bg-slate-900 text-white border-slate-900" : "bg-white text-slate-600 border-slate-200"}`}
                                >{opt.label}</button>
                            ))}
                        </div>
                    </div>

                    {/* Pain Level */}
                    <div className="border border-slate-200 rounded-xl p-4">
                        <h3 className="font-semibold text-slate-900 mb-3">痛みレベル (0-10)</h3>
                        <input
                            type="range" min="0" max="10" value={editProfile.pain_level ?? 0}
                            onChange={e => setEditProfile({ ...editProfile, pain_level: parseInt(e.target.value) })}
                            className="w-full"
                        />
                        <div className="flex justify-between text-xs text-slate-400 mt-1">
                            <span>痛みなし (0)</span>
                            <span className="font-bold text-slate-900 text-lg">{editProfile.pain_level ?? 0}</span>
                            <span>最大の痛み (10)</span>
                        </div>
                    </div>

                    {/* Notes */}
                    <div className="border border-slate-200 rounded-xl p-4">
                        <h3 className="font-semibold text-slate-900 mb-3">その他メモ</h3>
                        <textarea
                            value={editProfile.additional_notes || ""}
                            onChange={e => setEditProfile({ ...editProfile, additional_notes: e.target.value })}
                            rows={3}
                            className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm resize-none"
                            placeholder="その他の重要な情報を記入..."
                        />
                    </div>

                    <div className="flex gap-3">
                        <button onClick={saveProfile} disabled={saving} className="flex-1 bg-slate-900 text-white py-3 rounded-xl text-sm font-medium disabled:opacity-40">
                            {saving ? "保存中..." : "保存する"}
                        </button>
                        <button onClick={() => { setEditProfile(null); setTab("overview"); }} className="bg-slate-100 text-slate-600 py-3 px-6 rounded-xl text-sm">
                            キャンセル
                        </button>
                    </div>
                </div>
            )}

            {/* Vitals Tab */}
            {tab === "vitals" && (
                <div className="space-y-4">
                    {/* Input form */}
                    <div className="border border-slate-200 rounded-xl p-4">
                        <h3 className="font-semibold text-slate-900 mb-3">新しいバイタルを記録</h3>
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-3">
                            <div>
                                <label className="text-xs text-slate-500 block mb-1">体温 (°C)</label>
                                <input type="number" step="0.1" value={vitalForm.temperature} onChange={e => setVitalForm({ ...vitalForm, temperature: e.target.value })} className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm" placeholder="36.5" />
                            </div>
                            <div>
                                <label className="text-xs text-slate-500 block mb-1">収縮期血圧</label>
                                <input type="number" value={vitalForm.systolic_bp} onChange={e => setVitalForm({ ...vitalForm, systolic_bp: e.target.value })} className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm" placeholder="120" />
                            </div>
                            <div>
                                <label className="text-xs text-slate-500 block mb-1">拡張期血圧</label>
                                <input type="number" value={vitalForm.diastolic_bp} onChange={e => setVitalForm({ ...vitalForm, diastolic_bp: e.target.value })} className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm" placeholder="80" />
                            </div>
                            <div>
                                <label className="text-xs text-slate-500 block mb-1">体重 (kg)</label>
                                <input type="number" step="0.1" value={vitalForm.weight} onChange={e => setVitalForm({ ...vitalForm, weight: e.target.value })} className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm" placeholder="60.0" />
                            </div>
                        </div>
                        <input value={vitalForm.note} onChange={e => setVitalForm({ ...vitalForm, note: e.target.value })} placeholder="メモ（任意）" className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm mb-3" />
                        <button onClick={addVital} className="bg-slate-900 text-white px-4 py-2 rounded-lg text-sm hover:bg-slate-800">記録する</button>
                    </div>

                    {/* Water-level Vitals Chart */}
                    {vitals.length > 0 && (
                        <div className="border border-slate-200 rounded-xl p-4">
                            <h3 className="font-semibold text-slate-900 mb-4">推移グラフ</h3>
                            <div className="space-y-6">
                                <WaterLevelChart
                                    label="体温 (°C)"
                                    data={[...vitals].reverse().filter(v => v.temperature).map(v => ({ val: v.temperature!, date: new Date(v.recorded_at).toLocaleDateString("ja-JP", { month: "numeric", day: "numeric" }) }))}
                                    maxValue={40.0}
                                    colorClass="text-orange-400"
                                />
                                <WaterLevelChart
                                    label="血圧 (mmHg)"
                                    data={[...vitals].reverse().filter(v => v.systolic_bp).map(v => ({ val: v.systolic_bp!, date: new Date(v.recorded_at).toLocaleDateString("ja-JP", { month: "numeric", day: "numeric" }) }))}
                                    maxValue={200}
                                    colorClass="text-rose-400"
                                />
                                <WaterLevelChart
                                    label="体重 (kg)"
                                    data={[...vitals].reverse().filter(v => v.weight).map(v => ({ val: v.weight!, date: new Date(v.recorded_at).toLocaleDateString("ja-JP", { month: "numeric", day: "numeric" }) }))}
                                    maxValue={100}
                                    colorClass="text-emerald-400"
                                />
                            </div>
                        </div>
                    )}

                    {/* Vitals list */}
                    <div className="space-y-2">
                        {vitals.map(v => (
                            <div key={v.id} className="border border-slate-200 rounded-xl p-3 flex items-center justify-between">
                                <div className="flex items-center gap-4 flex-wrap">
                                    <span className="text-xs text-slate-400">{new Date(v.recorded_at).toLocaleString("ja-JP")}</span>
                                    {v.temperature && <span className="text-sm"><span className="text-slate-600 font-medium whitespace-nowrap">体温: {v.temperature}°C</span></span>}
                                    {v.systolic_bp && <span className="text-sm"><span className="text-slate-600 font-medium whitespace-nowrap">血圧: {v.systolic_bp}/{v.diastolic_bp}</span></span>}
                                    {v.weight && <span className="text-sm"><span className="text-slate-600 font-medium whitespace-nowrap">体重: {v.weight}kg</span></span>}
                                    {v.note && <span className="text-xs text-slate-500">{v.note}</span>}
                                </div>
                                <button onClick={() => deleteVital(v.id)} className="text-xs text-red-400 hover:text-red-600 shrink-0 ml-2">削除</button>
                            </div>
                        ))}
                        {vitals.length === 0 && <p className="text-center text-slate-400 py-8">記録がありません</p>}
                    </div>
                </div>
            )}
        </div>
    );
}
