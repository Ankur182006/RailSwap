import Journey from "../models/Journey.js";
import SeatSwapRequest from "../models/SeatSwapRequest.js";
import SwapProposal from "../models/SwapProposal.js";

// ======================================================
// HELPERS
// ======================================================

const normalizeCode = (value) => {
    return String(value || "")
        .trim()
        .toUpperCase();
};

const normalizeDate = (date) => {
    const parsedDate = new Date(date);

    if (Number.isNaN(parsedDate.getTime())) {
        return null;
    }

    return parsedDate.toISOString().split("T")[0];
};

const getDateRange = (date) => {
    const cleanDate = normalizeDate(date);

    if (!cleanDate) {
        return null;
    }

    return {
        startDate: new Date(`${cleanDate}T00:00:00.000Z`),
        endDate: new Date(`${cleanDate}T23:59:59.999Z`),
    };
};

const getStationSequenceMap = (routeStations = []) => {
    const map = new Map();

    if (!Array.isArray(routeStations)) {
        return map;
    }

    routeStations.forEach((station) => {
        if (
            station?.code &&
            station?.sequence !== undefined &&
            station?.sequence !== null
        ) {
            const sequence = Number(station.sequence);

            if (Number.isFinite(sequence)) {
                map.set(
                    normalizeCode(station.code),
                    sequence
                );
            }
        }
    });

    return map;
};

const getJourneySegment = (journey) => {
    if (
        !journey?.fromStationCode ||
        !journey?.toStationCode ||
        !Array.isArray(journey?.routeStations) ||
        journey.routeStations.length === 0
    ) {
        return null;
    }

    const stationMap = getStationSequenceMap(
        journey.routeStations
    );

    const fromCode = normalizeCode(
        journey.fromStationCode
    );

    const toCode = normalizeCode(
        journey.toStationCode
    );

    const fromSequence = stationMap.get(fromCode);
    const toSequence = stationMap.get(toCode);

    if (
        fromSequence === undefined ||
        toSequence === undefined
    ) {
        return null;
    }

    // Invalid route direction
    if (fromSequence >= toSequence) {
        return null;
    }

    return {
        fromSequence,
        toSequence,
    };
};

const hasRouteOverlap = (
    journeyA,
    journeyB
) => {
    const segmentA = getJourneySegment(journeyA);
    const segmentB = getJourneySegment(journeyB);

    // Route information is required for
    // route-aware matching.
    if (!segmentA || !segmentB) {
        return false;
    }

    const overlapStart = Math.max(
        segmentA.fromSequence,
        segmentB.fromSequence
    );

    const overlapEnd = Math.min(
        segmentA.toSequence,
        segmentB.toSequence
    );

    return overlapStart < overlapEnd;
};

const berthMatchesPreference = (
    berthType,
    preference
) => {
    const cleanPreference = normalizeCode(
        preference
    );

    if (
        !cleanPreference ||
        cleanPreference === "ANY"
    ) {
        return true;
    }

    const cleanBerth = normalizeCode(
        berthType
    );

    if (!cleanBerth) {
        return false;
    }

    return cleanBerth === cleanPreference;
};

const areSeatPreferencesCompatible = (
    journeyA,
    journeyB
) => {
    /*
     * A receives B's current berth.
     * Therefore B.berthType must satisfy A.seatPreference.
     */
    const aAcceptsBSeat =
        berthMatchesPreference(
            journeyB.berthType,
            journeyA.seatPreference
        );

    /*
     * B receives A's current berth.
     * Therefore A.berthType must satisfy B.seatPreference.
     */
    const bAcceptsASeat =
        berthMatchesPreference(
            journeyA.berthType,
            journeyB.seatPreference
        );

    return (
        aAcceptsBSeat &&
        bAcceptsASeat
    );
};

const normalizeRouteStations = (
    routeStations
) => {
    if (!Array.isArray(routeStations)) {
        return [];
    }

    return routeStations
        .filter(
            (station) =>
                station &&
                station.code &&
                station.name
        )
        .map((station, index) => ({
            code: normalizeCode(
                station.code
            ),

            name: String(
                station.name
            ).trim(),

            sequence:
                Number.isFinite(
                    Number(station.sequence)
                )
                    ? Number(
                        station.sequence
                    )
                    : index + 1,
        }))
        .sort(
            (a, b) =>
                a.sequence -
                b.sequence
        );
};

const isStrictBoolean = (value) => {
    return (
        typeof value === "boolean"
    );
};

// ======================================================
// ADD JOURNEY
// ======================================================

export const addJourney = async (req, res) => {
    try {
        const {
            pnr, pnrVerified = false, passengerName,
            trainNumber, trainName, journeyDate,
            fromStation, fromStationCode, toStation, toStationCode,
            routeStations, seatClass, coach, seatNumber,
            berthType, seatPreference = "ANY", message = "",
        } = req.body;

        const cleanTrainNumber = String(trainNumber || "").trim();
        const cleanPNR = String(pnr || "").trim();
        const parsedJourneyDate = new Date(journeyDate);
        const allowedClasses = ["1A", "2A", "3A", "SL", "CC", "EC", "2S", "3E"];
        const allowedPreferences = ["LOWER", "MIDDLE", "UPPER", "SIDE_LOWER", "SIDE_UPPER", "ANY"];

        if (!String(passengerName || "").trim() || !cleanTrainNumber || !String(trainName || "").trim() ||
            !journeyDate || !String(fromStation || "").trim() || !String(toStation || "").trim() ||
            !allowedClasses.includes(seatClass) || !String(coach || "").trim() || !String(seatNumber || "").trim()) {
            return res.status(400).json({ success: false, message: "Please complete all required journey and seat details." });
        }
        if (Number.isNaN(parsedJourneyDate.getTime()) || parsedJourneyDate < new Date(new Date().setHours(0,0,0,0))) {
            return res.status(400).json({ success: false, message: "Journey date must be today or a future date." });
        }
        if (!allowedPreferences.includes(seatPreference)) {
            return res.status(400).json({ success: false, message: "Select a valid preferred berth." });
        }
        if (typeof message !== "string" || message.trim().length > 500) {
            return res.status(400).json({ success: false, message: "Message cannot exceed 500 characters." });
        }
        if (!/^\d{10}$/.test(cleanPNR)) return res.status(400).json({ success:false, message:"Enter a valid 10-digit PNR for admin verification." });
        // Submitted PNR is pending until an authorized admin reviews it.
        const isPnrVerified = false;
        const duplicateQuery = { user: req.user._id, status: { $in: ["active", "exchange_requested"] }, trainNumber: cleanTrainNumber, journeyDate: parsedJourneyDate };
        if (isPnrVerified) duplicateQuery.pnr = cleanPNR;
        else duplicateQuery.seatNumber = String(seatNumber).trim();
        const existingJourney = await Journey.findOne(duplicateQuery);
        if (existingJourney) return res.status(409).json({ success: false, message: "A matching active journey already exists." });

        const journey = await Journey.create({
            user: req.user._id,
            pnr: cleanPNR,
            pnrVerified: false,
            verificationMethod: "pnr",
            pnrVerifiedAt: null,
            pnrReviewStatus: "pending",
            passengerName: String(passengerName).trim(),
            trainNumber: cleanTrainNumber,
            trainName: String(trainName).trim(),
            journeyDate: parsedJourneyDate,
            fromStation: String(fromStation).trim(),
            fromStationCode: fromStationCode ? normalizeCode(fromStationCode) : null,
            toStation: String(toStation).trim(),
            toStationCode: toStationCode ? normalizeCode(toStationCode) : null,
            routeStations: normalizeRouteStations(routeStations),
            seatClass,
            coach: String(coach).trim().toUpperCase(),
            seatNumber: String(seatNumber).trim(),
            berthType: berthType || "UNKNOWN",
            bookingStatus: isPnrVerified ? "confirmed" : "unverified",
            seatPreference,
            message: message.trim(),
            exchangeAllowed: true,
            status: "active",
        });

        return res.status(201).json({
            success: true,
            message: "Journey submitted. PNR is pending admin verification and cannot be used for SeatSwap until approved.",
            journey,
        });
    } catch (error) {
        console.error("Add journey error:", error);
        return res.status(500).json({ success: false, message: "Unable to save journey." });
    }
};

// ======================================================
// GET MY JOURNEYS
// ======================================================

export const getMyJourneys = async (
    req,
    res
) => {
    try {
        const journeys =
            await Journey.find({
                user: req.user._id,
            }).sort({
                journeyDate: 1,
                createdAt: -1,
            });

        return res.status(200).json({
            success: true,
            count: journeys.length,
            journeys,
        });
    } catch (error) {
        console.error(
            "Get my journeys error:",
            error
        );

        return res.status(500).json({
            success: false,
            message:
                "Unable to fetch your journeys.",
        });
    }
};

// ======================================================
// GET JOURNEY BY ID
// ======================================================

export const getJourneyById = async (
    req,
    res
) => {
    try {
        const { id } = req.params;

        const journey =
            await Journey.findOne({
                _id: id,
                user: req.user._id,
            });

        if (!journey) {
            return res.status(404).json({
                success: false,
                message:
                    "Journey not found.",
            });
        }

        return res.status(200).json({
            success: true,
            journey,
        });
    } catch (error) {
        console.error(
            "Get journey by ID error:",
            error
        );

        return res.status(500).json({
            success: false,
            message:
                "Unable to fetch journey.",
        });
    }
};

// ======================================================
// UPDATE JOURNEY
// ======================================================

export const updateJourney = async (
    req,
    res
) => {
    try {
        const { id } = req.params;

        const journey =
            await Journey.findOne({
                _id: id,
                user: req.user._id,
            });

        if (!journey) {
            return res.status(404).json({
                success: false,
                message:
                    "Journey not found.",
            });
        }

        if (journey.seatSwapMatched === true) {
            return res.status(409).json({ success:false, message:"This journey is already matched in SeatSwap and cannot be edited." });
        }
        const activeSeatSwap = await SeatSwapRequest.exists({ journey:journey._id, status:"active" });
        if (activeSeatSwap) {
            return res.status(409).json({ success:false, message:"Cancel your active SeatSwap request before editing this journey." });
        }

        const pendingSeatSwapProposal = await SwapProposal.exists({ proposerJourney:journey._id, status:"pending" });
        if (pendingSeatSwapProposal) {
            return res.status(409).json({ success:false, message:"This journey is part of a pending SeatSwap proposal. Withdraw or resolve that proposal before changing the journey." });
        }
        if (
            journey.status ===
            "exchanged"
        ) {
            return res.status(400).json({
                success: false,
                message:
                    "An exchanged journey cannot be edited.",
            });
        }

        const {
            journeyDate,
            fromStation,
            fromStationCode,
            toStation,
            toStationCode,
            routeStations,
            coach,
            seatNumber,
            berthType,
            seatPreference,
            message,
            exchangeAllowed,
        } = req.body;

        // ------------------------------------------
        // Journey date
        // ------------------------------------------

        if (
            journeyDate !== undefined
        ) {
            const newDate =
                new Date(journeyDate);

            if (
                Number.isNaN(
                    newDate.getTime()
                )
            ) {
                return res.status(400).json({
                    success: false,
                    message:
                        "Invalid journey date.",
                });
            }

            journey.journeyDate =
                newDate;
        }

        // ------------------------------------------
        // Station updates
        // ------------------------------------------

        if (
            fromStation !== undefined
        ) {
            const cleanFrom =
                String(
                    fromStation
                ).trim();

            if (!cleanFrom) {
                return res.status(400).json({
                    success: false,
                    message:
                        "From station cannot be empty.",
                });
            }

            journey.fromStation =
                cleanFrom;
        }

        if (
            fromStationCode !==
            undefined
        ) {
            journey.fromStationCode =
                fromStationCode
                    ? normalizeCode(
                        fromStationCode
                    )
                    : null;
        }

        if (
            toStation !== undefined
        ) {
            const cleanTo =
                String(
                    toStation
                ).trim();

            if (!cleanTo) {
                return res.status(400).json({
                    success: false,
                    message:
                        "To station cannot be empty.",
                });
            }

            journey.toStation =
                cleanTo;
        }

        if (
            toStationCode !== undefined
        ) {
            journey.toStationCode =
                toStationCode
                    ? normalizeCode(
                        toStationCode
                    )
                    : null;
        }

        // ------------------------------------------
        // Route stations
        // ------------------------------------------

        if (
            routeStations !== undefined
        ) {
            if (
                !Array.isArray(
                    routeStations
                )
            ) {
                return res.status(400).json({
                    success: false,
                    message:
                        "routeStations must be an array.",
                });
            }

            journey.routeStations =
                normalizeRouteStations(
                    routeStations
                );
        }

        // ------------------------------------------
        // Coach
        // ------------------------------------------

        if (
            coach !== undefined
        ) {
            const cleanCoach =
                String(coach).trim();

            if (!cleanCoach) {
                return res.status(400).json({
                    success: false,
                    message:
                        "Coach cannot be empty.",
                });
            }

            journey.coach =
                cleanCoach;
        }

        // ------------------------------------------
        // Seat number
        // ------------------------------------------

        if (
            seatNumber !== undefined
        ) {
            const cleanSeat =
                String(
                    seatNumber
                ).trim();

            if (!cleanSeat) {
                return res.status(400).json({
                    success: false,
                    message:
                        "Seat number cannot be empty.",
                });
            }

            journey.seatNumber =
                cleanSeat;
        }

        // ------------------------------------------
        // Berth type
        // ------------------------------------------

        if (
            berthType !== undefined
        ) {
            const allowedBerthTypes = [
                "LOWER",
                "MIDDLE",
                "UPPER",
                "SIDE_LOWER",
                "SIDE_UPPER",
                "WINDOW",
                "AISLE",
                "NONE",
                "UNKNOWN",
            ];

            if (
                !allowedBerthTypes.includes(
                    berthType
                )
            ) {
                return res.status(400).json({
                    success: false,
                    message:
                        "Invalid berth type.",
                });
            }

            journey.berthType =
                berthType;
        }

        // ------------------------------------------
        // Seat preference
        // ------------------------------------------

        if (
            seatPreference !==
            undefined
        ) {
            const allowedPreferences = [
                "LOWER",
                "MIDDLE",
                "UPPER",
                "SIDE_LOWER",
                "SIDE_UPPER",
                "ANY",
            ];

            if (
                !allowedPreferences.includes(
                    seatPreference
                )
            ) {
                return res.status(400).json({
                    success: false,
                    message:
                        "Invalid seat preference.",
                });
            }

            journey.seatPreference =
                seatPreference;
        }

        // ------------------------------------------
        // Message
        // ------------------------------------------

        if (
            message !== undefined
        ) {
            const cleanMessage =
                String(message).trim();

            if (
                cleanMessage.length >
                500
            ) {
                return res.status(400).json({
                    success: false,
                    message:
                        "Message cannot exceed 500 characters.",
                });
            }

            journey.message =
                cleanMessage;
        }

        // ------------------------------------------
        // Exchange allowed
        // ------------------------------------------

        if (
            exchangeAllowed !==
            undefined
        ) {
            if (
                !isStrictBoolean(
                    exchangeAllowed
                )
            ) {
                return res.status(400).json({
                    success: false,
                    message:
                        "exchangeAllowed must be true or false.",
                });
            }

            if (
                exchangeAllowed ===
                true &&
                journey.status !==
                "active"
            ) {
                return res.status(400).json({
                    success: false,
                    message:
                        "Exchange can only be enabled for an active journey.",
                });
            }

            journey.exchangeAllowed =
                exchangeAllowed;
        }

        await journey.save();

        return res.status(200).json({
            success: true,
            message:
                "Journey updated successfully.",
            journey,
        });
    } catch (error) {
        console.error(
            "Update journey error:",
            error
        );

        return res.status(500).json({
            success: false,
            message:
                "Unable to update journey.",
        });
    }
};

// ======================================================
// DELETE JOURNEY
// ======================================================

export const deleteJourney = async (
    req,
    res
) => {
    try {
        const { id } = req.params;

        const journey =
            await Journey.findOne({
                _id: id,
                user: req.user._id,
            });

        if (!journey) {
            return res.status(404).json({
                success: false,
                message:
                    "Journey not found.",
            });
        }

        if (journey.seatSwapMatched === true) {
            return res.status(409).json({ success:false, message:"A journey matched in SeatSwap cannot be deleted." });
        }
        const activeSeatSwap = await SeatSwapRequest.exists({ journey:journey._id, status:"active" });
        if (activeSeatSwap) {
            return res.status(409).json({ success:false, message:"Cancel your active SeatSwap request before deleting this journey." });
        }

        const pendingSeatSwapProposal = await SwapProposal.exists({ proposerJourney:journey._id, status:"pending" });
        if (pendingSeatSwapProposal) {
            return res.status(409).json({ success:false, message:"This journey is part of a pending SeatSwap proposal. Withdraw or resolve that proposal before changing the journey." });
        }
        if (
            journey.status ===
            "exchanged"
        ) {
            return res.status(400).json({
                success: false,
                message:
                    "An exchanged journey cannot be deleted.",
            });
        }

        await Journey.deleteOne({
            _id: id,
        });

        return res.status(200).json({
            success: true,
            message:
                "Journey deleted successfully.",
        });
    } catch (error) {
        console.error(
            "Delete journey error:",
            error
        );

        return res.status(500).json({
            success: false,
            message:
                "Unable to delete journey.",
        });
    }
};

// ======================================================
// FIND MATCHES
// ======================================================

export const findMatches = async (
    req,
    res
) => {
    try {
        const {
            journeyId,
            trainNumber,
            journeyDate,
            seatClass,
            fromStationCode,
            toStationCode,
        } = req.query;

        let sourceJourney = null;

        // ==================================================
        // MODE 1: MATCH AGAINST USER'S JOURNEY
        // ==================================================

        if (journeyId) {
            sourceJourney =
                await Journey.findOne({
                    _id: journeyId,
                    user: req.user._id,
                });

            if (!sourceJourney) {
                return res.status(404).json({
                    success: false,
                    message:
                        "Journey not found.",
                });
            }

            if (
                sourceJourney.status !==
                "active"
            ) {
                return res.status(400).json({
                    success: false,
                    message:
                        "Only active journeys can be used to find matches.",
                });
            }

            if (
                sourceJourney.exchangeAllowed !==
                true
            ) {
                return res.status(400).json({
                    success: false,
                    message:
                        "Exchange is disabled for this journey.",
                });
            }

            if (
                !["confirmed", "rac"].includes(sourceJourney.bookingStatus)
            ) {
                return res.status(400).json({
                    success: false,
                    message:
                        "Only confirmed journeys can be matched.",
                });
            }

            if (
                sourceJourney.pnrVerified !==
                true
            ) {
                return res.status(400).json({
                    success: false,
                    message:
                        "PNR verification is required.",
                });
            }

            // Route data is necessary for
            // route-aware matching.
            const sourceSegment =
                getJourneySegment(
                    sourceJourney
                );

            if (!sourceSegment) {
                return res.status(400).json({
                    success: false,
                    message:
                        "Complete route information is required before finding matches.",
                });
            }
        }

        // ==================================================
        // BASE DATABASE QUERY
        // ==================================================

        const query = {
            user: {
                $ne: req.user._id,
            },

            bookingStatus: { $in: ["confirmed", "rac"] },
            $or: [{ seatLockedUntil: null }, { seatLockedUntil: { $exists: false } }, { seatLockedUntil: { $lte: new Date() } }],

            pnrVerified: true,

            exchangeAllowed: true,

            status: "active",
        };

        // ==================================================
        // SOURCE JOURNEY MODE
        // ==================================================

        if (sourceJourney) {
            query.trainNumber =
                sourceJourney.trainNumber;

            query.seatClass =
                sourceJourney.seatClass;

            const dateRange =
                getDateRange(
                    sourceJourney.journeyDate
                );

            if (!dateRange) {
                return res.status(400).json({
                    success: false,
                    message:
                        "Invalid journey date.",
                });
            }

            query.journeyDate = {
                $gte:
                    dateRange.startDate,

                $lte:
                    dateRange.endDate,
            };

            query._id = {
                $ne:
                    sourceJourney._id,
            };
        } else {
            // ==================================================
            // MANUAL SEARCH MODE
            // ==================================================

            if (
                !trainNumber ||
                !journeyDate ||
                !seatClass
            ) {
                return res.status(400).json({
                    success: false,
                    message:
                        "Train number, journey date and class are required.",
                });
            }

            query.trainNumber =
                String(
                    trainNumber
                ).trim();

            query.seatClass =
                String(
                    seatClass
                ).trim();

            const dateRange =
                getDateRange(
                    journeyDate
                );

            if (!dateRange) {
                return res.status(400).json({
                    success: false,
                    message:
                        "Invalid journey date.",
                });
            }

            query.journeyDate = {
                $gte:
                    dateRange.startDate,

                $lte:
                    dateRange.endDate,
            };
        }

        // ==================================================
        // FETCH CANDIDATES
        // ==================================================

        let candidates =
            await Journey.find(query)
                // Never expose PNR to matching UI
                .select("-pnr")
                .populate(
                    "user",
                    "name"
                )
                .sort({
                    createdAt: -1,
                });

        // ==================================================
        // SOURCE JOURNEY MATCHING
        // ==================================================

        if (sourceJourney) {
            candidates =
                candidates.filter(
                    (candidate) => {
                        // ------------------------------
                        // Same train
                        // ------------------------------

                        if (
                            String(
                                candidate.trainNumber
                            ).trim() !==
                            String(
                                sourceJourney.trainNumber
                            ).trim()
                        ) {
                            return false;
                        }

                        // ------------------------------
                        // Same class
                        // ------------------------------

                        if (
                            candidate.seatClass !==
                            sourceJourney.seatClass
                        ) {
                            return false;
                        }

                        // ------------------------------
                        // Same journey date
                        // ------------------------------

                        if (
                            normalizeDate(
                                candidate.journeyDate
                            ) !==
                            normalizeDate(
                                sourceJourney.journeyDate
                            )
                        ) {
                            return false;
                        }

                        // ------------------------------
                        // Route overlap
                        // ------------------------------

                        if (
                            !hasRouteOverlap(
                                sourceJourney,
                                candidate
                            )
                        ) {
                            return false;
                        }

                        // ------------------------------
                        // Mutual berth preference
                        // ------------------------------

                        if (
                            !areSeatPreferencesCompatible(
                                sourceJourney,
                                candidate
                            )
                        ) {
                            return false;
                        }

                        return true;
                    }
                );
        } else {
            // ==================================================
            // MANUAL STATION FILTER
            // ==================================================

            if (
                fromStationCode ||
                toStationCode
            ) {
                candidates =
                    candidates.filter(
                        (candidate) => {
                            if (
                                fromStationCode &&
                                normalizeCode(
                                    candidate.fromStationCode
                                ) !==
                                normalizeCode(
                                    fromStationCode
                                )
                            ) {
                                return false;
                            }

                            if (
                                toStationCode &&
                                normalizeCode(
                                    candidate.toStationCode
                                ) !==
                                normalizeCode(
                                    toStationCode
                                )
                            ) {
                                return false;
                            }

                            return true;
                        }
                    );
            }
        }

        // ==================================================
        // RESPONSE
        // ==================================================

        return res.status(200).json({
            success: true,
            count:
                candidates.length,
            matches:
                candidates,
        });
    } catch (error) {
        console.error(
            "Find matches error:",
            error
        );

        return res.status(500).json({
            success: false,
            message:
                "Unable to find matching journeys.",
            error: error.message,
        });
    }
};

// ======================================================
// DEBUG ALL JOURNEYS
// ======================================================

export const debugAllJourneys = async (
    req,
    res
) => {
    try {
        const journeys =
            await Journey.find()
                .populate(
                    "user",
                    "name email"
                )
                .sort({
                    createdAt: -1,
                });

        return res.status(200).json({
            success: true,
            count:
                journeys.length,
            journeys,
        });
    } catch (error) {
        console.error(
            "Debug journeys error:",
            error
        );

        return res.status(500).json({
            success: false,
            message:
                "Unable to fetch journeys.",
        });
    }
};

// ======================================================
// DISABLE EXCHANGE
// ======================================================

export const disableExchange = async (
    req,
    res
) => {
    try {
        const { id } = req.params;

        const journey =
            await Journey.findOne({
                _id: id,
                user: req.user._id,
            });

        if (!journey) {
            return res.status(404).json({
                success: false,
                message:
                    "Journey not found.",
            });
        }

        if (journey.seatSwapMatched === true) {
            return res.status(409).json({ success:false, message:"This journey is already matched in SeatSwap." });
        }
        const activeSeatSwap = await SeatSwapRequest.exists({ journey:journey._id, status:"active" });
        if (activeSeatSwap) {
            return res.status(409).json({ success:false, message:"Cancel your active SeatSwap request before disabling exchange." });
        }

        const pendingSeatSwapProposal = await SwapProposal.exists({ proposerJourney:journey._id, status:"pending" });
        if (pendingSeatSwapProposal) {
            return res.status(409).json({ success:false, message:"This journey is part of a pending SeatSwap proposal. Withdraw or resolve that proposal before changing the journey." });
        }
        if (
            journey.status ===
            "exchanged"
        ) {
            return res.status(400).json({
                success: false,
                message:
                    "This journey has already been exchanged.",
            });
        }

        journey.exchangeAllowed =
            false;

        // Keep status active.
        // exchangeAllowed=false removes
        // it from matching.

        await journey.save();

        return res.status(200).json({
            success: true,
            message:
                "Exchange has been disabled for this journey.",
            journey,
        });
    } catch (error) {
        console.error(
            "Disable exchange error:",
            error
        );

        return res.status(500).json({
            success: false,
            message:
                "Unable to disable exchange.",
        });
    }
};