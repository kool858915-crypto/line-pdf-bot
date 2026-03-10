import axios from 'axios';

/**
 * URLからPDFをダウンロードし、Bufferとして返す。
 * ダウンロードに失敗した場合（403 Forbiddenなど）はnullを返すことでフェイルセーフとする。
 */
export async function downloadPdf(url: string): Promise<Buffer | null> {
    try {
        const response = await axios.get(url, {
            responseType: 'arraybuffer',
            headers: {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
                'Accept': 'application/pdf,application/xhtml+xml,application/xml;'
            },
            timeout: 10000 // 10秒 タイムアウト
        });
        
        return Buffer.from(response.data, 'binary');
    } catch (error) {
        if (axios.isAxiosError(error)) {
            console.error(`Download failed for ${url}: ${error.message} (Status: ${error.response?.status})`);
        } else {
            console.error(`Download failed for ${url}:`, error);
        }
        return null;
    }
}
