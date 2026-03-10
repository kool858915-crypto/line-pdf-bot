import { google, drive_v3 } from 'googleapis';
import { Readable } from 'stream';
import * as dotenv from 'dotenv';
import * as path from 'path';

dotenv.config();

const SCOPES = ['https://www.googleapis.com/auth/drive.file'];

async function getDriveClient(): Promise<drive_v3.Drive> {
    const credsPath = process.env.GOOGLE_SERVICE_ACCOUNT_CREDENTIALS;
    if (!credsPath) {
        throw new Error('GOOGLE_SERVICE_ACCOUNT_CREDENTIALS is not defined in .env');
    }

    const auth = new google.auth.GoogleAuth({
        keyFile: path.resolve(process.cwd(), credsPath),
        scopes: SCOPES,
    });

    return google.drive({ version: 'v3', auth });
}

/**
 * ファイルをアップロードし、共有リンクを返す共通関数
 */
async function uploadFileAndGetLink(
    drive: drive_v3.Drive,
    fileName: string,
    mimeType: string,
    mediaBody: any
): Promise<string> {
    const folderId = process.env.GOOGLE_DRIVE_FOLDER_ID;

    // アップロード
    let response;
    try {
        response = await drive.files.create({
            requestBody: {
                name: fileName,
                parents: folderId ? [folderId] : undefined,
            },
            media: {
                mimeType,
                body: mediaBody
            },
            fields: 'id, webViewLink'
        });
    } catch (createErr: any) {
        console.error("Google Drive API create error:", createErr.response ? createErr.response.data : createErr);
        throw createErr;
    }

    const fileId = response.data.id;
    if (!fileId) throw new Error('File upload failed (no ID returned).');

    // 共有設定（URLを知っている人全員が閲覧可能）
    await drive.permissions.create({
        fileId: fileId,
        requestBody: {
            role: 'reader',
            type: 'anyone',
        }
    });

    return response.data.webViewLink as string;
}

/**
 * PDFバッファをGoogle Driveにアップロードし、共有リンクを返す
 */
export async function uploadPdfToDrive(fileName: string, pdfBuffer: Buffer): Promise<string> {
    const drive = await getDriveClient();
    const stream = new Readable();
    stream.push(pdfBuffer);
    stream.push(null);

    return uploadFileAndGetLink(drive, fileName, 'application/pdf', stream);
}

/**
 * テキストコンテンツをGoogle Driveにテキストファイルとしてアップロードし、共有リンクを返す
 */
export async function uploadTextToDrive(fileName: string, textContent: string): Promise<string> {
    const drive = await getDriveClient();
    const stream = new Readable();
    stream.push(textContent);
    stream.push(null);

    return uploadFileAndGetLink(drive, fileName, 'text/plain', stream);
}
