import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'BriefReady — From a vague client message to a brief you can trust',
  description:
    'BriefReady transforms vague client requests into evidence-backed project briefs. AI proposes, deterministic TypeScript code verifies exact quotes, and you decide.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen antialiased bg-[#F7F9FC] text-[#14213D]">
        {children}
      </body>
    </html>
  );
}
