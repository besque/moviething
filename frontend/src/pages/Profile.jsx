import { useState, useEffect, useRef } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import { getProfile, getActivity, getWatchedMovies, updateProfile } from "../api/profile";
import { getFollowStatus, followUser, unfollowUser } from "../api/profile"

// ─── Activity Heatmap ────────────────────────────────────────────────────────

function ActivityHeatmap({ username }) {
  const [activityMap, setActivityMap] = useState({});
  const [tooltip, setTooltip] = useState(null);
  const [totalMovies, setTotalMovies] = useState(0);

  useEffect(() => {
    getActivity(username).then(data => {
      const map = {};
      let total = 0;
      data.forEach(({ date, count }) => { map[date] = count; total += count; });
      setActivityMap(map);
      setTotalMovies(total);
    });
  }, [username]);

  // Build 52 weeks of days ending today
  const today = new Date();
  const weeks = [];
  const dayLabels = ["", "Mon", "", "Wed", "", "Fri", ""];

  // Start from 364 days ago, aligned to Sunday
  const startDate = new Date(today);
  startDate.setDate(today.getDate() - 364);
  // Rewind to previous Sunday
  startDate.setDate(startDate.getDate() - startDate.getDay());

  for (let w = 0; w < 53; w++) {
    const week = [];
    for (let d = 0; d < 7; d++) {
      const day = new Date(startDate);
      day.setDate(startDate.getDate() + w * 7 + d);
      if (day > today) { week.push(null); continue; }
      const key = day.toISOString().slice(0, 10);
      const count = activityMap[key] || 0;
      week.push({ date: key, count, display: day.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) });
    }
    weeks.push(week);
  }

  // Month labels along the top
  const monthLabels = [];
  weeks.forEach((week, wi) => {
    const firstReal = week.find(d => d !== null);
    if (firstReal) {
      const d = new Date(firstReal.date);
      if (d.getDate() <= 7) {
        monthLabels.push({ wi, label: d.toLocaleString("default", { month: "short" }) });
      }
    }
  });

  const getColor = (count) => {
    if (count === 0) return "var(--heatmap-0)";
    if (count === 1) return "var(--heatmap-1)";
    if (count === 2) return "var(--heatmap-2)";
    if (count === 3) return "var(--heatmap-3)";
    return "var(--heatmap-4)";
  };

  return (
    <>
      <div className="glass-card p-6 rounded-2xl">
        <div className="flex items-center justify-between mb-4">
          <span style={{ color: "var(--color-text-muted)", fontSize: 14 }}>
            {totalMovies} movies in the last year
          </span>
          <div className="flex items-center gap-2" style={{ fontSize: 11, color: "var(--color-text-muted)" }}>
            <span>less</span>
            {[0, 1, 2, 3, 4].map(i => (
              <div key={i} style={{
                width: 10, height: 10, borderRadius: 2,
                background: getColor(i),
              }} />
            ))}
            <span>more</span>
          </div>
        </div>

        <div style={{ overflowX: "auto" }}>
          <div style={{ display: "flex", gap: 2, position: "relative", paddingTop: 20 }}>
            {/* Month labels */}
            <div style={{ position: "relative", width: 28, flexShrink: 0 }}>
              {dayLabels.map((label, i) => (
                <div key={i} style={{
                  height: 12, marginBottom: 2, fontSize: 10,
                  color: "var(--color-text-muted)",
                  lineHeight: "12px",
                  textAlign: "right",
                  paddingRight: 4,
                }}>{label}</div>
              ))}
            </div>

            <div style={{ position: "relative", display: "flex", gap: 2 }}>
              {/* Month labels row */}
              <div style={{ position: "absolute", top: -18, left: 0, right: 0, display: "flex" }}>
                {monthLabels.map(({ wi, label }) => (
                  <div key={wi} style={{
                    position: "absolute",
                    left: wi * 14,
                    fontSize: 10,
                    color: "var(--color-text-muted)",
                    whiteSpace: "nowrap",
                  }}>{label}</div>
                ))}
              </div>

              {weeks.map((week, wi) => (
                <div key={wi} style={{ display: "flex", flexDirection: "column", gap: 2 }}>
                  {week.map((day, di) => (
                    <div
                      key={di}
                      style={{
                        width: 12, height: 12, borderRadius: 2,
                        background: day ? getColor(day.count) : "transparent",
                        cursor: day ? "pointer" : "default",
                        position: "relative",
                      }}
                      onMouseEnter={e => {
                        if (!day) return;
                        setTooltip({ x: e.clientX, y: e.clientY, day });
                      }}
                      onMouseMove={e => {
                        if (!day) return;
                        setTooltip(prev => prev ? { ...prev, x: e.clientX, y: e.clientY } : null);
                      }}
                      onMouseLeave={() => setTooltip(null)}
                    />
                  ))}
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Tooltip */}
        {tooltip && (
          <div style={{
            position: "fixed",
            left: tooltip.x + 12,
            top: tooltip.y - 36,
            background: "rgba(0,0,0,0.85)",
            border: "1px solid var(--color-border)",
            borderRadius: 8,
            padding: "6px 10px",
            fontSize: 12,
            color: "var(--color-text)",
            pointerEvents: "none",
            zIndex: 1000,
            whiteSpace: "nowrap",
          }}>
            {tooltip.day.count > 0
              ? `${tooltip.day.count} movie${tooltip.day.count > 1 ? "s" : ""} on ${tooltip.day.display}`
              : `No movies on ${tooltip.day.display}`
            }
          </div>
        )}
      </div>
    </>
  );
}

// ─── Mini Star Rating (display only) ─────────────────────────────────────────

function StarDisplay({ rating }) {
  if (!rating) return null;
  const stars = [];
  for (let i = 1; i <= 5; i++) {
    if (rating >= i) stars.push("full");
    else if (rating >= i - 0.5) stars.push("half");
    else stars.push("empty");
  }
  return (
    <div style={{ display: "flex", gap: 1, justifyContent: "center" }}>
      {stars.map((type, i) => (
        <svg key={i} viewBox="0 0 24 24" style={{ width: 10, height: 10 }}>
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
  );
}

// ─── Edit Profile Modal ───────────────────────────────────────────────────────

function EditProfileModal({ profile, onClose, onSave }) {
  const [bio, setBio] = useState(profile.bio || "");
  const [avatarUrl, setAvatarUrl] = useState(profile.avatar_url || "");

  const handleSave = async () => {
    await updateProfile({ bio, avatar_url: avatarUrl });
    onSave({ bio, avatar_url: avatarUrl });
    onClose();
  };

  return (
    <div style={{
      position: "fixed", inset: 0,
      background: "rgba(0,0,0,0.7)",
      backdropFilter: "blur(4px)",
      display: "flex", alignItems: "center", justifyContent: "center",
      zIndex: 100,
    }} onClick={onClose}>
      <div
        onClick={e => e.stopPropagation()}
        style={{
          background: "#0f0f1a",
          border: "1px solid var(--color-border)",
          borderRadius: 16,
          padding: 32,
          width: 420,
          display: "flex",
          flexDirection: "column",
          gap: 20,
        }}
      >
        <h2 style={{ color: "var(--color-text)", fontSize: 18, fontWeight: 600, margin: 0 }}>
          Edit Profile
        </h2>

        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          <label style={{ fontSize: 13, color: "var(--color-text-muted)" }}>Avatar URL</label>
          <input
            value={avatarUrl}
            onChange={e => setAvatarUrl(e.target.value)}
            placeholder="https://..."
            style={{
              background: "var(--color-surface)",
              border: "1px solid var(--color-border)",
              borderRadius: 8,
              padding: "10px 14px",
              color: "var(--color-text)",
              fontSize: 14,
              outline: "none",
              width: "100%",
              boxSizing: "border-box",
            }}
          />
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          <label style={{ fontSize: 13, color: "var(--color-text-muted)" }}>Bio</label>
          <textarea
            value={bio}
            onChange={e => setBio(e.target.value)}
            rows={3}
            placeholder="Say something about yourself..."
            style={{
              background: "var(--color-surface)",
              border: "1px solid var(--color-border)",
              borderRadius: 8,
              padding: "10px 14px",
              color: "var(--color-text)",
              fontSize: 14,
              outline: "none",
              resize: "none",
              width: "100%",
              boxSizing: "border-box",
              fontFamily: "inherit",
            }}
          />
        </div>

        <div style={{ display: "flex", gap: 12, justifyContent: "flex-end" }}>
          <button onClick={onClose} style={{
            padding: "8px 20px",
            borderRadius: 8,
            border: "1px solid var(--color-border)",
            background: "transparent",
            color: "var(--color-text-muted)",
            cursor: "pointer",
            fontSize: 14,
          }}>Cancel</button>
          <button onClick={handleSave} style={{
            padding: "8px 20px",
            borderRadius: 8,
            border: "none",
            background: "var(--color-accent)",
            color: "#000",
            cursor: "pointer",
            fontSize: 14,
            fontWeight: 600,
          }}>Save</button>
        </div>
      </div>
    </div>
  );
}

// ─── Main Profile Page ────────────────────────────────────────────────────────

export default function Profile() {
  const { username } = useParams();
  const navigate = useNavigate();
  const [profile, setProfile] = useState(null);
  const [movies, setMovies] = useState([]);
  const [sort, setSort] = useState("recent");
  const [showEditModal, setShowEditModal] = useState(false);
  const [showRuntimeDetail, setShowRuntimeDetail] = useState(false);
  const [loading, setLoading] = useState(true);
  const [isFollowing, setIsFollowing] = useState(false)
  const [targetUserId, setTargetUserId] = useState(null)
  const [followLoading, setFollowLoading] = useState(false)
  const [sort, setSort] = useState("recent");
  const [view, setView] = useState("watched"); // watched | want_to_watch


  // Determine if this is the logged-in user's own profile
  const loggedInUser = localStorage.getItem("username"); // store this on login
  const isOwnProfile = loggedInUser === username;

  useEffect(() => {
    if (!username) return;

    setLoading(true);

    Promise.all([
      getProfile(username),
      getWatchedMovies(username, sort, view),
    ]).then(([prof, movs]) => {
      setProfile(prof);
      setMovies(movs);
      setLoading(false);
    }).catch(() => navigate("/"));

    if (!isOwnProfile) {
      getFollowStatus(username).then(data => {
        setIsFollowing(data.is_following)
        setTargetUserId(data.target_user_id)
      }).catch(() => { })
    }

  }, [username, sort, view]);

  const formatRuntime = (mins) => {
    const h = Math.floor(mins / 60);
    const m = mins % 60;
    if (h > 24 * 7) return `${Math.round(h / 24)}d`;
    if (h > 0) return `${h}h ${m}m`;
    return `${m}m`;
  };

  const handleFollow = async () => {
    setFollowLoading(true)
    try {
      if (isFollowing) {
        await unfollowUser(targetUserId)
        setIsFollowing(false)
      } else {
        await followUser(targetUserId)
        setIsFollowing(true)
      }
    } finally {
      setFollowLoading(false)
    }
  }



  if (loading) return (
    <div style={{
      minHeight: "100vh", background: "var(--color-bg)",
      display: "flex", alignItems: "center", justifyContent: "center",
      color: "var(--color-text-muted)",
    }}>Loading...</div>
  );

  return (
    <div style={{
      minHeight: "100vh",
      background: "var(--color-bg)",
      color: "var(--color-text)",
      fontFamily: "inherit",
    }}>
      <div style={{ maxWidth: 1100, margin: "0 auto", padding: "80px 24px 60px" }}>

        {/* ── Profile Header Card ── */}
        <div className="glass-card" style={{
          borderRadius: 20,
          padding: "28px 32px",
          display: "flex",
          alignItems: "center",
          gap: 32,
          marginBottom: 24,
          position: "relative",
        }}>

          {/* Avatar */}
          <div style={{
            width: 80, height: 80, borderRadius: "50%",
            background: "var(--color-surface)",
            border: "2px solid var(--color-border)",
            overflow: "hidden",
            flexShrink: 0,
          }}>
            {profile.avatar_url
              ? <img src={profile.avatar_url} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
              : <div style={{
                width: "100%", height: "100%",
                display: "flex", alignItems: "center", justifyContent: "center",
                fontSize: 32, color: "var(--color-text-muted)",
              }}>
                {username?.[0]?.toUpperCase()}
              </div>
            }
          </div>

          {/* Username + bio */}
          <div style={{ flexShrink: 0, minWidth: 160 }}>
            <div style={{ fontSize: 22, fontWeight: 700, marginBottom: 4 }}>{username}</div>
            <div style={{ fontSize: 12, color: "var(--color-text-muted)", marginBottom: 6 }}>
              Joined {new Date(profile.joined).toLocaleDateString("en-US", { month: "long", year: "numeric" })}
            </div>
            {profile.bio && (
              <div style={{ fontSize: 13, color: "var(--color-text-muted)", maxWidth: 200 }}>{profile.bio}</div>
            )}
          </div>

          {/* Divider */}
          <div style={{ width: 1, alignSelf: "stretch", background: "var(--color-border)", margin: "0 8px" }} />

          {/* Stats */}
          <div style={{ display: "flex", gap: 48, flex: 1, justifyContent: "center" }}>
            <StatBlock label="films" value={profile.total_watched} />
            <StatBlock label="this year" value={profile.watched_this_year} />
            <div
              title="Click to see total"
              style={{ cursor: "default", textAlign: "center" }}
              onClick={() => setShowRuntimeDetail(v => !v)}
            >
              <div style={{ fontSize: 28, fontWeight: 700, color: "var(--color-text)" }}>
                {showRuntimeDetail
                  ? `${Math.floor(profile.total_runtime_mins / 60)}h`
                  : formatRuntime(profile.total_runtime_mins)
                }
              </div>
              <div style={{ fontSize: 12, color: "var(--color-text-muted)", marginTop: 4 }}>
                {showRuntimeDetail ? "total watch time" : "hours watched"}
              </div>
            </div>
          </div>

          {/* Edit / Share — top right */}
          {isOwnProfile && (
            <div style={{
              position: "absolute", top: 16, right: 16,
              display: "flex", flexDirection: "column", alignItems: "flex-end", gap: 8,
            }}>
              <button
                onClick={() => setShowEditModal(true)}
                style={{
                  display: "flex", alignItems: "center", gap: 8,
                  padding: "8px 16px",
                  borderRadius: 8,
                  border: "1px solid var(--color-border)",
                  background: "var(--color-surface)",
                  color: "var(--color-text)",
                  cursor: "pointer",
                  fontSize: 13,
                  fontWeight: 500,
                  transition: "all 0.15s",
                }}
                onMouseEnter={e => e.currentTarget.style.background = "var(--color-surface-hover)"}
                onMouseLeave={e => e.currentTarget.style.background = "var(--color-surface)"}
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} style={{ width: 14, height: 14 }}>
                  <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
                  <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
                </svg>
                Edit profile
              </button>

              <button
                title="Copy profile link"
                onClick={() => navigator.clipboard.writeText(window.location.href)}
                style={{
                  background: "transparent",
                  border: "none",
                  color: "var(--color-text-muted)",
                  cursor: "pointer",
                  padding: "4px 8px",
                  borderRadius: 6,
                  transition: "color 0.15s",
                }}
                onMouseEnter={e => e.currentTarget.style.color = "var(--color-text)"}
                onMouseLeave={e => e.currentTarget.style.color = "var(--color-text-muted)"}
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} style={{ width: 16, height: 16 }}>
                  <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
                  <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
                </svg>
              </button>
            </div>
          )}


          {/* Other user's profile — follow button */}
          {!isOwnProfile && targetUserId && (
            <div style={{ position: "absolute", top: 16, right: 16 }}>
              <button
                onClick={handleFollow}
                disabled={followLoading}
                style={{
                  padding: "8px 20px",
                  borderRadius: 8,
                  border: "1px solid",
                  borderColor: isFollowing ? "var(--color-border)" : "var(--color-accent)",
                  background: isFollowing ? "transparent" : "var(--color-accent-dim)",
                  color: isFollowing ? "var(--color-text-muted)" : "var(--color-accent)",
                  cursor: followLoading ? "default" : "pointer",
                  fontSize: 13,
                  fontWeight: 500,
                  transition: "all 0.15s",
                }}
                onMouseEnter={e => {
                  if (!isFollowing) return
                  e.currentTarget.style.borderColor = "rgba(239,68,68,0.5)"
                  e.currentTarget.style.color = "#ef4444"
                  e.currentTarget.textContent = "Unfollow"
                }}
                onMouseLeave={e => {
                  e.currentTarget.style.borderColor = isFollowing ? "var(--color-border)" : "var(--color-accent)"
                  e.currentTarget.style.color = isFollowing ? "var(--color-text-muted)" : "var(--color-accent)"
                  e.currentTarget.textContent = isFollowing ? "Following" : "Follow"
                }}
              >
                {followLoading ? "..." : isFollowing ? "Following" : "Follow"}
              </button>
            </div>
          )}

        </div>

        {/* ── Activity Heatmap ── */}
        <div style={{ marginBottom: 24 }}>
          <ActivityHeatmap username={username} />
        </div>

        {/* ── Filter / Sort Bar ── */}
        <div style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          marginBottom: 20,
        }}>
          <h2 style={{ fontSize: 16, fontWeight: 600, margin: 0, textTransform: "uppercase", letterSpacing: "0.08em" }}>
            {view === "watched" ? "Watched" : "Watchlist"}
          </h2>
          <div style={{ display: "flex", gap: 8 }}>
            {view === "watched" && ["recent", "rating"].map(s => (
              <button key={s} onClick={() => setSort(s)} style={{
                padding: "6px 16px",
                borderRadius: 20,
                border: "1px solid",
                borderColor: sort === s ? "var(--color-accent)" : "var(--color-border)",
                background: sort === s ? "var(--color-accent-dim)" : "transparent",
                color: sort === s ? "var(--color-accent)" : "var(--color-text-muted)",
                cursor: "pointer",
                fontSize: 13,
                fontWeight: 500,
                transition: "all 0.15s",
                textTransform: "capitalize",
              }}>
                {s === "recent" ? "Recently Watched" : "By Rating"}
              </button>
            ))}

            <button
              onClick={() => setView(v => v === "watched" ? "want_to_watch" : "watched")}
              style={{
                padding: "6px 16px",
                borderRadius: 20,
                border: "1px solid",
                borderColor: view === "want_to_watch" ? "#6366f1" : "var(--color-border)",
                background: view === "want_to_watch" ? "rgba(99,102,241,0.15)" : "transparent",
                color: view === "want_to_watch" ? "#6366f1" : "var(--color-text-muted)",
                cursor: "pointer",
                fontSize: 13,
                fontWeight: 500,
                transition: "all 0.15s",
              }}
            >
              {view === "want_to_watch" ? "← Watched" : "Watchlist"}
            </button>
          </div>
        </div>

        {/* ── Movie Grid ── */}
        <div style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fill, minmax(100px, 1fr))",
          gap: 12,
        }}>
          {movies.map(movie => (
            <Link
              key={movie.movie_id}
              to={`/movie/${movie.movie_id}`}
              style={{ textDecoration: "none" }}
            >
              <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                <div style={{
                  borderRadius: 8,
                  overflow: "hidden",
                  aspectRatio: "2/3",
                  background: "var(--color-surface)",
                  position: "relative",
                  transition: "transform 0.15s",
                }}
                  onMouseEnter={e => e.currentTarget.style.transform = "scale(1.03)"}
                  onMouseLeave={e => e.currentTarget.style.transform = "scale(1)"}
                >
                  {movie.poster_path
                    ? <img
                      src={`https://image.tmdb.org/t/p/w200${movie.poster_path}`}
                      style={{ width: "100%", height: "100%", objectFit: "cover" }}
                      loading="lazy"
                    />
                    : <div style={{
                      width: "100%", height: "100%",
                      display: "flex", alignItems: "center", justifyContent: "center",
                      color: "var(--color-text-muted)", fontSize: 11, textAlign: "center",
                      padding: 8,
                    }}>
                      {movie.title || "?"}
                    </div>
                  }
                </div>
                <StarDisplay rating={movie.rating} />
              </div>
            </Link>
          ))}
        </div>

        {movies.length === 0 && (
          <div style={{ textAlign: "center", padding: "60px 0", color: "var(--color-text-muted)", fontSize: 15 }}>
            {view === "watched" ? "No movies watched yet." : "Watchlist is empty."}
          </div>
        )}
      </div>

      {showEditModal && (
        <EditProfileModal
          profile={profile}
          onClose={() => setShowEditModal(false)}
          onSave={updates => setProfile(prev => ({ ...prev, ...updates }))}
        />
      )}
    </div>
  );
}

// Small helper
function StatBlock({ label, value }) {
  return (
    <div style={{ textAlign: "center" }}>
      <div style={{ fontSize: 28, fontWeight: 700, color: "var(--color-text)" }}>{value}</div>
      <div style={{ fontSize: 12, color: "var(--color-text-muted)", marginTop: 4 }}>{label}</div>
    </div>
  );
}