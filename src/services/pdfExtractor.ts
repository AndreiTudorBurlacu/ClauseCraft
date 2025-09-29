import * as pdfjsLib from 'pdfjs-dist';
import workerSrc from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

pdfjsLib.GlobalWorkerOptions.workerSrc = workerSrc;

export class PDFExtractor {
  async extractText(file: File): Promise<string> {
    try {
      const arrayBuffer = await file.arrayBuffer();
      const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
      let fullText = '';

      for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
        const page = await pdf.getPage(pageNum);
        const textContent = await page.getTextContent();
        
        const pageText = textContent.items
          .map((item: any) => item.str)
          .join(' ');
        
        if (pageText.trim().length > 20) {
          fullText += `\n--- Pagina ${pageNum} ---\n${pageText}\n`;
        }
      }

      return fullText.trim();
    } catch (error) {
      console.error('Error extracting PDF text:', error);
      throw new Error('Nu s-a putut extrage textul din PDF');
    }
  }

  async analyzeFile(file: File): Promise<{ text: string; metadata: any }> {
    const text = await this.extractText(file);
    
    return {
      text,
      metadata: {
        name: file.name,
        size: file.size,
        type: file.type,
        pages: text.split('--- Pagina').length - 1
      }
    };
  }
}

export const pdfExtractor = new PDFExtractor();