"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.downloadPdf = downloadPdf;
const axios_1 = __importDefault(require("axios"));
/**
 * URLからPDFをダウンロードし、Bufferとして返す。
 * ダウンロードに失敗した場合（403 Forbiddenなど）はnullを返すことでフェイルセーフとする。
 */
async function downloadPdf(url) {
    try {
        const response = await axios_1.default.get(url, {
            responseType: 'arraybuffer',
            headers: {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
                'Accept': 'application/pdf,application/xhtml+xml,application/xml;'
            },
            timeout: 10000 // 10秒 タイムアウト
        });
        return Buffer.from(response.data, 'binary');
    }
    catch (error) {
        if (axios_1.default.isAxiosError(error)) {
            console.error(`Download failed for ${url}: ${error.message} (Status: ${error.response?.status})`);
        }
        else {
            console.error(`Download failed for ${url}:`, error);
        }
        return null;
    }
}
