import { DocIcon } from "@/components/dashboard/nav-icons";
import { ComingSoon } from "@/components/dashboard/coming-soon";

export default function ReportsPage() {
  return (
    <ComingSoon
      icon={DocIcon}
      title="분석 리포트"
      description="상관관계 히트맵, 리스크 기여도, 팩터 노출도 등 심층 통계 화면을 준비 중이에요."
    />
  );
}
