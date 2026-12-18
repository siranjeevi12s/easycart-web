import { Box, Card, CardContent, Typography, Divider, Link } from '@mui/material';

const CONTACT_EMAIL = 'siranjeevi12stech@simplecart.me';
const PRIVACY_POLICY_URL = 'https://easycart-demo-dev.netlify.app/privacy-policy';

export default function PrivacyPolicy() {
  return (
    <Box sx={{ maxWidth: 720, mx: 'auto', px: 3, py: 4 }}>
      <Card sx={{ mb: 3 }}>
        <CardContent sx={{ pb: 0 }}>
          <Typography variant="h6" fontWeight={700} gutterBottom sx={{ textAlign: 'center', mb: 1 }}>
            EasyCart Privacy Policy
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ textAlign: 'center', mb: 2 }}>
            Last updated: December 7, 2026 &nbsp;|&nbsp; Version: 1.0
          </Typography>

          <Typography variant="subtitle2" fontWeight={600} sx={{ mb: 1, borderBottom: '1px solid #e5e5e5', pb: 1 }}>
            1. Introduction
          </Typography>
          <Typography variant="body2" sx={{ mb: 2 }}>
            EasyCart ("we", "us", "our") operates the EasyCart mobile applications and web portals (the "Services"). This Privacy Policy explains what information we collect, how we use and share it, and your rights.
          </Typography>

          <Typography variant="subtitle2" fontWeight={600} sx={{ mb: 1, borderBottom: '1px solid #e5e5e5', pb: 1 }}>
            2. Information We Collect
          </Typography>
          <Typography variant="body2" sx={{ mb: 1 }}>Account information: name, email address, phone number, password (hashed), profile picture.</Typography>
          <Typography variant="body2" sx={{ mb: 1 }}>Order and address information: delivery addresses, order history, payment details (processed by Razorpay; we do not store full card numbers).</Typography>
          <Typography variant="body2" sx={{ mb: 1 }}>Device and usage information: device model, OS version, app version, IP address, crash logs, interaction data.</Typography>
          <Typography variant="body2" sx={{ mb: 1 }}>Location information: only when you grant permission (used for nearby restaurant discovery and delivery tracking).</Typography>
          <Typography variant="body2" sx={{ mb: 1 }}>Camera and media: photos you choose to upload (e.g., profile picture).</Typography>
          <Typography variant="body2" sx={{ mb: 2 }}>Cookies and similar technologies (web portals only): session management, analytics.</Typography>

          <Typography variant="subtitle2" fontWeight={600} sx={{ mb: 1, borderBottom: '1px solid #e5e5e5', pb: 1 }}>
            3. How We Use Your Information
          </Typography>
          <Typography variant="body2" sx={{ mb: 2 }}>
            To create and manage your account, process orders and payments, send order status notifications and OTPs, personalize your experience (favorites, recommendations), improve the Services and prevent fraud, and comply with legal obligations.
          </Typography>

          <Typography variant="subtitle2" fontWeight={600} sx={{ mb: 1, borderBottom: '1px solid #e5e5e5', pb: 1 }}>
            4. Sharing and Disclosure
          </Typography>
          <Typography variant="body2" sx={{ mb: 1 }}>
            We do not sell your personal data. We may share data with:
          </Typography>
          <Typography variant="body2" sx={{ mb: 1, ml: 2 }}>• Payment processors (Razorpay) for payment completion</Typography>
          <Typography variant="body2" sx={{ mb: 1, ml: 2 }}>• Delivery partners for order fulfillment</Typography>
          <Typography variant="body2" sx={{ mb: 1, ml: 2 }}>• Service providers (hosting, analytics, email/SMS)</Typography>
          <Typography variant="body2" sx={{ mb: 2, ml: 2 }}>• Legal authorities when required by law</Typography>

          <Typography variant="subtitle2" fontWeight={600} sx={{ mb: 1, borderBottom: '1px solid #e5e5e5', pb: 1 }}>
            5. Data Storage and Security
          </Typography>
          <Typography variant="body2" sx={{ mb: 2 }}>
            Data is stored on secure cloud servers and on your device (local encrypted storage). Access tokens are stored locally and rotated regularly. We use HTTPS encryption for data in transit.
          </Typography>

          <Typography variant="subtitle2" fontWeight={600} sx={{ mb: 1, borderBottom: '1px solid #e5e5e5', pb: 1 }}>
            6. Your Rights
          </Typography>
          <Typography variant="body2" sx={{ mb: 2 }}>
            You may access, correct, or delete your personal data, withdraw consent, or object to processing. Contact us at <Link href={`mailto:${CONTACT_EMAIL}`} color="primary">{CONTACT_EMAIL}</Link>. Account deletion requests are handled via support.
          </Typography>

          <Typography variant="subtitle2" fontWeight={600} sx={{ mb: 1, borderBottom: '1px solid #e5e5e5', pb: 1 }}>
            7. Children's Privacy
          </Typography>
          <Typography variant="body2" sx={{ mb: 2 }}>
            The Services are not intended for users under 13. We do not knowingly collect data from children under 13.
          </Typography>

          <Typography variant="subtitle2" fontWeight={600} sx={{ mb: 1, borderBottom: '1px solid #e5e5e5', pb: 1 }}>
            8. Changes to This Policy
          </Typography>
          <Typography variant="body2" sx={{ mb: 2 }}>
            We may update this policy. Continued use of the Services constitutes acceptance of changes.
          </Typography>

          <Divider sx={{ mb: 2 }} />

          <Typography variant="subtitle2" fontWeight={600} sx={{ mb: 1 }}>
            Contact Us
          </Typography>
          <Typography variant="body2" sx={{ mb: 0 }}>
            Email: <strong>{CONTACT_EMAIL}</strong>
          </Typography>
        </CardContent>
      </Card>
    </Box>
  );
}
