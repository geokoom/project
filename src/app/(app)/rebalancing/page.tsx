import { ScaleIcon } from "@/components/dashboard/nav-icons";
import { ComingSoon } from "@/components/dashboard/coming-soon";

export default function RebalancingPage() {
  return (
    <ComingSoon
      icon={ScaleIcon}
      title="리밸런싱"
      description="목표 배분 대비 이탈을 모니터링하고 매수/매도 실행안을 제시하는 화면을 준비 중이에요."
    />
  );
}
