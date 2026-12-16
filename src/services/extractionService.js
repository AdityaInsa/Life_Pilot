/**
 * extractionService.js â€” Client-side document upload & text extraction service
 *
 * Communicates with the backend /api/extract endpoint via multipart/form-data.
 * Provides fallback client-side text decoding if running in standalone static environments.
 * Returns consistent normalized schema:
 * {
 *   success: true,
 *   filename: string,
 *   text: string,
 *   metadata: {
 *     format: 'pdf' | 'docx' | 'txt' | 'markdown',
 *     characterCount: number,
 *     pageCount?: number
 *   }
 * }
 */

import { extractTextFromPdf } from '../utils/pdfExtractor.js';

export const EXTRACTION_ENDPOINT = (import.meta.env.VITE_PROXY_BASE_URL || '') + '/api/extract';
export const MAX_FILE_SIZE_BYTES = 15 * 1024 * 1024; // 15 MB
export const SUPPORTED_EXTENSIONS = ['.pdf', '.docx', '.txt', '.md'];

/**
 * Validates a file object before upload.
 * @param {File} file
 * @returns {{ valid: boolean, error?: string }}
 */
export function validateDocumentFile(file) {
  if (!file) {
    return { valid: false, error: 'Please choose a document to extract.' };
  }

  if (file.size === 0) {
    return { valid: false, error: 'The selected file is empty (0 bytes). Please upload a valid document.' };
  }

  if (file.size > MAX_FILE_SIZE_BYTES) {
    return {
      valid: false,
      error: `File is too large (${(file.size / (1024 * 1024)).toFixed(1)} MB). Maximum allowed size is 15 MB.`
    };
  }

  const name = file.name || '';
  const ext = name.slice(name.lastIndexOf('.')).toLowerCase();

  if (!SUPPORTED_EXTENSIONS.includes(ext)) {
    return {
      valid: false,
      error: `Unsupported file format: "${ext || 'unknown'}". Supported formats are: PDF (.pdf), Word (.docx), Plain Text (.txt), and Markdown (.md).`
    };
  }

  return { valid: true };
}

/**
 * Uploads a document file to /api/extract and returns extracted text and metadata.
 *
 * @param {File} file
 * @returns {Promise<{
 *   success: boolean,
 *   filename: string,
 *   text?: string,
 *   metadata?: { format: string, characterCount: number, pageCount?: number },
 *   error?: string,
 *   code?: string
 * }>}
 */
export async function uploadAndExtractDocument(file) {
  const validation = validateDocumentFile(file);
  if (!validation.valid) {
    return {
      success: false,
      filename: file?.name || 'unknown',
      error: validation.error,
      code: 'CLIENT_VALIDATION_FAILED'
    };
  }

  const formData = new FormData();
  formData.append('document', file, file.name);

  try {
    const response = await fetch(EXTRACTION_ENDPOINT, {
      method: 'POST',
      body: formData
    });

    const data = await response.json().catch(() => null);

    if (response.ok && data?.success) {
      return {
        success: true,
        filename: data.filename || file.name,
        text: data.text || '',
        metadata: data.metadata || {
          format: file.name.slice(file.name.lastIndexOf('.') + 1).toLowerCase(),
          characterCount: (data.text || '').length
        }
      };
    }

    // Backend returned an error response
    if (data && data.error) {
      return {
        success: false,
        filename: file.name,
        error: data.error,
        code: data.code || `HTTP_${response.status}`
      };
    }

    throw new Error(`Server returned HTTP ${response.status}`);
  } catch (err) {
    console.warn('[extractionService] Backend API request failed, attempting local fallback if applicable:', err.message);

    // Client-side fallback for formats that can be parsed in the browser
    return await fallbackClientExtract(file, err.message);
  }
}

/**
 * Fallback browser extraction for plain text, markdown, and pdf if the server proxy is unreachable.
 */
async function fallbackClientExtract(file, originalError) {
  const name = file.name || '';
  const ext = name.slice(name.lastIndexOf('.')).toLowerCase();

  try {
    if (ext === '.txt' || ext === '.md') {
      const text = await file.text();
      const clean = text.trim();
      if (!clean) {
        return {
          success: false,
          filename: file.name,
          error: 'The document contains no readable text.',
          code: 'EMPTY_TEXT'
        };
      }
      return {
        success: true,
        filename: file.name,
        text: clean,
        metadata: {
          format: ext === '.md' ? 'markdown' : 'txt',
          characterCount: clean.length
        }
      };
    }

    if (ext === '.pdf') {
      const rawText = await extractTextFromPdf(file);
      return {
        success: true,
        filename: file.name,
        text: rawText,
        metadata: {
          format: 'pdf',
          characterCount: rawText.length
        }
      };
    }

    // DOCX requires backend parser
    return {
      success: false,
      filename: file.name,
      error: `Could not connect to extraction backend for Word document (.docx): ${originalError}`,
      code: 'BACKEND_UNAVAILABLE'
    };
  } catch (clientErr) {
    return {
      success: false,
      filename: file.name,
      error: clientErr.message || 'Client-side fallback extraction failed.',
      code: 'EXTRACTION_ERROR'
    };
  }
}
