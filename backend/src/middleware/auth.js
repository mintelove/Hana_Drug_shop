import jwt from "jsonwebtoken";
import { User } from "../models/User.js";
import { ROLE_ADMIN, ROLE_DEV_SUPER_ADMIN } from "../utils/roles.js";

export const protect = async (req, res, next) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return res.status(401).json({ message: "Unauthorized. Token missing." });
  }

  try {
    const token = authHeader.split(" ")[1];
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const user = await User.findById(decoded.id).select("-password");

    if (!user) {
      return res.status(401).json({ message: "Unauthorized. User not found." });
    }
    if (!user.isActive) {
      return res.status(401).json({ message: "Account is inactive." });
    }
    if (typeof decoded.tokenVersion === "number" && decoded.tokenVersion !== user.tokenVersion) {
      return res.status(401).json({ message: "Session expired. Please login again." });
    }

    req.user = user;
    return next();
  } catch (error) {
    return res.status(401).json({ message: "Invalid or expired token." });
  }
};

export const authorize = (...roles) => (req, res, next) => {
  const userRole = req.user?.role;
  const isPrivilegedDeveloper = userRole === ROLE_DEV_SUPER_ADMIN && roles.includes(ROLE_ADMIN);
  if (!roles.includes(userRole) && !isPrivilegedDeveloper) {
    return res.status(403).json({ message: "Forbidden. Access denied." });
  }
  return next();
};
