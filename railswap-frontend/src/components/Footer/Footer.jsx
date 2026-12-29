
import { Link } from "react-router-dom";
import "./Footer.css";

function Footer() {
    return (
        <footer className="footer">

            <div className="footer-container">

                {/* Brand Section */}
                <div className="footer-brand">

                    <Link to="/" className="footer-logo">
                        <span className="footer-logo-icon"><i className="fa-solid fa-train" aria-hidden="true" /></span>
                        <span className="footer-logo-text">
                            Rail<span>Swap</span>
                        </span>
                    </Link>

                    <p className="footer-description">
                        Making railway journeys smarter and more convenient.
                        Connect with fellow passengers and discover mutual
                        seat exchange opportunities with ease.
                    </p>

                    <div className="footer-trust">
                        <span><i className="fa-solid fa-circle-check" aria-hidden="true" /> Passenger Friendly</span>
                        <span><i className="fa-solid fa-circle-check" aria-hidden="true" /> Mutual Agreement</span>
                        <span><i className="fa-solid fa-circle-check" aria-hidden="true" /> Easy Connections</span>
                    </div>

                </div>


                {/* Quick Links */}
                <div className="footer-column">
                    <h3>Explore</h3>

                    <Link to="/">Home</Link>
                    <Link to="/find-matches">Find Matches</Link>
                    <Link to="/add-journey">Add Journey</Link>
                    <Link to="/my-journeys">My Journeys</Link>
                </div>


                {/* Train Information */}
                <div className="footer-column">
                    <h3>Train Services</h3>

                    <Link to="/train-enquiry">Train Enquiry</Link>
                    <Link to="/train-enquiry">Spot Your Train</Link>
                    <Link to="/train-enquiry">Train Schedule</Link>
                    <Link to="/train-enquiry">Live Station</Link>
                </div>


                {/* Account */}
                <div className="footer-column">
                    <h3>Your Account</h3>

                    <Link to="/login">Login</Link>
                    <Link to="/register">Create Account</Link>
                    <Link to="/dashboard">Dashboard</Link>
                    <Link to="/exchange-requests">Exchange Requests</Link>
                </div>

            </div>


            {/* Footer Bottom */}
            <div className="footer-bottom">

                <p>
                    © {new Date().getFullYear()} RailSwap.
                    All rights reserved.
                </p>

                <p className="footer-bottom-tagline">
                    Made for smarter railway journeys <i className="fa-solid fa-heart" aria-hidden="true" />
                </p>

            </div>

        </footer>
    );
}

export default Footer;
