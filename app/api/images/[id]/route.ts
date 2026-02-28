import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import path from 'path';
import fs from 'fs/promises';

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;

    const image = await prisma.image.findUnique({
      where: { id },
    });

    if (!image) {
      return NextResponse.json(
        { error: '图片未找到' },
        { status: 404 }
      );
    }

    // 删除数据库记录
    await prisma.image.delete({
      where: { id },
    });

    // 删除本地文件
    // image.url 格式为 /uploads/filename
    const filePath = path.join(process.cwd(), 'public', image.url);
    try {
      await fs.unlink(filePath);
    } catch (error) {
      console.error('删除文件失败:', error);
      //即使文件删除失败，数据库记录已删除，可以视为成功或返回警告
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('删除图片失败:', error);
    return NextResponse.json(
      { error: '删除图片失败' },
      { status: 500 }
    );
  }
}
