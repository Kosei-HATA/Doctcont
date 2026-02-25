import { useState } from "react";
import MyRecords from "./MyRecords";
import HealthProfile from "./HealthProfile";
import CostEstimate from "./CostEstimate";
import DashboardSummary from "../../components/DashboardSummary";
import InboxTile from "./InboxTile";

export default function MyPage() {
    const [activeTab, setActiveTab] = useState<"records" | "health" | "cost" | "inbox">("records");

    const tabs: { key: typeof activeTab; label: string }[] = [
        { key: "records", label: "カルテ" },
        { key: "health", label: "健康・バイタル" },
        { key: "cost", label: "治療費" },
        { key: "inbox", label: "受信箱" },
    ];

    return (
        <div className="max-w-4xl mx-auto py-6 px-4">
            <h1 className="text-2xl font-bold text-slate-900 mb-6">マイページ</h1>

            {/* Top tile: only unread messages */}
            <InboxTile showAll={false} />

            {/* Vitals charts */}
            <DashboardSummary />

            {/* Tabs */}
            <div className="flex gap-1 mt-4 mb-6 border-b border-slate-200 overflow-x-auto">
                {tabs.map(t => (
                    <button
                        key={t.key}
                        onClick={() => setActiveTab(t.key)}
                        className={`pb-3 px-4 text-sm font-medium transition-colors relative whitespace-nowrap flex-shrink-0 ${activeTab === t.key ? "text-slate-900" : "text-slate-500 hover:text-slate-700"}`}
                    >
                        {t.label}
                        {activeTab === t.key && (
                            <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-slate-900" />
                        )}
                    </button>
                ))}
            </div>

            <div className="mt-4">
                {activeTab === "records" && <MyRecords />}
                {activeTab === "health" && <HealthProfile />}
                {activeTab === "cost" && <CostEstimate />}
                {activeTab === "inbox" && <InboxTile showAll={true} />}
            </div>
        </div>
    );
}
