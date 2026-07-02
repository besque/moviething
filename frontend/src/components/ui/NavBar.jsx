import { useLocation, useNavigate } from "react-router-dom"
import { motion } from "framer-motion"



export default function NavBar() {
    const location = useLocation()
    const navigate = useNavigate()
    const loggedInUsername = localStorage.getItem("username")

    function handleLogout() {
        localStorage.removeItem("token")
        localStorage.removeItem("username")
        navigate("/login")
    }

    const tabs = [
        {
            path: "/browse", label: "Browse", icon: (active) => (
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={active ? 2 : 1.5} className="w-4 h-4">
                    <circle cx="11" cy="11" r="8" />
                    <path d="m21 21-4.35-4.35" strokeLinecap="round" />
                </svg>
            )
        },
        {
            path: "/swipe", label: "Swipe", icon: (active) => (
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={active ? 2 : 1.5} className="w-4 h-4">
                    <rect x="3" y="3" width="18" height="18" rx="3" />
                    <path d="M8 12h8M12 8l4 4-4 4" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
            )
        },
        {
            path: "/feed", label: "Feed", icon: (active) => (
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={active ? 2 : 1.5} className="w-4 h-4">
                    <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
                    <circle cx="9" cy="7" r="4" />
                    <path d="M23 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" strokeLinecap="round" />
                </svg>
            )
        },
        {
            path: "/quiz", label: "Quiz", icon: (active) => (
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={active ? 2 : 1.5} className="w-4 h-4">
                    <circle cx="12" cy="12" r="10" />
                    <path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3" strokeLinecap="round" />
                    <circle cx="12" cy="17" r="0.5" fill="currentColor" />
                </svg>
            )
        },
        {
            path: `/profile/${loggedInUsername}`, label: "Profile", icon: (active) => (
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={active ? 2 : 1.5} className="w-4 h-4">
                    <circle cx="12" cy="8" r="4" />
                    <path d="M4 20c0-4 3.6-7 8-7s8 3 8 7" strokeLinecap="round" />
                </svg>
            )
        },
    ]


    const hide = ["/login", "/register"].includes(location.pathname)
    if (hide) return null

    // on movie detail pages, highlight Browse
    const activePath = location.pathname.startsWith("/movie/") ? "/browse" : location.pathname

    return (
        <div className="fixed top-4 left-0 right-0 flex justify-center z-50 pointer-events-none">
            <motion.div
                initial={{ y: -60, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                transition={{ type: "spring", stiffness: 300, damping: 30 }}
                className="pointer-events-auto flex items-center gap-1 px-3 py-2 rounded-2xl"
                style={{
                    background: "rgba(255, 255, 255, 0.08)",
                    backdropFilter: "blur(40px)",
                    WebkitBackdropFilter: "blur(40px)",
                    border: "1px solid rgba(255,255,255,0.1)",
                    boxShadow: "0 8px 40px rgba(0,0,0,0.4), inset 0 1px 0 rgba(255,255,255,0.1)"
                }}
            >




                {tabs.map(tab => {
                    const active = activePath === tab.path
                    return (
                        <button
                            key={tab.path}
                            onClick={() => navigate(tab.path)}
                            className="relative flex items-center gap-2 px-4 py-2 rounded-xl transition-all duration-200"
                            style={{ color: active ? "rgba(255,255,255,0.95)" : "rgba(255,255,255,0.35)" }}
                        >
                            {active && (
                                <motion.div
                                    layoutId="nav-active"
                                    className="absolute inset-0 rounded-xl"
                                    style={{ background: "rgba(255,255,255,0.12)" }}
                                    transition={{ type: "spring", stiffness: 400, damping: 35 }}
                                />
                            )}
                            <span className="relative z-10">{tab.icon(active)}</span>
                            <span className="relative z-10 text-xs font-medium">{tab.label}</span>
                        </button>
                    )
                })}
                <button
                    onClick={handleLogout}
                    className="relative flex items-center gap-2 px-4 py-2 rounded-xl transition-all duration-200"
                    style={{ color: "rgba(255,255,255,0.35)" }}
                >
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} className="w-4 h-4">
                        <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                    <span className="text-xs font-medium">Logout</span>
                </button>
            </motion.div>
        </div>
    )
}