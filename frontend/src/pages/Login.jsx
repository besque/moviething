import { useState } from "react"
import { useNavigate, useLocation, Link } from "react-router-dom"
import { login } from "@/api/auth"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"

export default function Login() {
    const [email, setEmail] = useState("")
    const [password, setPassword] = useState("")
    const [error, setError] = useState("")
    const [submitting, setSubmitting] = useState(false)
    const navigate = useNavigate()
    const location = useLocation()
    const registered = Boolean(location.state?.registered)

    async function handleSubmit(e) {
        e.preventDefault()
        if (submitting) return
        setError("")
        setSubmitting(true)
        try {
            const data = await login(email.trim(), password)
            localStorage.setItem("token", data.access_token)
            localStorage.setItem("username", data.username)
            navigate("/browse")
        } catch (err) {
            setError(err?.message || "Invalid email or password")
        } finally {
            setSubmitting(false)
        }
    }

    return (
        <div className="min-h-screen flex items-center justify-center bg-background px-4">
            <Card className="w-full max-w-md">
                <CardHeader>
                    <CardTitle className="text-2xl text-center">moviething</CardTitle>
                </CardHeader>
                <CardContent>
                    {registered && !error && (
                        <p
                            role="status"
                            className="mb-4 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-sm text-emerald-300"
                        >
                            Account created. Sign in to continue.
                        </p>
                    )}
                    <form onSubmit={handleSubmit} className="space-y-4">
                        <div className="space-y-2">
                            <Label htmlFor="email">Email</Label>
                            <Input
                                id="email"
                                type="email"
                                value={email}
                                onChange={e => setEmail(e.target.value)}
                                placeholder="you@example.com"
                                required
                                disabled={submitting}
                            />
                        </div>
                        <div className="space-y-2">
                            <Label htmlFor="password">Password</Label>
                            <Input
                                id="password"
                                type="password"
                                value={password}
                                onChange={e => setPassword(e.target.value)}
                                placeholder="••••••••"
                                required
                                disabled={submitting}
                            />
                        </div>
                        {error && <p className="text-sm text-red-500">{error}</p>}
                        <Button type="submit" className="w-full" disabled={submitting}>
                            {submitting ? "Signing in..." : "Sign in"}
                        </Button>
                        <p className="text-sm text-center text-muted-foreground">
                            Don't have an account?{" "}
                            <Link to="/register" className="underline text-foreground">Register</Link>
                        </p>
                    </form>
                </CardContent>
            </Card>
        </div>
    )
}
