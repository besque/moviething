import { useState, useEffect, useCallback, useRef } from "react"
import { motion, AnimatePresence } from "framer-motion"
import { apiFetch } from "@/api/client"
import { recordSwipe } from "@/api/swipe"
import StarRating from "@/components/ui/StarRating"

const SWIPE_VARIANTS = {
    enter: { opacity: 0, scale: 0.96, y: 20 },
    center: { opacity: 1, scale: 1, y: 0 },
    exitLeft: { opacity: 0, x: -200, rotate: -8, scale: 0.9 },
    exitRight: { opacity: 0, x: 200, rotate: 8, scale: 0.9 },
    exitUp: { opacity: 0, y: -200, scale: 0.9 },
}

function ActionHint({ keys, label, color }) {
    return (
        <div className="flex items-center gap-2">
            <div className="flex gap-1">
                {keys.map(k => (
                    <kbd key={k} className="px-2 py-1 rounded-md text-xs font-mono"
                        style={{ background: "rgba(255,255,255,0.08)", border: "1px solid rgba(255,255,255,0.12)", color: "rgba(255,255,255,0.5)" }}>
                        {k}
                    </kbd>
                ))}
            </div>
            <span className="text-xs" style={{ color }}>{label}</span>
        </div>
    )
}

export default function Swipe() {
    const [movieIds, setMovieIds] = useState([])
    const [currentIndex, setCurrentIndex] = useState(0)
    const [movie, setMovie] = useState(null)
    const [movieCache, setMovieCache] = useState({}) // { [movieId]: movieData }
    const PREFETCH_WINDOW = 4
    const [loading, setLoading] = useState(true)
    const [exitDir, setExitDir] = useState(null)
    const [rating, setRating] = useState(0)
    const [actionLabel, setActionLabel] = useState(null)
    const [nextPage, setNextPage] = useState(1)
    const [fetchingMore, setFetchingMore] = useState(false)
    const [exhausted, setExhausted] = useState(false)

    // Fetch movie ids
    useEffect(() => {
        apiFetch("/api/swipe/queue")
            .then(data => {
                setMovieIds(data.map(m => m.id))
                setNextPage(data.next_page)
                setLoading(false)
            })
            .catch(() => setLoading(false))
    }, [])

    const loadedIdRef = useRef(null)

    // Fetch current movie
    useEffect(() => {
    if (!movieIds.length || currentIndex >= movieIds.length) return
    const targetId = movieIds[currentIndex]
    if (loadedIdRef.current === targetId) return

    if (movieCache[targetId]) {
        setMovie(movieCache[targetId])
        loadedIdRef.current = targetId
    } else {
        apiFetch(`/api/movies/${targetId}`).then(data => {
            setMovie(data)
            loadedIdRef.current = targetId
        }).catch(() => {})
    }
}, [movieIds, currentIndex, movieCache])

    // Prefetch a window of upcoming movies + their images
    useEffect(() => {
        if (!movieIds.length) return
        const upcoming = movieIds.slice(currentIndex + 1, currentIndex + 1 + PREFETCH_WINDOW)

        upcoming.forEach(id => {
            if (movieCache[id]) return // already cached
            apiFetch(`/api/movies/${id}`).then(data => {
                setMovieCache(cache => ({ ...cache, [id]: data }))
                if (data.poster_url) new Image().src = data.poster_url
                if (data.backdrop_url) new Image().src = data.backdrop_url
            }).catch(() => { })
        })
    }, [movieIds, currentIndex, movieCache])


    // Top up queue when nearing the end
    useEffect(() => {
        if (exhausted || fetchingMore) return
        if (movieIds.length - currentIndex > 5) return // still plenty left

        setFetchingMore(true)
        apiFetch(`/api/swipe/queue?start_page=${nextPage}`)
            .then(data => {
                if (!data.movies.length) {
                    setExhausted(true)
                } else {
                    setMovieIds(ids => {
                        const existing = new Set(ids)
                        const fresh = data.movies
                            .map(m => m.id)
                            .filter(id => !existing.has(id))
                        return [...ids, ...fresh]
                    })
                    setNextPage(data.next_page)
                }
            })
            .catch(() => setExhausted(true))
            .finally(() => setFetchingMore(false))
    }, [currentIndex, movieIds, nextPage, exhausted, fetchingMore])

    const isSwipingRef = useRef(false)

    const handleAction = useCallback(async (direction) => {
        if (!movie || isSwipingRef.current) return
        isSwipingRef.current = true
        const status = direction === "right" ? "watched" : direction === "up" ? "want_to_watch" : "skipped"
        const label = direction === "right" ? "Watched" : direction === "up" ? "Watchlist" : "Skipped"
        const color = direction === "right" ? "#4ade80" : direction === "up" ? "#60a5fa" : "#f87171"

        setActionLabel({ text: label, color })
        setExitDir(direction)

        try {
            await recordSwipe(
                movie.id || movieIds[currentIndex],
                status, "discovery",
                rating > 0 ? rating : null,
                movie.title,
                movie.poster_url,
                movie.runtime
            )
        } catch (e) { }

        const nextId = movieIds[currentIndex + 1]
        const cached = nextId ? movieCache[nextId] : null

        setTimeout(() => {
            setExitDir(null)
            setActionLabel(null)
            setCurrentIndex(i => i + 1)
            if(cached){
                setMovie(cached)
                loadedIdRef.current = cached.id
            }
            setRating(0)
            isSwipingRef.current = false

        }, 350)
    }, [movie, movieIds, currentIndex, rating, movieCache])

    // Keyboard controls
    useEffect(() => {
        function onKey(e) {
            if (e.key === "ArrowRight") handleAction("right")
            else if (e.key === "ArrowLeft") handleAction("left")
            else if (e.key === "ArrowUp") { e.preventDefault(); handleAction("up") }
        }
        window.addEventListener("keydown", onKey)
        return () => window.removeEventListener("keydown", onKey)
    }, [handleAction])

    const exitVariant = exitDir === "left" ? "exitLeft" : exitDir === "right" ? "exitRight" : exitDir === "up" ? "exitUp" : "center"

    if (loading) return (
        <div className="min-h-screen flex items-center justify-center pt-20">
            <div className="w-8 h-8 border-2 border-white/30 border-t-white/80 rounded-full animate-spin" />
        </div>
    )

    if (!movieIds.length || currentIndex >= movieIds.length && exhausted) return (
        <div className="min-h-screen flex flex-col items-center justify-center pt-20 gap-4">
            <p className="text-2xl font-bold">You're all caught up</p>
            <p className="text-sm text-white/40">Come back later for more movies</p>
        </div>
    )

    return (
        <div className="min-h-screen pt-20 pb-8 px-8 flex flex-col">
            {/* Progress bar */}
            <div className="max-w-6xl mx-auto w-full mb-6 flex items-center gap-3">
                <div className="flex-1 h-0.5 rounded-full" style={{ background: "rgba(255,255,255,0.08)" }}>
                    <div
                        className="h-full rounded-full transition-all duration-500"
                        style={{
                            width: `${(currentIndex / movieIds.length) * 100}%`,
                            background: "rgba(255,255,255,0.3)"
                        }}
                    />
                </div>
                <span className="text-xs text-white/30 shrink-0">{currentIndex + 1} / {movieIds.length}</span>
            </div>

            {/* Main card area */}
            <div className="flex-1 flex items-center justify-center">
                <div className="max-w-6xl w-full relative">
                    <AnimatePresence mode="wait">
                        {movie ? (
                            <motion.div
                                key={currentIndex}
                                variants={SWIPE_VARIANTS}
                                initial="enter"
                                animate={exitDir ? exitVariant : "center"}
                                exit={exitVariant}
                                transition={{ duration: 0.35, ease: [0.32, 0.72, 0, 1] }}
                                className="relative rounded-3xl overflow-hidden"
                                style={{
                                    background: "rgba(255,255,255,0.04)",
                                    border: "1px solid rgba(255,255,255,0.08)",
                                    backdropFilter: "blur(20px)",
                                }}
                            >
                                {/* Backdrop blur bg */}
                                {movie.backdrop_url && (
                                    <div
                                        className="absolute inset-0 opacity-15"
                                        style={{
                                            backgroundImage: `url(${movie.backdrop_url})`,
                                            backgroundSize: "cover",
                                            backgroundPosition: "center",
                                            filter: "blur(40px) saturate(1.5)",
                                        }}
                                    />
                                )}

                                <div className="relative z-10 flex gap-0">
                                    {/* Poster */}
                                    <div className="shrink-0 w-72">
                                        {movie.poster_url ? (
                                            <img
                                                src={movie.poster_url}
                                                alt={movie.title}
                                                className="w-full h-full object-cover"
                                                style={{ minHeight: "440px", maxHeight: "520px" }}
                                            />
                                        ) : (
                                            <div className="w-full h-96 bg-white/5" />
                                        )}
                                    </div>

                                    {/* Info */}
                                    <div className="flex-1 p-8 flex flex-col gap-5 min-w-0">
                                        <div>
                                            <div className="flex items-baseline gap-3 mb-2">
                                                <h1 className="text-4xl font-bold tracking-tight">{movie.title}</h1>
                                                <span className="text-xl text-white/35 font-light shrink-0">
                                                    {movie.release_date?.slice(0, 4)}
                                                </span>
                                            </div>
                                            <div className="flex gap-3 text-sm text-white/35">
                                                <span>{movie.runtime} mins</span>
                                                <span>·</span>
                                                <span>{movie.language?.toUpperCase()}</span>
                                            </div>
                                        </div>

                                        <div className="flex gap-2 flex-wrap">
                                            {movie.genre?.map(g => (
                                                <span key={g} className="text-xs px-3 py-1 rounded-full text-white/60"
                                                    style={{ background: "rgba(255,255,255,0.07)", border: "1px solid rgba(255,255,255,0.1)" }}>
                                                    {g}
                                                </span>
                                            ))}
                                        </div>

                                        <p className="text-sm text-white/60 leading-relaxed line-clamp-4">
                                            {movie.overview}
                                        </p>

                                        <div>
                                            <p className="text-xs uppercase tracking-widest text-white/25 mb-2">Cast</p>
                                            <p className="text-sm text-white/45 leading-relaxed">
                                                {movie.cast?.slice(0, 5).map(c => c.split(" as ")[0]).join(", ")}
                                            </p>
                                        </div>

                                        {/* Rate here */}
                                        <div className="mt-auto">
                                            <p className="text-xs uppercase tracking-widest text-white/25 mb-3">Rate it</p>
                                            <StarRating
                                                value={rating}
                                                onChange={(val) => {
                                                    setRating(val)
                                                }}
                                            />
                                        </div>
                                    </div>

                                    {/* Action buttons — right side */}
                                    <div className="shrink-0 w-48 flex flex-col items-center justify-center gap-4 p-6"
                                        style={{ borderLeft: "1px solid rgba(255,255,255,0.06)" }}>

                                        <button
                                            onClick={() => handleAction("right")}
                                            className="w-full flex-1 rounded-2xl flex flex-col items-center justify-center gap-3 transition-all duration-200 group"
                                            style={{ background: "rgba(74,222,128,0.08)", border: "1px solid rgba(74,222,128,0.2)" }}
                                        >
                                            <svg viewBox="0 0 24 24" fill="none" stroke="#4ade80" strokeWidth={1.5} className="w-10 h-10">
                                                <path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7z" />
                                                <circle cx="12" cy="12" r="3" />
                                            </svg>
                                            <span className="text-xs text-green-400 font-medium">Watched</span>
                                        </button>

                                        <button
                                            onClick={() => handleAction("up")}
                                            className="w-full flex-1 rounded-2xl flex flex-col items-center justify-center gap-3 transition-all duration-200"
                                            style={{ background: "rgba(96,165,250,0.08)", border: "1px solid rgba(96,165,250,0.2)" }}
                                        >
                                            <svg viewBox="0 0 24 24" fill="none" stroke="#60a5fa" strokeWidth={1.5} className="w-10 h-10">
                                                <path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" />
                                            </svg>
                                            <span className="text-xs text-blue-400 font-medium">Watchlist</span>
                                        </button>

                                        <button
                                            onClick={() => handleAction("left")}
                                            className="w-full flex-1 rounded-2xl flex flex-col items-center justify-center gap-3 transition-all duration-200"
                                            style={{ background: "rgba(248,113,113,0.08)", border: "1px solid rgba(248,113,113,0.2)" }}
                                        >
                                            <svg viewBox="0 0 24 24" fill="none" stroke="#f87171" strokeWidth={1.5} className="w-10 h-10">
                                                <path d="M18 6L6 18M6 6l12 12" strokeLinecap="round" />
                                            </svg>
                                            <span className="text-xs text-red-400 font-medium">Skip</span>
                                        </button>
                                    </div>
                                </div>

                                {/* Action label overlay */}
                                <AnimatePresence>
                                    {actionLabel && (
                                        <motion.div
                                            initial={{ opacity: 0, scale: 0.8 }}
                                            animate={{ opacity: 1, scale: 1 }}
                                            exit={{ opacity: 0 }}
                                            className="absolute inset-0 flex items-center justify-center pointer-events-none"
                                            style={{ background: "rgba(0,0,0,0.3)" }}
                                        >
                                            <span className="text-5xl font-bold px-8 py-4 rounded-2xl"
                                                style={{
                                                    color: actionLabel.color,
                                                    border: `3px solid ${actionLabel.color}`,
                                                    background: "rgba(0,0,0,0.5)"
                                                }}>
                                                {actionLabel.text}
                                            </span>
                                        </motion.div>
                                    )}
                                </AnimatePresence>
                            </motion.div>
                        ) : (
                            <div className="flex items-center justify-center h-96">
                                <div className="w-8 h-8 border-2 border-white/30 border-t-white/80 rounded-full animate-spin" />
                            </div>
                        )}
                    </AnimatePresence>
                </div>
            </div>
        </div>
    )
}