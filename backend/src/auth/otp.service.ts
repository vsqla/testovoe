import { BadRequestException, Injectable } from '@nestjs/common';
import { normalizePhone } from '../common/phone';

export const TEST_OTP_CODE = '0000';
const OTP_TTL_MS = 5 * 60 * 1000;

@Injectable()
export class OtpService {
  private readonly codes = new Map<string, number>();

  request(phone: string): string {
    const normalized = normalizePhone(phone);
    this.codes.set(normalized, Date.now() + OTP_TTL_MS);
    return TEST_OTP_CODE;
  }

  verify(phone: string, code: string): void {
    const normalized = normalizePhone(phone);
    const expiresAt = this.codes.get(normalized);
    if (!expiresAt || expiresAt < Date.now() || code !== TEST_OTP_CODE) {
      throw new BadRequestException('Неверный или просроченный код подтверждения');
    }
    this.codes.delete(normalized);
  }
}
