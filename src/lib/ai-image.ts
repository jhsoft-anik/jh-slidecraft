import { postJson } from './http';

/**
 * Slide illustration generation (Gemini image models).
 *
 * Only Gemini keys can create images — OpenRouter's free tier has no
 * image-output model — so callers check the provider first and surface a
 * clear message otherwise.
 */
export const IMAGE_MODEL = 'gemini-3.1-flash-image';

export interface AiImageResult {
  base64: string;
  mime: string;
}

interface GeminiImageResponse {
  candidates?: Array<{
    content?: {
      parts?: Array<{
        text?: string;
        inlineData?: { mimeType?: string; data?: string };
        inline_data?: { mime_type?: string; data?: string };
      }>;
    };
  }>;
  error?: { message?: string };
}

function messageOf(data: GeminiImageResponse | undefined, status: number): string {
  const raw = data?.error?.message;
  if (typeof raw === 'string' && raw.trim()) return raw.trim().slice(0, 240);
  return `Image request failed (${status}).`;
}

/** Builds the illustration prompt from the slide the button was pressed on. */
export function slideImagePrompt(title: string, bullets: string[]): string {
  const points = bullets.filter(Boolean).slice(0, 4).join('; ');
  return [
    'Create a clean, modern illustration for a presentation slide.',
    `Slide topic: "${title}".`,
    points ? `The slide argues: ${points}.` : '',
    'Style: flat vector or soft photographic realism, uncluttered composition, generous negative space, colours that suit a professional deck.',
    'Important: no text, letters, numbers, watermarks or logos anywhere in the image.',
  ]
    .filter(Boolean)
    .join(' ');
}

export async function generateSlideImage(
  prompt: string,
  credentials: { key: string },
): Promise<AiImageResult> {
  const endpoint =
    'https://generativelanguage.googleapis.com/v1beta/models/' +
    `${encodeURIComponent(IMAGE_MODEL)}:generateContent?key=${encodeURIComponent(credentials.key)}`;

  const buildBody = (withModalities: boolean) => ({
    contents: [{ role: 'user', parts: [{ text: prompt }] }],
    ...(withModalities ? { generationConfig: { responseModalities: ['IMAGE', 'TEXT'] } } : {}),
  });

  // Image models accept either shape; some reject an explicit
  // responseModalities list and some require it — retry the other way on 400.
  let response = await postJson<GeminiImageResponse>(endpoint, {}, buildBody(false), 120_000);
  if (response.status === 400) {
    response = await postJson<GeminiImageResponse>(endpoint, {}, buildBody(true), 120_000);
  }
  if (response.status < 200 || response.status >= 300) {
    throw new Error(messageOf(response.data, response.status));
  }

  const parts = response.data?.candidates?.[0]?.content?.parts ?? [];
  for (const part of parts) {
    const data = part.inlineData?.data ?? part.inline_data?.data;
    if (data) {
      const mime = part.inlineData?.mimeType ?? part.inline_data?.mime_type ?? 'image/png';
      return { base64: data, mime };
    }
  }

  const text = parts
    .map((part) => part.text)
    .filter(Boolean)
    .join(' ')
    .trim();
  if (text) throw new Error(text.slice(0, 240));
  throw new Error('The image model returned no image. Try again.');
}
