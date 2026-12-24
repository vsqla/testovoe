import { BadRequestException } from '@nestjs/common';

export function normalizePhone(raw: string): string {
  const digits = String(raw ?? '').replace(/\D/g, '');
  const normalized = digits.length === 11 && digits.startsWith('8')
    ? '7' + digits.slice(1)
    : digits;

  if (normalized.length < 10 || normalized.length > 15) {
    throw new BadRequestException('Некорректный номер телефона');
  }
  return normalized;
}
