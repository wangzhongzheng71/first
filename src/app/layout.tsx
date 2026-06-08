import type { Metadata } from 'next';
import { Inspector } from 'react-dev-inspector';
import './globals.css';

export const metadata: Metadata = {
  title: {
    default: 'ResumeAI - AI 简历优化助手',
    template: '%s | ResumeAI',
  },
  description:
    'AI 驱动的简历优化工具，帮助你打造更专业的简历，提升求职竞争力。',
  keywords: [
    '简历优化',
    'AI 简历',
    '求职',
    '简历修改',
    '职业发展',
  ],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const isDev = process.env.COZE_PROJECT_ENV === 'DEV';

  return (
    <html lang="zh-CN">
      <body className={`antialiased`}>
        {isDev && <Inspector />}
        {children}
      </body>
    </html>
  );
}
