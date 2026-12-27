// No mock or heuristic verification is allowed in production.
// Connect an authorized PNR provider before enabling automated verification.
const verifyPNR = async (pnr) => {
  const cleanPNR = String(pnr || "").trim();
  if (!/^\d{10}$/.test(cleanPNR)) throw new Error("PNR must be exactly 10 digits.");
  throw new Error("Automated PNR verification is disabled. Submit the journey for admin review.");
};
export default verifyPNR;
