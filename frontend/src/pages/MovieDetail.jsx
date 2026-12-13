import { useState, useEffect, useRef } from "react"
import { useParams, useNavigate } from "react-router-dom"
import { motion } from "framer-motion"
import { getMovieDetail } from "@/api/movies"
import { recordSwipe, deleteSwipe, getUserMovie } from "@/api/swipe"
import StarRating from "@/components/ui/StarRating"

function EyeIcon({ filled }) {
    return (
        <svg viewBox="0 0 24 24" fill="none" className="w-6 h-6" stroke="currentColor" strokeWidth={1.5}>
            <path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7z" />
            <circle cx="12" cy="12" r="3" fill={filled ? "currentColor" : "none"} />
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
    const [watchlist, setWatchlist] = useState(false)
    const [saving, setSaving] = useState(false)
    const [saved, setSaved] = useState(false)
    const [saveError, setSaveError] = useState("")
    const savedTimerRef = useRef(null)

    useEffect(() => {
        const controller = new AbortController()
        clearTimeout(savedTimerRef.current)

        setMovie(null)
        setLoading(true)
        setError("")
        setRating(0)
        setWatched(false)
        setWatchlist(false)
        setSaving(false)
        setSaved(false)
        setSaveError("")

        getMovieDetail(id, { signal: controller.signal })
            .then(data => {
                setMovie(data)
                setLoading(false)
            })
            .catch(err => {
                if (err?.name === "AbortError") return
                setError(err?.message || "Could not load movie")
                setLoading(false)
            })

        getUserMovie(id, { signal: controller.signal })
            .then(data => {
                if (data) {
                    setWatched(data.status === "watched")
                    setWatchlist(data.status === "want_to_watch")
                    setRating(data.rating || 0)
                }
            })
            .catch(err => {
                if (err?.name === "AbortError") return
            })

        return () => {
            controller.abort()
            clearTimeout(savedTimerRef.current)
        }
    }, [id])

    function triggerSavedFeedback() {
        clearTimeout(savedTimerRef.current)
        setSaved(true)
        savedTimerRef.current = setTimeout(() => setSaved(false), 1500)
    }

    async function autoSave(newRating, newWatched, newWatchlist) {
        if (!movie) return
        if (!newWatched && !newWatchlist && newRating === 0) return

        setSaving(true)
        setSaved(false)
        setSaveError("")
        try {
            const status = newWatchlist ? "want_to_watch" : "watched"
            await recordSwipe(
                parseInt(id, 10),
                status,
                "discovery",
                newRating > 0 ? newRating : null,
                movie.title,
                movie.poster_path ?? movie.poster_url ?? null,
                movie.runtime ?? null
            )
            triggerSavedFeedback()
        } catch (err) {
            setSaveError(err?.message || "Could not save changes")
        } finally {
            setSaving(false)
        }
    }

    async function handleRemove() {
        if (!movie) return

        setSaving(true)
        setSaved(false)
        setSaveError("")
        try {
            await deleteSwipe(parseInt(id, 10))
            triggerSavedFeedback()
        } catch (err) {
            setSaveError(err?.message || "Could not remove movie")
        } finally {
            setSaving(false)
        }
    }

    function handleToggleWatch() {
        if (saving) return
        if (watched) {
            setWatched(false)
            setWatchlist(false)
            setRating(0)
            handleRemove()
        } else {
            setWatched(true)
            setWatchlist(false)
            autoSave(rating, true, false)
        }
    }

    function handleToggleWatchlist() {
        if (saving) return
        if (watchlist) {
            setWatchlist(false)
            setWatched(false)
            setRating(0)
            handleRemove()
        } else {
            setWatchlist(true)
            setWatched(false)
            setRating(0)
            autoSave(0, false, true)
        }
    }

    function handleRatingChange(val) {
        if (saving) return
        if (val <= 0) {
            setRating(0)
            if (watched) {
                autoSave(0, true, false)
            }
            return
        }
        setRating(val)
        setWatched(true)
        setWatchlist(false)
        autoSave(val, true, false)
    }

    if (loading) {
        return (
            <div className="min-h-screen flex items-center justify-center pt-20">
                <div className="w-8 h-8 border-2 border-amber-400 border-t-transparent rounded-full animate-spin" />
            </div>
        )
    }
    if (error) return <div className="min-h-screen pt-24 px-8 text-red-400">{error}</div>
    if (!movie) return null

    const actions = [
        {
            key: "watch",
            label: "Watch",
            active: watched,
            toggle: handleToggleWatch,
            color: "#4ade80",
            icon: <EyeIcon filled={watched} />,
        },
        {
            key: "watchlist",
            label: "Watchlist",
            active: watchlist,
            toggle: handleToggleWatchlist,
            color: "#60a5fa",
            icon: <ClockIcon filled={watchlist} />,
        },
    ]

    return (
        <div className="min-h-screen pb-28 overflow-x-hidden pt-20 px-4 sm:px-8 relative">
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
                        WebkitMaskImage: "linear-gradient(to bottom, rgba(0,0,0,1) 0%, transparent 100%)",
                    }}
                />
            )}

            <div className="relative z-10 max-w-6xl mx-auto px-2 sm:px-6 pt-6 sm:pt-8">
                <button
                    type="button"
                    onClick={() => navigate(-1)}
                    className="text-sm text-white/40 hover:text-white/80 transition-colors mb-6 flex items-center gap-2 cursor-pointer"
                >
                    ← Back
                </button>

                {/* Main 3-column layout */}
                <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.4 }}
                    className="flex flex-col md:flex-row gap-8 items-center md:items-start"
                >
                    {/* LEFT — poster */}
                    <div className="shrink-0 w-44 sm:w-48 mx-auto md:mx-0">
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
                    <div className="flex flex-col gap-5 flex-1 min-w-0 w-full pt-2">
                        {/* Title + year */}
                        <div>
                            <div className="flex items-baseline gap-3 flex-wrap">
                                <h1 className="text-3xl sm:text-4xl font-bold tracking-tight">{movie.title}</h1>
                                <span className="text-xl sm:text-2xl text-white/40 font-light">
                                    {movie.release_date?.slice(0, 4)}
                                </span>
                            </div>
                            {movie.runtime && (
                                <div className="flex gap-3 text-sm text-white/40 mt-1">
                                    <span>{movie.runtime} mins</span>
                                </div>
                            )}
                        </div>

                        {/* Genres */}
                        {movie.genre?.length > 0 && (
                            <p className="text-xs uppercase tracking-widest text-white/30">
                                {movie.genre.join(" · ")}
                            </p>
                        )}

                        {/* Overview */}
                        <p className="text-sm text-white/65 leading-relaxed max-w-2xl">
                            {movie.overview}
                        </p>

                        {/* Cast section */}
                        {movie.cast?.length > 0 && (
                            <div>
                                <p className="text-xs uppercase tracking-widest text-white/30 mb-3">Cast</p>
                                <div className="flex flex-wrap gap-2">
                                    {movie.cast.map((member, idx) => (
                                        <span
                                            key={`${member}-${idx}`}
                                            className="text-xs px-3 py-1.5 rounded-full text-white/60"
                                            style={{
                                                background: "rgba(255,255,255,0.05)",
                                                border: "1px solid rgba(255,255,255,0.08)",
                                            }}
                                        >
                                            {member}
                                        </span>
                                    ))}
                                </div>
                            </div>
                        )}
                    </div>

                    {/* RIGHT — actions sidebar */}
                    <div className="shrink-0 w-full md:w-56 flex flex-col gap-3 pt-2">
                        {/* Watch / Watchlist icons */}
                        <div
                            className="rounded-xl p-4"
                            style={{
                                background: "rgba(255,255,255,0.04)",
                                border: "1px solid rgba(255,255,255,0.08)",
                            }}
                        >
                            <div className="flex justify-around mb-1">
                                {actions.map(btn => (
                                    <button
                                        key={btn.key}
                                        type="button"
                                        onClick={btn.toggle}
                                        disabled={saving}
                                        aria-pressed={btn.active}
                                        className="flex flex-col items-center gap-1.5 group cursor-pointer disabled:opacity-60"
                                    >
                                        <motion.div
                                            animate={{
                                                scale: btn.active ? [1, 1.35, 1] : 1,
                                                color: btn.active ? btn.color : "rgba(255,255,255,0.35)",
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
                                border: "1px solid rgba(255,255,255,0.08)",
                            }}
                        >
                            <p className="text-xs uppercase tracking-widest text-white/30 text-center">Rate</p>
                            <div className="flex justify-center">
                                <StarRating value={rating} onChange={handleRatingChange} />
                            </div>
                        </div>

                        {/* Save feedback */}
                        {(saving || saved || saveError) && (
                            <div
                                role={saveError ? "alert" : "status"}
                                className={`rounded-xl px-4 py-2.5 text-xs text-center ${
                                    saveError
                                        ? "border border-red-500/30 bg-red-500/10 text-red-300"
                                        : saved
                                            ? "border border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
                                            : "border border-white/10 bg-white/5 text-white/60"
                                }`}
                            >
                                {saveError ? saveError : saving ? "Saving..." : "Saved"}
                            </div>
                        )}

                        {/* Activity */}
                        <div
                            className="rounded-xl p-4"
                            style={{
                                background: "rgba(255,255,255,0.04)",
                                border: "1px solid rgba(255,255,255,0.08)",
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
