import { useState, useEffect } from "react";
import { api } from "../../api";

interface Estimate {
    id: string;
    condition_name: string;
    category: string;
    description: string | null;
    avg_cost_min: number;
    avg_cost_max: number;
    avg_duration_days_min: number;
    avg_duration_days_max: number;
    insurance_coverage_pct: number | null;
    notes: string | null;
    source: string | null;
}

interface Category {
    category: string;
    count: number;
}

function formatYen(n: number): string {
    if (n >= 10000) return `${Math.round(n / 10000)}万円`;
    return `${n.toLocaleString()}円`;
}

function formatDuration(days: number): string {
    if (days >= 365) {
        const y = Math.round(days / 365 * 10) / 10;
        return y === 1 ? "1年" : `${y}年`;
    }
    if (days >= 30) return `${Math.round(days / 30)}ヶ月`;
    return `${days}日`;
}

export default function CostEstimate() {
    const [categories, setCategories] = useState<Category[]>([]);
    const [results, setResults] = useState<Estimate[]>([]);
    const [query, setQuery] = useState("");
    const [selectedCategory, setSelectedCategory] = useState("");
    const [detail, setDetail] = useState<Estimate | null>(null);
    const [loading, setLoading] = useState(false);

    useEffect(() => { loadCategories(); searchEstimates(); }, []);

    async function loadCategories() {
        try { const d = await api<Category[]>("/api/estimates/categories"); setCategories(d); } catch { }
    }

    async function searchEstimates(q = "", cat = "") {
        setLoading(true);
        try {
            const params = new URLSearchParams();
            if (q) params.set("q", q);
            if (cat) params.set("category", cat);
            const d = await api<Estimate[]>(`/api/estimates/search?${params}`);
            setResults(d);
        } catch { }
        setLoading(false);
    }

    function handleSearch(e: React.FormEvent) {
        e.preventDefault();
        searchEstimates(query, selectedCategory);
    }

    function handleCategoryClick(cat: string) {
        const newCat = selectedCategory === cat ? "" : cat;
        setSelectedCategory(newCat);
        searchEstimates(query, newCat);
    }

    // Removed CATEGORY_ICONS as per emoji strip requirement

    return (
        <div className="max-w-3xl mx-auto py-6 px-4">
            <h1 className="text-2xl font-bold text-slate-900 mb-2">治療コスト推定</h1>
            <p className="text-sm text-slate-500 mb-6">症例別の推定治療費・期間を確認できます</p>

            {/* Search */}
            <form onSubmit={handleSearch} className="mb-5">
                <div className="flex gap-2">
                    <div className="relative flex-1">
                        <input
                            value={query}
                            onChange={e => setQuery(e.target.value)}
                            placeholder="症例名で検索（例: がん、糖尿病）"
                            className="w-full px-3 py-2.5 border border-slate-200 rounded-xl text-sm"
                        />
                    </div>
                    <button type="submit" className="bg-slate-900 text-white px-5 py-2.5 rounded-xl text-sm font-medium">検索</button>
                </div>
            </form>

            {/* Category chips */}
            <div className="flex flex-wrap gap-2 mb-6">
                {categories.map(c => (
                    <button
                        key={c.category}
                        onClick={() => handleCategoryClick(c.category)}
                        className={`px-3 py-1.5 rounded-full text-sm border transition flex items-center gap-1.5 ${selectedCategory === c.category ? "bg-slate-900 text-white border-slate-900" : "bg-white text-slate-600 border-slate-200 hover:border-slate-400"}`}
                    >
                        <span>{c.category}</span>
                        <span className="text-xs opacity-60">({c.count})</span>
                    </button>
                ))}
            </div>

            {/* Detail view */}
            {detail && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 p-4" onClick={() => setDetail(null)}>
                    <div className="bg-white rounded-2xl shadow-xl max-w-lg w-full max-h-[80vh] overflow-y-auto p-6" onClick={e => e.stopPropagation()}>
                        <div className="flex justify-between items-start mb-4">
                            <div>
                                <span className="text-xs bg-slate-100 text-slate-600 px-2 py-0.5 rounded-full">{detail.category}</span>
                                <h2 className="text-xl font-bold text-slate-900 mt-2">{detail.condition_name}</h2>
                            </div>
                            <button onClick={() => setDetail(null)} className="text-slate-400 hover:text-slate-600 text-xl leading-none">×</button>
                        </div>

                        {detail.description && <p className="text-sm text-slate-600 mb-5 leading-relaxed">{detail.description}</p>}

                        <div className="grid grid-cols-2 gap-3 mb-5">
                            <div className="bg-emerald-50 rounded-xl p-4">
                                <div className="text-xs text-emerald-600 mb-1">推定治療費</div>
                                <div className="text-lg font-bold text-emerald-700">{formatYen(detail.avg_cost_min)}</div>
                                <div className="text-xs text-emerald-500">〜 {formatYen(detail.avg_cost_max)}</div>
                            </div>
                            <div className="bg-blue-50 rounded-xl p-4">
                                <div className="text-xs text-blue-600 mb-1">推定治療期間</div>
                                <div className="text-lg font-bold text-blue-700">{formatDuration(detail.avg_duration_days_min)}</div>
                                <div className="text-xs text-blue-500">〜 {formatDuration(detail.avg_duration_days_max)}</div>
                            </div>
                        </div>

                        {detail.insurance_coverage_pct && (
                            <div className="bg-amber-50 rounded-xl p-4 mb-4">
                                <div className="flex justify-between items-center mb-2">
                                    <span className="text-xs text-amber-600">保険適用率</span>
                                    <span className="text-lg font-bold text-amber-700">{detail.insurance_coverage_pct}%</span>
                                </div>
                                <div className="w-full bg-amber-200 rounded-full h-2">
                                    <div className="bg-amber-500 rounded-full h-2" style={{ width: `${detail.insurance_coverage_pct}%` }} />
                                </div>
                                <div className="mt-2 text-xs text-amber-600">
                                    自己負担目安: {formatYen(Math.round(detail.avg_cost_min * (1 - detail.insurance_coverage_pct / 100)))} 〜 {formatYen(Math.round(detail.avg_cost_max * (1 - detail.insurance_coverage_pct / 100)))}
                                </div>
                            </div>
                        )}

                        {detail.notes && (
                            <div className="bg-slate-50 rounded-xl p-4 mb-4">
                                <div className="text-xs text-slate-500 mb-1">補足情報</div>
                                <p className="text-sm text-slate-700">{detail.notes}</p>
                            </div>
                        )}

                        {detail.source && <p className="text-xs text-slate-400">出典: {detail.source}</p>}

                        <div className="mt-4 p-3 bg-yellow-50 border border-yellow-200 rounded-xl">
                            <p className="text-xs text-yellow-700">これらは参考値です。実際の治療費は医療機関、治療方法、個人の状況により異なります。詳しくは担当医にご相談ください。</p>
                        </div>
                    </div>
                </div>
            )}

            {/* Results */}
            {loading ? (
                <div className="text-center py-12 text-slate-400">読み込み中...</div>
            ) : results.length === 0 ? (
                <div className="text-center py-12 text-slate-400">
                    <p>該当する症例が見つかりません</p>
                </div>
            ) : (
                <div className="space-y-3">
                    {results.map(est => (
                        <button
                            key={est.id}
                            onClick={() => setDetail(est)}
                            className="w-full text-left border border-slate-200 rounded-xl p-4 hover:border-slate-300 hover:shadow-sm transition"
                        >
                            <div className="flex items-start justify-between">
                                <div className="flex-1">
                                    <div className="flex items-center gap-2 mb-1">
                                        <h3 className="font-semibold text-slate-900">{est.condition_name}</h3>
                                    </div>
                                    <span className="text-xs bg-slate-100 text-slate-500 px-2 py-0.5 rounded-full">{est.category}</span>
                                    {est.description && <p className="text-sm text-slate-500 mt-2 line-clamp-2">{est.description}</p>}
                                </div>
                                <div className="text-right ml-4 shrink-0">
                                    <div className="text-sm font-bold text-emerald-700">{formatYen(est.avg_cost_min)}</div>
                                    <div className="text-xs text-emerald-500">〜 {formatYen(est.avg_cost_max)}</div>
                                    <div className="text-xs text-slate-400 mt-1">{formatDuration(est.avg_duration_days_min)}〜</div>
                                </div>
                            </div>
                        </button>
                    ))}
                </div>
            )}
        </div>
    );
}
