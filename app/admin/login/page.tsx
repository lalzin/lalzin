import { turnstileSiteKey } from '@/lib/publicConfig';
import LoginForm from './LoginForm';

export const dynamic = 'force-dynamic';

/** Les réglages viennent du serveur : clé Turnstile et double authentification. */
export default function AdminLoginPage() {
  return <LoginForm siteKey={turnstileSiteKey} totp={Boolean(process.env.ADMIN_TOTP_SECRET)} />;
}
