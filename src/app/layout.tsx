import type { Metadata } from "next";
import { Caveat, Fraunces, Noto_Sans_KR } from "next/font/google";
import "./globals.css";

// next/font 는 폰트를 같은 오리진에 셀프 호스팅한다.
// html-to-image 로 포스터를 PNG 내보낼 때 CORS 없이 글꼴이 임베드되므로 필수.
const ui = Noto_Sans_KR({
  subsets: ["latin"],
  weight: ["400", "500", "700"],
  variable: "--font-ui",
  display: "swap",
});

const hand = Caveat({
  subsets: ["latin"],
  weight: ["500", "700"],
  variable: "--font-hand",
  display: "swap",
});

const display = Fraunces({
  subsets: ["latin"],
  weight: ["600", "700"],
  variable: "--font-display",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Outfit Decompose — 디지털 룩북 스튜디오",
  description: "인물 사진 한 장을 실사 착용컷과 제품컷으로 분해합니다.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko" className={`${ui.variable} ${hand.variable} ${display.variable}`}>
      <body>{children}</body>
    </html>
  );
}
