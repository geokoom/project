import { GearIcon } from "@/components/dashboard/nav-icons";
import { ComingSoon } from "@/components/dashboard/coming-soon";

export default function SettingsPage() {
  return (
    <ComingSoon
      icon={GearIcon}
      title="설정"
      description="위험 프로필 재설정, 알림 채널, 계정 정보 관리 화면을 준비 중이에요."
    />
  );
}
