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
exports.handleEvent = void 0;
const bot_sdk_1 = require("@line/bot-sdk");
const searchService_1 = require("../services/searchService");
const imageService_1 = require("../services/imageService");
const dotenv = __importStar(require("dotenv"));
dotenv.config();
const client = new bot_sdk_1.Client({
    channelAccessToken: process.env.LINE_CHANNEL_ACCESS_TOKEN || '',
    channelSecret: process.env.LINE_CHANNEL_SECRET || '',
});
const handleEvent = async (event) => {
    console.log("★★★ LINEから信号を受信しました ★★★");
    // Webhookの検証ボタン等で送信されるイベント（メッセージ以外）のログも出す
    if (event.type !== 'message') {
        console.log(`[Event Ignored] Received event of type: ${event.type}`);
        return null;
    }
    if (event.message.type !== 'text' && event.message.type !== 'image') {
        console.log(`[Event Ignored] Received event message of type: ${event.message.type}`);
        return null;
    }
    let modelNumbers = [];
    let imageDetectedText = '';
    if (event.message.type === 'image') {
        try {
            console.log(`[LINE Handler] Processing image message ID: ${event.message.id}`);
            const stream = await client.getMessageContent(event.message.id);
            const chunks = [];
            // @ts-ignore
            for await (const chunk of stream) {
                chunks.push(Buffer.from(chunk));
            }
            const buffer = Buffer.concat(chunks);
            console.log(`[LINE Handler] ★ Image buffer assembled: ${buffer.length} bytes (${chunks.length} chunks)`);
            if (buffer.length === 0) {
                console.error('[LINE Handler] ❌ バッファが空！LINEからの画像取得に失敗しています。');
                return await client.replyMessage(event.replyToken, {
                    type: 'text',
                    text: '画像の取得に失敗しました。もう一度送り直してください。'
                });
            }
            const extractedText = await (0, imageService_1.extractOcrText)(buffer);
            if (!extractedText || extractedText.trim() === '') {
                console.log(`[LINE Handler] OCR could not extract model number`);
                return await client.replyMessage(event.replyToken, {
                    type: 'text',
                    text: '画像から型番を読み取れませんでした。直接入力してお試しください。'
                });
            }
            console.log(`[LINE Handler] Extracted text: ${extractedText}`);
            // クリーニング処理：「型番は〜」などの日本語ノイズや不要な記号を除去し、英数字・ハイフン・スペースのみを残す
            let cleanedText = extractedText.replace(/[^\w\-\s]/g, '').trim();
            cleanedText = cleanedText.replace(/\s+/g, ' '); // 連続するスペースを圧縮
            if (!cleanedText) {
                cleanedText = extractedText.trim();
            }
            // 画像からの抽出は、1つの型番として扱う（スペースで分割すると "DST-41297 Y" が切れてしまうため）
            modelNumbers = [cleanedText];
            imageDetectedText = `写真から型番 \n${extractedText.trim()} \nを検出しました。\n\n`;
        }
        catch (error) {
            console.error('Image processing error:', error);
            return await client.replyMessage(event.replyToken, {
                type: 'text',
                text: '画像の解析中にエラーが発生しました。テキストで型番を送信してください。'
            });
        }
    }
    else {
        const text = event.message.text.trim();
        if (!text)
            return null;
        // 空白や改行で分割して配列化
        modelNumbers = text.split(/[\s\n]+/).filter(m => m.trim() !== '');
    }
    // 一度に検索できる件数の制限（5件）
    if (modelNumbers.length > 5) {
        try {
            return await client.replyMessage(event.replyToken, {
                type: 'text',
                text: '一度に検索できるのは5件までです。分けて送信してください。'
            });
        }
        catch (e) {
            console.error('LINE Reply API Error for quota limit:', e);
            return null;
        }
    }
    let allReplyTexts = [];
    // 順番に検索を実施
    for (const modelNumber of modelNumbers) {
        try {
            // 1. 初回検索（PDF直リンク狙い）
            console.log(`[LINE Handler] Received modelNumber: "${modelNumber}"`);
            const query1 = `${modelNumber} filetype:pdf`;
            let searchResults = await (0, searchService_1.searchPdfUrls)(query1);
            console.log(`[LINE Handler] Stage 1 (PDF) Search results for "${modelNumber}":`, searchResults);
            let replyText = '';
            if (searchResults && searchResults.length > 0) {
                const topResults = searchResults.slice(0, 3);
                const formattedResults = topResults.map((res) => {
                    return `・ ${res.title}\n  ${res.link}`;
                }).join('\n\n');
                replyText = `【${modelNumber}】のPDFが見つかりました：\n${formattedResults}`;
            }
            else {
                // 2. フォールバック検索（製品ページ狙い）
                console.log(`[LINE Handler] Stage 1 missed. Attempting fallback for "${modelNumber}"`);
                const query2 = `${modelNumber} 仕様書 OR 図面 OR 取扱説明書`;
                searchResults = await (0, searchService_1.searchPdfUrls)(query2);
                console.log(`[LINE Handler] Stage 2 (Webpage) Search results for "${modelNumber}":`, searchResults);
                if (searchResults && searchResults.length > 0) {
                    const topResult = searchResults[0];
                    replyText = `【${modelNumber}】関連する製品ページが見つかりました：\n${topResult.title}\n${topResult.link}`;
                }
                else {
                    replyText = `【${modelNumber}】該当する製品の情報は見つかりませんでした。`;
                }
            }
            allReplyTexts.push(replyText);
        }
        catch (error) {
            console.error(`Error processing modelNumber "${modelNumber}":`, error.response?.data || error.message);
            const status = error.response?.status;
            // Serper APIのレートリミット（429）やサーバーエラーを検知
            if (status === 429 || (status && status >= 500)) {
                allReplyTexts.push(`【${modelNumber}】一時的に検索が混み合っています。少し時間をおいてお試しください。`);
            }
            else {
                allReplyTexts.push(`【${modelNumber}】検索処理中にエラーが発生しました。`);
            }
        }
    }
    // まとめて1つのメッセージとして返信
    const finalReplyText = imageDetectedText + allReplyTexts.join('\n\n---\n\n');
    try {
        return await client.replyMessage(event.replyToken, {
            type: 'text',
            text: finalReplyText.length > 5000 ? finalReplyText.substring(0, 4995) + '...' : finalReplyText
        });
    }
    catch (replyErr) {
        console.error('LINE Reply API Error:', replyErr.originalError?.response?.data || replyErr.message);
        return null;
    }
};
exports.handleEvent = handleEvent;
