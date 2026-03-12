import express, { Request, Response } from 'express';
import { Client, middleware, WebhookEvent } from '@line/bot-sdk';
import axios from 'axios';
import * as dotenv from 'dotenv';

dotenv.config();

// ── 環境変数 ──────────────────────────────────────────
const channelAccessToken = process.env.LINE_CHANNEL_ACCESS_TOKEN ?? '';
const channelSecret = process.env.LINE_CHANNEL_SECRET ?? '';
// SERPER_API_KEY または GOOGLE_SERPER_API_KEY のいずれかを使用
const SERPER_API_KEY = process.env.SERPER_API_KEY || process.env.GOOGLE_SERPER_API_KEY || '';

const lineConfig = { channelAccessToken, channelSecret };

const client = new Client(lineConfig);
const app = express();
const PORT = process.env.PORT || 10000;

// ── ヘルスチェック ─────────────────────────────────────
app.get('/', (_req: Request, res: Response) => {
    res.send('LINE PDF Search Bot (Serper API) is running.');
});

// ── Webhook エンドポイント ─────────────────────────────
app.post(
    '/webhook',
    (req, _res, next) => {
        console.log(`[${new Date().toISOString()}] Incoming request to /webhook`);
        next();
    },
    middleware(lineConfig),
    (req: Request, res: Response) => {
        // LINE 仕様: 5 秒以内に 200 を返す
        res.status(200).end();

        const events: WebhookEvent[] = req.body.events;
        console.log(`Received webhook with ${events.length} event(s)`);

        events.forEach((event) => {
            handleEvent(event).catch((err) => {
                console.error('バックグラウンド処理エラー:', err);
            });
        });
    }
);

// ── イベントハンドラ ───────────────────────────────────
async function handleEvent(event: WebhookEvent): Promise<void> {
    if (event.type !== 'message' || event.message.type !== 'text') {
        return;
    }

    const replyToken = event.replyToken;
    const userMessage = event.message.text.trim();
    console.log(`受信メッセージ: ${userMessage}`);

    try {
        const searchUrl = 'https://google.serper.dev/search';
        
        // 1回目の検索：直接PDFを狙う
        let query = `${userMessage} 大光電機 OR 遠藤照明 filetype:pdf`;
        console.log(`検索クエリ1 (PDF): ${query}`);

        let response = await axios.post<{
            organic?: Array<{ title: string; link: string }>;
        }>(
            searchUrl,
            { q: query, gl: 'jp', hl: 'ja' },
            {
                headers: {
                    'X-API-KEY': SERPER_API_KEY,
                    'Content-Type': 'application/json',
                },
            }
        );

        let results = response.data.organic ?? [];

        // 2回目の検索：PDFが見つからなかった場合、通常の製品ページ（仕様書ページ）を探す
        if (results.length === 0) {
            query = `${userMessage} 仕様書 OR 図面 (大光電機 OR 遠藤照明)`;
            console.log(`検索クエリ2 (通常): ${query}`);
            response = await axios.post(
                searchUrl,
                { q: query, gl: 'jp', hl: 'ja' },
                {
                    headers: {
                        'X-API-KEY': SERPER_API_KEY,
                        'Content-Type': 'application/json',
                    },
                }
            );
            results = response.data.organic ?? [];
        }

        if (results.length === 0) {
            await client.replyMessage(replyToken, {
                type: 'text',
                text: `「${userMessage}」の仕様書は見つかりませんでした。品番が正しいか確認してください。`,
            });
            return;
        }

        // 上位3件のリンクを作成
        let replyText = `【${userMessage}】の検索結果です：\n\n`;
        results.slice(0, 3).forEach((result, index) => {
            replyText += `${index + 1}. ${result.title}\n${result.link}\n\n`;
        });

        await client.replyMessage(replyToken, {
            type: 'text',
            text: replyText.trim(),
        });

    } catch (error) {
        console.error('検索APIエラー:', error);
        await client.replyMessage(replyToken, {
            type: 'text',
            text: '検索中にエラーが発生しました。しばらくしてから再度お試しください。',
        });
    }
}

// ── サーバー起動 ───────────────────────────────────────
app.listen(PORT, () => {
    console.log(`Server is running on port ${PORT}`);
    console.log(`[Startup] LINE_CHANNEL_ACCESS_TOKEN: ${!!channelAccessToken}`);
    console.log(`[Startup] SERPER_API_KEY: ${!!SERPER_API_KEY}`);
});
