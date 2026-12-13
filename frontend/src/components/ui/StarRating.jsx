import { useState, useId, useRef } from "react"

const STARS = [1, 2, 3, 4, 5]
const STAR_PATH = "M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"

function normalizeRating(val) {
    if (!val || val <= 0) return 0
    const clamped = Math.min(5, Math.max(0.5, val))
    return Math.round(clamped * 2) / 2
}

export default function StarRating({ value, onChange, readonly = false }) {
    const [hovered, setHovered] = useState(null)
    const uid = useId().replace(/:/g, "")
    const buttonRefs = useRef({})

    const normalizedValue = normalizeRating(value)
    const display = hovered !== null ? hovered : normalizedValue
    const activeTabStep = normalizedValue > 0 ? normalizedValue : 0.5

    function getStarFill(star) {
        if (display >= star) return "full"
        if (display >= star - 0.5) return "half"
        return "empty"
    }

    function commitValue(next) {
        if (readonly) return
        onChange?.(next)
    }

    function handleStepClick(step) {
        if (readonly) return
        commitValue(step === normalizedValue ? 0 : step)
    }

    function handleKeyDown(e, currentStep) {
        if (readonly) return

        if (e.key === "ArrowRight" || e.key === "ArrowUp") {
            e.preventDefault()
            const next = normalizedValue === 0 ? 0.5 : Math.min(5, currentStep + 0.5)
            commitValue(next)
            buttonRefs.current[next]?.focus()
        } else if (e.key === "ArrowLeft" || e.key === "ArrowDown") {
            e.preventDefault()
            const next = Math.max(0, currentStep - 0.5)
            commitValue(next)
            const focusTarget = next > 0 ? next : 0.5
            buttonRefs.current[focusTarget]?.focus()
        } else if (e.key === "Home") {
            e.preventDefault()
            commitValue(0.5)
            buttonRefs.current[0.5]?.focus()
        } else if (e.key === "End") {
            e.preventDefault()
            commitValue(5)
            buttonRefs.current[5]?.focus()
        } else if (e.key === "Backspace" || e.key === "Delete" || e.key === "Escape") {
            e.preventDefault()
            commitValue(0)
        }
    }

    return (
        <div
            role={readonly ? "img" : "radiogroup"}
            aria-label={readonly ? `Rated ${normalizedValue} out of 5 stars` : "Star rating"}
            className="inline-flex items-center gap-1"
            onMouseLeave={() => !readonly && setHovered(null)}
        >
            {STARS.map(star => {
                const fill = getStarFill(star)
                const clipId = `${uid}-half-${star}`
                const leftStep = star - 0.5
                const rightStep = star

                return (
                    <div
                        key={star}
                        className="relative w-7 h-7 sm:w-8 sm:h-8 shrink-0"
                    >
                        {/* empty star */}
                        <svg viewBox="0 0 24 24" className="absolute inset-0 w-full h-full pointer-events-none" fill="none" aria-hidden="true">
                            <path
                                d={STAR_PATH}
                                stroke="rgba(255,255,255,0.2)"
                                strokeWidth="1.5"
                                fill="rgba(255,255,255,0.05)"
                            />
                        </svg>

                        {/* filled overlay */}
                        {fill !== "empty" && (
                            <svg viewBox="0 0 24 24" className="absolute inset-0 w-full h-full pointer-events-none" aria-hidden="true">
                                <defs>
                                    <clipPath id={clipId}>
                                        <rect x="0" y="0" width={fill === "half" ? "12" : "24"} height="24" />
                                    </clipPath>
                                </defs>
                                <path
                                    d={STAR_PATH}
                                    fill="#f5a623"
                                    clipPath={`url(#${clipId})`}
                                />
                            </svg>
                        )}

                        {!readonly && (
                            <div className="absolute inset-0 flex">
                                <button
                                    ref={el => { buttonRefs.current[leftStep] = el }}
                                    type="button"
                                    role="radio"
                                    aria-checked={normalizedValue === leftStep}
                                    aria-label={`${leftStep} stars`}
                                    tabIndex={activeTabStep === leftStep ? 0 : -1}
                                    onMouseEnter={() => setHovered(leftStep)}
                                    onFocus={() => setHovered(leftStep)}
                                    onBlur={() => setHovered(null)}
                                    onClick={() => handleStepClick(leftStep)}
                                    onKeyDown={e => handleKeyDown(e, leftStep)}
                                    className="w-1/2 h-full cursor-pointer bg-transparent border-0 p-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 rounded-l"
                                />
                                <button
                                    ref={el => { buttonRefs.current[rightStep] = el }}
                                    type="button"
                                    role="radio"
                                    aria-checked={normalizedValue === rightStep}
                                    aria-label={`${rightStep} star${rightStep === 1 ? "" : "s"}`}
                                    tabIndex={activeTabStep === rightStep ? 0 : -1}
                                    onMouseEnter={() => setHovered(rightStep)}
                                    onFocus={() => setHovered(rightStep)}
                                    onBlur={() => setHovered(null)}
                                    onClick={() => handleStepClick(rightStep)}
                                    onKeyDown={e => handleKeyDown(e, rightStep)}
                                    className="w-1/2 h-full cursor-pointer bg-transparent border-0 p-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 rounded-r"
                                />
                            </div>
                        )}
                    </div>
                )
            })}

            {!readonly && normalizedValue > 0 && (
                <button
                    type="button"
                    onClick={() => commitValue(0)}
                    aria-label="Clear rating"
                    title="Clear rating"
                    className="ml-0.5 w-6 h-6 rounded-full flex items-center justify-center text-xs text-white/40 hover:text-white/80 hover:bg-white/10 transition-colors cursor-pointer"
                >
                    ×
                </button>
            )}
        </div>
    )
}
