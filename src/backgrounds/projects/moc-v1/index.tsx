import "./scene.scss";

import type { ReactElement } from "react";

import capsuleSprite from "../../../assets/projects/moc-v1/branding/moc-reentry-capsule-v1.webp";
import type { BackgroundDefinition } from "../../types";
import { useSkyVisit } from "./useSkyVisit";

function MocLandscape(): ReactElement {
    const { visit, finish } = useSkyVisit();
    return (
        <div className="moc-landscape-atmosphere" aria-hidden="true">
            {["left", "right"].map((side) => (
                <div
                    className={`moc-sky-side moc-sky-side--${side}`}
                    key={side}
                >
                    {Array.from({ length: 6 }, (_, index) => (
                        <span className="moc-landscape-particle" key={index} />
                    ))}
                    <span className="moc-landscape-meteor" />
                    <span className="moc-day-cloud" />
                    <span className="moc-day-cloud moc-day-cloud--lower" />
                </div>
            ))}
            {visit?.kind === "reentry" && (
                <div
                    className="moc-reentry"
                    key={visit.id}
                    data-side={visit.side}
                    onAnimationEnd={(event) => {
                        if (
                            event.target === event.currentTarget &&
                            event.animationName === "moc-reentry-descent"
                        )
                            finish();
                    }}
                >
                    <svg
                        className="moc-reentry-system"
                        viewBox="0 0 100 140"
                        focusable="false"
                    >
                        <defs>
                            <linearGradient
                                id="moc-reentry-heat-gradient"
                                x1="0"
                                y1="0"
                                x2="0"
                                y2="1"
                            >
                                <stop
                                    offset="0"
                                    stopColor="#ed9142"
                                    stopOpacity="0"
                                />
                                <stop
                                    offset="0.6"
                                    stopColor="#ed7728"
                                    stopOpacity="0.55"
                                />
                                <stop offset="1" stopColor="#f8ce8c" />
                            </linearGradient>
                            <filter
                                id="moc-reentry-plasma-softness"
                                x="-40%"
                                y="-25%"
                                width="180%"
                                height="160%"
                            >
                                <feGaussianBlur stdDeviation="1.5" />
                            </filter>
                        </defs>
                        <g className="moc-reentry-attitude">
                            <g className="moc-reentry-pendulum">
                                <g className="moc-reentry-parachute">
                                    <path
                                        d="M10 35Q50-11 90 35Q76 26 64 35Q50 27 36 35Q22 27 10 35Z"
                                        fill="#eee7d6"
                                    />
                                    <path
                                        d="M50 12Q29 20 36 35Q50 27 64 35Q70 20 50 12Z"
                                        fill="var(--moc-accent-orange)"
                                    />
                                    <path
                                        d="M10 35Q50-11 90 35M50 12Q29 20 36 35M50 12Q70 20 64 35M10 35L47 100M36 35L49 100M64 35L51 100M90 35L53 100"
                                        fill="none"
                                        stroke="#537a78"
                                        strokeWidth="1"
                                    />
                                </g>
                                <g className="moc-reentry-body">
                                    <g className="moc-reentry-trail">
                                        <g className="moc-reentry-plasma">
                                            <path
                                                d="M33 122C29 111 35 101 32 86C40 94 40 105 45 111C46 97 40 86 43 72C52 85 50 97 55 107C60 96 55 88 58 82C65 97 64 110 67 122Q50 134 33 122Z"
                                                fill="url(#moc-reentry-heat-gradient)"
                                                filter="url(#moc-reentry-plasma-softness)"
                                                opacity="0.7"
                                            />
                                            <path
                                                d="M38 123C34 113 41 106 38 96C46 103 44 112 49 116C53 107 49 101 52 94C59 107 58 115 62 123Q50 130 38 123Z"
                                                fill="#edab65"
                                                opacity="0.32"
                                                filter="url(#moc-reentry-plasma-softness)"
                                            />
                                            <path
                                                d="M35 121Q50 131 65 121"
                                                fill="none"
                                                stroke="#ffe0a2"
                                                strokeWidth="3"
                                                opacity="0.65"
                                                filter="url(#moc-reentry-plasma-softness)"
                                            />
                                        </g>
                                    </g>
                                    <image
                                        className="moc-reentry-capsule"
                                        href={capsuleSprite}
                                        x="38"
                                        y="100"
                                        width="24"
                                        height="24"
                                    />
                                </g>
                            </g>
                        </g>
                    </svg>
                </div>
            )}
            {visit?.kind === "ufo" && (
                <div
                    className="moc-ufo-encounter"
                    key={visit.id}
                    data-side={visit.side}
                    onAnimationEnd={(event) => {
                        if (
                            event.target === event.currentTarget &&
                            event.animationName === "moc-ufo-visit"
                        )
                            finish();
                    }}
                >
                    <div className="moc-ufo-hover">
                        <span className="moc-ufo-beam">
                            <svg
                                className="moc-ufo-rays"
                                viewBox="0 0 100 100"
                                preserveAspectRatio="none"
                                focusable="false"
                            >
                                <path d="M50 0L12 100H15ZM50 0L39 100H43ZM50 0L65 100H69ZM50 0L88 100H91Z" />
                            </svg>
                        </span>
                        <span className="moc-ufo-passenger">
                            <span className="moc-ufo-person-size">
                                <svg
                                    className="moc-ufo-person"
                                    viewBox="0 0 24 36"
                                    focusable="false"
                                >
                                    <g fill="currentColor">
                                        <ellipse
                                            cx="12.8"
                                            cy="5.2"
                                            rx="2.3"
                                            ry="2.8"
                                            transform="rotate(12 12.8 5.2)"
                                        />
                                        <path d="M10.8 8.2C8.7 9.3 9.1 13.9 9.4 16.8L9.8 21.2Q12.5 23 15 20.5L14.1 15.3C14.4 12 15.1 9.8 13.3 8.4Z" />
                                        <g className="moc-ufo-limb moc-ufo-limb--left-arm">
                                            <path d="M10.3 9.4C8.6 9.1 7.6 11.7 6.9 14.2L3.8 16.7Q2.7 17.6 3.5 18.4Q4.2 19.1 5.3 18.3L9.1 15.5Q10.4 12.8 11.6 11Z" />
                                        </g>
                                        <g className="moc-ufo-limb moc-ufo-limb--right-arm">
                                            <path d="M13.2 9.3C15.5 9.2 16.3 12.4 17.2 14.1L20.2 13.1Q21.4 12.8 21.7 13.8Q21.9 14.8 20.7 15.4L17.4 16.7Q16.1 17.1 15.1 15.7L12.4 11.4Z" />
                                        </g>
                                        <g className="moc-ufo-limb moc-ufo-limb--left-leg">
                                            <path d="M10 20C8.3 22.4 6.9 24.3 7.7 26.3L9.6 31.4Q10.2 32.6 11.3 32Q12 31.6 11.5 30.4L10.4 26Q11.4 24.8 12.5 23L13 21Z" />
                                        </g>
                                        <g className="moc-ufo-limb moc-ufo-limb--right-leg">
                                            <path d="M12.5 20.5C15.4 21 16.7 23.4 17.3 25.1L20.4 27.3Q21.5 28.2 20.7 29.2Q20 29.9 18.9 29.2L15.2 26.6Q14.1 24.2 12.7 23.9L11.8 22.5Z" />
                                        </g>
                                    </g>
                                </svg>
                            </span>
                        </span>
                        <span className="moc-ufo-craft" />
                    </div>
                </div>
            )}
        </div>
    );
}

const background: BackgroundDefinition = {
    themes: { light: MocLandscape, dark: MocLandscape },
};

export default background;
