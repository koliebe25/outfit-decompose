import type { Metadata } from "next";
import { FittingApp } from "@/components/fitting/FittingApp";

export const metadata: Metadata = {
  title: "Fitting Room — 제품 착용컷 자동 생성",
  description:
    "내 전신 사진과 제품 디스플레이컷 한 장으로 정면·뒷면·우측 착용 이미지를 만듭니다.",
};

export default function FittingPage() {
  return <FittingApp />;
}
