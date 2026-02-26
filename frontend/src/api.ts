// When VITE_API_URL is not set, use empty string so requests go through
// the Vite dev-server proxy (/api → http://localhost:8000/api).
// In production, set VITE_API_URL to the absolute backend URL.
const BASE = import.meta.env.VITE_API_URL ?? "";

export async function api<T = any>(
    path: string,
    options: RequestInit = {}
): Promise<T> {
    const token = localStorage.getItem("doctcont_access_token");
    const headers: Record<string, string> = {
        "Content-Type": "application/json",
        ...(options.headers as Record<string, string> || {})
    };
    if (token) {
        headers["Authorization"] = `Bearer ${token}`;
    }

    const res = await fetch(`${BASE}${path}`, {
        ...options,
        headers,
    });
    if (!res.ok) {
        const err = await res.json().catch(() => ({ detail: res.statusText }));
        throw new Error(err.detail || res.statusText);
    }
    if (res.status === 204) return {} as T;
    return res.json();
}

/**
 * Upload a file via multipart/form-data with proper Authorization header.
 * Use this instead of bare fetch() for all file uploads so that
 * Safari (WebKit) receives the Bearer token correctly.
 */
export async function uploadFormData<T = any>(
    path: string,
    formData: FormData
): Promise<T> {
    const token = localStorage.getItem("doctcont_access_token");
    const headers: Record<string, string> = {};
    if (token) {
        headers["Authorization"] = `Bearer ${token}`;
    }
    // Note: do NOT set Content-Type — browser sets it with the boundary automatically
    const res = await fetch(`${BASE}${path}`, {
        method: "POST",
        headers,
        body: formData,
    });
    if (!res.ok) {
        const err = await res.json().catch(() => ({ detail: res.statusText }));
        throw new Error(err.detail || res.statusText);
    }
    return res.json();
}
