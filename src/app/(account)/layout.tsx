import { SiteFooter } from '@/components/footer';
export const dynamic = 'force-dynamic';
export default function AccountLayout({ children }: { children: React.ReactNode }) {
  return (<><main className="auth-wrap">{children}</main><SiteFooter /></>);
}
