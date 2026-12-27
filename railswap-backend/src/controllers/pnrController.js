import verifyPNR from "../services/pnrService.js";

export const verifyPNRController = async (req, res) => {
    try {
        const { pnr } = req.body;

        if (!pnr) {
            return res.status(400).json({
                success: false,
                message: "PNR is required.",
            });
        }

        const result = await verifyPNR(pnr);

        return res.status(200).json({
            success: true,
            message: "PNR verified successfully.",
            journey: result,
        });
    } catch (error) {
        console.error("PNR verification error:", error.message);

        return res.status(400).json({
            success: false,
            message: error.message || "Unable to verify PNR.",
        });
    }
};