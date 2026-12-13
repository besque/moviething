import { Link } from "react-router-dom"

export default function Quiz() {
    return (
        <div
            className="min-h-screen pt-24 pb-16 px-4 sm:px-8 flex items-center justify-center"
            style={{ background: "var(--color-bg)", color: "var(--color-text)" }}
        >
            <div className="glass-card rounded-2xl p-8 sm:p-10 max-w-lg w-full text-center flex flex-col items-center gap-5">
                <div
                    className="w-12 h-12 rounded-2xl flex items-center justify-center"
                    style={{
                        background: "var(--color-accent-dim)",
                        border: "1px solid rgba(245, 166, 35, 0.35)",
                        color: "var(--color-accent)",
                    }}
                >
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75} className="w-6 h-6">
                        <circle cx="12" cy="12" r="10" />
                        <path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3" strokeLinecap="round" />
                        <circle cx="12" cy="17" r="0.6" fill="currentColor" />
                    </svg>
                </div>

                <span
                    className="text-xs font-semibold uppercase tracking-widest px-3 py-1 rounded-full"
                    style={{
                        background: "var(--color-accent-dim)",
                        color: "var(--color-accent)",
                    }}
                >
                    Coming Soon
                </span>

                <div className="space-y-2">
                    <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">Taste Quiz</h1>
                    <p className="text-sm text-white/55 leading-relaxed">
                        A quick calibration quiz to map your film taste and sharpen recommendations is on the way.
                    </p>
                </div>

                <div className="flex flex-wrap items-center justify-center gap-3 pt-2 w-full">
                    <Link
                        to="/swipe"
                        className="px-5 py-2.5 rounded-xl text-sm font-semibold transition-opacity hover:opacity-90"
                        style={{
                            background: "var(--color-accent)",
                            color: "#07070f",
                        }}
                    >
                        Go to Swipe
                    </Link>
                    <Link
                        to="/browse"
                        className="px-5 py-2.5 rounded-xl text-sm font-medium transition-colors hover:bg-white/10"
                        style={{
                            background: "rgba(255,255,255,0.05)",
                            border: "1px solid var(--color-border)",
                            color: "var(--color-text)",
                        }}
                    >
                        Browse Movies
                    </Link>
                </div>
            </div>
        </div>
    )
}
