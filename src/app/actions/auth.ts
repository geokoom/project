"use server";

import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import bcrypt from "bcryptjs";
import { db, users, onboardingProfiles, portfolios } from "@/lib/db";
import { createSession, deleteSession } from "@/lib/session";
import {
  LoginFormSchema,
  SignupFormSchema,
  type LoginFormState,
  type SignupFormState,
} from "@/lib/definitions";

export async function signup(state: SignupFormState, formData: FormData): Promise<SignupFormState> {
  const name = formData.get("name");
  const email = formData.get("email");
  const password = formData.get("password");
  const passwordConfirm = formData.get("passwordConfirm");
  const agreeTerms = formData.get("agreeTerms");

  const validatedFields = SignupFormSchema.safeParse({ name, email, password });
  const fieldErrors: NonNullable<SignupFormState>["errors"] = validatedFields.success
    ? {}
    : validatedFields.error.flatten().fieldErrors;

  if (password !== passwordConfirm) {
    fieldErrors.passwordConfirm = ["비밀번호가 일치하지 않습니다."];
  }
  if (agreeTerms !== "on") {
    fieldErrors.agreeTerms = ["이용약관 및 개인정보 처리방침에 동의해주세요."];
  }
  if (!validatedFields.success || Object.keys(fieldErrors).length > 0) {
    return { errors: fieldErrors };
  }

  const { name: validName, email: validEmail, password: validPassword } = validatedFields.data;

  const existing = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.email, validEmail))
    .limit(1);
  if (existing.length > 0) {
    return { errors: { email: ["이미 가입된 이메일입니다."] } };
  }

  const passwordHash = await bcrypt.hash(validPassword, 10);

  const inserted = await db
    .insert(users)
    .values({ fullName: validName, email: validEmail, passwordHash })
    .returning({ id: users.id });

  const user = inserted[0];
  if (!user) {
    return { message: "계정을 생성하지 못했습니다. 다시 시도해주세요." };
  }

  await createSession(user.id);
  redirect("/onboarding");
}

export async function login(state: LoginFormState, formData: FormData): Promise<LoginFormState> {
  const email = formData.get("email");
  const password = formData.get("password");
  const rememberMe = formData.get("rememberMe") === "on";

  const validatedFields = LoginFormSchema.safeParse({ email, password });
  if (!validatedFields.success) {
    return { errors: validatedFields.error.flatten().fieldErrors };
  }
  const { email: validEmail, password: validPassword } = validatedFields.data;

  const rows = await db
    .select({ id: users.id, passwordHash: users.passwordHash })
    .from(users)
    .where(eq(users.email, validEmail))
    .limit(1);
  const user = rows[0];

  const genericError = { message: "이메일 또는 비밀번호가 올바르지 않습니다." };
  if (!user) return genericError;

  const passwordMatches = await bcrypt.compare(validPassword, user.passwordHash);
  if (!passwordMatches) return genericError;

  await createSession(user.id, rememberMe);

  const [profileRows, portfolioRows] = await Promise.all([
    db
      .select({ userId: onboardingProfiles.userId })
      .from(onboardingProfiles)
      .where(eq(onboardingProfiles.userId, user.id))
      .limit(1),
    db.select({ userId: portfolios.userId }).from(portfolios).where(eq(portfolios.userId, user.id)).limit(1),
  ]);

  if (profileRows.length === 0) redirect("/onboarding");
  if (portfolioRows.length === 0) redirect("/recommend");
  redirect("/dashboard");
}

export async function logout() {
  await deleteSession();
  redirect("/login");
}
