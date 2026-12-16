/**
 * serverExtractor.js — Backend document parsing engine for LifeAdmin
 *
 * Supports ChatGPT-generated documents in:
 * - PDF (.pdf) text streams via pdfjs-dist
 * - Word documents (.docx) via mammoth (paragraphs and tables)
 * - Plain text (.txt) via UTF-8 decoding
 * - Markdown (.md) via UTF-8 decoding
 *
 * Handles edge cases:
 * - Unsupported file types
 * - Empty files (0 bytes)
 * - Password-protected PDFs
 * - Scanned image PDFs (detects 0 extracted text and clearly states OCR requirement)
 * - Corrupted files
 * - Size limit enforcement
 */

import path from 'node:path';
import * as pdfjsLib from 'pdfjs-dist/legacy/build/pdf.mjs';
import mammoth from 'mammoth';

export const MAX_FILE_SIZE_BYTES = 15 * 1024 * 1024; // 15 MB
export const SUPPORTED_EXTENSIONS = new Set(['.pdf', '.docx', '.txt', '.md']);

/**
 * Extracts text from a document buffer based on file extension and MIME type.
 *
 * @param {Buffer|Uint8Array} buffer
 * @param {string} filename
 * @param {string} [mimeType='']
 * @returns {Promise<{
 *   success: boolean,
 *   filename: string,
 *   text?: string,
 *   metadata?: { format: string, characterCount: number, pageCount?: number },
 *   error?: string,
 *   code?: string
 * }>}
 */
export async function extractDocumentText(buffer, filename = 'document') {
  if (!buffer || buffer.length === 0) {
    return {
      success: false,
      filename,
      error: 'The uploaded file is empty (0 bytes). Please upload a valid document.',
      code: 'EMPTY_FILE'
    };
  }

  if (buffer.length > MAX_FILE_SIZE_BYTES) {
    return {
      success: false,
      filename,
      error: `File size exceeds the limit of ${MAX_FILE_SIZE_BYTES / (1024 * 1024)} MB.`,
      code: 'SIZE_LIMIT_EXCEEDED'
    };
  }

  const ext = path.extname(filename || '').toLowerCase();

  // Validate supported extensions
  if (!SUPPORTED_EXTENSIONS.has(ext)) {
    return {
      success: false,
      filename,
      error: `Unsupported file format (${ext || 'unknown'}). Supported formats are: PDF (.pdf), Word (.docx), Plain Text (.txt), and Markdown (.md).`,
      code: 'UNSUPPORTED_FORMAT'
    };
  }

  try {
    switch (ext) {
      case '.pdf':
        return await extractPdfBuffer(buffer, filename);

      case '.docx':
        return await extractDocxBuffer(buffer, filename);

      case '.txt':
        return extractTxtBuffer(buffer, filename);

      case '.md':
        return extractMarkdownBuffer(buffer, filename);

      default:
        return {
          success: false,
          filename,
          error: `Unsupported file extension: ${ext}`,
          code: 'UNSUPPORTED_FORMAT'
        };
    }
  } catch (err) {
    console.error(`[serverExtractor] Unexpected extraction error for ${filename}:`, err);
    return {
      success: false,
      filename,
      error: err.message || 'An unexpected error occurred while processing the document.',
      code: 'EXTRACTION_ERROR'
    };
  }
}

/**
 * Extracts text from a PDF buffer using PDF.js legacy build.
 */
async function extractPdfBuffer(buffer, filename) {
  const uint8Array = new Uint8Array(buffer);

  let loadingTask;
  try {
    loadingTask = pdfjsLib.getDocument({
      data: uint8Array,
      useSystemFonts: true,
      isEvalSupported: false
    });
  } catch (err) {
    return {
      success: false,
      filename,
      error: `Corrupted or unreadable PDF file header: ${err.message}`,
      code: 'CORRUPTED_FILE'
    };
  }

  let pdf;
  try {
    pdf = await loadingTask.promise;
  } catch (err) {
    const msg = (err.message || '').toLowerCase();
    if (msg.includes('password') || err.name === 'PasswordException') {
      return {
        success: false,
        filename,
        error: 'This PDF is password-protected. Please provide an unprotected PDF file.',
        code: 'PASSWORD_PROTECTED'
      };
    }
    return {
      success: false,
      filename,
      error: `Could not parse PDF file: ${err.message || 'Corrupted or invalid document.'}`,
      code: 'CORRUPTED_FILE'
    };
  }

  let fullText = '';
  for (let i = 1; i <= pdf.numPages; i++) {
    const page = await pdf.getPage(i);
    const content = await page.getTextContent();
    const pageText = content.items
      .map((item) => item.str)
      .filter((str) => str && str.trim().length > 0)
      .join(' ');

    if (pageText.trim()) {
      fullText += (fullText ? '\n\n' : '') + pageText.trim();
    }
  }

  const cleanText = fullText.trim();

  // If text is empty, check for scanned images (OCR required)
  if (!cleanText) {
    return {
      success: false,
      filename,
      error: 'This PDF appears to contain only scanned images or empty pages. No extractable text stream was found. OCR (Optical Character Recognition) is required to extract text from scanned images.',
      code: 'NO_TEXT_OCR_REQUIRED'
    };
  }

  return {
    success: true,
    filename,
    text: cleanText,
    metadata: {
      format: 'pdf',
      pageCount: pdf.numPages,
      characterCount: cleanText.length
    }
  };
}

/**
 * Extracts text from a Word document (.docx) buffer using mammoth.
 */
async function extractDocxBuffer(buffer, filename) {
  try {
    const result = await mammoth.extractRawText({ buffer });
    const cleanText = (result.value || '').trim();

    if (!cleanText) {
      return {
        success: false,
        filename,
        error: 'The Word document (.docx) contains no readable text content.',
        code: 'NO_TEXT'
      };
    }

    return {
      success: true,
      filename,
      text: cleanText,
      metadata: {
        format: 'docx',
        characterCount: cleanText.length
      }
    };
  } catch (err) {
    return {
      success: false,
      filename,
      error: `Failed to parse Word document: ${err.message || 'The file may be corrupted or not a valid .docx archive.'}`,
      code: 'DOCX_PARSE_FAILED'
    };
  }
}

/**
 * Decodes and extracts text from plain text (.txt).
 */
function extractTxtBuffer(buffer, filename) {
  try {
    const text = buffer.toString('utf-8').trim();
    if (!text) {
      return {
        success: false,
        filename,
        error: 'The text file (.txt) is empty and contains no readable characters.',
        code: 'EMPTY_TEXT'
      };
    }

    return {
      success: true,
      filename,
      text,
      metadata: {
        format: 'txt',
        characterCount: text.length
      }
    };
  } catch (err) {
    return {
      success: false,
      filename,
      error: `Could not decode text file as UTF-8: ${err.message}`,
      code: 'DECODE_ERROR'
    };
  }
}

/**
 * Decodes and extracts structured text from Markdown (.md).
 */
function extractMarkdownBuffer(buffer, filename) {
  try {
    const text = buffer.toString('utf-8').trim();
    if (!text) {
      return {
        success: false,
        filename,
        error: 'The Markdown document (.md) is empty and contains no content.',
        code: 'EMPTY_MARKDOWN'
      };
    }

    return {
      success: true,
      filename,
      text,
      metadata: {
        format: 'markdown',
        characterCount: text.length
      }
    };
  } catch (err) {
    return {
      success: false,
      filename,
      error: `Could not decode Markdown file: ${err.message}`,
      code: 'DECODE_ERROR'
    };
  }
}
