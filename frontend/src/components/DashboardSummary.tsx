import { useState, useEffect, useCallback } from 'react';
import { api } from '../api';
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts';

interface VitalLog {
    id: string;
    temperature: number | null;
    weight: number | null;
    recorded_at: string;
}

function VitalCard({ label, data, unit, color, domain }: {
    label: string;
    data: { v: number; t: string }[];
    unit: string;
    color: string;
    domain?: [number | 'auto', number | 'auto'];
}) {
    const latest = data.length > 0 ? data[data.length - 1].v : null;

    return (
        <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-4 flex-1">
            <p className="text-xs font-semibold text-slate-400 uppercase tracking-wide mb-1">{label}</p>
            {latest !== null ? (
                <p className="text-3xl font-bold text-slate-800">
                    {latest}
                    <span className="text-sm font-normal text-slate-400 ml-1">{unit}</span>
                </p>
            ) : (
                <p className="text-2xl font-bold text-slate-200">--<span className="text-sm font-normal ml-1">{unit}</span></p>
            )}
            <div className="h-16 mt-2">
                {data.length > 0 ? (
                    <ResponsiveContainer width="100%" height="100%">
                        <LineChart data={data} margin={{ top: 4, right: 4, left: -30, bottom: 0 }}>
                            <XAxis dataKey="t" hide />
                            <YAxis domain={domain ?? ['auto', 'auto']} hide />
                            <Tooltip
                                contentStyle={{
                                    fontSize: '11px', padding: '2px 8px', borderRadius: '8px',
                                    border: 'none', backgroundColor: '#1e293b', color: '#fff',
                                }}
                                itemStyle={{ color: '#fff' }}
                                formatter={(v) => v !== undefined ? [`${v}${unit}`, ''] : [unit, '']}
                                labelStyle={{ display: 'none' }}
                            />
                            <Line
                                type="monotone" dataKey="v" stroke={color}
                                strokeWidth={2.5} dot={{ r: 2, fill: color }} activeDot={{ r: 4 }}
                            />
                        </LineChart>
                    </ResponsiveContainer>
                ) : (
                    <div className="h-full flex items-center justify-center border border-dashed border-slate-100 rounded-xl">
                        <span className="text-xs text-slate-300">記録なし</span>
                    </div>
                )}
            </div>
        </div>
    );
}

export default function DashboardSummary() {
    const [vitals, setVitals] = useState<VitalLog[]>([]);

    const load = useCallback(() => {
        api<VitalLog[]>('/api/patient/me/vitals')
            .then(v => {
                const sorted = [...v].sort((a, b) =>
                    new Date(a.recorded_at).getTime() - new Date(b.recorded_at).getTime()
                );
                setVitals(sorted);
            })
            .catch(() => { });
    }, []);

    useEffect(() => {
        load();
        // Refresh every 30s in case user just added a vital from another tab
        const t = setInterval(load, 30000);
        return () => clearInterval(t);
    }, [load]);

    const tempData = vitals
        .filter(v => v.temperature !== null)
        .map(v => ({ v: v.temperature as number, t: new Date(v.recorded_at).toLocaleDateString('ja-JP', { month: 'short', day: 'numeric' }) }))
        .slice(-14);

    const weightData = vitals
        .filter(v => v.weight !== null)
        .map(v => ({ v: v.weight as number, t: new Date(v.recorded_at).toLocaleDateString('ja-JP', { month: 'short', day: 'numeric' }) }))
        .slice(-14);

    return (
        <div className="flex flex-col sm:flex-row gap-3 mb-4 mt-2">
            <VitalCard label="体温" data={tempData} unit="℃" color="#f97316" domain={[35, 40]} />
            <VitalCard label="体重" data={weightData} unit="kg" color="#3b82f6" />
        </div>
    );
}
