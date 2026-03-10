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
const express_1 = __importDefault(require("express"));
const bot_sdk_1 = require("@line/bot-sdk");
const lineHandler_1 = require("./handlers/lineHandler");
const dotenv = __importStar(require("dotenv"));
dotenv.config();
const app = (0, express_1.default)();
const PORT = process.env.PORT || 3000;
const lineConfig = {
    channelAccessToken: process.env.LINE_CHANNEL_ACCESS_TOKEN || '',
    channelSecret: process.env.LINE_CHANNEL_SECRET || '',
};
// ヘルスチェック用エンドポイント
app.get('/', (req, res) => {
    res.send('LINE PDF Search Bot is running.');
});
// LINE Webhook用のエンドポイント
app.post('/webhook', (req, res, next) => {
    console.log(`[${new Date().toISOString()}] Incoming request to /webhook`);
    next();
}, (0, bot_sdk_1.middleware)(lineConfig), (req, res) => {
    // API仕様上、5秒以内にレスポンスを返さないと再送されるため即座に200 OKを返す
    res.status(200).end();
    try {
        const events = req.body.events;
        console.log(`Received webhook with ${events.length} events`);
        // メッセージ処理自体は非同期にバックグラウンドで実行
        events.forEach((event) => {
            (0, lineHandler_1.handleEvent)(event).catch(err => {
                console.error('Error in background event handler:', err);
            });
        });
    }
    catch (err) {
        console.error('Webhook error:', err);
    }
});
app.listen(PORT, () => {
    console.log(`Server is running on port ${PORT}`);
    console.log(`[Startup Check] LINE_CHANNEL_ACCESS_TOKEN loaded: ${!!process.env.LINE_CHANNEL_ACCESS_TOKEN}`);
    console.log(`[Startup Check] GOOGLE_API_KEY loaded: ${!!process.env.GOOGLE_API_KEY}`);
    console.log(`[Startup Check] Listening on port: ${PORT}`);
});
