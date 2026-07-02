const BASE_URL = import.meta.env.VITE_API_URL || "http://127.0.0.1:8000"

export async function login(email, password) {
    const res = await fetch(`${BASE_URL}/api/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password })
    })
    if (!res.ok) throw new Error("Invalid credentials")
    return res.json()
}

export async function register(username, email, password) {
    const res = await fetch(`${BASE_URL}/api/auth/register`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, email, password })
    })
    if (!res.ok) throw new Error("Registration failed")
    return res.json()
}