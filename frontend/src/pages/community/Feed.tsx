import { useState, useEffect, useRef } from "react";
import { useAuth } from "../../context/AuthContext";
import { api } from "../../api";

const API = import.meta.env.VITE_API_URL || "http://localhost:8000";

interface ReactionCounts {
    cheer: number;
    helpful: number;
    empathy: number;
}

interface PostData {
    id: string;
    author_display_name: string;
    author_age: number | null;
    author_diagnosis: string | null;
    text: string;
    image_url: string | null;
    tags: string[];
    created_at: string;
    is_mine: boolean;
    visibility: string;
    group_names: string[];
    counts: ReactionCounts;
    my_reactions: string[];
}

interface ReactorInfo {
    display_name: string;
    reaction_type: string;
    created_at: string;
}

interface GroupData {
    id: string;
    name: string;
}

interface PopularTag {
    tag: string;
    count: number;
}

const REACTIONS = [
    { type: "cheer", label: "応援" },
    { type: "helpful", label: "参考になった" },
    { type: "empathy", label: "共感" },
] as const;

export default function Feed() {
    const { user } = useAuth();
    const [posts, setPosts] = useState<PostData[]>([]);
    const [newText, setNewText] = useState("");
    const [imageFile, setImageFile] = useState<File | null>(null);
    const [imagePreview, setImagePreview] = useState<string | null>(null);
    const [visibility, setVisibility] = useState("community_only");
    const [selectedGroupIds, setSelectedGroupIds] = useState<string[]>([]);
    const [myGroups, setMyGroups] = useState<GroupData[]>([]);
    const [posting, setPosting] = useState(false);
    const [reactorsPostId, setReactorsPostId] = useState<string | null>(null);
    const [reactors, setReactors] = useState<ReactorInfo[]>([]);
    const fileInputRef = useRef<HTMLInputElement>(null);

    // Search & Filter
    const [searchQuery, setSearchQuery] = useState("");
    const [tagFilter, setTagFilter] = useState("");
    const [popularTags, setPopularTags] = useState<PopularTag[]>([]);
    const [showFilters, setShowFilters] = useState(false);
    const [ageMin, setAgeMin] = useState("");
    const [ageMax, setAgeMax] = useState("");
    const [diagnosisFilter, setDiagnosisFilter] = useState("");

    useEffect(() => {
        loadFeed();
        loadMyGroups();
        loadPopularTags();
    }, []);

    async function loadFeed(tag = tagFilter, search = searchQuery) {
        try {
            const params = new URLSearchParams();
            if (tag) params.set("tag", tag);
            if (search) params.set("search", search);
            if (ageMin) params.set("age_min", ageMin);
            if (ageMax) params.set("age_max", ageMax);
            if (diagnosisFilter) params.set("diagnosis", diagnosisFilter);
            const data = await api<{ posts: PostData[] }>(`/api/community/feed?${params}`);
            setPosts(data.posts);
        } catch { }
    }

    async function loadMyGroups() {
        try {
            const groups = await api<GroupData[]>("/api/patient/me/groups");
            setMyGroups(groups);
        } catch { }
    }

    async function loadPopularTags() {
        try {
            const tags = await api<PopularTag[]>("/api/community/tags/popular?limit=10");
            setPopularTags(tags);
        } catch { }
    }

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

    async function handlePost() {
        if (!newText.trim()) return;
        setPosting(true);
        try {
            let imageUrl: string | null = null;
            if (imageFile) {
                imageUrl = await uploadImage(imageFile);
            }

            await api("/api/community/posts", {
                method: "POST",
                body: JSON.stringify({
                    text: newText,
                    visibility,
                    group_ids: visibility === "group_only" ? selectedGroupIds : [],
                    image_url: imageUrl,
                }),
            });
            setNewText("");
            setImageFile(null);
            setImagePreview(null);
            setVisibility("community_only");
            setSelectedGroupIds([]);
            loadFeed();
            loadPopularTags();
        } catch { }
        setPosting(false);
    }

    async function handleReaction(postId: string, type: string) {
        try {
            await api(`/api/community/posts/${postId}/reactions`, {
                method: "POST",
                body: JSON.stringify({ reaction_type: type }),
            });
            loadFeed();
        } catch { }
    }

    async function handleDelete(postId: string) {
        if (!confirm("この投稿を削除しますか？")) return;
        try {
            await api(`/api/community/posts/${postId}`, { method: "DELETE" });
            loadFeed();
        } catch { }
    }

    async function showReactors(postId: string) {
        try {
            const data = await api<{ reactors: ReactorInfo[] }>(
                `/api/community/posts/${postId}/reactions`
            );
            setReactors(data.reactors);
            setReactorsPostId(postId);
        } catch { }
    }

    function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
        const file = e.target.files?.[0];
        if (!file) return;
        setImageFile(file);
        const reader = new FileReader();
        reader.onload = () => setImagePreview(reader.result as string);
        reader.readAsDataURL(file);
    }

    function toggleGroupId(gid: string) {
        setSelectedGroupIds((prev) =>
            prev.includes(gid) ? prev.filter((id) => id !== gid) : [...prev, gid]
        );
    }

    function handleTagClick(tag: string) {
        const newTag = tagFilter === tag ? "" : tag;
        setTagFilter(newTag);
        loadFeed(newTag, searchQuery);
    }

    function handleSearch(e: React.FormEvent) {
        e.preventDefault();
        loadFeed(tagFilter, searchQuery);
    }

    function clearFilters() {
        setSearchQuery("");
        setTagFilter("");
        setAgeMin("");
        setAgeMax("");
        setDiagnosisFilter("");
        loadFeed("", "");
    }

    // Render text with clickable hashtags
    function renderText(text: string) {
        const parts = text.split(/(#[\w\u3040-\u309F\u30A0-\u30FF\u4E00-\u9FFF]+)/g);
        return parts.map((part, i) => {
            if (part.startsWith("#")) {
                const tag = part.slice(1);
                return (
                    <button
                        key={i}
                        onClick={() => handleTagClick(tag)}
                        className="text-blue-600 hover:underline font-medium"
                    >
                        {part}
                    </button>
                );
            }
            return <span key={i}>{part}</span>;
        });
    }

    const hasActiveFilters = tagFilter || searchQuery || ageMin || ageMax || diagnosisFilter;

    return (
        <div className="max-w-2xl mx-auto py-6 px-4">
            <h1 className="text-2xl font-bold text-slate-900 mb-4">コミュニティ</h1>

            {/* Search bar */}
            <form onSubmit={handleSearch} className="mb-4">
                <div className="flex gap-2">
                    <div className="relative flex-1">
                        <input
                            value={searchQuery}
                            onChange={e => setSearchQuery(e.target.value)}
                            placeholder="投稿を検索..."
                            className="w-full pl-10 pr-3 py-2.5 border border-slate-200 rounded-xl text-sm"
                        />
                    </div>
                    <button type="submit" className="bg-slate-900 text-white px-4 py-2.5 rounded-xl text-sm">検索</button>
                    <button type="button" onClick={() => setShowFilters(!showFilters)} className={`px-3 py-2.5 rounded-xl text-sm border transition ${showFilters ? "bg-slate-900 text-white" : "border-slate-200 text-slate-600"}`}>
                        フィルタ
                    </button>
                </div>
            </form>

            {/* Filters panel */}
            {showFilters && (
                <div className="border border-slate-200 rounded-xl p-4 mb-4 bg-slate-50">
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                        <div>
                            <label className="text-xs text-slate-500 block mb-1">年齢（最小）</label>
                            <input type="number" value={ageMin} onChange={e => setAgeMin(e.target.value)} placeholder="0" className="w-full border border-slate-200 rounded-lg px-2 py-1.5 text-sm" />
                        </div>
                        <div>
                            <label className="text-xs text-slate-500 block mb-1">年齢（最大）</label>
                            <input type="number" value={ageMax} onChange={e => setAgeMax(e.target.value)} placeholder="100" className="w-full border border-slate-200 rounded-lg px-2 py-1.5 text-sm" />
                        </div>
                        <div>
                            <label className="text-xs text-slate-500 block mb-1">診断名</label>
                            <input value={diagnosisFilter} onChange={e => setDiagnosisFilter(e.target.value)} placeholder="例: がん" className="w-full border border-slate-200 rounded-lg px-2 py-1.5 text-sm" />
                        </div>
                    </div>
                    <div className="flex gap-2 mt-3">
                        <button onClick={() => loadFeed()} className="bg-slate-900 text-white px-3 py-1.5 rounded-lg text-xs">フィルタ適用</button>
                        <button onClick={clearFilters} className="text-xs text-slate-500 hover:text-slate-700">クリア</button>
                    </div>
                </div>
            )}

            {/* Popular tags */}
            {popularTags.length > 0 && (
                <div className="flex flex-wrap gap-1.5 mb-4">
                    {popularTags.map(({ tag, count }) => (
                        <button
                            key={tag}
                            onClick={() => handleTagClick(tag)}
                            className={`px-2.5 py-1 rounded-full text-xs border transition ${tagFilter === tag ? "bg-blue-600 text-white border-blue-600" : "bg-white text-blue-600 border-blue-200 hover:border-blue-400"}`}
                        >
                            #{tag} <span className="opacity-60">({count})</span>
                        </button>
                    ))}
                </div>
            )}

            {/* Active filter indicator */}
            {hasActiveFilters && (
                <div className="flex items-center gap-2 mb-4 text-xs text-slate-500">
                    <span>フィルタ中:</span>
                    {tagFilter && <span className="bg-blue-50 text-blue-600 px-2 py-0.5 rounded-full">#{tagFilter}</span>}
                    {searchQuery && <span className="bg-slate-100 text-slate-600 px-2 py-0.5 rounded-full">「{searchQuery}」</span>}
                    {(ageMin || ageMax) && <span className="bg-green-50 text-green-600 px-2 py-0.5 rounded-full">年齢 {ageMin || "0"}~{ageMax || "∞"}</span>}
                    {diagnosisFilter && <span className="bg-purple-50 text-purple-600 px-2 py-0.5 rounded-full">{diagnosisFilter}</span>}
                    <button onClick={clearFilters} className="text-red-400 hover:text-red-600">×クリア</button>
                </div>
            )}

            {/* Post form */}
            {user?.role === "patient" && (
                <div className="border border-slate-200 rounded-xl p-4 mb-8 shadow-sm">
                    <textarea
                        value={newText}
                        onChange={(e) => setNewText(e.target.value)}
                        placeholder="みんなに共有しよう... #ハッシュタグで検索可能"
                        maxLength={500}
                        className="w-full border-0 resize-none text-slate-900 placeholder-slate-400 focus:outline-none min-h-[60px]"
                    />

                    {/* Image preview */}
                    {imagePreview && (
                        <div className="relative mt-2 mb-2">
                            <img src={imagePreview} alt="preview" className="w-full max-h-64 object-cover rounded-lg" />
                            <button
                                onClick={() => { setImageFile(null); setImagePreview(null); }}
                                className="absolute top-2 right-2 bg-black/60 text-white rounded-full w-6 h-6 flex items-center justify-center text-sm hover:bg-black/80"
                            >
                                ×
                            </button>
                        </div>
                    )}

                    <div className="flex items-center justify-between mt-2 pt-2 border-t border-slate-100">
                        <div className="flex items-center gap-3">
                            <span className="text-xs text-slate-400">{newText.length}/500</span>

                            {/* Image upload button */}
                            <input
                                ref={fileInputRef}
                                type="file"
                                accept="image/*"
                                onChange={handleFileSelect}
                                className="hidden"
                            />
                            <button
                                onClick={() => fileInputRef.current?.click()}
                                className="text-slate-400 hover:text-slate-600 text-sm"
                                title="画像を追加"
                            >
                                画像
                            </button>

                            {/* Visibility selector */}
                            <select
                                value={visibility}
                                onChange={(e) => setVisibility(e.target.value)}
                                className="text-xs border border-slate-200 rounded-lg px-2 py-1 text-slate-600"
                            >
                                <option value="community_only">全体公開</option>
                                <option value="group_only">グループ限定</option>
                            </select>
                        </div>

                        <button
                            onClick={handlePost}
                            disabled={posting || !newText.trim() || (visibility === "group_only" && selectedGroupIds.length === 0)}
                            className="bg-slate-900 text-white px-4 py-1.5 rounded-lg text-sm disabled:opacity-40"
                        >
                            投稿
                        </button>
                    </div>

                    {/* Group selector */}
                    {visibility === "group_only" && (
                        <div className="mt-3 pt-3 border-t border-slate-100">
                            <p className="text-xs text-slate-500 mb-2">公開先グループを選択:</p>
                            {myGroups.length === 0 ? (
                                <p className="text-xs text-slate-400 italic">
                                    グループがありません。<a href="/groups" className="text-blue-500 underline">グループを作成</a>してください。
                                </p>
                            ) : (
                                <div className="flex flex-wrap gap-2">
                                    {myGroups.map((g) => (
                                        <button
                                            key={g.id}
                                            onClick={() => toggleGroupId(g.id)}
                                            className={`text-xs px-3 py-1 rounded-full border transition ${selectedGroupIds.includes(g.id)
                                                ? "bg-slate-900 text-white border-slate-900"
                                                : "bg-white text-slate-600 border-slate-200 hover:border-slate-400"
                                                }`}
                                        >
                                            {g.name}
                                        </button>
                                    ))}
                                </div>
                            )}
                        </div>
                    )}
                </div>
            )
            }

            {/* Feed */}
            <div className="space-y-4">
                {posts.map((post) => (
                    <div key={post.id} className="border border-slate-200 rounded-xl p-4 shadow-sm">
                        <div className="flex justify-between items-start mb-2">
                            <div>
                                <span className="font-semibold text-slate-900">{post.author_display_name}</span>
                                {post.author_age && (
                                    <span className="ml-1.5 text-xs text-slate-400">{post.author_age}歳</span>
                                )}
                                {post.author_diagnosis && (
                                    <span className="ml-1.5 text-xs bg-sky-50 text-sky-600 px-1.5 py-0.5 rounded">{post.author_diagnosis}</span>
                                )}
                                {post.visibility === "group_only" && (
                                    <span className="ml-2 text-xs bg-purple-50 text-purple-600 px-2 py-0.5 rounded-full border border-purple-200">
                                        👥 {post.group_names.length > 0 ? post.group_names.join(", ") : "限定公開"}
                                    </span>
                                )}
                            </div>
                            <div className="flex items-center gap-2">
                                <span className="text-xs text-slate-400">
                                    {new Date(post.created_at).toLocaleString("ja-JP")}
                                </span>
                                {post.is_mine && (
                                    <button
                                        onClick={() => handleDelete(post.id)}
                                        className="text-xs text-red-400 hover:text-red-600"
                                    >
                                        削除
                                    </button>
                                )}
                            </div>
                        </div>

                        <p className="text-slate-700 whitespace-pre-wrap mb-2">{renderText(post.text)}</p>

                        {/* Tags */}
                        {post.tags && post.tags.length > 0 && (
                            <div className="flex flex-wrap gap-1 mb-3">
                                {post.tags.map((tag, i) => (
                                    <button
                                        key={i}
                                        onClick={() => handleTagClick(tag)}
                                        className="text-xs text-blue-600 hover:text-blue-800 bg-blue-50 px-2 py-0.5 rounded-full"
                                    >
                                        #{tag}
                                    </button>
                                ))}
                            </div>
                        )}

                        {/* Post image */}
                        {post.image_url && (
                            <img
                                src={`${API}${post.image_url}`}
                                alt="投稿画像"
                                className="w-full max-h-96 object-cover rounded-lg mb-3 border border-slate-200"
                            />
                        )}

                        {/* Reactions */}
                        <div className="flex items-center gap-2 flex-wrap">
                            {REACTIONS.map(({ type, label }) => {
                                const count = post.counts[type as keyof ReactionCounts];
                                const active = post.my_reactions.includes(type);
                                return (
                                    <button
                                        key={type}
                                        onClick={() => handleReaction(post.id, type)}
                                        className={`inline-flex items-center gap-1 px-3 py-1 rounded-full text-sm border transition ${active
                                            ? "bg-amber-50 border-amber-300 text-amber-700"
                                            : "bg-white border-slate-200 text-slate-500 hover:border-slate-400"
                                            }`}
                                    >
                                        {label}
                                        {count > 0 && <span className="text-xs">{count}</span>}
                                    </button>
                                );
                            })}
                            {(post.counts.cheer + post.counts.helpful + post.counts.empathy) > 0 && (
                                <button
                                    onClick={() => showReactors(post.id)}
                                    className="text-xs text-slate-400 hover:text-slate-600 ml-1"
                                >
                                    リアクションした人を見る
                                </button>
                            )}
                        </div>
                    </div>
                ))}
                {posts.length === 0 && (
                    <div className="text-center py-12 text-slate-400">
                        <p>投稿がありません</p>
                    </div>
                )}
            </div>

            {/* Reactors modal */}
            {
                reactorsPostId && (
                    <div
                        className="fixed inset-0 bg-black/30 flex items-center justify-center z-50"
                        onClick={() => setReactorsPostId(null)}
                    >
                        <div
                            className="bg-white rounded-xl p-6 w-full max-w-sm shadow-lg"
                            onClick={(e) => e.stopPropagation()}
                        >
                            <h3 className="font-bold text-slate-900 mb-4">リアクションした人</h3>
                            <div className="space-y-2 max-h-60 overflow-y-auto">
                                {reactors.map((r, i) => (
                                    <div key={i} className="flex items-center justify-between text-sm">
                                        <span className="text-slate-700">{r.display_name}</span>
                                        <span>
                                            {r.reaction_type === "cheer" && "👏"}
                                            {r.reaction_type === "helpful" && "💡"}
                                            {r.reaction_type === "empathy" && "🤝"}
                                        </span>
                                    </div>
                                ))}
                                {reactors.length === 0 && (
                                    <p className="text-slate-400 text-sm">まだリアクションはありません</p>
                                )}
                            </div>
                            <button
                                onClick={() => setReactorsPostId(null)}
                                className="mt-4 w-full bg-slate-100 text-slate-700 py-2 rounded-lg text-sm hover:bg-slate-200"
                            >
                                閉じる
                            </button>
                        </div>
                    </div>
                )
            }
        </div >
    );
}
