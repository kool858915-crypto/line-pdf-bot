import express, { Request, Response } from 'express';
import { middleware, MiddlewareConfig } from '@line/bot-sdk';
import { handleEvent } from './handlers/lineHandler';
import * as dotenv from 'dotenv';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000;

const lineConfig: MiddlewareConfig = {
    channelAccessToken: process.env.LINE_CHANNEL_ACCESS_TOKEN || '',
    channelSecret: process.env.LINE_CHANNEL_SECRET || '',
};

// ヘルスチェック用エンドポイント
app.get('/', (req: Request, res: Response) => {
    res.send('LINE PDF Search Bot is running.');
});

// LINE Webhook用のエンドポイント
app.post('/webhook', (req, res, next) => {
    console.log(`[${new Date().toISOString()}] Incoming request to /webhook`);
    next();
}, middleware(lineConfig), (req: Request, res: Response) => {
    // API仕様上、5秒以内にレスポンスを返さないと再送されるため即座に200 OKを返す
    res.status(200).end();

    try {
        const events = req.body.events;
        console.log(`Received webhook with ${events.length} events`);

        // メッセージ処理自体は非同期にバックグラウンドで実行
        events.forEach((event: any) => {
            handleEvent(event).catch(err => {
                console.error('Error in background event handler:', err);
            });
        });
    } catch (err) {
        console.error('Webhook error:', err);
    }
});

app.listen(PORT, () => {
    console.log(`Server is running on port ${PORT}`);
    console.log(`[Startup Check] LINE_CHANNEL_ACCESS_TOKEN loaded: ${!!process.env.LINE_CHANNEL_ACCESS_TOKEN}`);
    console.log(`[Startup Check] GOOGLE_API_KEY loaded: ${!!process.env.GOOGLE_API_KEY}`);
    console.log(`[Startup Check] Listening on port: ${PORT}`);
});
