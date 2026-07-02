import { useState, useEffect } from "react"
import { useParams, useNavigate } from "react-router-dom"
import { motion, AnimatePresence } from "framer-motion"
import { apiFetch } from "@/api/client"
import { recordSwipe } from "@/api/swipe"
import StarRating from "@/components/ui/StarRating"

function EyeIcon({ filled }) {
    return (
        <svg viewBox="0 0 24 24" fill="none" className="w-6 h-6" stroke="currentColor" strokeWidth={1.5}>
            <path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7z" />
            <circle cx="12" cy="12" r="3" fill={filled ? "currentColor" : "none"} />
        </svg>
    )
}

function HeartIcon({ filled }) {
    return (
        <svg viewBox="0 0 24 24" className="w-6 h-6" fill={filled ? "currentColor" : "none"} stroke="currentColor" strokeWidth={1.5}>
            <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
        </svg>
    )
}

function ClockIcon({ filled }) {
    return (
        <svg viewBox="0 0 24 24" className="w-6 h-6" fill="none" stroke="currentColor" strokeWidth={1.5}>
            <circle cx="12" cy="12" r="10" fill={filled ? "rgba(245,166,35,0.15)" : "none"} />
            <path d="M12 6v6l4 2" strokeLinecap="round" />
            {filled && <path d="M18 18l2 2" strokeLinecap="round" stroke="#f5a623" />}
        </svg>
    )
}

export default function MovieDetail() {
    const { id } = useParams()
    const navigate = useNavigate()
    const [movie, setMovie] = useState(null)
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState("")
    const [rating, setRating] = useState(0)
    const [watched, setWatched] = useState(false)
    const [liked, setLiked] = useState(false)
    const [watchlist, setWatchlist] = useState(false)
    const [saving, setSaving] = useState(false)
    const [saved, setSaved] = useState(false)

    useEffect(() => {
        apiFetch(`/api/movies/${id}`)
            .then(data => { setMovie(data); setLoading(false) })
            .catch(() => { setError("Could not load movie"); setLoading(false) })
    }, [id])

    useEffect(() => {
        apiFetch(`/api/swipe/${id}`)
            .then(data => {
                if (data) {
                    if (data.status === "watched") setWatched(true)
                    if (data.status === "want_to_watch") setWatchlist(true)
                    if (data.rating) setRating(data.rating)
                }
            })
            .catch(() => { })
    }, [id])



    async function autoSave(newRating, newWatched, newWatchlist) {
        if (!newWatched && !newWatchlist && newRating === 0) return
        try {
            const status = newWatchlist ? "want_to_watch" : "watched"
            await recordSwipe(
                parseInt(id),
                status,
                "discovery",
                newRating > 0 ? newRating : null,
                movie.title,
                movie.poster_url,
                movie.runtime
            )
            setSaved(true)
            setTimeout(() => setSaved(false), 1500)
        } catch (e) { }
    }

    if (loading) return (
        <div className="min-h-screen flex items-center justify-center">
            <div className="w-8 h-8 border-2 border-amber-400 border-t-transparent rounded-full animate-spin" />
        </div>
    )
    if (error) return <div className="p-8 text-red-400">{error}</div>
    if (!movie) return null

    return (
        <div className="min-h-screen pb-28 overflow-hidden pt-20 px-8">
            {/* Full bleed hero backdrop */}

            {movie.backdrop_url && (
                <div
                    className="absolute top-0 left-0 right-0 h-80 pointer-events-none"
                    style={{
                        backgroundImage: `url(${movie.backdrop_url})`,
                        backgroundSize: "cover",
                        backgroundPosition: "center top",
                        opacity: 0.35,
                        maskImage: "linear-gradient(to bottom, rgba(0,0,0,1) 0%, transparent 100%)",
                        WebkitMaskImage: "linear-gradient(to bottom, rgba(0,0,0,1) 0%, transparent 100%)"
                    }}
                />
            )}

            <div className="relative z-10 max-w-6xl mx-auto px-6 pt-8">
                <button
                    onClick={() => navigate(-1)}
                    className="text-sm text-white/40 hover:text-white/80 transition-colors mb-6 flex items-center gap-2"
                >
                    ← Back
                </button>

                {/* Main 3-column layout */}
                <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.4 }}
                    className="flex gap-8 items-start"
                >
                    {/* LEFT — poster */}
                    <div className="shrink-0 w-48">
                        {movie.poster_url ? (
                            <img
                                src={movie.poster_url}
                                alt={movie.title}
                                className="w-full rounded-lg object-cover"
                                style={{ boxShadow: "0 20px 60px rgba(0,0,0,0.8)" }}
                            />
                        ) : (
                            <div className="w-full h-72 glass rounded-lg" />
                        )}
                    </div>

                    {/* MIDDLE — all movie info */}
                    <div className="flex flex-col gap-5 flex-1 min-w-0 pt-2">
                        {/* Title + year */}
                        <div>
                            <div className="flex items-baseline gap-3 flex-wrap">
                                <h1 className="text-4xl font-bold tracking-tight">{movie.title}</h1>
                                <span className="text-2xl text-white/40 font-light">
                                    {movie.release_date?.slice(0, 4)}
                                </span>
                            </div>
                            <div className="flex gap-3 text-sm text-white/40 mt-1">
                                <span>{movie.runtime} mins</span>
                            </div>
                        </div>

                        {/* Tagline placeholder */}
                        <p className="text-xs uppercase tracking-widest text-white/30">
                            {movie.genre?.join(" · ")}
                        </p>

                        {/* Overview */}
                        <p className="text-sm text-white/65 leading-relaxed max-w-2xl">
                            {movie.overview}
                        </p>

                        {/* Cast section */}
                        <div>
                            <p className="text-xs uppercase tracking-widest text-white/30 mb-3">Cast</p>
                            <div className="flex flex-wrap gap-2">
                                {movie.cast?.map(member => (
                                    <span
                                        key={member}
                                        className="text-xs px-3 py-1.5 rounded-full text-white/60"
                                        style={{
                                            background: "rgba(255,255,255,0.05)",
                                            border: "1px solid rgba(255,255,255,0.08)"
                                        }}
                                    >
                                        {member}
                                    </span>
                                ))}
                            </div>
                        </div>
                    </div>

                    {/* RIGHT — actions sidebar */}
                    <div className="shrink-0 w-56 flex flex-col gap-3 pt-2">

                        {/* Watch / Like / Watchlist icons */}
                        <div
                            className="rounded-xl p-4"
                            style={{
                                background: "rgba(255,255,255,0.04)",
                                border: "1px solid rgba(255,255,255,0.08)"
                            }}
                        >
                            <div className="flex justify-around mb-1">
                                {[
                                    {
                                        key: "watch", label: "Watch",
                                        active: watched,
                                        toggle: () => { const v = !watched; setWatched(v); autoSave(rating, v, watchlist) },
                                        color: "#4ade80",
                                        icon: <EyeIcon filled={watched} />
                                    },
                                    {
                                        key: "like", label: "Like",
                                        active: liked,
                                        toggle: () => setLiked(v => !v),
                                        color: "#f87171",
                                        icon: <HeartIcon filled={liked} />
                                    },
                                    {
                                        key: "watchlist", label: "Watchlist",
                                        active: watchlist,
                                        toggle: () => { const v = !watchlist; setWatchlist(v); autoSave(rating, watched, v) },
                                        color: "#60a5fa",
                                        icon: <ClockIcon filled={watchlist} />
                                    },
                                ].map(btn => (
                                    <button
                                        key={btn.key}
                                        onClick={btn.toggle}
                                        className="flex flex-col items-center gap-1.5 group"
                                    >
                                        <motion.div
                                            animate={{
                                                scale: btn.active ? [1, 1.35, 1] : 1,
                                                color: btn.active ? btn.color : "rgba(255,255,255,0.35)"
                                            }}
                                            transition={{ duration: 0.3, type: "spring", stiffness: 300 }}
                                            style={{ color: btn.active ? btn.color : "rgba(255,255,255,0.35)" }}
                                        >
                                            {btn.icon}
                                        </motion.div>
                                        <span
                                            className="text-xs transition-colors duration-200"
                                            style={{ color: btn.active ? btn.color : "rgba(255,255,255,0.35)" }}
                                        >
                                            {btn.label}
                                        </span>
                                    </button>
                                ))}
                            </div>
                        </div>

                        {/* Rate */}
                        <div
                            className="rounded-xl p-4 flex flex-col gap-3"
                            style={{
                                background: "rgba(255,255,255,0.04)",
                                border: "1px solid rgba(255,255,255,0.08)"
                            }}
                        >
                            <p className="text-xs uppercase tracking-widest text-white/30 text-center">Rate</p>
                            <div className="flex justify-center">
                                <StarRating value={rating}
                                    onChange={(val) => {
                                        setRating(val)
                                        setWatched(true)
                                        autoSave(val, watched, watchlist)

                                    }} />
                            </div>
                        </div>



                        {/* Activity */}
                        <div
                            className="rounded-xl p-4"
                            style={{
                                background: "rgba(255,255,255,0.04)",
                                border: "1px solid rgba(255,255,255,0.08)"
                            }}
                        >
                            <p className="text-xs uppercase tracking-widest text-white/30 text-center mb-2">Activity</p>
                            <p className="text-xs text-white/25 text-center">No activity yet</p>
                        </div>
                    </div>
                </motion.div>
            </div>
        </div>
    )
}