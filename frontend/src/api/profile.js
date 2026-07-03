import { apiFetch } from "./client";

export const getProfile       = (username)        => apiFetch(`/api/users/${username}`)
export const getActivity      = (username)        => apiFetch(`/api/users/${username}/activity`)
export const getWatchedMovies = (username, sort)  => apiFetch(`/api/users/${username}/movies?sort=${sort}`)
export const updateProfile    = (data)            => apiFetch(`/api/users/me`, { method: "PUT", body: JSON.stringify(data) })
export const getFollowStatus = (username) => apiFetch(`/api/users/${username}/follow-status`)
export const followUser      = (id) => apiFetch("/api/social/follow",   { method: "POST", body: JSON.stringify({ following_id: id }) })
export const unfollowUser    = (id) => apiFetch("/api/social/unfollow", { method: "POST", body: JSON.stringify({ following_id: id }) })
export const getWatchedMovies = (username, sort, status = "watched") => apiFetch(`/api/users/${username}/movies?sort=${sort}&status=${status}`)