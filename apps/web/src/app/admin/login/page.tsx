import type { Metadata } from 'next';
import { LoginFlow } from '@/components/admin/LoginFlow';

export const metadata: Metadata = { title: 'Masuk | Lentera News Center', robots: { index: false, follow: false } };

export default async function LoginPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const step = (await searchParams).step === 'mfa' ? 'mfa' : 'password';
  return (
    <main className="grid min-h-screen place-items-center bg-paper-2 px-4">
      <LoginFlow initialStep={step} />
    </main>
  );
}
