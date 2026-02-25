import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../../api";

interface NotificationItem {
    id: string;
    type: string;
    payload_json: {
        post_id?: string;
        reaction_type?: string;
        reactor_display_name?: string;
    } | null;
    created_at: string;
    read_at: string | null;
}

interface NotificationsData {
    notifications: NotificationItem[];
    unread_count: number;
}

const REACTION_LABELS: Record<string, string> = {
    cheer: "応援",
    helpful: "参考になった",
    empathy: "共感",
};



export default function Notifications() {
    const [notifications, setNotifications] = useState<NotificationItem[]>([]);
    const navigate = useNavigate();

    useEffect(() => {
        loadNotifications();
    }, []);

    const loadNotifications = () => {
        api<NotificationsData>("/api/patient/me/notifications")
            .then((data) => setNotifications(data.notifications))
            .catch(() => { });
    };

    const markRead = async (id: string) => {
        try {
            await api(`/api/patient/me/notifications/${id}/read`, { method: "POST" });
            loadNotifications();
        } catch {
            // ignore
        }
    };

    const formatNotification = (n: NotificationItem): string => {
        if (n.type === "reaction" && n.payload_json) {
            const name = n.payload_json.reactor_display_name || "誰か";
            const rtype = n.payload_json.reaction_type || "";
            const label = REACTION_LABELS[rtype] || rtype;
            return `${name}さんがあなたの投稿に${label}しました`;
        }
        return "新しい通知があります";
    };

    return (
        <div>
            <h1 className="text-xl font-bold text-slate-900 mb-6">通知</h1>

            <div className="space-y-2">
                {notifications.map((n) => (
                    <div
                        key={n.id}
                        className={`border rounded-xl p-4 flex items-center justify-between cursor-pointer transition ${n.read_at
                            ? "border-slate-100 bg-white"
                            : "border-slate-200 bg-slate-50"
                            }`}
                        onClick={() => {
                            if (!n.read_at) markRead(n.id);
                            if (n.payload_json?.post_id) navigate("/community");
                        }}
                    >
                        <div>
                            <p className={`text-sm ${n.read_at ? "text-slate-500" : "text-slate-900 font-medium"}`}>
                                {formatNotification(n)}
                            </p>
                            <p className="text-xs text-slate-400 mt-1">
                                {new Date(n.created_at).toLocaleString("ja-JP")}
                            </p>
                        </div>
                        {!n.read_at && (
                            <span className="w-2 h-2 bg-blue-500 rounded-full flex-shrink-0"></span>
                        )}
                    </div>
                ))}
                {notifications.length === 0 && (
                    <p className="text-slate-500 text-sm text-center py-8">通知はありません</p>
                )}
            </div>
        </div>
    );
}
