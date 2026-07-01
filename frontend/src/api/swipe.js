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
            runtime: runtime

        })
    })
}