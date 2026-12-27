const normalize = (value) => String(value ?? "").trim().toUpperCase();
const dateKey = (value) => {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString().slice(0, 10);
};

const getSegment = (journey) => {
  const stations = Array.isArray(journey?.routeStations) ? journey.routeStations : [];
  const from = stations.find((station) => normalize(station.code) === normalize(journey?.fromStationCode));
  const to = stations.find((station) => normalize(station.code) === normalize(journey?.toStationCode));
  if (!from || !to || Number(from.sequence) >= Number(to.sequence)) return null;
  return { start: Number(from.sequence), end: Number(to.sequence) };
};

export function hasOverlappingRoute(a, b) {
  const first = getSegment(a);
  const second = getSegment(b);
  // Legacy/mock journeys may not include a complete route; train/date/class
  // checks still apply. When both route segments exist, require overlap.
  if (!first || !second) return true;
  return Math.max(first.start, second.start) < Math.min(first.end, second.end);
}

export function isPremiumSwap(a, b) {
  return ["1A", "2A", "EC"].includes(normalize(a?.seatClass)) ||
    ["1A", "2A", "EC"].includes(normalize(b?.seatClass)) ||
    Boolean(a?.wheelchairSpace || b?.wheelchairSpace);
}

/** Returns null when the pair is eligible, otherwise a user-safe reason. */
export function validateSwapPair(a, b, { tcVerified = false, now = new Date(), skipSeatLock = false } = {}) {
  if (!a || !b) return "Both journeys must exist.";
  if (String(a.user) === String(b.user)) return "You cannot swap with your own journey.";
  if (a.status !== "active" || b.status !== "active" || a.exchangeAllowed !== true || b.exchangeAllowed !== true) return "One of these journeys is no longer available.";
  if (a.pnrVerified !== true || b.pnrVerified !== true) return "Both journeys must have verified PNRs.";
  if (!["confirmed", "rac"].includes(a.bookingStatus) || !["confirmed", "rac"].includes(b.bookingStatus)) return "Only confirmed or RAC tickets can be swapped; waitlisted/cancelled tickets are not eligible.";
  if (normalize(a.seatNumber).includes("STANDING") || normalize(b.seatNumber).includes("STANDING")) return "Standing-seat swaps are not allowed.";
  if (normalize(a.trainNumber) !== normalize(b.trainNumber)) return "Both journeys must be for the same train.";
  if (normalize(a.seatClass) !== normalize(b.seatClass)) return "Both journeys must have the same seat class.";
  const aDate = dateKey(a.journeyDate);
  const bDate = dateKey(b.journeyDate);
  if (!aDate || !bDate || aDate !== bDate) return "Both journeys must have the same journey date.";
  if (!hasOverlappingRoute(a, b)) return "These journeys do not have an overlapping travel route.";
  if ((a.childUnderFive && !a.accompaniedByAdult) || (b.childUnderFive && !b.accompaniedByAdult)) return "A child under 5 must be accompanied by an adult.";
  if ((a.compartmentType === "ladies" || b.compartmentType === "ladies") && (a.passengerGender !== "female" || b.passengerGender !== "female")) return "Ladies compartment swaps are allowed only between female passengers.";
  const aCategory = normalize(a.bookingCategory || "GENERAL");
  const bCategory = normalize(b.bookingCategory || "GENERAL");
  if ((aCategory.includes("TATKAL") || bCategory.includes("TATKAL")) && aCategory !== bCategory) return "Tatkal seats require the same booking category.";
  if ((a.bookingStatus === "confirmed" && b.bookingStatus === "rac" && !b.chartPrepared) || (b.bookingStatus === "confirmed" && a.bookingStatus === "rac" && !a.chartPrepared)) return "A confirmed passenger cannot swap to RAC before chart preparation.";
  if ((a.swapAttempts || 0) >= 3 || (b.swapAttempts || 0) >= 3) return "Maximum 3 swap attempts allowed per PNR.";
  if (!skipSeatLock && ((a.seatLockedUntil && new Date(a.seatLockedUntil) > now) || (b.seatLockedUntil && new Date(b.seatLockedUntil) > now))) return "One of these seats is temporarily locked by another swap request.";
  if (isPremiumSwap(a, b) && !tcVerified) return "TC verification is required for premium-class or wheelchair-space swaps.";
  if (a.tcCheckedAt || b.tcCheckedAt) return "TC has already checked these seats; reservation-counter review is required.";
  return null;
}
