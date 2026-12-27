import {
    getLiveTrainStatus,
    getTrainRoute,
    getLiveStation,
    getStationTrains,
    getTrainsBetweenStations,
    getCoachPosition,
} from "../services/railwayService.js";


// ========================================================
// LIVE TRAIN
// ========================================================

export const liveTrain = async (req, res) => {
    try {
        const {
            trainNumber,
            journeyDate,
        } = req.query;

        if (!trainNumber) {
            return res.status(400).json({
                success: false,
                message:
                    "Train number is required.",
            });
        }

        const result =
            await getLiveTrainStatus({
                trainNumber,
                journeyDate,
            });

        return res.status(200).json({
            success: true,
            data: result.data,
            meta: result.meta || null,
        });
    } catch (error) {
        console.error(
            "Live train error:",
            error.message
        );

        return res.status(502).json({
            success: false,
            message:
                error.message ||
                "Unable to fetch live train status.",
        });
    }
};


// ========================================================
// TRAIN ROUTE
// ========================================================

export const trainRoute = async (
    req,
    res
) => {
    try {
        const {
            trainNumber,
        } = req.params;

        if (!trainNumber) {
            return res.status(400).json({
                success: false,
                message:
                    "Train number is required.",
            });
        }

        const result =
            await getTrainRoute(
                trainNumber
            );

        return res.status(200).json({
            success: true,
            data: result.data,
            meta: result.meta || null,
        });
    } catch (error) {
        console.error(
            "Train route error:",
            error.message
        );

        return res.status(502).json({
            success: false,
            message:
                error.message ||
                "Unable to fetch train route.",
        });
    }
};


// ========================================================
// LIVE STATION
// ========================================================

export const liveStation = async (
    req,
    res
) => {
    try {
        const {
            stationCode,
            hours,
        } = req.query;

        if (!stationCode) {
            return res.status(400).json({
                success: false,
                message:
                    "Station code is required.",
            });
        }

        const result =
            await getLiveStation({
                stationCode,
                hours,
            });

        return res.status(200).json({
            success: true,
            data: result.data,
            meta: result.meta || null,
        });
    } catch (error) {
        console.error(
            "Live station error:",
            error.message
        );

        return res.status(502).json({
            success: false,
            message:
                error.message ||
                "Unable to fetch live station data.",
        });
    }
};


// ========================================================
// STATION TRAINS
// ========================================================

export const stationTrains = async (
    req,
    res
) => {
    try {
        const {
            stationCode,
            includeIntermediate,
        } = req.query;

        if (!stationCode) {
            return res.status(400).json({
                success: false,
                message:
                    "Station code is required.",
            });
        }

        const result =
            await getStationTrains({
                stationCode,
                includeIntermediate:
                    includeIntermediate ===
                    "true",
            });

        return res.status(200).json({
            success: true,
            data: result.data,
            meta: result.meta || null,
        });
    } catch (error) {
        console.error(
            "Station trains error:",
            error.message
        );

        return res.status(502).json({
            success: false,
            message:
                error.message ||
                "Unable to fetch station trains.",
        });
    }
};


// ========================================================
// TRAINS BETWEEN STATIONS
// ========================================================

export const trainsBetweenStations =
    async (req, res) => {
        try {
            const {
                from,
                to,
                date,
            } = req.query;

            if (!from || !to) {
                return res.status(400).json({
                    success: false,
                    message:
                        "From and to station codes are required.",
                });
            }

            const result =
                await getTrainsBetweenStations({
                    from,
                    to,
                    date,
                });

            return res.status(200).json({
                success: true,
                data: result.data,
                meta: result.meta || null,
            });
        } catch (error) {
            console.error(
                "Trains between stations error:",
                error.message
            );

            return res.status(502).json({
                success: false,
                message:
                    error.message ||
                    "Unable to fetch trains between stations.",
            });
        }
    };


// ========================================================
// COACH POSITION
// ========================================================

export const coachPosition = async (
    req,
    res
) => {
    try {
        const {
            trainNumber,
            stationCode,
        } = req.query;

        if (!trainNumber) {
            return res.status(400).json({
                success: false,
                message:
                    "Train number is required.",
            });
        }

        if (!stationCode) {
            return res.status(400).json({
                success: false,
                message:
                    "Station code is required.",
            });
        }

        const result =
            await getCoachPosition({
                trainNumber,
                stationCode,
            });

        return res.status(200).json({
            success: true,
            data: result.data,
            meta: result.meta || null,
        });
    } catch (error) {
        console.error(
            "Coach position error:",
            error.message
        );

        return res.status(502).json({
            success: false,
            message:
                error.message ||
                "Unable to fetch coach position.",
        });
    }
};