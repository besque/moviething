import { useState, useEffect, useRef, useMemo, useId } from "react";
import { useParams, Link } from "react-router-dom";
import {
  getProfile,
  getActivity,
  getWatchedMovies,
  updateProfile,
  getFollowStatus,
  followUser,
  unfollowUser,
} from "@/api/profile";
import { getPosterUrl } from "@/lib/utils";

// ─── Date Helpers (Local Timezone Safe) ───────────────────────────────────────

function formatLocalDateKey(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function parseLocalDateKey(key) {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(y, m - 1, d);
}

// ─── Activity Heatmap ────────────────────────────────────────────────────────

function ActivityHeatmap({ username }) {
  const [activityMap, setActivityMap] = useState({});
  const [tooltip, setTooltip] = useState(null);
  const [totalMovies, setTotalMovies] = useState(0);
  const heatmapRef = useRef(null);

  useEffect(() => {
    if (!username) return;
    let cancelled = false;
    getActivity(username)
      .then(data => {
        if (cancelled) return;
        const map = {};
        let total = 0;
        (Array.isArray(data) ? data : []).forEach(({ date, count }) => {
          map[date] = count;
          total += count;
        });
        setActivityMap(map);
        setTotalMovies(total);
      })
      .catch(() => {
        if (cancelled) return;
        setActivityMap({});
        setTotalMovies(0);
      });
    return () => { cancelled = true; };
  }, [username]);

  // Dismiss tooltip when tapping/clicking outside on touch devices or scrolling
  useEffect(() => {
    if (!tooltip) return;
    const handleDismiss = (e) => {
      if (heatmapRef.current && heatmapRef.current.contains(e.target)) return;
      setTooltip(null);
    };
    const handleScroll = () => setTooltip(null);
    document.addEventListener("pointerdown", handleDismiss);
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => {
      document.removeEventListener("pointerdown", handleDismiss);
      window.removeEventListener("scroll", handleScroll);
    };
  }, [tooltip]);

  const dayLabels = ["", "Mon", "", "Wed", "", "Fri", ""];

  // Memoize 53-week (371-day) grid separately from tooltip state
  const { weeks, monthLabels } = useMemo(() => {
    const now = new Date();
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const startDate = new Date(todayStart);
    startDate.setDate(todayStart.getDate() - 364);
    startDate.setDate(startDate.getDate() - startDate.getDay());

    const builtWeeks = [];
    for (let w = 0; w < 53; w++) {
      const week = [];
      for (let d = 0; d < 7; d++) {
        const day = new Date(
          startDate.getFullYear(),
          startDate.getMonth(),
          startDate.getDate() + w * 7 + d
        );
        if (day > todayStart) {
          week.push(null);
          continue;
        }
        const key = formatLocalDateKey(day);
        const count = activityMap[key] || 0;
        week.push({
          date: key,
          count,
          display: day.toLocaleDateString("en-US", {
            month: "short",
            day: "numeric",
            year: "numeric",
          }),
        });
      }
      builtWeeks.push(week);
    }

    const labels = [];
    builtWeeks.forEach((week, wi) => {
      const firstReal = week.find(d => d !== null);
      if (firstReal) {
        const d = parseLocalDateKey(firstReal.date);
        if (d.getDate() <= 7) {
          labels.push({
            wi,
            label: d.toLocaleString("default", { month: "short" }),
          });
        }
      }
    });

    return { weeks: builtWeeks, monthLabels: labels };
  }, [activityMap]);

  const getColor = (count) => {
    if (count === 0) return "var(--heatmap-0)";
    if (count === 1) return "var(--heatmap-1)";
    if (count === 2) return "var(--heatmap-2)";
    if (count === 3) return "var(--heatmap-3)";
    return "var(--heatmap-4)";
  };

  const getClampedTooltipStyle = (x, y) => {
    const vw = typeof window !== "undefined" ? window.innerWidth : 1200;
    const vh = typeof window !== "undefined" ? window.innerHeight : 800;
    const estWidth = 220;
    const estHeight = 38;
    const left = Math.max(8, Math.min(x + 12, vw - estWidth - 8));
    const top = y - 40 < 8 ? Math.min(y + 16, vh - estHeight - 8) : y - 40;
    return { left, top };
  };

  return (
    <div ref={heatmapRef} className="glass-card p-6 rounded-2xl">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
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
          {/* Day labels */}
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
                      setTooltip(prev => prev ? { ...prev, x: e.clientX, y: e.clientY } : { x: e.clientX, y: e.clientY, day });
                    }}
                    onMouseLeave={() => setTooltip(null)}
                    onClick={e => {
                      if (!day) return;
                      const rect = e.currentTarget.getBoundingClientRect();
                      const cx = e.clientX || rect.left + rect.width / 2;
                      const cy = e.clientY || rect.top;
                      setTooltip(prev =>
                        prev?.day?.date === day.date ? null : { x: cx, y: cy, day }
                      );
                    }}
                  />
                ))}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Tooltip */}
      {tooltip && (() => {
        const pos = getClampedTooltipStyle(tooltip.x, tooltip.y);
        return (
          <div style={{
            position: "fixed",
            left: pos.left,
            top: pos.top,
            background: "rgba(0,0,0,0.88)",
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
        );
      })()}
    </div>
  );
}

// ─── Mini Star Rating (display only) ─────────────────────────────────────────

function StarDisplay({ rating }) {
  const uid = useId();
  if (rating == null || rating <= 0) return null;
  const stars = [];
  for (let i = 1; i <= 5; i++) {
    if (rating >= i) stars.push("full");
    else if (rating >= i - 0.5) stars.push("half");
    else stars.push("empty");
  }
  return (
    <div style={{ display: "flex", gap: 1, justifyContent: "center" }}>
      {stars.map((type, i) => {
        const gradId = `${uid}-hg-${i}`;
        return (
          <svg key={i} viewBox="0 0 24 24" style={{ width: 10, height: 10 }}>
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
        );
      })}
    </div>
  );
}

// ─── Edit Profile Modal ───────────────────────────────────────────────────────

function EditProfileModal({ profile, onClose, onSave }) {
  const [bio, setBio] = useState(profile.bio || "");
  const [avatarUrl, setAvatarUrl] = useState(profile.avatar_url || "");
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState(null);
  const titleId = useId();

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  const handleSave = async () => {
    setSaving(true);
    setSaveError(null);
    try {
      await updateProfile({ bio, avatar_url: avatarUrl });
      onSave({ bio, avatar_url: avatarUrl });
      onClose();
    } catch (err) {
      setSaveError(err?.message || "Failed to update profile.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      style={{
        position: "fixed", inset: 0,
        background: "rgba(0,0,0,0.7)",
        backdropFilter: "blur(4px)",
        display: "flex", alignItems: "center", justifyContent: "center",
        padding: 16,
        zIndex: 100,
      }}
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="w-full max-w-[420px]"
        onClick={e => e.stopPropagation()}
        style={{
          background: "#0f0f1a",
          border: "1px solid var(--color-border)",
          borderRadius: 16,
          padding: 28,
          display: "flex",
          flexDirection: "column",
          gap: 20,
        }}
      >
        <h2 id={titleId} style={{ color: "var(--color-text)", fontSize: 18, fontWeight: 600, margin: 0 }}>
          Edit Profile
        </h2>

        {saveError && (
          <div style={{
            padding: "8px 12px",
            borderRadius: 8,
            background: "rgba(239,68,68,0.12)",
            border: "1px solid rgba(239,68,68,0.3)",
            color: "#fca5a5",
            fontSize: 13,
          }}>
            {saveError}
          </div>
        )}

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
              resize: "none",
              width: "100%",
              boxSizing: "border-box",
              fontFamily: "inherit",
            }}
          />
        </div>

        <div style={{ display: "flex", gap: 12, justifyContent: "flex-end" }}>
          <button onClick={onClose} disabled={saving} style={{
            padding: "8px 20px",
            borderRadius: 8,
            border: "1px solid var(--color-border)",
            background: "transparent",
            color: "var(--color-text-muted)",
            cursor: "pointer",
            fontSize: 14,
          }}>Cancel</button>
          <button onClick={handleSave} disabled={saving} style={{
            padding: "8px 20px",
            borderRadius: 8,
            border: "none",
            background: "var(--color-accent)",
            color: "#000",
            cursor: saving ? "default" : "pointer",
            opacity: saving ? 0.7 : 1,
            fontSize: 14,
            fontWeight: 600,
          }}>{saving ? "Saving..." : "Save"}</button>
        </div>
      </div>
    </div>
  );
}

// ─── Main Profile Page ────────────────────────────────────────────────────────

export default function Profile() {
  const { username: paramUsername } = useParams();
  const loggedInUser = localStorage.getItem("username");
  const username = paramUsername || loggedInUser;
  const isOwnProfile = Boolean(loggedInUser && username && loggedInUser === username);

  const [profileState, setProfileState] = useState({ username: "", data: null, error: null });
  const [moviesState, setMoviesState] = useState({ key: "", username: "", items: [], error: null });
  const [followState, setFollowState] = useState({ username: "", isFollowing: false, targetUserId: null });

  const [sort, setSort] = useState("recent");
  const [view, setView] = useState("watched"); // watched | want_to_watch
  const [showEditModal, setShowEditModal] = useState(false);
  const [showRuntimeDetail, setShowRuntimeDetail] = useState(false);
  const [followLoading, setFollowLoading] = useState(false);
  const [followHovered, setFollowHovered] = useState(false);
  const [followError, setFollowError] = useState(null);
  const [copied, setCopied] = useState(false);
  const copyTimerRef = useRef(null);

  useEffect(() => {
    return () => clearTimeout(copyTimerRef.current);
  }, []);

  // Fetch profile & follow status only when username or isOwnProfile changes
  useEffect(() => {
    if (!username) return;
    let cancelled = false;

    getProfile(username)
      .then(prof => {
        if (cancelled) return;
        setProfileState({ username, data: prof, error: null });
      })
      .catch(err => {
        if (cancelled) return;
        setProfileState({
          username,
          data: null,
          error: err?.message || "Profile not found.",
        });
      });

    if (!isOwnProfile) {
      getFollowStatus(username)
        .then(data => {
          if (cancelled) return;
          setFollowState({
            username,
            isFollowing: Boolean(data.is_following),
            targetUserId: data.target_user_id ?? null,
          });
        })
        .catch(() => {
          if (cancelled) return;
          setFollowState({ username, isFollowing: false, targetUserId: null });
        });
    }

    return () => { cancelled = true; };
  }, [username, isOwnProfile]);

  const moviesKey = `${username ?? ""}:${sort}:${view}`;

  // Fetch watched / watchlist movies independently so header/stats/heatmap stay mounted
  useEffect(() => {
    if (!username) return;
    let cancelled = false;

    getWatchedMovies(username, sort, view)
      .then(movs => {
        if (cancelled) return;
        setMoviesState({
          key: moviesKey,
          username,
          items: Array.isArray(movs) ? movs : [],
          error: null,
        });
      })
      .catch(err => {
        if (cancelled) return;
        setMoviesState(prev => ({
          key: moviesKey,
          username,
          items: prev.username === username ? prev.items : [],
          error: err?.message || "Failed to load movies.",
        }));
      });

    return () => { cancelled = true; };
  }, [username, sort, view, moviesKey]);

  const profileLoading = Boolean(username) && profileState.username !== username;
  const profile = profileState.username === username ? profileState.data : null;
  const profileError = profileState.username === username ? profileState.error : null;

  const isFollowing = followState.username === username ? followState.isFollowing : false;
  const targetUserId = followState.username === username ? followState.targetUserId : null;

  const moviesLoading = Boolean(username) && moviesState.key !== moviesKey;
  const movies = moviesState.username === username ? moviesState.items : [];
  const moviesError = moviesState.key === moviesKey ? moviesState.error : null;

  const formatRuntime = (mins) => {
    const safeMins = mins || 0;
    const h = Math.floor(safeMins / 60);
    const m = safeMins % 60;
    if (h > 24 * 7) return `${Math.round(h / 24)}d`;
    if (h > 0) return `${h}h ${m}m`;
    return `${m}m`;
  };

  const handleFollow = async () => {
    if (!targetUserId || followLoading) return;
    setFollowLoading(true);
    setFollowError(null);
    try {
      if (isFollowing) {
        await unfollowUser(targetUserId);
        setFollowState(prev => ({ ...prev, username, isFollowing: false }));
        setFollowHovered(false);
      } else {
        await followUser(targetUserId);
        setFollowState(prev => ({ ...prev, username, isFollowing: true }));
      }
    } catch (err) {
      setFollowError(err?.message || "Could not update follow status.");
    } finally {
      setFollowLoading(false);
    }
  };

  const handleCopyProfileLink = () => {
    if (!navigator.clipboard?.writeText) return;
    navigator.clipboard.writeText(window.location.href).then(() => {
      setCopied(true);
      clearTimeout(copyTimerRef.current);
      copyTimerRef.current = setTimeout(() => setCopied(false), 2000);
    }).catch(() => {});
  };

  if (!username) return (
    <div style={{
      minHeight: "100vh", background: "var(--color-bg)",
      display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center",
      gap: 12, color: "var(--color-text-muted)", padding: 24, textAlign: "center",
    }}>
      <p style={{ fontSize: 16, color: "var(--color-text)" }}>Sign in to view your profile</p>
      <Link to="/login" style={{
        padding: "8px 20px", borderRadius: 8,
        background: "var(--color-accent)", color: "#000",
        textDecoration: "none", fontSize: 13, fontWeight: 600,
      }}>
        Go to login
      </Link>
    </div>
  );

  if (profileLoading) return (
    <div style={{
      minHeight: "100vh", background: "var(--color-bg)",
      display: "flex", alignItems: "center", justifyContent: "center",
      color: "var(--color-text-muted)",
    }}>Loading...</div>
  );

  if (profileError || !profile) return (
    <div style={{
      minHeight: "100vh", background: "var(--color-bg)",
      display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center",
      gap: 12, color: "var(--color-text-muted)", padding: 24, textAlign: "center",
    }}>
      <div style={{ fontSize: 20, fontWeight: 700, color: "var(--color-text)" }}>
        Profile unavailable
      </div>
      <div style={{ fontSize: 14, maxWidth: 400 }}>
        {profileError || `We couldn't find a user named "${username}".`}
      </div>
      <Link to="/browse" style={{
        marginTop: 8, padding: "8px 20px", borderRadius: 8,
        border: "1px solid var(--color-border)", background: "var(--color-surface)",
        color: "var(--color-text)", textDecoration: "none", fontSize: 13,
      }}>
        Back to Browse
      </Link>
    </div>
  );

  const followButtonLabel = followLoading
    ? "..."
    : isFollowing
      ? (followHovered ? "Unfollow" : "Following")
      : "Follow";

  return (
    <div style={{
      minHeight: "100vh",
      background: "var(--color-bg)",
      color: "var(--color-text)",
      fontFamily: "inherit",
    }}>
      <div style={{ maxWidth: 1100, margin: "0 auto", padding: "80px 24px 60px" }}>

        {/* ── Profile Header Card ── */}
        <div
          className="glass-card flex flex-col md:flex-row md:flex-wrap items-center gap-6 md:gap-8"
          style={{
            borderRadius: 20,
            padding: "28px 32px",
            marginBottom: 24,
            position: "relative",
          }}
        >

          {/* Avatar */}
          <div style={{
            width: 80, height: 80, borderRadius: "50%",
            background: "var(--color-surface)",
            border: "2px solid var(--color-border)",
            overflow: "hidden",
            flexShrink: 0,
          }}>
            {profile.avatar_url
              ? <img src={profile.avatar_url} alt={`${username}'s avatar`} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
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
          <div className="text-center md:text-left shrink-0 min-w-[160px]">
            <div style={{ fontSize: 22, fontWeight: 700, marginBottom: 4 }}>{username}</div>
            {profile.joined && (
              <div style={{ fontSize: 12, color: "var(--color-text-muted)", marginBottom: 6 }}>
                Joined {new Date(profile.joined).toLocaleDateString("en-US", { month: "long", year: "numeric" })}
              </div>
            )}
            {profile.bio && (
              <div className="mx-auto md:mx-0" style={{ fontSize: 13, color: "var(--color-text-muted)", maxWidth: 220 }}>{profile.bio}</div>
            )}
          </div>

          {/* Divider */}
          <div className="hidden md:block" style={{ width: 1, alignSelf: "stretch", background: "var(--color-border)", margin: "0 8px" }} />

          {/* Stats */}
          <div className="flex flex-wrap gap-8 sm:gap-12 flex-1 justify-center">
            <StatBlock label="films" value={profile.total_watched} />
            <StatBlock label="this year" value={profile.watched_this_year} />
            <div
              role="button"
              tabIndex={0}
              title="Click to see total"
              style={{ cursor: "pointer", textAlign: "center" }}
              onClick={() => setShowRuntimeDetail(v => !v)}
              onKeyDown={e => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  setShowRuntimeDetail(v => !v);
                }
              }}
            >
              <div style={{ fontSize: 28, fontWeight: 700, color: "var(--color-text)" }}>
                {showRuntimeDetail
                  ? `${Math.floor((profile.total_runtime_mins || 0) / 60)}h`
                  : formatRuntime(profile.total_runtime_mins)
                }
              </div>
              <div style={{ fontSize: 12, color: "var(--color-text-muted)", marginTop: 4 }}>
                {showRuntimeDetail ? "total watch time" : "hours watched"}
              </div>
            </div>
          </div>

          {/* Edit / Share */}
          {isOwnProfile && (
            <div className="flex md:flex-col items-center md:items-end gap-2 md:ml-auto">
              <button
                onClick={() => setShowEditModal(true)}
                className="hover:bg-white/[0.07]"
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
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} style={{ width: 14, height: 14 }}>
                  <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
                  <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
                </svg>
                Edit profile
              </button>

              <button
                title="Copy profile link"
                aria-label={copied ? "Profile link copied" : "Copy profile link"}
                onClick={handleCopyProfileLink}
                style={{
                  background: "transparent",
                  border: "none",
                  color: copied ? "var(--color-accent)" : "var(--color-text-muted)",
                  cursor: "pointer",
                  padding: "4px 8px",
                  borderRadius: 6,
                  display: "flex",
                  alignItems: "center",
                  gap: 6,
                  fontSize: 12,
                  transition: "color 0.15s",
                }}
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} style={{ width: 16, height: 16 }}>
                  <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
                  <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
                </svg>
                {copied && <span>Copied!</span>}
              </button>
            </div>
          )}

          {/* Other user's profile — follow button */}
          {!isOwnProfile && targetUserId && (
            <div className="flex flex-col items-center md:items-end gap-1 md:ml-auto">
              <button
                onClick={handleFollow}
                disabled={followLoading}
                onMouseEnter={() => setFollowHovered(true)}
                onMouseLeave={() => setFollowHovered(false)}
                style={{
                  padding: "8px 20px",
                  borderRadius: 8,
                  border: "1px solid",
                  borderColor: isFollowing
                    ? (followHovered ? "rgba(239,68,68,0.5)" : "var(--color-border)")
                    : "var(--color-accent)",
                  background: isFollowing ? "transparent" : "var(--color-accent-dim)",
                  color: isFollowing
                    ? (followHovered ? "#ef4444" : "var(--color-text-muted)")
                    : "var(--color-accent)",
                  cursor: followLoading ? "default" : "pointer",
                  fontSize: 13,
                  fontWeight: 500,
                  transition: "all 0.15s",
                }}
              >
                {followButtonLabel}
              </button>
              {followError && (
                <span style={{ fontSize: 11, color: "#fca5a5" }}>{followError}</span>
              )}
            </div>
          )}

        </div>

        {/* ── Activity Heatmap ── */}
        <div style={{ marginBottom: 24 }}>
          <ActivityHeatmap username={username} />
        </div>

        {/* ── Filter / Sort Bar ── */}
        <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <h2 style={{ fontSize: 16, fontWeight: 600, margin: 0, textTransform: "uppercase", letterSpacing: "0.08em" }}>
              {view === "watched" ? "Watched" : "Watchlist"}
            </h2>
            {moviesLoading && (
              <span style={{ fontSize: 12, color: "var(--color-text-muted)" }}>Updating...</span>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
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

        {moviesError && (
          <div style={{
            marginBottom: 16,
            padding: "10px 14px",
            borderRadius: 8,
            background: "rgba(239,68,68,0.1)",
            border: "1px solid rgba(239,68,68,0.3)",
            color: "#fca5a5",
            fontSize: 13,
          }}>
            {moviesError}
          </div>
        )}

        {/* ── Movie Grid ── */}
        <div style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fill, minmax(100px, 1fr))",
          gap: 12,
          opacity: moviesLoading ? 0.6 : 1,
          transition: "opacity 0.15s ease",
        }}>
          {movies.map(movie => {
            const posterUrl = getPosterUrl(movie.poster_path, "w200");
            return (
              <Link
                key={movie.movie_id}
                to={`/movie/${movie.movie_id}`}
                style={{ textDecoration: "none" }}
              >
                <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                  <div
                    className="hover:scale-[1.03] transition-transform duration-150"
                    style={{
                      borderRadius: 8,
                      overflow: "hidden",
                      aspectRatio: "2/3",
                      background: "var(--color-surface)",
                      position: "relative",
                    }}
                  >
                    {posterUrl
                      ? <img
                        src={posterUrl}
                        alt={movie.title || "Movie poster"}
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
            );
          })}
        </div>

        {!moviesLoading && !moviesError && movies.length === 0 && (
          <div style={{ textAlign: "center", padding: "60px 0", color: "var(--color-text-muted)", fontSize: 15 }}>
            {view === "watched" ? "No movies watched yet." : "Watchlist is empty."}
          </div>
        )}
      </div>

      {showEditModal && (
        <EditProfileModal
          profile={profile}
          onClose={() => setShowEditModal(false)}
          onSave={updates => setProfileState(prev => ({
            ...prev,
            data: prev.data ? { ...prev.data, ...updates } : prev.data,
          }))}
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
