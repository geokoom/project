import { FlaskIcon } from "@/components/dashboard/nav-icons";
import { ComingSoon } from "@/components/dashboard/coming-soon";

export default function BacktestPage() {
  return (
    <ComingSoon
      icon={FlaskIcon}
      title="백테스트 & 시나리오 분석"
      description="과거 성과 검증과 스트레스 테스트, 몬테카를로 시뮬레이션 화면을 준비 중이에요."
    />
  );
}
