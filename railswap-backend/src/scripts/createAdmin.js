import bcrypt from "bcryptjs";
import dotenv from "dotenv";

import connectDB from "../config/db.js";
import User from "../models/User.js";

dotenv.config();

const createAdmin = async () => {
    try {
        await connectDB();

        const email = "admin@railswap.com";
        const password = "Admin@123";

        // =========================================
        // CHECK EXISTING USER
        // =========================================

        const existingUser = await User.findOne({
            email,
        });

        if (existingUser) {
            // =====================================
            // EXISTING USER KO ADMIN BANAYE
            // =====================================

            const hashedPassword =
                await bcrypt.hash(password, 10);

            existingUser.password = hashedPassword;
            existingUser.role = "admin";
            existingUser.status = "active";
            existingUser.isEmailVerified = true;
            existingUser.isMobileVerified = true;

            await existingUser.save();

            console.log(
                "================================="
            );
            console.log(
                "✅ Existing user converted to admin"
            );
            console.log(
                "Email:",
                email
            );
            console.log(
                "Password:",
                password
            );
            console.log(
                "Role:",
                existingUser.role
            );
            console.log(
                "Status:",
                existingUser.status
            );
            console.log(
                "================================="
            );

            process.exit(0);
        }

        // =========================================
        // HASH PASSWORD
        // =========================================

        const hashedPassword =
            await bcrypt.hash(
                password,
                10
            );

        // =========================================
        // CREATE ADMIN
        // =========================================

        const admin = await User.create({
            name: "RailSwap Admin",
            email,
            mobile: "9999999999",
            password: hashedPassword,

            role: "admin",
            status: "active",

            isEmailVerified: true,
            isMobileVerified: true,

            otp: {
                code: null,
                expiresAt: null,
                purpose: null,
            },
        });

        console.log(
            "================================="
        );
        console.log(
            "✅ Admin created successfully!"
        );
        console.log(
            "Email:",
            admin.email
        );
        console.log(
            "Password:",
            password
        );
        console.log(
            "Role:",
            admin.role
        );
        console.log(
            "Status:",
            admin.status
        );
        console.log(
            "================================="
        );

        process.exit(0);
    } catch (error) {
        console.error(
            "❌ Admin creation failed:"
        );

        console.error(
            error.message
        );

        process.exit(1);
    }
};

createAdmin();