import express from "express";

import {
    liveTrain,
    trainRoute,
    liveStation,
    stationTrains,
    trainsBetweenStations,
    coachPosition,
} from "../controllers/railwayController.js";

const router = express.Router();


// Live train
router.get(
    "/live-train",
    liveTrain
);


// Train route
router.get(
    "/train/:trainNumber/route",
    trainRoute
);


// Live station
router.get(
    "/live-station",
    liveStation
);


// Station trains
router.get(
    "/station-trains",
    stationTrains
);


// Trains between stations
router.get(
    "/between",
    trainsBetweenStations
);


// Coach position
router.get(
    "/coach-position",
    coachPosition
);


export default router;