import { apiFetch } from "./client";

export const getProfile       = (username)        => apiFetch(`/api/users/${username}`)
export const getActivity      = (username)        => apiFetch(`/api/users/${username}/activity`)
export const getWatchedMovies = (username, sort)  => apiFetch(`/api/users/${username}/movies?sort=${sort}`)
export const updateProfile    = (data)            => apiFetch(`/api/users/me`, { method: "PUT", body: JSON.stringify(data) })