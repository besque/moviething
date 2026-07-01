
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom"
import Login from "@/pages/Login"
import Register from "@/pages/Register"
import Browse from "@/pages/Browse"
import MovieDetail from "@/pages/MovieDetail"
import Swipe from "@/pages/Swipe"
import Feed from "@/pages/Feed"
import Profile from "@/pages/Profile"
import NavBar from "@/components/ui/NavBar"


export default function App() {
    return (
        <BrowserRouter>
            <Routes>
                <Route path="/" element={<Navigate to="/login" />} />
                <Route path="/login" element={<Login />} />
                <Route path="/register" element={<Register />} />
                <Route path="/browse" element={<Browse />} />
                <Route path="/movie/:id" element={<MovieDetail />} />
                <Route path="/swipe" element={<Swipe />} />
                <Route path="/feed" element={<Feed />} />
                <Route path="/profile" element={<Profile />} />
                <Route path="/profile/:username" element={<Profile />} />
            </Routes>
            <NavBar />
        </BrowserRouter>
    )
}