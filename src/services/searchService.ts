import axios from 'axios';
import * as dotenv from 'dotenv';

dotenv.config();

export async function searchPdfUrls(searchQuery: string): Promise<{ title: string, link: string }[]> {
    // リクエスト内容のログ出力（デバッグ用）
    console.log(`[Serper API] Requesting query: "${searchQuery}"`);

    try {
        const response = await axios.post(
            'https://google.serper.dev/search',
            JSON.stringify({ "q": searchQuery }),
            {
                headers: {
                    'X-API-KEY': process.env.SERPER_API_KEY || '',
                    'Content-Type': 'application/json'
                },
                timeout: 15000 // 15 seconds timeout to prevent hanging
            }
        );

        const items = response.data.organic;
        if (!items || items.length === 0) {
            return [];
        }

        // 検索結果からタイトルとURLのオブジェクトリストを返す
        return items
            .filter((item: any) => !!item.link)
            .map((item: any) => ({
                title: item.title || 'PDFドキュメント',
                link: item.link
            }));
    } catch (error: any) {
        console.error('Serper API Error Details:', error.response?.data || error.message);
        throw error;
    }
}
