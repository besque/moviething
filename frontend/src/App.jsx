import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom"
import Login from "@/pages/Login"
import Register from "@/pages/Register"
import Browse from "@/pages/Browse"
import MovieDetail from "@/pages/MovieDetail"
import Swipe from "@/pages/Swipe"
import Feed from "@/pages/Feed"
import Profile from "@/pages/Profile"
import Quiz from "@/pages/Quiz"
import NavBar from "@/components/ui/NavBar"

function RequireAuth({ children }) {
    const token = localStorage.getItem("token")
    if (!token) return <Navigate to="/login" replace />
    return children
}

function RootRedirect() {
    const token = localStorage.getItem("token")
    return <Navigate to={token ? "/browse" : "/login"} replace />
}

function ProfileRedirect() {
    const username = localStorage.getItem("username")
    if (!username) return <Navigate to="/login" replace />
    return <Navigate to={`/profile/${encodeURIComponent(username)}`} replace />
}

export default function App() {
    return (
        <BrowserRouter>
            <Routes>
                <Route path="/" element={<RootRedirect />} />
                <Route path="/login" element={<Login />} />
                <Route path="/register" element={<Register />} />
                <Route path="/browse" element={<RequireAuth><Browse /></RequireAuth>} />
                <Route path="/movie/:id" element={<RequireAuth><MovieDetail /></RequireAuth>} />
                <Route path="/swipe" element={<RequireAuth><Swipe /></RequireAuth>} />
                <Route path="/feed" element={<RequireAuth><Feed /></RequireAuth>} />
                <Route path="/quiz" element={<RequireAuth><Quiz /></RequireAuth>} />
                <Route path="/profile" element={<RequireAuth><ProfileRedirect /></RequireAuth>} />
                <Route path="/profile/:username" element={<Profile />} />
                <Route path="*" element={<RootRedirect />} />
            </Routes>
            <NavBar />
        </BrowserRouter>
    )
}
