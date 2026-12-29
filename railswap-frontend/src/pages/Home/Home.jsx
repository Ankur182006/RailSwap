import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import "./Home.css";

const features = [
    {
        icon: "fa-solid fa-magnifying-glass",
        title: "Find Seat Matches",
        text: "Discover passengers on the same train and date with compatible seat preferences.",
        link: "/find-matches",
        action: "Explore matches",
    },
    {
        icon: "fa-solid fa-calendar-plus",
        title: "Add Your Journey",
        text: "Add your verified journey details and let suitable exchange partners find you.",
        link: "/add-journey",
        action: "Add journey",
    },
    {
        icon: "fa-solid fa-arrows-left-right",
        title: "Exchange Requests",
        text: "Review incoming and sent requests. An exchange moves forward only with mutual agreement.",
        link: "/exchange-requests",
        action: "View requests",
    },
    {
        icon: "fa-solid fa-train",
        title: "Train Enquiry",
        text: "Open train information and enquiry services before planning your journey.",
        link: "/train-enquiry",
        action: "Check trains",
    },
];

const steps = [
    ["01", "Verify your PNR", "Add your ticket details to identify your journey and seat."],
    ["02", "Find a match", "Explore passengers with compatible trains, routes and dates."],
    ["03", "Send a request", "Choose a suitable match and send an exchange request."],
    ["04", "Agree together", "Review the request and proceed only when both passengers agree."],
];

function Home() {
    const navigate = useNavigate();
    const [from, setFrom] = useState("");
    const [to, setTo] = useState("");
    const [journeyDate, setJourneyDate] = useState("");
    const [error, setError] = useState("");

    // All interactive RailSwap features require an authenticated session.
    const requireLogin = (path) => {
        if (!localStorage.getItem("token")) {
            navigate("/login", { state: { from: path, message: "Please log in to use RailSwap features." } });
            return false;
        }
        return true;
    };

    const openFeature = (path) => {
        if (requireLogin(path)) navigate(path);
    };

    const today = new Date();
    const minDate = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;

    const handleSearch = (event) => {
        event.preventDefault();
        if (!requireLogin("/seat-swap")) return;
        if (!from.trim() || !to.trim()) {
            setError("Please enter both your boarding and destination stations.");
            return;
        }
        if (from.trim().toLowerCase() === to.trim().toLowerCase()) {
            setError("Boarding and destination stations cannot be the same.");
            return;
        }
        if (journeyDate && journeyDate < minDate) {
            setError("Please choose today or a future journey date.");
            return;
        }

        setError("");
        const params = new URLSearchParams({
            from: from.trim(),
            to: to.trim(),
        });
        if (journeyDate) params.set("journeyDate", journeyDate);
        navigate(`/find-matches?${params.toString()}`);
    };

    return (
        <main className="rs-home">
            <section className="rs-hero">
                <video className="rs-hero-video" autoPlay muted loop playsInline preload="metadata" aria-hidden="true">
                    <source src="/image/homevido.mp4" type="video/mp4" />
                </video>
                <div className="rs-hero-video-overlay" aria-hidden="true" />
                <div className="rs-hero-grid" aria-hidden="true" />
                <div className="rs-home-container rs-hero-content">
                    <div className="rs-hero-copy">
                        <div className="rs-hero-kicker"><span /> SMARTER RAIL JOURNEYS START HERE</div>
                        <h1>Every journey has a seat.<br /><em>Find the right travel match.</em></h1>
                        <p>
                            RailSwap connects railway passengers who may want to exchange seats
                            on compatible journeys — making travel more comfortable through
                            mutual choice.
                        </p>
                        <div className="rs-hero-actions">
                            <button type="button" className="rs-btn-primary" onClick={() => openFeature("/seat-swap")}>Find a seat match <span>→</span></button>
                            <button type="button" className="rs-btn-outline" onClick={() => openFeature("/add-journey")}>Add your journey <span>＋</span></button>
                        </div>
                        <div className="rs-hero-note"><i className="fa-solid fa-circle-check" aria-hidden="true" /> Passenger-first matching <i /> <i className="fa-solid fa-circle-check" aria-hidden="true" /> Mutual agreement</div>
                    </div>
                    <div className="rs-hero-art" aria-hidden="true">
                        <div className="rs-art-orbit orbit-one" />
                        <div className="rs-art-orbit orbit-two" />
                        <div className="rs-ticket">
                            <div className="rs-ticket-top"><b>RAILSWAP</b><span>JOURNEY PASS</span></div>
                            <div className="rs-ticket-route"><div><small>FROM</small><strong>DEL</strong><span>New Delhi</span></div><div className="rs-ticket-track">↔</div><div><small>TO</small><strong>BOM</strong><span>Mumbai</span></div></div>
                            <div className="rs-ticket-bottom"><span>TRAVEL TOGETHER</span><b>RS · 01</b></div>
                        </div>
                        <div className="rs-art-spark spark-one"><i className="fa-solid fa-sparkles" aria-hidden="true" /></div>
                        <div className="rs-art-spark spark-two"><i className="fa-solid fa-sparkles" aria-hidden="true" /></div>
                    </div>
                </div>
                <div className="rs-hero-bottom-line" aria-hidden="true" />
            </section>

            <section className="rs-search-area rs-home-container" aria-labelledby="rs-search-title">
                <form className="rs-search-card" onSubmit={handleSearch} noValidate>
                    <div className="rs-search-heading">
                        <div className="rs-search-symbol" aria-hidden="true">⌕</div>
                        <div><span>START YOUR SEARCH</span><h2 id="rs-search-title">Find a journey match</h2><p>Choose your route and travel date to discover compatible journeys.</p></div>
                    </div>
                    <div className="rs-search-fields">
                        <div className="rs-field">
                            <label htmlFor="rs-from">Boarding station</label>
                            <input id="rs-from" type="text" value={from} onChange={(e) => { setFrom(e.target.value); setError(""); }} placeholder="e.g. New Delhi" autoComplete="off" />
                        </div>
                        <div className="rs-route-swap" aria-hidden="true">⇄</div>
                        <div className="rs-field">
                            <label htmlFor="rs-to">Destination station</label>
                            <input id="rs-to" type="text" value={to} onChange={(e) => { setTo(e.target.value); setError(""); }} placeholder="e.g. Mumbai Central" autoComplete="off" />
                        </div>
                        <div className="rs-field">
                            <label htmlFor="rs-date">Journey date <small>(optional)</small></label>
                            <input id="rs-date" type="date" min={minDate} value={journeyDate} onChange={(e) => { setJourneyDate(e.target.value); setError(""); }} />
                        </div>
                        <button type="submit" className="rs-search-button">Find matches <span>→</span></button>
                    </div>
                    {error && <p className="rs-form-error" role="alert">{error}</p>}
                    <div className="rs-search-caption"><span>ⓘ</span> Search results depend on journeys added by RailSwap members.</div>
                </form>
            </section>

            <section className="rs-features-section">
                <div className="rs-home-container">
                    <div className="rs-section-heading">
                        <span>THE RAILSWAP EXPERIENCE</span>
                        <h2>Make your train journey work better</h2>
                        <p>Simple tools to discover, coordinate and manage seat exchange opportunities.</p>
                    </div>
                    <div className="rs-feature-grid">
                        {features.map((feature) => (
                            <article className="rs-feature-card" key={feature.title}>
                                <div className="rs-feature-top"><span className="rs-feature-icon"><i className={feature.icon} aria-hidden="true" /></span><span className="rs-feature-arrow">↗</span></div>
                                <h3>{feature.title}</h3>
                                <p>{feature.text}</p>
                                <button type="button" className="rs-feature-link" onClick={() => openFeature(feature.link)}>{feature.action} <b>→</b></button>
                            </article>
                        ))}
                    </div>
                </div>
            </section>

            <section className="rs-how-section">
                <div className="rs-home-container">
                    <div className="rs-section-heading">
                        <span>HOW IT WORKS</span>
                        <h2>Four steps. One smoother journey.</h2>
                        <p>Keep your choices clear at every stage of the exchange process.</p>
                    </div>
                    <div className="rs-steps">
                        {steps.map(([number, title, description]) => (
                            <article className="rs-step" key={number}>
                                <div className="rs-step-number">{number}</div>
                                <div className="rs-step-line" aria-hidden="true" />
                                <h3>{title}</h3>
                                <p>{description}</p>
                            </article>
                        ))}
                    </div>
                </div>
            </section>

            <section className="rs-train-enquiry-band">
                <div className="rs-home-container rs-enquiry-inner">
                    <div className="rs-enquiry-icon" aria-hidden="true"><i className="fa-solid fa-train" aria-hidden="true" /></div>
                    <div><span>BEFORE YOU BOARD</span><h2>Need train information?</h2><p>Visit Train Enquiry for the railway information available in your app.</p></div>
                    <button type="button" className="rs-enquiry-link" onClick={() => openFeature("/train-enquiry")}>Go to Train Enquiry <b>→</b></button>
                </div>
            </section>

            <section className="rs-cta-section">
                <div className="rs-home-container rs-cta-inner">
                    <div><span>READY TO GET STARTED?</span><h2>Your next journey could be more comfortable.</h2><p>Create your RailSwap account and explore compatible seat exchange opportunities.</p></div>
                    <button type="button" className="rs-btn-light" onClick={() => navigate("/register")}>Create your account <span>→</span></button>
                </div>
            </section>

            <footer className="rs-home-footer">
                <div className="rs-home-container rs-footer-inner">
                    <Link to="/" className="rs-footer-brand"><b>Rail<span>Swap</span></b><small>Travel smarter, together.</small></Link>
                    <p>RailSwap helps passengers discover potential seat exchange matches. Any exchange is subject to railway rules and mutual agreement between passengers.</p>
                    <div className="rs-footer-links"><button type="button" onClick={() => openFeature("/train-enquiry")}>Train Enquiry</button><button type="button" onClick={() => openFeature("/seat-swap")}>Find Matches</button><button type="button" onClick={() => openFeature("/help")}>Help</button></div>
                </div>
            </footer>
        </main>
    );
}

export default Home;
