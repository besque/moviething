import { BASE_URL, parseErrorMessage } from "./client"

export async function login(email, password) {
    const res = await fetch(`${BASE_URL}/api/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
    })
    if (!res.ok) {
        const message = await parseErrorMessage(res, "Invalid credentials")
        throw new Error(message)
    }
    return res.json()
}

export async function register(username, email, password) {
    const res = await fetch(`${BASE_URL}/api/auth/register`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, email, password }),
    })
    if (!res.ok) {
        const message = await parseErrorMessage(res, "Registration failed")
        throw new Error(message)
    }
    return res.json()
}
