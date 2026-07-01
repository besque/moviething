import { useState, useEffect, useRef, useCallback } from "react"
import { apiFetch } from "@/api/client"
import { useNavigate } from "react-router-dom"

const IMAGE_BASE = "https://image.tmdb.org/t/p/w300"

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
    const navigate = useNavigate()
    const [hovered, setHovered] = useState(false)

    return (
        <div
            onClick={() => navigate(`/movie/${movie.id}`)}
            onMouseEnter={() => setHovered(true)}
            onMouseLeave={() => setHovered(false)}
            style={{
                position: "relative",
                aspectRatio: "2/3",
                borderRadius: 10,
                overflow: "hidden",
                cursor: "pointer",
                background: "var(--color-surface)",
                transform: hovered ? "scale(1.03)" : "scale(1)",
                transition: "transform 0.2s ease",
            }}
        >
            {movie.poster_path ? (
                <img
                    src={IMAGE_BASE + movie.poster_path}
                    alt={movie.title}
                    loading="lazy"
                    style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
                />
            ) : (
                <div style={{
                    width: "100%", height: "100%",
                    display: "flex", alignItems: "center", justifyContent: "center",
                    color: "var(--color-text-muted)", fontSize: 12, padding: 8, textAlign: "center"
                }}>
                    {movie.title}
                </div>
            )}

            {/* Hover overlay */}
            <div style={{
                position: "absolute", inset: 0,
                background: "linear-gradient(to top, rgba(0,0,0,0.85) 0%, rgba(0,0,0,0.2) 50%, transparent 100%)",
                opacity: hovered ? 1 : 0,
                transition: "opacity 0.2s ease",
                display: "flex", flexDirection: "column", justifyContent: "flex-end",
                padding: "10px 8px",
            }}>
                <div style={{ fontSize: 12, fontWeight: 600, color: "#fff", lineHeight: 1.3 }}>
                    {movie.title}
                </div>
                <div style={{ fontSize: 11, color: "rgba(255,255,255,0.6)", marginTop: 2 }}>
                    {movie.release_date?.slice(0, 4)}
                    {movie.vote_average > 0 && (
                        <span style={{ color: "var(--color-accent)", marginLeft: 6 }}>
                            ★ {movie.vote_average.toFixed(1)}
                        </span>
                    )}
                </div>
            </div>
        </div>
    )
}

export default function Browse() {
    const [query, setQuery]               = useState("")
    const [searchResults, setSearchResults] = useState([])
    const [movies, setMovies]             = useState([])
    const [genre, setGenre]               = useState(null)
    const [page, setPage]                 = useState(1)
    const [loadingMore, setLoadingMore]   = useState(false)
    const [searching, setSearching]       = useState(false)
    const debounceRef                     = useRef(null)

    // Load discover grid
    useEffect(() => {
        const params = new URLSearchParams({ page: 1 })
        if (genre) params.set("genre_id", genre)
        setPage(1)
        apiFetch(`/api/movies/discover?${params}`)
            .then(data => setMovies(data))
            .catch(() => {})
    }, [genre])

    // Search with debounce
    useEffect(() => {
        clearTimeout(debounceRef.current)
        if (!query.trim()) {
            setSearchResults([])
            setSearching(false)
            return
        }
        setSearching(true)
        debounceRef.current = setTimeout(() => {
            apiFetch(`/api/movies/search?q=${encodeURIComponent(query)}`)
                .then(data => setSearchResults(data))
                .catch(() => setSearchResults([]))
        }, 300)
        return () => clearTimeout(debounceRef.current)
    }, [query])

    const loadMore = async () => {
        setLoadingMore(true)
        const nextPage = page + 1
        const params = new URLSearchParams({ page: nextPage })
        if (genre) params.set("genre_id", genre)
        try {
            const data = await apiFetch(`/api/movies/discover?${params}`)
            setMovies(prev => [...prev, ...data])
            setPage(nextPage)
        } finally {
            setLoadingMore(false)
        }
    }

    const displayMovies = query.trim() ? searchResults : movies

    return (
        <div style={{
            minHeight: "100vh",
            background: "var(--color-bg)",
            color: "var(--color-text)",
            paddingTop: 80,
            paddingBottom: 60,
        }}>
            <div style={{ maxWidth: 1200, margin: "0 auto", padding: "0 24px" }}>

                {/* Search bar */}
                <div style={{ marginBottom: 28 }}>
                    <div style={{ position: "relative", maxWidth: 560 }}>
                        <svg
                            viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5}
                            style={{
                                position: "absolute", left: 14, top: "50%", transform: "translateY(-50%)",
                                width: 16, height: 16, color: "var(--color-text-muted)", pointerEvents: "none"
                            }}
                        >
                            <circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35" strokeLinecap="round"/>
                        </svg>
                        <input
                            type="text"
                            value={query}
                            onChange={e => setQuery(e.target.value)}
                            placeholder="Search movies..."
                            style={{
                                width: "100%",
                                background: "var(--color-surface)",
                                border: "1px solid var(--color-border)",
                                borderRadius: 12,
                                padding: "12px 16px 12px 40px",
                                color: "var(--color-text)",
                                fontSize: 14,
                                outline: "none",
                                boxSizing: "border-box",
                                transition: "border-color 0.15s",
                            }}
                            onFocus={e => e.target.style.borderColor = "var(--color-accent)"}
                            onBlur={e => e.target.style.borderColor = "var(--color-border)"}
                        />
                    </div>
                </div>

                {/* Genre pills — only show when not searching */}
                {!query.trim() && (
                    <div style={{
                        display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 28
                    }}>
                        {GENRES.map(g => (
                            <button
                                key={g.id}
                                onClick={() => setGenre(g.id)}
                                style={{
                                    padding: "6px 16px",
                                    borderRadius: 20,
                                    border: "1px solid",
                                    borderColor: genre === g.id ? "var(--color-accent)" : "var(--color-border)",
                                    background:  genre === g.id ? "var(--color-accent-dim)" : "transparent",
                                    color:       genre === g.id ? "var(--color-accent)" : "var(--color-text-muted)",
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
                <div style={{
                    fontSize: 12, fontWeight: 600, letterSpacing: "0.1em",
                    textTransform: "uppercase", color: "var(--color-text-muted)",
                    marginBottom: 16,
                }}>
                    {query.trim()
                        ? `${searchResults.length} results for "${query}"`
                        : GENRES.find(g => g.id === genre)?.label ?? "Popular"
                    }
                </div>

                {/* Movie grid */}
                <div style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(auto-fill, minmax(130px, 1fr))",
                    gap: 12,
                }}>
                    {displayMovies.map(movie => (
                        <MovieCard key={movie.id} movie={movie} />
                    ))}
                </div>

                {/* Empty state */}
                {displayMovies.length === 0 && (
                    <div style={{
                        textAlign: "center", padding: "80px 0",
                        color: "var(--color-text-muted)", fontSize: 15,
                    }}>
                        {query.trim() ? "No results found." : "Loading..."}
                    </div>
                )}

                {/* Load more — only in discover mode */}
                {!query.trim() && movies.length > 0 && (
                    <div style={{ textAlign: "center", marginTop: 40 }}>
                        <button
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