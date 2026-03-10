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
exports.uploadPdfToDrive = uploadPdfToDrive;
exports.uploadTextToDrive = uploadTextToDrive;
const googleapis_1 = require("googleapis");
const stream_1 = require("stream");
const dotenv = __importStar(require("dotenv"));
const path = __importStar(require("path"));
dotenv.config();
const SCOPES = ['https://www.googleapis.com/auth/drive.file'];
async function getDriveClient() {
    const credsPath = process.env.GOOGLE_SERVICE_ACCOUNT_CREDENTIALS;
    if (!credsPath) {
        throw new Error('GOOGLE_SERVICE_ACCOUNT_CREDENTIALS is not defined in .env');
    }
    const auth = new googleapis_1.google.auth.GoogleAuth({
        keyFile: path.resolve(process.cwd(), credsPath),
        scopes: SCOPES,
    });
    return googleapis_1.google.drive({ version: 'v3', auth });
}
/**
 * ファイルをアップロードし、共有リンクを返す共通関数
 */
async function uploadFileAndGetLink(drive, fileName, mimeType, mediaBody) {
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
    }
    catch (createErr) {
        console.error("Google Drive API create error:", createErr.response ? createErr.response.data : createErr);
        throw createErr;
    }
    const fileId = response.data.id;
    if (!fileId)
        throw new Error('File upload failed (no ID returned).');
    // 共有設定（URLを知っている人全員が閲覧可能）
    await drive.permissions.create({
        fileId: fileId,
        requestBody: {
            role: 'reader',
            type: 'anyone',
        }
    });
    return response.data.webViewLink;
}
/**
 * PDFバッファをGoogle Driveにアップロードし、共有リンクを返す
 */
async function uploadPdfToDrive(fileName, pdfBuffer) {
    const drive = await getDriveClient();
    const stream = new stream_1.Readable();
    stream.push(pdfBuffer);
    stream.push(null);
    return uploadFileAndGetLink(drive, fileName, 'application/pdf', stream);
}
/**
 * テキストコンテンツをGoogle Driveにテキストファイルとしてアップロードし、共有リンクを返す
 */
async function uploadTextToDrive(fileName, textContent) {
    const drive = await getDriveClient();
    const stream = new stream_1.Readable();
    stream.push(textContent);
    stream.push(null);
    return uploadFileAndGetLink(drive, fileName, 'text/plain', stream);
}
