import { body } from 'express-validator';
export const registerValidator = [
  body('name').isString().bail().trim().notEmpty().withMessage('Name required'),
  body('email').isString().bail().isEmail().withMessage('Valid email required'),
  body('password').isString().bail().isLength({ min: 6 }).withMessage('Password min 6 chars').isByteLength({ max: 72 }).withMessage('Password exceeds 72 bytes'),
  body('role').optional().isString().bail().isIn(['customer', 'restaurant']).withMessage('Invalid role — admin must be seeded'),
];
export const loginValidator = [
  body('email').isString().bail().isEmail().withMessage('Valid email required'),
  body('password').isString().bail().notEmpty().withMessage('Password required'),
];
export const otpRequestValidator = [
  body('email').isString().bail().isEmail().withMessage('Valid email required'),
];
export const restaurantRegisterOtpValidator = [
  body('name').isString().bail().trim().notEmpty().withMessage('Name required'),
  body('email').isString().bail().isEmail().withMessage('Valid email required'),
  body('password').isString().bail().isLength({ min: 6 }).withMessage('Password min 6 chars').isByteLength({ max: 72 }).withMessage('Password exceeds 72 bytes'),
  body('phone').optional().isString().bail().matches(/^\+?[0-9\s\-()]{7,20}$/).withMessage('Invalid phone number'),
];
export const otpVerifyValidator = [
  body('email').isString().bail().isEmail().withMessage('Valid email required'),
  body('otp').isString().bail().trim().matches(/^[0-9]{6}$/).withMessage('Enter the six-digit code'),
];
export const restaurantRegisterVerifyValidator = [
  body('name').isString().bail().trim().notEmpty().withMessage('Name required'),
  body('email').isString().bail().isEmail().withMessage('Valid email required'),
  body('password').isString().bail().isLength({ min: 6 }).withMessage('Password min 6 chars').isByteLength({ max: 72 }).withMessage('Password exceeds 72 bytes'),
  body('phone').optional().isString().bail().matches(/^\+?[0-9\s\-()]{7,20}$/).withMessage('Invalid phone number'),
  body('otp').isString().bail().trim().matches(/^[0-9]{6}$/).withMessage('Enter the six-digit code'),
];
