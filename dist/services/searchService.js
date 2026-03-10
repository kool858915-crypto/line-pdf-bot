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
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.searchPdfUrls = searchPdfUrls;
const axios_1 = __importDefault(require("axios"));
const dotenv = __importStar(require("dotenv"));
dotenv.config();
async function searchPdfUrls(searchQuery) {
    // リクエスト内容のログ出力（デバッグ用）
    console.log(`[Serper API] Requesting query: "${searchQuery}"`);
    try {
        const response = await axios_1.default.post('https://google.serper.dev/search', JSON.stringify({ "q": searchQuery }), {
            headers: {
                'X-API-KEY': process.env.SERPER_API_KEY || '',
                'Content-Type': 'application/json'
            },
            timeout: 15000 // 15 seconds timeout to prevent hanging
        });
        const items = response.data.organic;
        if (!items || items.length === 0) {
            return [];
        }
        // 検索結果からタイトルとURLのオブジェクトリストを返す
        return items
            .filter((item) => !!item.link)
            .map((item) => ({
            title: item.title || 'PDFドキュメント',
            link: item.link
        }));
    }
    catch (error) {
        console.error('Serper API Error Details:', error.response?.data || error.message);
        throw error;
    }
}
