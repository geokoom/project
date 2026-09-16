"use client";

import { useEffect, useState } from "react";
import { getOnboardingProfile } from "@/app/actions/onboarding";
import type { OnboardingProfile } from "@/lib/onboarding";

export function useOnboardingProfile(): OnboardingProfile | null {
  const [profile, setProfile] = useState<OnboardingProfile | null>(null);

  useEffect(() => {
    let cancelled = false;
    getOnboardingProfile().then((result) => {
      if (!cancelled) setProfile(result);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  return profile;
}
