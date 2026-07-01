import { useState, useEffect, useRef } from "react"
import { apiFetch } from "@/api/client"
import { useNavigate } from "react-router-dom"

const IMAGE_BASE = "https://image.tmdb.org/t/p/w92"

export default function Browse() {
    const [query, setQuery] = useState("")
    const [results, setResults] = useState([])
    const [showDropdown, setShowDropdown] = useState(false)
    const containerRef = useRef(null)
    const debounceRef = useRef(null)
    const navigate = useNavigate()

    function handleSearch(value) {
        setQuery(value)
        clearTimeout(debounceRef.current)
        if (!value.trim()) {
            setResults([])
            setShowDropdown(false)
            return
        }
        debounceRef.current = setTimeout(() => {
            apiFetch(`/api/movies/search?q=${encodeURIComponent(value)}`)
                .then(data => {
                    setResults(data)
                    setShowDropdown(true)
                })
                .catch(() => setResults([]))
        }, 300)
    }

    useEffect(() => {
        function handleClick(e) {
            if (containerRef.current && !containerRef.current.contains(e.target)) {
                setShowDropdown(false)
            }
        }
        document.addEventListener("mousedown", handleClick)
        return () => document.removeEventListener("mousedown", handleClick)
    }, [])

    return (
        <div className="min-h-screen bg-background pt-20 px-8">
            <div className="max-w-3xl mx-auto">
                <h1 className="text-3xl font-bold mb-8">Browse</h1>

                <div className="relative" ref={containerRef}>
                    <input
                        type="text"
                        value={query}
                        onChange={e => handleSearch(e.target.value)}
                        onFocus={() => results.length > 0 && setShowDropdown(true)}
                        placeholder="Search for a movie..."
                        className="w-full border border-border rounded-md px-4 py-3 text-sm bg-background focus:outline-none focus:ring-2 focus:ring-ring"
                    />

                    {showDropdown && results.length > 0 && (
                        <div className="absolute top-full left-0 right-0 z-50 border border-border rounded-md bg-background shadow-lg mt-1 overflow-hidden">
                            {results.map(movie => (
                                <div
                                    key={movie.id}
                                    className="flex items-center gap-3 px-4 py-3 hover:bg-muted cursor-pointer border-b border-border last:border-0"
                                    onClick={() => {
                                        setShowDropdown(false)
                                        navigate(`/movie/${movie.id}`)
                                    }}
                                >
                                    {movie.poster_path ? (
                                        <img
                                            src={IMAGE_BASE + movie.poster_path}
                                            alt={movie.title}
                                            className="w-10 h-14 object-cover rounded"
                                        />
                                    ) : (
                                        <div className="w-10 h-14 bg-muted rounded flex items-center justify-center text-xs text-muted-foreground">
                                            N/A
                                        </div>
                                    )}

                                    <div className="flex flex-col">
                                        <span className="text-sm font-medium">{movie.title}</span>
                                        <span className="text-xs text-muted-foreground">
                                            {movie.release_date?.slice(0, 4)}
                                            {movie.vote_average > 0 && ` · ★ ${movie.vote_average.toFixed(1)}`}
                                        </span>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            </div>
        </div>
    )
}