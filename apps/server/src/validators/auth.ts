import { body } from 'express-validator';
export const registerValidator = [
  body('name').trim().notEmpty().withMessage('Name required'),
  body('email').isEmail().withMessage('Valid email required'),
  body('password').isLength({ min: 6 }).withMessage('Password min 6 chars'),
  body('role').optional().isIn(['customer', 'restaurant']).withMessage('Invalid role — admin must be seeded'),
];
export const loginValidator = [
  body('email').isEmail().withMessage('Valid email required'),
  body('password').notEmpty().withMessage('Password required'),
];
export const otpRequestValidator = [
  body('email').isEmail().withMessage('Valid email required'),
];
export const restaurantRegisterOtpValidator = [
  body('name').trim().notEmpty().withMessage('Name required'),
  body('email').isEmail().withMessage('Valid email required'),
  body('password').isLength({ min: 6 }).withMessage('Password min 6 chars'),
  body('phone').optional().matches(/^\+?[0-9\s\-()]{7,20}$/).withMessage('Invalid phone number'),
];
export const otpVerifyValidator = [
  body('email').isEmail().withMessage('Valid email required'),
  body('otp').trim().isLength({ min: 4, max: 8 }).withMessage('OTP must be 4-8 digits'),
];
export const restaurantRegisterVerifyValidator = [
  body('name').trim().notEmpty().withMessage('Name required'),
  body('email').isEmail().withMessage('Valid email required'),
  body('password').isLength({ min: 6 }).withMessage('Password min 6 chars'),
  body('phone').optional().matches(/^\+?[0-9\s\-()]{7,20}$/).withMessage('Invalid phone number'),
  body('otp').trim().isLength({ min: 4, max: 8 }).withMessage('OTP must be 4-8 digits'),
];
