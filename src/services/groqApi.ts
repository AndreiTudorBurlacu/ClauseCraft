import { pdfExtractor } from './pdfExtractor';

const GROQ_API_URL = 'https://api.groq.com/openai/v1/chat/completions';

export interface GroqMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface GroqResponse {
  choices: {
    message: {
      content: string;
      role: string;
    };
  }[];
}

export class GroqApiService {
  private apiKey: string;

  constructor() {
    this.apiKey = import.meta.env.VITE_GROQ_API_KEY;
    if (!this.apiKey) {
      throw new Error('GROQ API key not found in environment variables');
    }
  }

  async sendMessage(messages: GroqMessage[]): Promise<string> {
    try {
      const response = await fetch(GROQ_API_URL, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${this.apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: 'llama-3.3-70b-versatile',
          messages: [
            {
              role: 'system',
              content: 'Ești un asistent AI util și prietenos. Răspunde în română și oferă răspunsuri clare și utile.'
            },
            ...messages
          ],
          temperature: 0.7,
          max_tokens: 1024,
          stream: false
        }),
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(`Groq API error: ${response.status} - ${errorData.error?.message || 'Unknown error'}`);
      }

      const data: GroqResponse = await response.json();
      
      if (!data.choices || data.choices.length === 0) {
        throw new Error('No response from Groq API');
      }

      return data.choices[0].message.content;
    } catch (error) {
      console.error('Error calling Groq API:', error);
      if (error instanceof Error) {
        throw error;
      }
      throw new Error('Failed to get response from AI');
    }
  }

  async analyzeFiles(files: File[], userMessage: string): Promise<string> {
    try {
      // Pentru fișiere text și PDF, citim conținutul
      const fileContents = await Promise.all(
        files.map(async (file) => {
          if (file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf')) {
            try {
              const pdfData = await pdfExtractor.analyzeFile(file);
              return `Fișier PDF: ${file.name} (${pdfData.metadata.pages} pagini)\nConținut:\n${pdfData.text}\n---\n`;
            } catch (error) {
              return `Fișier PDF: ${file.name} - Eroare la citirea PDF-ului: ${error instanceof Error ? error.message : 'Eroare necunoscută'}\n---\n`;
            }
          } else if (file.type.startsWith('text/') || file.name.endsWith('.txt') || file.name.endsWith('.md')) {
            const content = await file.text();
            return `Fișier: ${file.name}\nConținut:\n${content}\n---\n`;
          } else {
            return `Fișier: ${file.name} (${file.type}, ${this.formatFileSize(file.size)})\n---\n`;
          }
        })
      );

      const filesContext = fileContents.join('\n');
      
      const messages: GroqMessage[] = [
        {
          role: 'user',
          content: `Mesaj utilizator: ${userMessage}\n\nFișiere atașate:\n${filesContext}\n\nTe rog analizează conținutul fișierelor și răspunde la întrebarea utilizatorului.`
        }
      ];

      return await this.sendMessage(messages);
    } catch (error) {
      console.error('Error analyzing files:', error);
      throw new Error('Failed to analyze files');
    }
  }

  private formatFileSize(bytes: number): string {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  }
}

export const groqApi = new GroqApiService();