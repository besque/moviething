import { useState, useEffect, useRef } from "react"
import { Link, useSearchParams } from "react-router-dom"
import { discoverMovies, searchMovies } from "@/api/movies"
import { getPosterUrl } from "@/lib/utils"

const GENRES = [
    { id: null,  label: "All" },
    { id: 28,    label: "Action" },
    { id: 35,    label: "Comedy" },
    { id: 18,    label: "Drama" },
    { id: 27,    label: "Horror" },
    { id: 878,   label: "Sci-Fi" },
    { id: 53,    label: "Thriller" },
    { id: 10749, label: "Romance" },
    { id: 16,    label: "Animation" },
    { id: 80,    label: "Crime" },
    { id: 14,    label: "Fantasy" },
    { id: 99,    label: "Documentary" },
]

function MovieCard({ movie }) {
    const posterUrl = getPosterUrl(movie.poster_path ?? movie.poster_url, "w300")

    return (
        <Link
            to={`/movie/${movie.id}`}
            className="group relative block aspect-[2/3] rounded-[10px] overflow-hidden bg-[var(--color-surface)] transition-transform duration-200 hover:scale-[1.03] focus-visible:scale-[1.03] focus-visible:outline-2 focus-visible:outline-[var(--color-accent)]"
        >
            {posterUrl ? (
                <img
                    src={posterUrl}
                    alt={movie.title}
                    loading="lazy"
                    className="w-full h-full object-cover block"
                />
            ) : (
                <div className="w-full h-full flex items-center justify-center text-[var(--color-text-muted)] text-xs p-2 text-center">
                    {movie.title}
                </div>
            )}

            {/* Caption overlay: visible on touch/mobile, hover, and keyboard focus */}
            <div
                className="
                    absolute inset-0 flex flex-col justify-end px-2 py-2.5
                    opacity-100 sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-visible:opacity-100
                    transition-opacity duration-200
                "
                style={{
                    background: "linear-gradient(to top, rgba(0,0,0,0.88) 0%, rgba(0,0,0,0.28) 55%, transparent 100%)",
                }}
            >
                <div className="text-xs font-semibold text-white leading-tight line-clamp-2">
                    {movie.title}
                </div>
                <div className="text-[11px] text-white/65 mt-0.5">
                    {movie.release_date?.slice(0, 4)}
                    {movie.vote_average > 0 && (
                        <span className="ml-1.5" style={{ color: "var(--color-accent)" }}>
                            ★ {movie.vote_average.toFixed(1)}
                        </span>
                    )}
                </div>
            </div>
        </Link>
    )
}

export default function Browse() {
    const [searchParams, setSearchParams] = useSearchParams()
    const query = searchParams.get("q") || ""
    const rawGenre = searchParams.get("genre")
    const parsedGenre = rawGenre ? Number(rawGenre) : null
    const genre = GENRES.some(g => g.id === parsedGenre) ? parsedGenre : null

    const [searchResults, setSearchResults] = useState([])
    const [movies, setMovies] = useState([])
    const [page, setPage] = useState(1)
    const [hasMore, setHasMore] = useState(true)
    const [loadingDiscover, setLoadingDiscover] = useState(true)
    const [loadingMore, setLoadingMore] = useState(false)
    const [searching, setSearching] = useState(false)
    const [discoverError, setDiscoverError] = useState("")
    const [searchError, setSearchError] = useState("")

    const debounceRef = useRef(null)
    const discoverSeqRef = useRef(0)
    const searchSeqRef = useRef(0)
    const discoverAbortRef = useRef(null)
    const loadMoreAbortRef = useRef(null)
    const searchAbortRef = useRef(null)

    const trimmedQuery = query.trim()

    function handleQueryChange(nextValue) {
        const next = new URLSearchParams(searchParams)
        if (nextValue) next.set("q", nextValue)
        else next.delete("q")
        setSearchParams(next, { replace: true })
    }

    function handleGenreChange(nextGenreId) {
        const next = new URLSearchParams(searchParams)
        if (nextGenreId === null) next.delete("genre")
        else next.set("genre", String(nextGenreId))
        setSearchParams(next)
    }

    // Load discover grid when genre changes
    useEffect(() => {
        discoverAbortRef.current?.abort()
        loadMoreAbortRef.current?.abort()

        const seq = ++discoverSeqRef.current
        const controller = new AbortController()
        discoverAbortRef.current = controller

        setLoadingDiscover(true)
        setLoadingMore(false)
        setDiscoverError("")
        setPage(1)
        setHasMore(true)

        discoverMovies(genre, 1, { signal: controller.signal })
            .then(data => {
                if (seq !== discoverSeqRef.current) return
                const list = Array.isArray(data) ? data : []
                setMovies(list)
                setHasMore(list.length > 0)
                setLoadingDiscover(false)
            })
            .catch(err => {
                if (err?.name === "AbortError" || seq !== discoverSeqRef.current) return
                setMovies([])
                setHasMore(false)
                setDiscoverError(err?.message || "Could not load movies.")
                setLoadingDiscover(false)
            })

        return () => controller.abort()
    }, [genre])

    // Search with debounce + AbortController + sequence guard
    useEffect(() => {
        clearTimeout(debounceRef.current)
        searchAbortRef.current?.abort()

        if (!trimmedQuery) {
            searchSeqRef.current += 1
            setSearchResults([])
            setSearching(false)
            setSearchError("")
            return
        }

        setSearching(true)
        setSearchError("")

        debounceRef.current = setTimeout(() => {
            const seq = ++searchSeqRef.current
            const controller = new AbortController()
            searchAbortRef.current = controller

            searchMovies(trimmedQuery, { signal: controller.signal })
                .then(data => {
                    if (seq !== searchSeqRef.current) return
                    setSearchResults(Array.isArray(data) ? data : [])
                    setSearching(false)
                })
                .catch(err => {
                    if (err?.name === "AbortError" || seq !== searchSeqRef.current) return
                    setSearchResults([])
                    setSearchError(err?.message || "Search failed.")
                    setSearching(false)
                })
        }, 300)

        return () => {
            clearTimeout(debounceRef.current)
            searchAbortRef.current?.abort()
        }
    }, [trimmedQuery])

    const loadMore = async () => {
        if (loadingMore || !hasMore) return

        loadMoreAbortRef.current?.abort()
        const seq = discoverSeqRef.current
        const controller = new AbortController()
        loadMoreAbortRef.current = controller

        setLoadingMore(true)
        setDiscoverError("")
        const nextPage = page + 1

        try {
            const data = await discoverMovies(genre, nextPage, { signal: controller.signal })
            if (seq !== discoverSeqRef.current) return

            const incoming = Array.isArray(data) ? data : []
            const existingIds = new Set(movies.map(m => m.id))
            const fresh = incoming.filter(m => !existingIds.has(m.id))

            setMovies(prev => {
                const seen = new Set(prev.map(m => m.id))
                return [...prev, ...incoming.filter(m => !seen.has(m.id))]
            })
            setPage(nextPage)
            if (incoming.length === 0 || fresh.length === 0) {
                setHasMore(false)
            }
        } catch (err) {
            if (err?.name === "AbortError" || seq !== discoverSeqRef.current) return
            setDiscoverError(err?.message || "Could not load more movies.")
        } finally {
            if (seq === discoverSeqRef.current) {
                setLoadingMore(false)
            }
        }
    }

    const isSearchMode = Boolean(trimmedQuery)
    const displayMovies = isSearchMode ? searchResults : movies
    const activeError = isSearchMode ? searchError : discoverError
    const isInitialLoading = isSearchMode ? searching : loadingDiscover

    return (
        <div
            style={{
                minHeight: "100vh",
                background: "var(--color-bg)",
                color: "var(--color-text)",
                paddingTop: 80,
                paddingBottom: 60,
            }}
        >
            <div style={{ maxWidth: 1200, margin: "0 auto", padding: "0 24px" }}>
                {/* Search bar */}
                <div style={{ marginBottom: 28 }}>
                    <div style={{ position: "relative", maxWidth: 560 }}>
                        <svg
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth={1.5}
                            aria-hidden="true"
                            style={{
                                position: "absolute",
                                left: 14,
                                top: "50%",
                                transform: "translateY(-50%)",
                                width: 16,
                                height: 16,
                                color: "var(--color-text-muted)",
                                pointerEvents: "none",
                            }}
                        >
                            <circle cx="11" cy="11" r="8" />
                            <path d="m21 21-4.35-4.35" strokeLinecap="round" />
                        </svg>
                        <input
                            type="text"
                            value={query}
                            onChange={e => handleQueryChange(e.target.value)}
                            placeholder="Search movies..."
                            aria-label="Search movies"
                            style={{
                                width: "100%",
                                background: "var(--color-surface)",
                                border: "1px solid var(--color-border)",
                                borderRadius: 12,
                                padding: query ? "12px 40px 12px 40px" : "12px 16px 12px 40px",
                                color: "var(--color-text)",
                                fontSize: 14,
                                outline: "none",
                                boxSizing: "border-box",
                                transition: "border-color 0.15s",
                            }}
                            onFocus={e => { e.target.style.borderColor = "var(--color-accent)" }}
                            onBlur={e => { e.target.style.borderColor = "var(--color-border)" }}
                        />
                        {query && (
                            <button
                                type="button"
                                onClick={() => handleQueryChange("")}
                                aria-label="Clear search"
                                style={{
                                    position: "absolute",
                                    right: 10,
                                    top: "50%",
                                    transform: "translateY(-50%)",
                                    width: 24,
                                    height: 24,
                                    borderRadius: "50%",
                                    border: "none",
                                    background: "rgba(255,255,255,0.08)",
                                    color: "var(--color-text-muted)",
                                    cursor: "pointer",
                                    display: "flex",
                                    alignItems: "center",
                                    justifyContent: "center",
                                    fontSize: 14,
                                    lineHeight: 1,
                                }}
                            >
                                ×
                            </button>
                        )}
                    </div>
                </div>

                {/* Genre pills — only show when not searching */}
                {!isSearchMode && (
                    <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 28 }}>
                        {GENRES.map(g => (
                            <button
                                key={g.id ?? "all"}
                                type="button"
                                onClick={() => handleGenreChange(g.id)}
                                style={{
                                    padding: "6px 16px",
                                    borderRadius: 20,
                                    border: "1px solid",
                                    borderColor: genre === g.id ? "var(--color-accent)" : "var(--color-border)",
                                    background: genre === g.id ? "var(--color-accent-dim)" : "transparent",
                                    color: genre === g.id ? "var(--color-accent)" : "var(--color-text-muted)",
                                    cursor: "pointer",
                                    fontSize: 13,
                                    fontWeight: 500,
                                    transition: "all 0.15s",
                                    whiteSpace: "nowrap",
                                }}
                            >
                                {g.label}
                            </button>
                        ))}
                    </div>
                )}

                {/* Section label */}
                <div
                    style={{
                        fontSize: 12,
                        fontWeight: 600,
                        letterSpacing: "0.1em",
                        textTransform: "uppercase",
                        color: "var(--color-text-muted)",
                        marginBottom: 16,
                    }}
                >
                    {isSearchMode
                        ? searching
                            ? `Searching for "${trimmedQuery}"...`
                            : searchError
                                ? "Search error"
                                : `${searchResults.length} result${searchResults.length === 1 ? "" : "s"} for "${trimmedQuery}"`
                        : GENRES.find(g => g.id === genre)?.label ?? "Popular"}
                </div>

                {/* Error state */}
                {activeError && (
                    <div
                        role="alert"
                        style={{
                            marginBottom: 20,
                            padding: "12px 16px",
                            borderRadius: 12,
                            border: "1px solid rgba(239,68,68,0.35)",
                            background: "rgba(239,68,68,0.1)",
                            color: "#fca5a5",
                            fontSize: 14,
                        }}
                    >
                        {activeError}
                    </div>
                )}

                {/* Movie grid */}
                {displayMovies.length > 0 && (
                    <div
                        style={{
                            display: "grid",
                            gridTemplateColumns: "repeat(auto-fill, minmax(130px, 1fr))",
                            gap: 12,
                        }}
                    >
                        {displayMovies.map(movie => (
                            <MovieCard key={movie.id} movie={movie} />
                        ))}
                    </div>
                )}

                {/* Loading / Empty state */}
                {displayMovies.length === 0 && !activeError && (
                    <div
                        style={{
                            textAlign: "center",
                            padding: "80px 0",
                            color: "var(--color-text-muted)",
                            fontSize: 15,
                        }}
                    >
                        {isInitialLoading
                            ? isSearchMode
                                ? "Searching..."
                                : "Loading..."
                            : isSearchMode
                                ? "No results found."
                                : "No movies found."}
                    </div>
                )}

                {/* Load more — only in discover mode */}
                {!isSearchMode && movies.length > 0 && hasMore && (
                    <div style={{ textAlign: "center", marginTop: 40 }}>
                        <button
                            type="button"
                            onClick={loadMore}
                            disabled={loadingMore}
                            style={{
                                padding: "10px 32px",
                                borderRadius: 20,
                                border: "1px solid var(--color-border)",
                                background: "transparent",
                                color: loadingMore ? "var(--color-text-muted)" : "var(--color-text)",
                                cursor: loadingMore ? "default" : "pointer",
                                fontSize: 14,
                                transition: "all 0.15s",
                            }}
                        >
                            {loadingMore ? "Loading..." : "Load more"}
                        </button>
                    </div>
                )}
            </div>
        </div>
    )
}
