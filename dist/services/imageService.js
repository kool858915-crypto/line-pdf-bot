"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.extractOcrText = extractOcrText;
const generative_ai_1 = require("@google/generative-ai");
const dotenv = __importStar(require("dotenv"));
dotenv.config();
const genAI = new generative_ai_1.GoogleGenerativeAI(process.env.GOOGLE_API_KEY);
const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));
async function extractOcrText(imageBuffer) {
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
        }
        catch (e) {
            const status = e?.status ?? e?.response?.status;
            console.error(`[Gemini OCR] Attempt ${attempt} failed. Status: ${status}`, e?.message ?? e);
            if (attempt < MAX_RETRIES && (status === 429 || (status >= 500 && status < 600))) {
                console.log(`[Gemini OCR] Retrying in ${RETRY_DELAY_MS / 1000} seconds...`);
                await sleep(RETRY_DELAY_MS);
            }
            else {
                console.error("Gemini OCR Error (no more retries):", e);
                return null;
            }
        }
    }
    return null;
}
