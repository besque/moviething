import { apiFetch } from "./client"

export async function searchMovies(query, options = {}) {
    return apiFetch(`/api/movies/search?q=${encodeURIComponent(query)}`, options)
}

export async function discoverMovies(genreId = null, page = 1, options = {}) {
    const params = new URLSearchParams({ page: String(page) })
    if (genreId !== null && genreId !== undefined) {
        params.set("genre_id", String(genreId))
    }
    return apiFetch(`/api/movies/discover?${params}`, options)
}

export async function getMovieDetail(id, options = {}) {
    return apiFetch(`/api/movies/${id}`, options)
}
