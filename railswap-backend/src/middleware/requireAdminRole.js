export default (...roles) => (req,res,next) => {
  if (!req.user || !roles.includes(req.user.role)) return res.status(403).json({success:false,message:"Your admin role does not have permission for this action."});
  next();
};
