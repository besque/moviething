import { apiFetch } from "./client"

export const getProfile = (username) =>
    apiFetch(`/api/users/${encodeURIComponent(username)}`)

export const getActivity = (username) =>
    apiFetch(`/api/users/${encodeURIComponent(username)}/activity`)

export const getWatchedMovies = (username, sort = "recent", status = "watched") =>
    apiFetch(`/api/users/${encodeURIComponent(username)}/movies?sort=${encodeURIComponent(sort)}&status=${encodeURIComponent(status)}`)

export const updateProfile = (data) =>
    apiFetch("/api/users/me", { method: "PUT", body: JSON.stringify(data) })

export const getFollowStatus = (username) =>
    apiFetch(`/api/users/${encodeURIComponent(username)}/follow-status`)

export const followUser = (id) =>
    apiFetch("/api/social/follow", { method: "POST", body: JSON.stringify({ following_id: id }) })

export const unfollowUser = (id) =>
    apiFetch("/api/social/unfollow", { method: "POST", body: JSON.stringify({ following_id: id }) })
