import { useState } from "react"

export default function StarRating({ value, onChange, readonly = false }) {
    const [hovered, setHovered] = useState(null)
    const display = hovered ?? value ?? 0
    const stars = [1, 2, 3, 4, 5]

    function getStarFill(star) {
        if (display >= star) return "full"
        if (display >= star - 0.5) return "half"
        return "empty"
    }

    function handleMouseMove(e, star) {
        if (readonly) return
        const rect = e.currentTarget.getBoundingClientRect()
        const x = e.clientX - rect.left
        setHovered(x < rect.width / 2 ? star - 0.5 : star)
    }

    function handleClick(e, star) {
        if (readonly) return
        const rect = e.currentTarget.getBoundingClientRect()
        const x = e.clientX - rect.left
        onChange?.(x < rect.width / 2 ? star - 0.5 : star)
    }

    return (
        <div className="flex items-center gap-1">
            {stars.map(star => (
                <div
                    key={star}
                    className={`relative w-8 h-8 ${readonly ? "" : "cursor-pointer"}`}
                    onMouseMove={e => handleMouseMove(e, star)}
                    onMouseLeave={() => !readonly && setHovered(null)}
                    onClick={e => handleClick(e, star)}
                >
                    {/* empty star */}
                    <svg viewBox="0 0 24 24" className="absolute inset-0 w-full h-full" fill="none">
                        <path
                            d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"
                            stroke="rgba(255,255,255,0.2)"
                            strokeWidth="1.5"
                            fill="rgba(255,255,255,0.05)"
                        />
                    </svg>

                    {/* filled overlay */}
                    {getStarFill(star) !== "empty" && (
                        <svg viewBox="0 0 24 24" className="absolute inset-0 w-full h-full">
                            <defs>
                                <clipPath id={`half-${star}`}>
                                    <rect x="0" y="0" width={getStarFill(star) === "half" ? "12" : "24"} height="24" />
                                </clipPath>
                            </defs>
                            <path
                                d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"
                                fill="#f5a623"
                                clipPath={`url(#half-${star})`}
                            />
                        </svg>
                    )}
                </div>
            ))}
            
        </div>
    )
}