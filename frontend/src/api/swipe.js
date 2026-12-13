import { apiFetch } from "./client"

export async function recordSwipe(movieId, status, swipeMode, rating = null, title = null, posterPath = null, runtime = null) {
    return apiFetch("/api/swipe", {
        method: "POST",
        body: JSON.stringify({
            movie_id: movieId,
            status: status,
            swipe_mode: swipeMode,
            rating: rating,
            title: title,
            poster_path: posterPath,
            runtime: runtime,
        }),
    })
}

export async function deleteSwipe(movieId) {
    return apiFetch(`/api/swipe/${movieId}`, {
        method: "DELETE",
    })
}

export async function getSwipeQueue(genreId = null, startPage = 1, options = {}) {
    const params = new URLSearchParams({ start_page: String(startPage) })
    if (genreId !== null && genreId !== undefined) {
        params.set("genre_id", String(genreId))
    }
    return apiFetch(`/api/swipe/queue?${params}`, options)
}

export async function getUserMovie(movieId, options = {}) {
    return apiFetch(`/api/swipe/${movieId}`, options)
}

export async function getRecommendations(options = {}) {
    return apiFetch("/api/recommendation", options)
}
