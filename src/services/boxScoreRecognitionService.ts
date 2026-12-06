import { User } from 'firebase/auth';
import { ExtractedBoxScore } from '../types/career';

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const commaIdx = result.indexOf(',');
      if (commaIdx === -1) {
        reject(new Error('Could not encode screenshot file.'));
        return;
      }
      resolve(result.slice(commaIdx + 1));
    };
    reader.onerror = () => reject(new Error('Failed to read screenshot file.'));
    reader.readAsDataURL(file);
  });
}

export async function extractBoxScoreFromScreenshot(
  user: User,
  file: File,
  targetPlayerName?: string,
): Promise<ExtractedBoxScore> {
  const allowed = ['image/png', 'image/jpeg', 'image/webp'];
  if (!allowed.includes(file.type)) {
    throw new Error('Please upload a PNG, JPG, or WebP screenshot.');
  }
  if (file.size > 5 * 1024 * 1024) {
    throw new Error('Screenshot must be 5 MB or smaller.');
  }

  const [idToken, imageBase64] = await Promise.all([
    user.getIdToken(),
    fileToBase64(file),
  ]);

  const response = await fetch('/api/boxscore/extract', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${idToken}`,
    },
    body: JSON.stringify({
      imageBase64,
      mimeType: file.type,
      targetPlayerName: targetPlayerName?.trim() || undefined,
    }),
  });

  const payload = (await response.json().catch(() => ({}))) as {
    extracted?: ExtractedBoxScore;
    error?: string;
  };

  if (!response.ok || !payload.extracted) {
    throw new Error(payload.error || `Screenshot extraction failed (${response.status}).`);
  }

  return payload.extracted;
}
