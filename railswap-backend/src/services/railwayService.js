/*
=========================================================
RAILWAY SERVICE
=========================================================

Environment variables required in .env:

RAILWAY_API_BASE_URL=https://api.railradar.in
RAILWAY_API_KEY=YOUR_API_KEY

=========================================================
*/


/*
=========================================================
ENVIRONMENT HELPERS
=========================================================
*/

const getBaseUrl = () => {
    return (
        process.env.RAILWAY_API_BASE_URL ||
        "https://api.railradar.in"
    );
};


const getApiKey = () => {
    return process.env.RAILWAY_API_KEY;
};


/*
=========================================================
COMMON RAILWAY API REQUEST
=========================================================
*/

const requestRailwayApi = async (
    endpoint,
    options = {}
) => {
    const baseUrl = getBaseUrl();
    const apiKey = getApiKey();

    /*
    -----------------------------------------------------
    CHECK API KEY
    -----------------------------------------------------
    */

    if (!apiKey) {
        throw new Error(
            "Railway API key is not configured."
        );
    }


    /*
    -----------------------------------------------------
    BUILD URL
    -----------------------------------------------------
    */

    const url =
        `${baseUrl}${endpoint}`;


    /*
    -----------------------------------------------------
    DEBUG INFORMATION
    -----------------------------------------------------
    */

    console.log(
        "🚆 Railway API URL:",
        url
    );

    console.log(
        "🔑 Railway API key loaded:",
        Boolean(apiKey)
    );


    /*
    -----------------------------------------------------
    API REQUEST
    -----------------------------------------------------
    */

    let response;

    try {
        response = await fetch(
            url,
            {
                ...options,

                headers: {
                    Authorization:
                        `Bearer ${apiKey}`,

                    Accept:
                        "application/json",

                    ...(options.headers || {}),
                },
            }
        );
    } catch (error) {

        /*
        -------------------------------------------------
        IMPORTANT:
        Node fetch errors often hide the real reason
        inside error.cause.
        -------------------------------------------------
        */

        console.error(
            "❌ Railway fetch error:",
            error
        );

        console.error(
            "❌ Railway fetch cause:",
            error?.cause
        );


        const reason =
            error?.cause?.message ||
            error?.message ||
            "Unknown network error.";


        throw new Error(
            `Railway provider connection failed: ${reason}`
        );
    }


    /*
    -----------------------------------------------------
    PARSE RESPONSE
    -----------------------------------------------------
    */

    let data;

    try {
        data = await response.json();
    } catch {

        throw new Error(
            "Railway API returned an invalid response."
        );
    }


    /*
    -----------------------------------------------------
    HTTP ERROR
    -----------------------------------------------------
    */

    if (!response.ok) {

        throw new Error(
            data?.message ||
            data?.error ||
            `Railway API request failed with status ${response.status}.`
        );
    }


    /*
    -----------------------------------------------------
    API LEVEL ERROR
    -----------------------------------------------------
    */

    if (data?.success === false) {

        throw new Error(
            data?.message ||
            "Railway API request failed."
        );
    }


    /*
    -----------------------------------------------------
    SUCCESS
    -----------------------------------------------------
    */

    return data;
};


/*
=========================================================
LIVE TRAIN STATUS
=========================================================
*/

export const getLiveTrainStatus = async ({
    trainNumber,
    journeyDate,
}) => {

    const cleanNumber =
        String(
            trainNumber || ""
        ).trim();


    if (
        !/^\d{5}$/.test(
            cleanNumber
        )
    ) {
        throw new Error(
            "Train number must be exactly 5 digits."
        );
    }


    let endpoint =
        `/v1/trains/${encodeURIComponent(
            cleanNumber
        )}/live`;


    if (journeyDate) {

        endpoint +=
            `?date=${encodeURIComponent(
                journeyDate
            )}`;
    }


    return requestRailwayApi(
        endpoint
    );
};


/*
=========================================================
TRAIN ROUTE
=========================================================
*/

export const getTrainRoute = async (
    trainNumber
) => {

    const cleanNumber =
        String(
            trainNumber || ""
        ).trim();


    if (
        !/^\d{5}$/.test(
            cleanNumber
        )
    ) {
        throw new Error(
            "Train number must be exactly 5 digits."
        );
    }


    const endpoint =
        `/v1/trains/${encodeURIComponent(
            cleanNumber
        )}/route?stops=true`;


    return requestRailwayApi(
        endpoint
    );
};


/*
=========================================================
LIVE STATION BOARD
=========================================================
*/

export const getLiveStation = async ({
    stationCode,
    hours = 4,
}) => {

    const cleanCode =
        String(
            stationCode || ""
        )
            .trim()
            .toUpperCase();


    if (
        !/^[A-Z0-9]{1,10}$/.test(
            cleanCode
        )
    ) {
        throw new Error(
            "Invalid station code."
        );
    }


    const allowedHours = [
        "2",
        "4",
        "6",
        "8",
    ];


    const cleanHours =
        String(hours);


    if (
        !allowedHours.includes(
            cleanHours
        )
    ) {
        throw new Error(
            "Hours must be 2, 4, 6 or 8."
        );
    }


    const endpoint =
        `/v1/stations/${encodeURIComponent(
            cleanCode
        )}/live?hours=${cleanHours}`;


    return requestRailwayApi(
        endpoint
    );
};


/*
=========================================================
STATION TRAIN LIST
=========================================================
*/

export const getStationTrains = async ({
    stationCode,
    includeIntermediate = false,
}) => {

    const cleanCode =
        String(
            stationCode || ""
        )
            .trim()
            .toUpperCase();


    if (
        !/^[A-Z0-9]{1,10}$/.test(
            cleanCode
        )
    ) {
        throw new Error(
            "Invalid station code."
        );
    }


    const endpoint =
        `/v1/stations/${encodeURIComponent(
            cleanCode
        )}/trains?includeIntermediate=${Boolean(
            includeIntermediate
        )}`;


    return requestRailwayApi(
        endpoint
    );
};


/*
=========================================================
TRAINS BETWEEN STATIONS
=========================================================
*/

export const getTrainsBetweenStations =
    async ({
        from,
        to,
        date,
    }) => {

        const fromCode =
            String(
                from || ""
            )
                .trim()
                .toUpperCase();


        const toCode =
            String(
                to || ""
            )
                .trim()
                .toUpperCase();


        if (
            !/^[A-Z0-9]{1,10}$/.test(
                fromCode
            ) ||
            !/^[A-Z0-9]{1,10}$/.test(
                toCode
            )
        ) {
            throw new Error(
                "Valid source and destination station codes are required."
            );
        }


        let endpoint =
            `/v1/trains/between/${encodeURIComponent(
                fromCode
            )}/${encodeURIComponent(
                toCode
            )}`;


        if (date) {

            endpoint +=
                `?date=${encodeURIComponent(
                    date
                )}`;
        }


        return requestRailwayApi(
            endpoint
        );
    };


/*
=========================================================
COACH POSITION
=========================================================
*/

export const getCoachPosition = async ({
    trainNumber,
    stationCode,
}) => {

    const cleanTrainNumber =
        String(
            trainNumber || ""
        ).trim();


    const cleanStationCode =
        String(
            stationCode || ""
        )
            .trim()
            .toUpperCase();


    /*
    -----------------------------------------------------
    VALIDATE TRAIN NUMBER
    -----------------------------------------------------
    */

    if (
        !/^\d{5}$/.test(
            cleanTrainNumber
        )
    ) {
        throw new Error(
            "Train number must be exactly 5 digits."
        );
    }


    /*
    -----------------------------------------------------
    VALIDATE STATION CODE
    -----------------------------------------------------
    */

    if (
        !/^[A-Z0-9]{1,10}$/.test(
            cleanStationCode
        )
    ) {
        throw new Error(
            "Valid station code is required."
        );
    }


    /*
    -----------------------------------------------------
    RAILWAY API ENDPOINT
    -----------------------------------------------------
    */

    const endpoint =
        `/v1/trains/${encodeURIComponent(
            cleanTrainNumber
        )}/coaches/${encodeURIComponent(
            cleanStationCode
        )}`;


    /*
    -----------------------------------------------------
    REQUEST
    -----------------------------------------------------
    */

    return requestRailwayApi(
        endpoint
    );
};


/*
=========================================================
DEFAULT EXPORT
=========================================================
*/

export default {

    getLiveTrainStatus,

    getTrainRoute,

    getLiveStation,

    getStationTrains,

    getTrainsBetweenStations,

    getCoachPosition,
};