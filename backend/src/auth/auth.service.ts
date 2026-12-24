import { Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { UsersService } from '../users/users.service';
import { toUserDto } from '../users/users.service';
import { OtpService } from './otp.service';
import { normalizePhone } from '../common/phone';
import { AuthResponseDto } from './dto/verify-code.dto';
import { RequestCodeResponseDto } from './dto/request-code.dto';

@Injectable()
export class AuthService {
  constructor(
    private readonly otp: OtpService,
    private readonly users: UsersService,
    private readonly jwt: JwtService,
  ) {}

  requestCode(rawPhone: string): RequestCodeResponseDto {
    const phone = normalizePhone(rawPhone);
    const devCode = this.otp.request(phone);
    return {
      phone,
      devCode: process.env.NODE_ENV === 'production' ? undefined : devCode,
    };
  }

  verifyCode(
    rawPhone: string,
    code: string,
    firstName?: string,
    lastName?: string,
  ): AuthResponseDto {
    const phone = normalizePhone(rawPhone);
    this.otp.verify(phone, code);
    const user = this.users.ensureClient(phone, firstName, lastName);
    return {
      accessToken: this.jwt.sign({ sub: user.id, phone: user.phone }),
      user: toUserDto(user),
    };
  }
}
