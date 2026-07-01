import { useState, useEffect, useRef } from "react"
import { useNavigate } from "react-router-dom"
import { apiFetch } from "@/api/client"

const IMAGE_BASE_W200 = "https://image.tmdb.org/t/p/w200"
const IMAGE_BASE_W300 = "https://image.tmdb.org/t/p/w300"

function timeAgo(dateStr) {
    const diff = Date.now() - new Date(dateStr).getTime()
    const mins  = Math.floor(diff / 60000)
    const hours = Math.floor(diff / 3600000)
    const days  = Math.floor(diff / 86400000)
    if (mins < 60)  return `${mins}m ago`
    if (hours < 24) return `${hours}h ago`
    if (days < 7)   return `${days}d ago`
    return new Date(dateStr).toLocaleDateString("en-US", { month: "short", day: "numeric" })
}

function StarDisplay({ rating }) {
    if (!rating) return null
    const stars = []
    for (let i = 1; i <= 5; i++) {
        if (rating >= i)           stars.push("full")
        else if (rating >= i - 0.5) stars.push("half")
        else                        stars.push("empty")
    }
    return (
        <div style={{ display: "flex", gap: 1 }}>
            {stars.map((type, i) => (
                <svg key={i} viewBox="0 0 24 24" style={{ width: 11, height: 11 }}>
                    {type === "full" && (
                        <polygon points="12,2 15.09,8.26 22,9.27 17,14.14 18.18,21.02 12,17.77 5.82,21.02 7,14.14 2,9.27 8.91,8.26"
                            fill="var(--color-accent)" stroke="none" />
                    )}
                    {type === "half" && (
                        <>
                            <defs>
                                <linearGradient id={`hg${i}`}>
                                    <stop offset="50%" stopColor="var(--color-accent)" />
                                    <stop offset="50%" stopColor="rgba(255,255,255,0.15)" />
                                </linearGradient>
                            </defs>
                            <polygon points="12,2 15.09,8.26 22,9.27 17,14.14 18.18,21.02 12,17.77 5.82,21.02 7,14.14 2,9.27 8.91,8.26"
                                fill={`url(#hg${i})`} stroke="none" />
                        </>
                    )}
                    {type === "empty" && (
                        <polygon points="12,2 15.09,8.26 22,9.27 17,14.14 18.18,21.02 12,17.77 5.82,21.02 7,14.14 2,9.27 8.91,8.26"
                            fill="rgba(255,255,255,0.15)" stroke="none" />
                    )}
                </svg>
            ))}
        </div>
    )
}

// ─── Recently Watched Row ─────────────────────────────────────────────────────

function RecentlyWatchedRow({ items }) {
    const navigate  = useNavigate()
    const [hovered, setHovered] = useState(null)
    const scrollRef = useRef(null)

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
                ref={scrollRef}
                style={{
                    display: "flex",
                    gap: 10,
                    overflowX: "auto",
                    paddingBottom: 8,
                    scrollbarWidth: "none",
                }}
            >
                {unique.map((item, i) => (
                    <div
                        key={`${item.movie_id}-${i}`}
                        onClick={() => navigate(`/movie/${item.movie_id}`)}
                        onMouseEnter={() => setHovered(i)}
                        onMouseLeave={() => setHovered(null)}
                        style={{
                            position: "relative",
                            flexShrink: 0,
                            width: 90,
                            aspectRatio: "2/3",
                            borderRadius: 8,
                            overflow: "hidden",
                            cursor: "pointer",
                            background: "var(--color-surface)",
                            transform: hovered === i ? "scale(1.05)" : "scale(1)",
                            transition: "transform 0.2s ease",
                        }}
                    >
                        {item.movie_poster_path ? (
                            <img
                                src={IMAGE_BASE_W200 + item.movie_poster_path}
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
                            {item.rating && (
                                <StarDisplay rating={item.rating} />
                            )}
                            <div style={{ fontSize: 9, color: "rgba(255,255,255,0.5)", marginTop: 2 }}>
                                {timeAgo(item.created_at)}
                            </div>
                        </div>
                    </div>
                ))}
            </div>
        </div>
    )
}

// ─── Activity Row ─────────────────────────────────────────────────────────────

function ActivityRow({ item }) {
    const navigate = useNavigate()

    return (
        <div
            style={{
                display: "flex",
                alignItems: "center",
                gap: 14,
                padding: "12px 0",
                borderBottom: "1px solid var(--color-border)",
                cursor: "pointer",
            }}
            onClick={() => navigate(`/movie/${item.movie_id}`)}
        >
            {/* Avatar */}
            <div
                onClick={e => { e.stopPropagation(); navigate(`/profile/${item.actor_username}`) }}
                style={{
                    width: 36, height: 36, borderRadius: "50%",
                    background: "var(--color-surface)",
                    border: "1px solid var(--color-border)",
                    display: "flex", alignItems: "center", justifyContent: "center",
                    fontSize: 13, fontWeight: 600, color: "var(--color-text-muted)",
                    flexShrink: 0, cursor: "pointer",
                    overflow: "hidden",
                }}
            >
                {item.actor_avatar
                    ? <img src={item.actor_avatar} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                    : item.actor_username?.[0]?.toUpperCase()
                }
            </div>

            {/* Text */}
            <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: 13, lineHeight: 1.4 }}>
                    <span
                        onClick={e => { e.stopPropagation(); navigate(`/profile/${item.actor_username}`) }}
                        style={{ fontWeight: 600, color: "var(--color-text)", cursor: "pointer" }}
                    >
                        {item.actor_username}
                    </span>
                    <span style={{ color: "var(--color-text-muted)" }}>
                        {item.action_type === "watched"      && " watched "}
                        {item.action_type === "want_to_watch" && " added to watchlist "}
                    </span>
                    <span style={{ fontWeight: 500, color: "var(--color-text)" }}>
                        {item.movie_title || `Movie #${item.movie_id}`}
                    </span>
                </div>

                <div style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 3 }}>
                    {item.rating && <StarDisplay rating={item.rating} />}
                    <span style={{ fontSize: 11, color: "var(--color-text-muted)" }}>
                        {timeAgo(item.created_at)}
                    </span>
                </div>
            </div>

            {/* Poster thumbnail */}
            {item.movie_poster_path && (
                <div style={{
                    width: 36, height: 54,
                    borderRadius: 4, overflow: "hidden",
                    flexShrink: 0,
                    background: "var(--color-surface)",
                }}>
                    <img
                        src={IMAGE_BASE_W200 + item.movie_poster_path}
                        style={{ width: "100%", height: "100%", objectFit: "cover" }}
                    />
                </div>
            )}
        </div>
    )
}

// ─── Empty State ──────────────────────────────────────────────────────────────

function EmptyFeed() {
    const navigate = useNavigate()
    return (
        <div style={{
            textAlign: "center", padding: "80px 0",
            display: "flex", flexDirection: "column", alignItems: "center", gap: 16,
        }}>
            <div style={{ fontSize: 15, color: "var(--color-text-muted)" }}>
                Your feed is empty
            </div>
            <div style={{ fontSize: 13, color: "var(--color-text-muted)", opacity: 0.6 }}>
                Follow people to see what they're watching
            </div>
            <button
                onClick={() => navigate("/browse")}
                style={{
                    marginTop: 8,
                    padding: "8px 24px",
                    borderRadius: 20,
                    border: "1px solid var(--color-accent)",
                    background: "var(--color-accent-dim)",
                    color: "var(--color-accent)",
                    cursor: "pointer",
                    fontSize: 13,
                    fontWeight: 500,
                }}
            >
                Browse movies
            </button>
        </div>
    )
}

// ─── Main Feed Page ───────────────────────────────────────────────────────────

export default function Feed() {
    const [items, setItems]   = useState([])
    const [loading, setLoading] = useState(true)

    useEffect(() => {
        apiFetch("/api/social/feed")
            .then(data => { setItems(data); setLoading(false) })
            .catch(() => setLoading(false))
    }, [])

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

                {items.length === 0 ? (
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