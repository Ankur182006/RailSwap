import test from "node:test";
import assert from "node:assert/strict";
import { hasOverlappingRoute, isPremiumSwap, validateSwapPair } from "../src/utils/swapRules.js";

const journey = (overrides = {}) => ({
  user: "user-a", status: "active", exchangeAllowed: true, pnrVerified: true,
  bookingStatus: "confirmed", trainNumber: "12951", seatClass: "3A",
  journeyDate: "2026-12-25", fromStationCode: "MMCT", toStationCode: "NDLS",
  routeStations: [{ code: "MMCT", sequence: 1 }, { code: "BRC", sequence: 2 }, { code: "KOTA", sequence: 3 }, { code: "NDLS", sequence: 4 }],
  seatNumber: "21", swapAttempts: 0, ...overrides,
});
const pair = (a = {}, b = {}) => [journey(a), journey({ user: "user-b", seatNumber: "35", ...b })];

test("allows compatible same-train/date/class journeys", () => assert.equal(validateSwapPair(...pair()), null));
test("rejects a different train", () => assert.match(validateSwapPair(...pair({}, { trainNumber: "12952" })), /same train/));
test("rejects a non-overlapping route", () => assert.match(validateSwapPair(...pair({ fromStationCode: "MMCT", toStationCode: "BRC" }, { fromStationCode: "KOTA", toStationCode: "NDLS" })), /overlapping/));
test("rejects waitlisted tickets", () => assert.match(validateSwapPair(...pair({ bookingStatus: "waitlisted" })), /confirmed or RAC/));
test("requires TC verification for premium classes", () => assert.match(validateSwapPair(...pair({ seatClass: "2A" }, { seatClass: "2A" })), /TC verification/));
test("accepts premium pair after TC verification", () => assert.equal(validateSwapPair(...pair({ seatClass: "2A" }, { seatClass: "2A" }), { tcVerified: true }), null));
test("requires adult accompaniment for under-five passengers", () => assert.match(validateSwapPair(...pair({ childUnderFive: true })), /accompanied by an adult/));
test("enforces ladies-compartment restriction", () => assert.match(validateSwapPair(...pair({ compartmentType: "ladies", passengerGender: "female" })), /only between female/));
test("enforces Tatkal category match", () => assert.match(validateSwapPair(...pair({ bookingCategory: "tatkal" }, { bookingCategory: "general" })), /same booking category/));
test("enforces three attempts per PNR", () => assert.match(validateSwapPair(...pair({ swapAttempts: 3 })), /Maximum 3/));
test("detects premium and wheelchair swaps", () => {
  assert.equal(isPremiumSwap(journey({ seatClass: "EC" }), journey()), true);
  assert.equal(isPremiumSwap(journey({ wheelchairSpace: true }), journey()), true);
});
test("route overlap is symmetric for overlapping segments", () => {
  assert.equal(hasOverlappingRoute(journey(), journey({ fromStationCode: "BRC", toStationCode: "KOTA" })), true);
});
