
import React from "react";
import "./TrainCard.css";

const TrainCard = ({
    trainName,
    trainNumber,
    source,
    destination,
    departure,
    arrival,
    duration,
    className = "SL",
    availableSeats,
    onView,
}) => {
    return (
        <div className="train-card">

            <div className="train-card-header">
                <div>
                    <h3>{trainName || "Train Name"}</h3>
                    <p>Train No. {trainNumber || "00000"}</p>
                </div>

                <span className="train-class">
                    {className}
                </span>
            </div>

            <div className="train-route">

                <div className="station">
                    <strong>{departure || "--:--"}</strong>
                    <span>{source || "Source"}</span>
                </div>

                <div className="route-line">
                    <span>{duration || "--"}</span>
                    <div className="line"></div>
                </div>

                <div className="station">
                    <strong>{arrival || "--:--"}</strong>
                    <span>{destination || "Destination"}</span>
                </div>

            </div>

            <div className="train-card-footer">

                <div className="seat-info">
                    <span>Available Seats</span>
                    <strong>{availableSeats ?? 0}</strong>
                </div>

                <button
                    className="view-train-btn"
                    onClick={onView}
                >
                    View Train →
                </button>

            </div>

        </div>
    );
};

export default TrainCard;
