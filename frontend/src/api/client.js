export const BASE_URL = import.meta.env.VITE_API_URL || "http://127.0.0.1:8000"

export async function parseErrorMessage(res, fallback) {
    const text = await res.text()
    if (!text) return fallback
    try {
        const data = JSON.parse(text)
        if (typeof data?.detail === "string" && data.detail) {
            return data.detail
        }
        if (Array.isArray(data?.detail) && data.detail.length > 0) {
            return data.detail.map(item => item?.msg || JSON.stringify(item)).join(", ")
        }
        if (typeof data?.message === "string" && data.message) {
            return data.message
        }
    } catch {
        // Response is plain text rather than JSON
    }
    return text
}

export async function apiFetch(path, options = {}) {
    const token = localStorage.getItem("token")

    const res = await fetch(`${BASE_URL}${path}`, {
        ...options,
        headers: {
            "Content-Type": "application/json",
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
            ...options.headers,
        },
    })

    if (res.status === 401) {
        localStorage.removeItem("token")
        localStorage.removeItem("username")
        if (!["/login", "/register"].includes(window.location.pathname)) {
            window.location.href = "/login"
        }
        throw new Error("Unauthorized")
    }

    if (!res.ok) {
        const message = await parseErrorMessage(res, `Request failed (${res.status})`)
        throw new Error(message)
    }

    if (res.status === 204 || res.status === 205) {
        return null
    }

    const text = await res.text()
    if (!text) return null
    try {
        return JSON.parse(text)
    } catch {
        return text
    }
}
