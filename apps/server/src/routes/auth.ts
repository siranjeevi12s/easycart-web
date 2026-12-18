import { Router } from 'express';
import {
  register, login, me, updateMe, changePassword, refreshToken,
  requestRestaurantRegisterOtp, verifyRestaurantRegister,
  verifyRestaurantLogin, resendRestaurantOtp,
} from '../controllers/authController';
import {
  registerValidator, loginValidator,
  restaurantRegisterOtpValidator, restaurantRegisterVerifyValidator,
  otpVerifyValidator,
} from '../validators/auth';
import { authenticate } from '../middleware/auth';
import { asyncHandler } from '../utils/asyncHandler';

const router = Router();
router.post('/register', registerValidator, asyncHandler(register));
router.post('/login', loginValidator, asyncHandler(login));
// ---- Restaurant OTP (email) — password+OTP login, verify-then-create register ----
router.post('/restaurant/register-otp', restaurantRegisterOtpValidator, asyncHandler(requestRestaurantRegisterOtp));
router.post('/restaurant/register-verify', restaurantRegisterVerifyValidator, asyncHandler(verifyRestaurantRegister));
router.post('/restaurant/login-verify', otpVerifyValidator, asyncHandler(verifyRestaurantLogin));
router.post('/restaurant/otp-resend', asyncHandler(resendRestaurantOtp));
router.get('/me', authenticate, asyncHandler(me));
router.put('/me', authenticate, asyncHandler(updateMe));
router.post('/change-password', authenticate, asyncHandler(changePassword));
router.post('/refresh-token', asyncHandler(refreshToken));
export default router;