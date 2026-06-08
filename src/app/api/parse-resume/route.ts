import { NextRequest } from "next/server";
import path from "path";
import mammoth from "mammoth";

const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10MB

const SUPPORTED_TYPES: Record<string, string[]> = {
  pdf: ["application/pdf"],
  word: [
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    "application/msword",
  ],
  image: ["image/png", "image/jpeg", "image/jpg", "image/webp", "image/gif"],
};

function getFileType(mimeType: string): "pdf" | "word" | "image" | null {
  for (const [type, mimes] of Object.entries(SUPPORTED_TYPES)) {
    if (mimes.includes(mimeType)) {
      return type as "pdf" | "word" | "image";
    }
  }
  return null;
}

async function extractPdfText(buffer: Buffer): Promise<string> {
  const pdfjsLib = await import("pdfjs-dist/legacy/build/pdf.mjs");

  // Set worker source to the file path for Node.js server-side usage
  const workerPath = path.join(
    process.cwd(),
    "node_modules/pdfjs-dist/legacy/build/pdf.worker.mjs"
  );
  pdfjsLib.GlobalWorkerOptions.workerSrc = workerPath;

  const data = new Uint8Array(buffer);
  const doc = await pdfjsLib.getDocument({
    data,
    useSystemFonts: true,
  }).promise;

  const textParts: string[] = [];
  for (let i = 1; i <= doc.numPages; i++) {
    const page = await doc.getPage(i);
    const content = await page.getTextContent();
    const pageText = content.items
      .map((item: unknown) => {
        const obj = item as { str?: string };
        return obj.str || "";
      })
      .join(" ");
    textParts.push(pageText);
  }

  return textParts.join("\n\n");
}

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();
    const file = formData.get("file");

    if (!file || !(file instanceof File)) {
      return Response.json({ error: "请上传文件" }, { status: 400 });
    }

    if (file.size > MAX_FILE_SIZE) {
      return Response.json(
        { error: "文件大小不能超过 10MB" },
        { status: 400 }
      );
    }

    const fileType = getFileType(file.type);
    if (!fileType) {
      return Response.json(
        {
          error: `不支持的文件格式，请上传 PDF、Word 或图片格式的文件`,
        },
        { status: 400 }
      );
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    let text = "";
    let isImage = false;

    switch (fileType) {
      case "pdf": {
        text = await extractPdfText(buffer);
        if (!text.trim()) {
          return Response.json(
            {
              error: "无法从 PDF 中提取文字，该 PDF 可能是扫描件或图片格式，请尝试上传图片版本",
            },
            { status: 422 }
          );
        }
        break;
      }
      case "word": {
        const wordResult = await mammoth.extractRawText({ buffer });
        text = wordResult.value;
        if (!text.trim()) {
          return Response.json(
            { error: "无法从 Word 文档中提取文字" },
            { status: 422 }
          );
        }
        break;
      }
      case "image": {
        isImage = true;
        const base64 = buffer.toString("base64");
        const dataUri = `data:${file.type};base64,${base64}`;
        return Response.json({
          text: "",
          isImage: true,
          imageDataUri: dataUri,
          fileName: file.name,
        });
      }
    }

    return Response.json({
      text: text.trim(),
      isImage: false,
      fileName: file.name,
    });
  } catch (error) {
    const errorMessage =
      error instanceof Error ? error.message : "文件解析失败";
    return Response.json({ error: errorMessage }, { status: 500 });
  }
}
