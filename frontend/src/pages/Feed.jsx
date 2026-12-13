import { useState, useEffect, useId, useCallback } from "react"
import { Link } from "react-router-dom"
import { apiFetch } from "@/api/client"
import { getPosterUrl } from "@/lib/utils"

function parseIsoDate(dateStr) {
    if (!dateStr) return new Date(NaN)
    const hasTz = /(?:Z|[+-]\d{2}:?\d{2})$/i.test(dateStr)
    return new Date(hasTz ? dateStr : `${dateStr}Z`)
}

function timeAgo(dateStr) {
    const parsed = parseIsoDate(dateStr)
    if (Number.isNaN(parsed.getTime())) return ""
    const diff = Math.max(0, Date.now() - parsed.getTime())
    const mins  = Math.floor(diff / 60000)
    const hours = Math.floor(diff / 3600000)
    const days  = Math.floor(diff / 86400000)
    if (mins < 1)   return "just now"
    if (mins < 60)  return `${mins}m ago`
    if (hours < 24) return `${hours}h ago`
    if (days < 7)   return `${days}d ago`
    return parsed.toLocaleDateString("en-US", { month: "short", day: "numeric" })
}

function StarDisplay({ rating }) {
    const uid = useId()
    if (rating == null || rating <= 0) return null
    const stars = []
    for (let i = 1; i <= 5; i++) {
        if (rating >= i)            stars.push("full")
        else if (rating >= i - 0.5) stars.push("half")
        else                        stars.push("empty")
    }
    return (
        <div style={{ display: "flex", gap: 1 }}>
            {stars.map((type, i) => {
                const gradId = `${uid}-hg-${i}`
                return (
                    <svg key={i} viewBox="0 0 24 24" style={{ width: 11, height: 11 }}>
                        {type === "full" && (
                            <polygon points="12,2 15.09,8.26 22,9.27 17,14.14 18.18,21.02 12,17.77 5.82,21.02 7,14.14 2,9.27 8.91,8.26"
                                fill="var(--color-accent)" stroke="none" />
                        )}
                        {type === "half" && (
                            <>
                                <defs>
                                    <linearGradient id={gradId}>
                                        <stop offset="50%" stopColor="var(--color-accent)" />
                                        <stop offset="50%" stopColor="rgba(255,255,255,0.15)" />
                                    </linearGradient>
                                </defs>
                                <polygon points="12,2 15.09,8.26 22,9.27 17,14.14 18.18,21.02 12,17.77 5.82,21.02 7,14.14 2,9.27 8.91,8.26"
                                    fill={`url(#${gradId})`} stroke="none" />
                            </>
                        )}
                        {type === "empty" && (
                            <polygon points="12,2 15.09,8.26 22,9.27 17,14.14 18.18,21.02 12,17.77 5.82,21.02 7,14.14 2,9.27 8.91,8.26"
                                fill="rgba(255,255,255,0.15)" stroke="none" />
                        )}
                    </svg>
                )
            })}
        </div>
    )
}

// ─── Recently Watched Row ─────────────────────────────────────────────────────

function RecentlyWatchedRow({ items }) {
    const [hovered, setHovered] = useState(null)

    // Dedupe — one poster per movie, keep most recent
    const seen = new Set()
    const unique = items.filter(item => {
        if (seen.has(item.movie_id)) return false
        seen.add(item.movie_id)
        return true
    }).slice(0, 20)

    if (unique.length === 0) return null

    return (
        <div style={{ marginBottom: 40 }}>
            <div style={{
                fontSize: 12, fontWeight: 600, letterSpacing: "0.1em",
                textTransform: "uppercase", color: "var(--color-text-muted)",
                marginBottom: 14,
            }}>
                Recently watched by friends
            </div>

            <div
                style={{
                    display: "flex",
                    gap: 10,
                    overflowX: "auto",
                    paddingBottom: 8,
                    scrollbarWidth: "none",
                }}
            >
                {unique.map((item, i) => {
                    const posterUrl = getPosterUrl(item.movie_poster_path, "w200")
                    return (
                        <Link
                            key={`${item.movie_id}-${i}`}
                            to={`/movie/${item.movie_id}`}
                            aria-label={`${item.movie_title || `Movie #${item.movie_id}`} watched by ${item.actor_username}`}
                            onMouseEnter={() => setHovered(i)}
                            onMouseLeave={() => setHovered(null)}
                            onFocus={() => setHovered(i)}
                            onBlur={() => setHovered(null)}
                            style={{
                                position: "relative",
                                flexShrink: 0,
                                width: 90,
                                aspectRatio: "2/3",
                                borderRadius: 8,
                                overflow: "hidden",
                                display: "block",
                                textDecoration: "none",
                                background: "var(--color-surface)",
                                transform: hovered === i ? "scale(1.05)" : "scale(1)",
                                transition: "transform 0.2s ease",
                            }}
                        >
                            {posterUrl ? (
                                <img
                                    src={posterUrl}
                                    alt={item.movie_title || "Movie poster"}
                                    style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
                                    loading="lazy"
                                />
                            ) : (
                                <div style={{
                                    width: "100%", height: "100%",
                                    display: "flex", alignItems: "center", justifyContent: "center",
                                    fontSize: 10, color: "var(--color-text-muted)",
                                    padding: 6, textAlign: "center",
                                }}>
                                    {item.movie_title}
                                </div>
                            )}

                            {/* Hover overlay */}
                            <div style={{
                                position: "absolute", inset: 0,
                                background: "linear-gradient(to top, rgba(0,0,0,0.9) 0%, transparent 55%)",
                                opacity: hovered === i ? 1 : 0,
                                transition: "opacity 0.2s ease",
                                display: "flex", flexDirection: "column", justifyContent: "flex-end",
                                padding: "8px 6px",
                            }}>
                                <div style={{ fontSize: 10, fontWeight: 600, color: "#fff", lineHeight: 1.3 }}>
                                    {item.actor_username}
                                </div>
                                {item.rating != null && (
                                    <StarDisplay rating={item.rating} />
                                )}
                                <div style={{ fontSize: 9, color: "rgba(255,255,255,0.5)", marginTop: 2 }}>
                                    {timeAgo(item.created_at)}
                                </div>
                            </div>
                        </Link>
                    )
                })}
            </div>
        </div>
    )
}

// ─── Activity Row ─────────────────────────────────────────────────────────────

function getActionCopy(actionType) {
    if (actionType === "watched") return " watched "
    if (actionType === "want_to_watch") return " added to watchlist "
    if (actionType === "rated") return " rated "
    return " updated "
}

function ActivityRow({ item }) {
    const posterUrl = getPosterUrl(item.movie_poster_path, "w200")
    const movieTitle = item.movie_title || `Movie #${item.movie_id}`

    return (
        <div
            style={{
                position: "relative",
                display: "flex",
                alignItems: "center",
                gap: 14,
                padding: "12px 0",
                borderBottom: "1px solid var(--color-border)",
            }}
        >
            {/* Full-row semantic link to movie */}
            <Link
                to={`/movie/${item.movie_id}`}
                aria-label={`${item.actor_username}${getActionCopy(item.action_type)}${movieTitle}`}
                style={{
                    position: "absolute",
                    inset: 0,
                    zIndex: 0,
                    borderRadius: 6,
                }}
            />

            {/* Avatar */}
            <Link
                to={`/profile/${item.actor_username}`}
                aria-label={`${item.actor_username}'s profile`}
                style={{
                    position: "relative",
                    zIndex: 1,
                    width: 36, height: 36, borderRadius: "50%",
                    background: "var(--color-surface)",
                    border: "1px solid var(--color-border)",
                    display: "flex", alignItems: "center", justifyContent: "center",
                    fontSize: 13, fontWeight: 600, color: "var(--color-text-muted)",
                    flexShrink: 0, textDecoration: "none",
                    overflow: "hidden",
                }}
            >
                {item.actor_avatar
                    ? <img src={item.actor_avatar} alt={`${item.actor_username}'s avatar`} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                    : item.actor_username?.[0]?.toUpperCase()
                }
            </Link>

            {/* Text */}
            <div style={{ flex: 1, minWidth: 0, pointerEvents: "none" }}>
                <div style={{ fontSize: 13, lineHeight: 1.4 }}>
                    <Link
                        to={`/profile/${item.actor_username}`}
                        style={{
                            position: "relative",
                            zIndex: 1,
                            pointerEvents: "auto",
                            fontWeight: 600,
                            color: "var(--color-text)",
                            textDecoration: "none",
                        }}
                    >
                        {item.actor_username}
                    </Link>
                    <span style={{ color: "var(--color-text-muted)" }}>
                        {getActionCopy(item.action_type)}
                    </span>
                    <span style={{ fontWeight: 500, color: "var(--color-text)" }}>
                        {movieTitle}
                    </span>
                </div>

                <div style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 3 }}>
                    {item.rating != null && <StarDisplay rating={item.rating} />}
                    <span style={{ fontSize: 11, color: "var(--color-text-muted)" }}>
                        {timeAgo(item.created_at)}
                    </span>
                </div>
            </div>

            {/* Poster thumbnail */}
            {posterUrl && (
                <div style={{
                    width: 36, height: 54,
                    borderRadius: 4, overflow: "hidden",
                    flexShrink: 0,
                    background: "var(--color-surface)",
                    pointerEvents: "none",
                }}>
                    <img
                        src={posterUrl}
                        alt={movieTitle}
                        style={{ width: "100%", height: "100%", objectFit: "cover" }}
                    />
                </div>
            )}
        </div>
    )
}

// ─── Empty State ──────────────────────────────────────────────────────────────

function EmptyFeed() {
    return (
        <div style={{
            textAlign: "center", padding: "80px 0",
            display: "flex", flexDirection: "column", alignItems: "center", gap: 16,
        }}>
            <div style={{ fontSize: 15, color: "var(--color-text-muted)" }}>
                Your feed is empty
            </div>
            <div style={{ fontSize: 13, color: "var(--color-text-muted)", opacity: 0.6 }}>
                Follow people to see what they&apos;re watching
            </div>
            <Link
                to="/browse"
                style={{
                    marginTop: 8,
                    padding: "8px 24px",
                    borderRadius: 20,
                    border: "1px solid var(--color-accent)",
                    background: "var(--color-accent-dim)",
                    color: "var(--color-accent)",
                    textDecoration: "none",
                    fontSize: 13,
                    fontWeight: 500,
                }}
            >
                Browse movies
            </Link>
        </div>
    )
}

// ─── Main Feed Page ───────────────────────────────────────────────────────────

export default function Feed() {
    const [items, setItems]   = useState([])
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState(null)

    const loadFeed = useCallback(() => {
        let cancelled = false
        apiFetch("/api/social/feed")
            .then(data => {
                if (cancelled) return
                setItems(Array.isArray(data) ? data : [])
                setError(null)
                setLoading(false)
            })
            .catch(err => {
                if (cancelled) return
                setError(err?.message || "Failed to load feed.")
                setLoading(false)
            })
        return () => { cancelled = true }
    }, [])

    useEffect(() => {
        return loadFeed()
    }, [loadFeed])

    if (loading) return (
        <div style={{
            minHeight: "100vh", background: "var(--color-bg)",
            display: "flex", alignItems: "center", justifyContent: "center",
            color: "var(--color-text-muted)",
        }}>
            Loading...
        </div>
    )

    return (
        <div style={{
            minHeight: "100vh",
            background: "var(--color-bg)",
            color: "var(--color-text)",
            paddingTop: 80,
            paddingBottom: 60,
        }}>
            <div style={{ maxWidth: 1100, margin: "0 auto", padding: "0 24px" }}>

                <div style={{
                    fontSize: 22, fontWeight: 700,
                    marginBottom: 32,
                }}>
                    Feed
                </div>

                {error ? (
                    <div style={{
                        padding: "20px 24px",
                        borderRadius: 12,
                        background: "rgba(239,68,68,0.1)",
                        border: "1px solid rgba(239,68,68,0.3)",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        gap: 16,
                        flexWrap: "wrap",
                    }}>
                        <div>
                            <div style={{ fontSize: 14, fontWeight: 600, color: "#fca5a5" }}>
                                Could not load your feed
                            </div>
                            <div style={{ fontSize: 12, color: "var(--color-text-muted)", marginTop: 4 }}>
                                {error}
                            </div>
                        </div>
                        <button
                            onClick={() => {
                                setLoading(true)
                                setError(null)
                                loadFeed()
                            }}
                            style={{
                                padding: "8px 18px",
                                borderRadius: 8,
                                border: "1px solid rgba(255,255,255,0.2)",
                                background: "rgba(255,255,255,0.08)",
                                color: "var(--color-text)",
                                cursor: "pointer",
                                fontSize: 13,
                                fontWeight: 500,
                            }}
                        >
                            Retry
                        </button>
                    </div>
                ) : items.length === 0 ? (
                    <EmptyFeed />
                ) : (
                    <>
                        <RecentlyWatchedRow items={items} />

                        <div style={{
                            fontSize: 12, fontWeight: 600, letterSpacing: "0.1em",
                            textTransform: "uppercase", color: "var(--color-text-muted)",
                            marginBottom: 4,
                        }}>
                            Activity
                        </div>

                        <div>
                            {items.map(item => (
                                <ActivityRow key={item.id} item={item} />
                            ))}
                        </div>
                    </>
                )}
            </div>
        </div>
    )
}
