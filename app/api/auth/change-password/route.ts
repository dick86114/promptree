import { NextRequest, NextResponse } from "next/server";
import { getAdminPasswordHash, verifyPassword, setAdminPassword } from "@/lib/auth";

export async function POST(request: NextRequest) {
  try {
    const { currentPassword, newPassword } = await request.json();

    if (!currentPassword || !newPassword) {
      return NextResponse.json(
        { error: "请输入当前密码和新密码" },
        { status: 400 }
      );
    }

    if (newPassword.length < 6) {
        return NextResponse.json(
            { error: "新密码长度至少为 6 位" },
            { status: 400 }
        );
    }

    console.log('Verifying current password...');
    const hash = await getAdminPasswordHash();
    const isValid = await verifyPassword(currentPassword, hash);
    console.log('Current password valid:', isValid);

    if (!isValid) {
      return NextResponse.json(
        { error: "当前密码错误" },
        { status: 401 }
      );
    }

    await setAdminPassword(newPassword);

    return NextResponse.json({ success: true });
  } catch (error: unknown) {
    console.error("Change password error:", error);
    const message = error instanceof Error ? error.message : "修改密码失败";
    return NextResponse.json(
      { error: message },
      { status: 500 }
    );
  }
}
