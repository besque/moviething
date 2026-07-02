const BASE_URL = import.meta.env.VITE_API_URL || "http://127.0.0.1:8000"

export async function apiFetch(path, options = {}) {
    const token = localStorage.getItem("token")
    
    const res = await fetch(`${BASE_URL}${path}`, {
        ...options,
        headers: {
            "Content-Type": "application/json",
            ...(token ? { "Authorization": `Bearer ${token}` } : {}),
            ...options.headers,
        }
    })

    if (res.status === 401) {
        localStorage.removeItem("token")
        window.location.href = "/login"
    }

    if (!res.ok) throw new Error(await res.text())
    return res.json()
}