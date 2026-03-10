import { GoogleGenerativeAI } from '@google/generative-ai';
import * as dotenv from 'dotenv';
dotenv.config();

const genAI = new GoogleGenerativeAI(process.env.GOOGLE_API_KEY!);

const sleep = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

export async function extractOcrText(imageBuffer: Buffer): Promise<string | null> {
    if (!process.env.GOOGLE_API_KEY) {
        console.error("GOOGLE_API_KEY is not set. Gemini cannot process the image.");
        return null;
    }

    // ★ 受け取った画像バッファのサイズを最初に確認
    console.log(`[Gemini OCR] Received image buffer size: ${imageBuffer.length} bytes`);

    if (!imageBuffer || imageBuffer.length === 0) {
        console.error("[Gemini OCR] ❌ 画像データが空です！（0 bytes）AIには渡せません。LINEからの取得に問題があります。");
        return null;
    }

    const MAX_RETRIES = 2;
    const RETRY_DELAY_MS = 4000;

    for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
        try {
            console.log(`[Gemini OCR] Attempt ${attempt}/${MAX_RETRIES} using gemini-2.0-flash-lite`);

            const model = genAI.getGenerativeModel({ model: "gemini-2.0-flash-lite" });

            const prompt = "画像内のテキストを精査し、メーカー型番（例：DST-41297 Y）を抽出してください。画像が横向きや逆さまでも無視して読み取ること。周辺にあるRa82、4.2W、定価などの数字は型番ではありません。最も可能性の高い英数字の組み合わせを1つだけ返してください。余計な説明は不要です。";

            // ★ メモリ上のBufferを直接Base64化してAIへ渡す（ファイル保存なし）
            const base64Data = imageBuffer.toString("base64");
            console.log(`[Gemini OCR] Base64 data length: ${base64Data.length} chars`);

            const imagePart = {
                inlineData: {
                    data: base64Data,
                    mimeType: "image/jpeg"
                }
            };

            const result = await model.generateContent([prompt, imagePart]);
            const text = result.response.text();
            console.log(`[Gemini OCR Debug] Raw extracted text from image:\n${text}\n-------------------`);
            return text ? text.trim() : null;

        } catch (e: any) {
            const status = e?.status ?? e?.response?.status;
            console.error(`[Gemini OCR] Attempt ${attempt} failed. Status: ${status}`, e?.message ?? e);

            if (attempt < MAX_RETRIES && (status === 429 || (status >= 500 && status < 600))) {
                console.log(`[Gemini OCR] Retrying in ${RETRY_DELAY_MS / 1000} seconds...`);
                await sleep(RETRY_DELAY_MS);
            } else {
                console.error("Gemini OCR Error (no more retries):", e);
                return null;
            }
        }
    }
    return null;
}
