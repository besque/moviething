import { useState, useEffect, useCallback, useRef } from "react"
import { motion, AnimatePresence } from "framer-motion"
import { apiFetch } from "@/api/client"
import { recordSwipe, getSwipeQueue } from "@/api/swipe"
import { getPosterUrl } from "@/lib/utils"
import StarRating from "@/components/ui/StarRating"

const MotionDiv = motion.div
const PREFETCH_WINDOW = 4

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

function CardSkeleton() {
    return (
        <div
            className="relative rounded-3xl overflow-hidden animate-pulse"
            style={{
                background: "rgba(255,255,255,0.04)",
                border: "1px solid rgba(255,255,255,0.08)",
            }}
        >
            <div className="flex flex-col lg:flex-row">
                <div className="shrink-0 w-full lg:w-72 h-72 sm:h-96 lg:h-[480px] bg-white/5" />
                <div className="flex-1 p-5 sm:p-8 flex flex-col gap-5">
                    <div className="h-9 w-2/3 rounded-lg bg-white/10" />
                    <div className="h-4 w-1/3 rounded bg-white/5" />
                    <div className="flex gap-2">
                        <div className="h-6 w-16 rounded-full bg-white/5" />
                        <div className="h-6 w-20 rounded-full bg-white/5" />
                    </div>
                    <div className="space-y-2">
                        <div className="h-4 w-full rounded bg-white/5" />
                        <div className="h-4 w-5/6 rounded bg-white/5" />
                        <div className="h-4 w-4/6 rounded bg-white/5" />
                    </div>
                </div>
                <div className="shrink-0 w-full lg:w-48 h-24 lg:h-auto bg-white/[0.02]" />
            </div>
        </div>
    )
}

export default function Swipe() {
    const [movieIds, setMovieIds] = useState([])
    const [currentIndex, setCurrentIndex] = useState(0)
    const [movieCache, setMovieCache] = useState({})
    const [failedMovieIds, setFailedMovieIds] = useState({})
    const [loading, setLoading] = useState(true)
    const [queueError, setQueueError] = useState(null)
    const [swipeError, setSwipeError] = useState(null)
    const [exitDir, setExitDir] = useState(null)
    const [rating, setRating] = useState(0)
    const [actionLabel, setActionLabel] = useState(null)
    const [nextPage, setNextPage] = useState(1)
    const [exhausted, setExhausted] = useState(false)
    const [batchWindow, setBatchWindow] = useState({ start: 0, end: 0 })

    const movieCacheRef = useRef({})
    const pendingFetchRef = useRef(new Set())
    const fetchingMoreRef = useRef(false)
    const isSwipingRef = useRef(false)
    const advanceTimerRef = useRef(null)

    const fetchInitialQueue = useCallback(() => {
        let cancelled = false
        getSwipeQueue()
            .then(data => {
                if (cancelled) return
                const movies = Array.isArray(data?.movies) ? data.movies : []
                const ids = movies.map(m => m.id)
                setMovieIds(ids)
                setNextPage(data?.next_page ?? 2)
                setBatchWindow({ start: 0, end: ids.length })
                if (!ids.length) setExhausted(true)
                setQueueError(null)
                setLoading(false)
            })
            .catch(err => {
                if (cancelled) return
                setQueueError(err?.message || "Failed to load movie queue.")
                setLoading(false)
            })
        return () => { cancelled = true }
    }, [])

    useEffect(() => {
        return fetchInitialQueue()
    }, [fetchInitialQueue])

    useEffect(() => {
        return () => clearTimeout(advanceTimerRef.current)
    }, [])

    const fetchAndCacheMovie = useCallback((id) => {
        if (!id || movieCacheRef.current[id] || pendingFetchRef.current.has(id)) return
        pendingFetchRef.current.add(id)
        apiFetch(`/api/movies/${id}`)
            .then(data => {
                movieCacheRef.current[id] = data
                setMovieCache(prev => ({ ...prev, [id]: data }))
                setFailedMovieIds(prev => {
                    if (!prev[id]) return prev
                    const next = { ...prev }
                    delete next[id]
                    return next
                })
                const posterSrc = getPosterUrl(data.poster_path ?? data.poster_url, "w500")
                if (posterSrc) new Image().src = posterSrc
                if (data.backdrop_url) new Image().src = data.backdrop_url
            })
            .catch(() => {
                setFailedMovieIds(prev => ({ ...prev, [id]: true }))
            })
            .finally(() => {
                pendingFetchRef.current.delete(id)
            })
    }, [])

    // Fetch current movie and prefetch upcoming window without dependency loop
    useEffect(() => {
        if (!movieIds.length || currentIndex >= movieIds.length) return
        const idsToLoad = movieIds.slice(currentIndex, currentIndex + 1 + PREFETCH_WINDOW)
        idsToLoad.forEach(fetchAndCacheMovie)
    }, [movieIds, currentIndex, fetchAndCacheMovie])

    // Top up queue when nearing the end (never during initial load or empty queue)
    useEffect(() => {
        if (loading || queueError || !movieIds.length || exhausted || fetchingMoreRef.current) return
        if (movieIds.length - currentIndex > 5) return

        fetchingMoreRef.current = true
        getSwipeQueue(null, nextPage)
            .then(data => {
                const incoming = Array.isArray(data?.movies) ? data.movies : []
                if (!incoming.length) {
                    setExhausted(true)
                } else {
                    setMovieIds(ids => {
                        const existing = new Set(ids)
                        const fresh = incoming
                            .map(m => m.id)
                            .filter(id => !existing.has(id))
                        return [...ids, ...fresh]
                    })
                    setNextPage(data?.next_page ?? nextPage + 1)
                }
            })
            .catch(() => setExhausted(true))
            .finally(() => {
                fetchingMoreRef.current = false
            })
    }, [loading, queueError, currentIndex, movieIds, nextPage, exhausted])

    const currentId = movieIds[currentIndex]
    const movie = currentId ? movieCache[currentId] ?? null : null
    const currentFailed = Boolean(currentId && failedMovieIds[currentId] && !movie)

    const advanceToNext = useCallback(() => {
        const nextIdx = currentIndex + 1
        setExitDir(null)
        setActionLabel(null)
        setCurrentIndex(nextIdx)
        setBatchWindow(prev => {
            if (nextIdx >= prev.end && movieIds.length > prev.end) {
                return { start: prev.end, end: movieIds.length }
            }
            return prev
        })
        setRating(0)
        isSwipingRef.current = false
    }, [currentIndex, movieIds.length])

    const handleAction = useCallback(async (direction) => {
        if (!movie || isSwipingRef.current) return
        isSwipingRef.current = true
        setSwipeError(null)

        const status = direction === "right" ? "watched" : direction === "up" ? "want_to_watch" : "skipped"
        const label = direction === "right" ? "Watched" : direction === "up" ? "Watchlist" : "Skipped"
        const color = direction === "right" ? "#4ade80" : direction === "up" ? "#60a5fa" : "#f87171"

        setActionLabel({ text: label, color })
        setExitDir(direction)
        const startedAt = Date.now()

        try {
            await recordSwipe(
                movie.id ?? currentId,
                status,
                "discovery",
                rating > 0 ? rating : null,
                movie.title,
                movie.poster_path ?? movie.poster_url,
                movie.runtime
            )
        } catch (err) {
            setExitDir(null)
            setActionLabel(null)
            setSwipeError(err?.message || "Failed to save swipe. Please try again.")
            isSwipingRef.current = false
            return
        }

        const remaining = Math.max(0, 350 - (Date.now() - startedAt))
        clearTimeout(advanceTimerRef.current)
        advanceTimerRef.current = setTimeout(advanceToNext, remaining)
    }, [movie, currentId, rating, advanceToNext])

    const handleDragEnd = useCallback((_, info) => {
        if (isSwipingRef.current) return
        if (info.offset.x > 90 || info.velocity.x > 450) {
            handleAction("right")
        } else if (info.offset.x < -90 || info.velocity.x < -450) {
            handleAction("left")
        }
    }, [handleAction])

    // Keyboard controls
    useEffect(() => {
        function onKey(e) {
            if (e.repeat) return
            if (e.altKey || e.ctrlKey || e.metaKey) return
            const tag = e.target?.tagName
            if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || e.target?.isContentEditable) return

            if (e.key === "ArrowRight") {
                e.preventDefault()
                handleAction("right")
            } else if (e.key === "ArrowLeft") {
                e.preventDefault()
                handleAction("left")
            } else if (e.key === "ArrowUp") {
                e.preventDefault()
                handleAction("up")
            }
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

    if (queueError) return (
        <div className="min-h-screen flex flex-col items-center justify-center pt-20 px-4 gap-4 text-center">
            <p className="text-lg font-semibold text-red-400">Could not load swipe queue</p>
            <p className="text-sm text-white/50 max-w-md">{queueError}</p>
            <button
                onClick={() => {
                    setLoading(true)
                    setQueueError(null)
                    fetchInitialQueue()
                }}
                className="px-5 py-2 rounded-full text-sm font-medium bg-white/10 hover:bg-white/15 border border-white/15 transition-colors cursor-pointer"
            >
                Retry
            </button>
        </div>
    )

    if (!movieIds.length || (currentIndex >= movieIds.length && exhausted)) return (
        <div className="min-h-screen flex flex-col items-center justify-center pt-20 px-4 gap-4 text-center">
            <p className="text-2xl font-bold">You&apos;re all caught up</p>
            <p className="text-sm text-white/40">Come back later for more movies</p>
        </div>
    )

    const effectiveEnd = exhausted
        ? Math.min(batchWindow.end || movieIds.length, movieIds.length)
        : (batchWindow.end || movieIds.length)
    const batchSpan = Math.max(1, effectiveEnd - batchWindow.start)
    const progressPct = Math.min(100, Math.max(0, ((currentIndex - batchWindow.start) / batchSpan) * 100))
    const posterSrc = movie ? getPosterUrl(movie.poster_path ?? movie.poster_url, "w500") : null

    return (
        <div className="min-h-screen pt-20 pb-8 px-4 sm:px-8 flex flex-col">
            {/* Progress bar */}
            <div className="max-w-6xl mx-auto w-full mb-4 sm:mb-6 flex items-center gap-3">
                <div className="flex-1 h-0.5 rounded-full" style={{ background: "rgba(255,255,255,0.08)" }}>
                    <div
                        className="h-full rounded-full transition-all duration-500"
                        style={{
                            width: `${progressPct}%`,
                            background: "rgba(255,255,255,0.3)"
                        }}
                    />
                </div>
                <span className="text-xs text-white/30 shrink-0">
                    {Math.min(currentIndex + 1, movieIds.length)} / {movieIds.length}{exhausted ? "" : "+"}
                </span>
            </div>

            {swipeError && (
                <div className="max-w-6xl mx-auto w-full mb-4 px-4 py-2.5 rounded-xl text-sm text-red-300 flex items-center justify-between gap-3"
                    style={{ background: "rgba(239,68,68,0.12)", border: "1px solid rgba(239,68,68,0.3)" }}>
                    <span>{swipeError}</span>
                    <button
                        onClick={() => setSwipeError(null)}
                        className="text-xs text-red-200 underline shrink-0 cursor-pointer"
                    >
                        Dismiss
                    </button>
                </div>
            )}

            {/* Main card area */}
            <div className="flex-1 flex flex-col items-center justify-center">
                <div className="max-w-6xl w-full relative">
                    <AnimatePresence mode="wait">
                        {movie ? (
                            <MotionDiv
                                key={currentId}
                                variants={SWIPE_VARIANTS}
                                initial="enter"
                                animate={exitDir ? exitVariant : "center"}
                                exit={exitVariant}
                                transition={{ duration: 0.35, ease: [0.32, 0.72, 0, 1] }}
                                drag="x"
                                dragConstraints={{ left: 0, right: 0 }}
                                dragElastic={0.45}
                                dragSnapToOrigin
                                onDragEnd={handleDragEnd}
                                className="relative rounded-3xl overflow-hidden touch-pan-y cursor-grab active:cursor-grabbing"
                                style={{
                                    background: "rgba(255,255,255,0.04)",
                                    border: "1px solid rgba(255,255,255,0.08)",
                                    backdropFilter: "blur(20px)",
                                }}
                            >
                                {/* Backdrop blur bg */}
                                {movie.backdrop_url && (
                                    <div
                                        className="absolute inset-0 opacity-15 pointer-events-none"
                                        style={{
                                            backgroundImage: `url(${movie.backdrop_url})`,
                                            backgroundSize: "cover",
                                            backgroundPosition: "center",
                                            filter: "blur(40px) saturate(1.5)",
                                        }}
                                    />
                                )}

                                <div className="relative z-10 flex flex-col lg:flex-row gap-0">
                                    {/* Poster */}
                                    <div className="shrink-0 w-full lg:w-72">
                                        {posterSrc ? (
                                            <img
                                                src={posterSrc}
                                                alt={movie.title || "Movie poster"}
                                                draggable={false}
                                                className="w-full h-72 sm:h-96 lg:h-full object-cover lg:min-h-[440px] lg:max-h-[520px] select-none"
                                            />
                                        ) : (
                                            <div className="w-full h-72 sm:h-96 lg:h-[440px] bg-white/5 flex items-center justify-center text-white/30 text-sm px-4 text-center">
                                                {movie.title}
                                            </div>
                                        )}
                                    </div>

                                    {/* Info */}
                                    <div className="flex-1 p-5 sm:p-8 flex flex-col gap-4 sm:gap-5 min-w-0">
                                        <div>
                                            <div className="flex items-baseline gap-3 mb-2 flex-wrap">
                                                <h1 className="text-2xl sm:text-4xl font-bold tracking-tight">{movie.title}</h1>
                                                <span className="text-lg sm:text-xl text-white/35 font-light shrink-0">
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
                                        <div
                                            className="mt-auto"
                                            onPointerDown={e => e.stopPropagation()}
                                        >
                                            <div className="flex items-center justify-between mb-3">
                                                <p className="text-xs uppercase tracking-widest text-white/25">Rate it</p>
                                                {rating > 0 && (
                                                    <span className="text-xs font-medium text-amber-400">
                                                        {rating.toFixed(1)} / 5
                                                    </span>
                                                )}
                                            </div>
                                            <StarRating
                                                value={rating}
                                                onChange={(val) => {
                                                    setRating(prev => (prev === val ? 0 : val))
                                                }}
                                            />
                                        </div>
                                    </div>

                                    {/* Action buttons — bottom row on mobile, right column on desktop */}
                                    <div
                                        onPointerDown={e => e.stopPropagation()}
                                        className="shrink-0 w-full lg:w-48 flex flex-row lg:flex-col items-stretch lg:items-center justify-center gap-3 lg:gap-4 p-4 lg:p-6 border-t lg:border-t-0 lg:border-l border-white/[0.06]"
                                    >
                                        <button
                                            onClick={() => handleAction("right")}
                                            className="flex-1 w-full py-3 lg:py-0 rounded-2xl flex flex-col items-center justify-center gap-2 lg:gap-3 transition-all duration-200 group cursor-pointer"
                                            style={{ background: "rgba(74,222,128,0.08)", border: "1px solid rgba(74,222,128,0.2)" }}
                                        >
                                            <svg viewBox="0 0 24 24" fill="none" stroke="#4ade80" strokeWidth={1.5} className="w-7 h-7 lg:w-10 lg:h-10">
                                                <path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7z" />
                                                <circle cx="12" cy="12" r="3" />
                                            </svg>
                                            <span className="text-xs text-green-400 font-medium">Watched</span>
                                        </button>

                                        <button
                                            onClick={() => handleAction("up")}
                                            className="flex-1 w-full py-3 lg:py-0 rounded-2xl flex flex-col items-center justify-center gap-2 lg:gap-3 transition-all duration-200 cursor-pointer"
                                            style={{ background: "rgba(96,165,250,0.08)", border: "1px solid rgba(96,165,250,0.2)" }}
                                        >
                                            <svg viewBox="0 0 24 24" fill="none" stroke="#60a5fa" strokeWidth={1.5} className="w-7 h-7 lg:w-10 lg:h-10">
                                                <path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" />
                                            </svg>
                                            <span className="text-xs text-blue-400 font-medium">Watchlist</span>
                                        </button>

                                        <button
                                            onClick={() => handleAction("left")}
                                            className="flex-1 w-full py-3 lg:py-0 rounded-2xl flex flex-col items-center justify-center gap-2 lg:gap-3 transition-all duration-200 cursor-pointer"
                                            style={{ background: "rgba(248,113,113,0.08)", border: "1px solid rgba(248,113,113,0.2)" }}
                                        >
                                            <svg viewBox="0 0 24 24" fill="none" stroke="#f87171" strokeWidth={1.5} className="w-7 h-7 lg:w-10 lg:h-10">
                                                <path d="M18 6L6 18M6 6l12 12" strokeLinecap="round" />
                                            </svg>
                                            <span className="text-xs text-red-400 font-medium">Skip</span>
                                        </button>
                                    </div>
                                </div>

                                {/* Action label overlay */}
                                <AnimatePresence>
                                    {actionLabel && (
                                        <MotionDiv
                                            initial={{ opacity: 0, scale: 0.8 }}
                                            animate={{ opacity: 1, scale: 1 }}
                                            exit={{ opacity: 0 }}
                                            className="absolute inset-0 flex items-center justify-center pointer-events-none z-20"
                                            style={{ background: "rgba(0,0,0,0.3)" }}
                                        >
                                            <span className="text-4xl sm:text-5xl font-bold px-8 py-4 rounded-2xl"
                                                style={{
                                                    color: actionLabel.color,
                                                    border: `3px solid ${actionLabel.color}`,
                                                    background: "rgba(0,0,0,0.5)"
                                                }}>
                                                {actionLabel.text}
                                            </span>
                                        </MotionDiv>
                                    )}
                                </AnimatePresence>
                            </MotionDiv>
                        ) : currentFailed ? (
                            <div
                                className="rounded-3xl p-10 flex flex-col items-center justify-center gap-4 text-center"
                                style={{
                                    background: "rgba(255,255,255,0.04)",
                                    border: "1px solid rgba(255,255,255,0.08)",
                                }}
                            >
                                <p className="text-base font-medium text-white/80">Could not load this movie</p>
                                <div className="flex gap-3">
                                    <button
                                        onClick={() => fetchAndCacheMovie(currentId)}
                                        className="px-4 py-2 rounded-xl text-sm bg-white/10 hover:bg-white/15 border border-white/15 cursor-pointer"
                                    >
                                        Retry
                                    </button>
                                    <button
                                        onClick={advanceToNext}
                                        className="px-4 py-2 rounded-xl text-sm text-white/60 hover:text-white border border-white/10 cursor-pointer"
                                    >
                                        Skip
                                    </button>
                                </div>
                            </div>
                        ) : (
                            <CardSkeleton />
                        )}
                    </AnimatePresence>
                </div>

                {/* Keyboard action hints */}
                <div className="hidden sm:flex items-center justify-center gap-6 mt-5">
                    <ActionHint keys={["←"]} label="Skip" color="#f87171" />
                    <ActionHint keys={["↑"]} label="Watchlist" color="#60a5fa" />
                    <ActionHint keys={["→"]} label="Watched" color="#4ade80" />
                </div>
            </div>
        </div>
    )
}
